import * as THREE from 'three';
import type { Quality } from '../types';
import type { GeneratedLevel, PlatformDef, ShardDef, BeaconDef, HazardDef } from './LevelGenerator';
import { THEMES, type Theme } from './themes';
import {
  ABYSS_FRAG,
  ABYSS_VERT,
  HOLO_FRAG,
  HOLO_VERT,
  PARTICLE_FRAG,
  PARTICLE_VERT,
  SKY_FRAG,
  SKY_VERT,
} from './Shaders';
import {
  getEnvMap,
  getWorldTextures,
  makeGlowTexture,
  makeNumberTexture,
  makeTextTexture,
  mulberry32,
  rand,
  type Rng,
} from './Procedural';

export interface ShardVisual {
  def: ShardDef;
  group: THREE.Group;
  core: THREE.Mesh;
  shell: THREE.Mesh;
  spinner: THREE.Group;
  glow: THREE.Sprite;
  baseY: number;
  phase: number;
  collected: boolean;
  hidden: boolean;
  reveal: number; // 0..1 visibility after pulse
}

export interface BeaconVisual {
  def: BeaconDef;
  group: THREE.Group;
  crystal: THREE.Mesh;
  crystalMat: THREE.MeshStandardMaterial;
  ringA: THREE.Mesh;
  ringB: THREE.Mesh;
  beam: THREE.Mesh;
  beamMat: THREE.MeshBasicMaterial;
  light: THREE.PointLight;
  label: THREE.Sprite;
  active: boolean;
  hidden: boolean;
  reveal: number;
}

export interface HazardVisual {
  def: HazardDef;
  group: THREE.Group;
  jet: THREE.Mesh;
  jetMat: THREE.MeshBasicMaterial;
  glow: THREE.Sprite;
  light: THREE.PointLight;
}

export interface GateVisual {
  group: THREE.Group;
  discMat: THREE.ShaderMaterial;
  ringMat: THREE.MeshStandardMaterial;
  innerRingMat: THREE.MeshBasicMaterial;
  beam: THREE.Mesh;
  beamMat: THREE.MeshBasicMaterial;
  light: THREE.PointLight;
  labelOpen: THREE.Sprite;
  labelLocked: THREE.Sprite;
}

export interface MovingVisual {
  def: PlatformDef;
  group: THREE.Group;
  deck: THREE.Mesh;
}

export interface Spinner {
  obj: THREE.Object3D;
  sx: number;
  sy: number;
  sz: number;
}

export interface BuiltWorld {
  scene: THREE.Scene;
  theme: Theme;
  level: GeneratedLevel;
  platformMeshes: THREE.Mesh[];
  cameraColliders: THREE.Mesh[];
  hiddenMat: THREE.ShaderMaterial;
  hiddenMeshes: THREE.Mesh[];
  shards: ShardVisual[];
  beacons: BeaconVisual[];
  hazards: HazardVisual[];
  gate: GateVisual;
  moving: Map<number, MovingVisual>;
  spinners: Spinner[];
  bobbers: Array<{ obj: THREE.Object3D; baseY: number; amp: number; speed: number; phase: number }>;
  skyMat: THREE.ShaderMaterial;
  abyssMat: THREE.ShaderMaterial;
  particleMat: THREE.ShaderMaterial;
  particles: THREE.Points;
  sunLight: THREE.DirectionalLight;
  hemi: THREE.HemisphereLight;
  fillLights: THREE.PointLight[];
  quality: Quality;
}

const GATE_FRAG = /* glsl */ `
precision highp float;
uniform float uTime;
uniform float uOpen;
uniform vec3 uColorA;
uniform vec3 uColorB;
varying vec2 vUv;
void main(){
  vec2 p = vUv * 2.0 - 1.0;
  float r = length(p);
  float ang = atan(p.y, p.x);
  float swirl = sin(ang * 5.0 + r * 16.0 - uTime * (1.2 + uOpen * 2.2));
  float rings = sin(r * 34.0 - uTime * 3.0) * 0.5 + 0.5;
  float mask = smoothstep(1.0, 0.86, r);
  float core = smoothstep(0.7, 0.0, r);
  vec3 col = mix(uColorA, uColorB, swirl * 0.5 + 0.5);
  col *= 0.25 + rings * 0.45 + core * (0.6 + uOpen * 2.2);
  col *= uOpen;
  col += uColorA * uOpen * pow(max(0.0, 1.0 - abs(r - 0.9) * 5.0), 3.0) * 2.0;
  float alpha = mask * (0.22 + 0.62 * uOpen + swirl * 0.12 * uOpen);
  gl_FragColor = vec4(col * 1.7, alpha);
  if(alpha < 0.01) discard;
}
`;

const GATE_VERT = /* glsl */ `
varying vec2 vUv;
void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`;

export class WorldBuilder {
  static build(renderer: THREE.WebGLRenderer, level: GeneratedLevel, quality: Quality): BuiltWorld {
    const theme = THEMES[level.def.world];
    const rng = mulberry32(level.def.seed + 991);
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(theme.fogColor);
    scene.fog = new THREE.FogExp2(theme.fogColor, theme.fogDensity);
    scene.environment = getEnvMap(renderer, theme);
    scene.environmentIntensity = theme.envIntensity;

    const tex = getWorldTextures(theme);
    const accent = new THREE.Color(theme.accent);
    const accent2 = new THREE.Color(theme.accent2);
    const center = level.center;

    // ───────────── Sky dome ─────────────
    const skyMat = new THREE.ShaderMaterial({
      vertexShader: SKY_VERT,
      fragmentShader: SKY_FRAG,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        uTop: { value: new THREE.Color(theme.skyTop) },
        uHorizon: { value: new THREE.Color(theme.skyHorizon) },
        uBottom: { value: new THREE.Color(theme.skyBottom) },
        uAccent: { value: accent.clone() },
        uSunDir: { value: new THREE.Vector3(...theme.sunDir).normalize() },
        uSunColor: { value: new THREE.Color(theme.sunColor) },
        uPlanetDir: { value: new THREE.Vector3(...theme.planetDir).normalize() },
        uPlanetColor: { value: new THREE.Color(theme.planetColor) },
        uTime: { value: 0 },
        uStars: { value: theme.stars },
        uPlanet: { value: theme.planetAmount },
        uCloud: { value: theme.cloud },
      },
    });
    const sky = new THREE.Mesh(new THREE.SphereGeometry(430, 48, 32), skyMat);
    sky.position.set(center.x, 0, center.z);
    sky.frustumCulled = false;
    sky.renderOrder = -20;
    scene.add(sky);

    // ───────────── Lights ─────────────
    const hemi = new THREE.HemisphereLight(theme.hemiSky, theme.hemiGround, theme.hemiIntensity);
    scene.add(hemi);

    const sunDir = new THREE.Vector3(...theme.sunDir).normalize();
    const sunLight = new THREE.DirectionalLight(theme.keyColor, theme.keyIntensity);
    sunLight.position.copy(sunDir).multiplyScalar(55).add(new THREE.Vector3(level.start.x, level.start.y, level.start.z));
    sunLight.target.position.set(level.start.x, level.start.y, level.start.z);
    scene.add(sunLight, sunLight.target);
    if (quality !== 'low') {
      sunLight.castShadow = true;
      const size = quality === 'high' ? 2048 : 1024;
      sunLight.shadow.mapSize.set(size, size);
      sunLight.shadow.camera.near = 1;
      sunLight.shadow.camera.far = 130;
      const ext = 26;
      sunLight.shadow.camera.left = -ext;
      sunLight.shadow.camera.right = ext;
      sunLight.shadow.camera.top = ext;
      sunLight.shadow.camera.bottom = -ext;
      sunLight.shadow.bias = -0.0005;
      sunLight.shadow.normalBias = 0.045;
    }

    const fillLights: THREE.PointLight[] = [];
    const maxFill = quality === 'low' ? 3 : quality === 'medium' ? 5 : 7;
    const nodeCount = level.nodeCenters.length;
    for (let i = 0; i < Math.min(maxFill, nodeCount); i++) {
      const ni = Math.round((i * (nodeCount - 1)) / Math.max(1, Math.min(maxFill, nodeCount) - 1));
      const n = level.nodeCenters[Math.min(nodeCount - 1, ni)];
      const pl = new THREE.PointLight(i % 2 === 0 ? theme.accent : theme.accent2, 9, 20, 2);
      pl.position.set(n.x, n.y + 5.2, n.z);
      scene.add(pl);
      fillLights.push(pl);
    }

    // ───────────── Abyss floor ─────────────
    const abyssMat = new THREE.ShaderMaterial({
      vertexShader: ABYSS_VERT,
      fragmentShader: ABYSS_FRAG,
      uniforms: {
        uTime: { value: 0 },
        uDeep: { value: new THREE.Color(theme.waterDeep) },
        uShallow: { value: new THREE.Color(theme.waterShallow) },
        uAccent: { value: accent.clone() },
        uSunColor: { value: new THREE.Color(theme.sunColor) },
        uSunDir: { value: sunDir.clone() },
        uFogColor: { value: new THREE.Color(theme.fogColor) },
        uMode: { value: theme.waterMode },
        uFogDensity: { value: theme.fogDensity },
      },
    });
    const abyss = new THREE.Mesh(new THREE.PlaneGeometry(800, 800, 1, 1), abyssMat);
    abyss.rotation.x = -Math.PI / 2;
    abyss.position.set(center.x, theme.waterY, center.z);
    abyss.frustumCulled = false;
    scene.add(abyss);

    // ───────────── Atmosphere particles ─────────────
    const pFactor = quality === 'low' ? 0.4 : quality === 'medium' ? 0.68 : 1;
    const pCount = Math.floor(theme.particleCount * pFactor);
    const pGeo = new THREE.BufferGeometry();
    const pPos = new Float32Array(pCount * 3);
    const pSeed = new Float32Array(pCount * 3);
    const prng = mulberry32(level.def.seed + 313);
    for (let i = 0; i < pCount; i++) {
      pPos[i * 3] = center.x + rand(prng, -95, 95);
      pPos[i * 3 + 1] = rand(prng, 0, 62);
      pPos[i * 3 + 2] = center.z + rand(prng, -95, 95);
      pSeed[i * 3] = prng();
      pSeed[i * 3 + 1] = prng();
      pSeed[i * 3 + 2] = prng();
    }
    pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
    pGeo.setAttribute('aSeed', new THREE.BufferAttribute(pSeed, 3));
    const particleMat = new THREE.ShaderMaterial({
      vertexShader: PARTICLE_VERT,
      fragmentShader: PARTICLE_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uArea: { value: new THREE.Vector3(190, 64, 190) },
        uSize: { value: theme.particleSize * (quality === 'low' ? 0.8 : 1) },
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
        uSpeed: { value: theme.particleSpeed },
        uMode: { value: theme.particleMode },
        uColor: { value: new THREE.Color(theme.particleColorA) },
        uColor2: { value: new THREE.Color(theme.particleColorB) },
      },
    });
    const particles = new THREE.Points(pGeo, particleMat);
    particles.frustumCulled = false;
    scene.add(particles);

    // ───────────── Shared materials ─────────────
    const deckMat = new THREE.MeshStandardMaterial({
      color: theme.platformColor,
      map: tex.panel,
      roughnessMap: tex.roughness,
      normalMap: tex.normal,
      normalScale: new THREE.Vector2(0.5, 0.5),
      metalness: theme.platformMetalness,
      roughness: 0.78,
      envMapIntensity: 1.25,
    });
    const bridgeMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(theme.platformColor).multiplyScalar(0.82),
      map: tex.panel,
      roughnessMap: tex.roughness,
      metalness: theme.platformMetalness * 0.95,
      roughness: 0.82,
      envMapIntensity: 1.15,
    });
    const darkMetal = new THREE.MeshStandardMaterial({ color: 0x121820, metalness: 0.86, roughness: 0.38, envMapIntensity: 1.0 });
    const midMetal = new THREE.MeshStandardMaterial({ color: new THREE.Color(theme.platformColor).multiplyScalar(1.45), metalness: 0.9, roughness: 0.28, envMapIntensity: 1.35 });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(theme.platformColor).multiplyScalar(1.6),
      metalness: 0.65,
      roughness: 0.07,
      clearcoat: 1,
      clearcoatRoughness: 0.06,
      transparent: true,
      opacity: 0.72,
      envMapIntensity: 2.1,
    });
    const mirrorMat = new THREE.MeshStandardMaterial({ color: 0xdfe8ff, metalness: 1, roughness: 0.025, envMapIntensity: 2.6 });
    const rockMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(theme.platformColor).multiplyScalar(0.55), metalness: 0.28, roughness: 0.86, flatShading: true });
    const trimMat = new THREE.MeshStandardMaterial({
      color: 0x060d13,
      emissive: accent,
      emissiveIntensity: 1.05,
      metalness: 0.5,
      roughness: 0.3,
    });
    const trimWarmMat = new THREE.MeshStandardMaterial({
      color: 0x0c0805,
      emissive: accent2,
      emissiveIntensity: 0.95,
      metalness: 0.5,
      roughness: 0.3,
    });
    const neonAMat = new THREE.MeshBasicMaterial({ color: accent.clone().multiplyScalar(0.78) });
    const neonBMat = new THREE.MeshBasicMaterial({ color: accent2.clone().multiplyScalar(0.78) });
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xd8d5e6, metalness: 0.55, roughness: 0.3, envMapIntensity: 1.2 });

    // ───────────── Hidden bridge hologram material ─────────────
    const hiddenMat = new THREE.ShaderMaterial({
      vertexShader: HOLO_VERT,
      fragmentShader: HOLO_FRAG,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.NormalBlending,
      uniforms: {
        uOrigin: { value: new THREE.Vector3(level.start.x, level.start.y, level.start.z) },
        uAge: { value: -100 },
        uSpeed: { value: 40 },
        uWindow: { value: level.def.revealWindow },
        uRange: { value: 32 },
        uColor: { value: accent.clone() },
        uColor2: { value: accent2.clone() },
        uTime: { value: 0 },
        uAlpha: { value: 1 },
      },
    });

    const platformMeshes: THREE.Mesh[] = [];
    const cameraColliders: THREE.Mesh[] = [];
    const hiddenMeshes: THREE.Mesh[] = [];
    const moving = new Map<number, MovingVisual>();
    const spinners: Spinner[] = [];
    const bobbers: BuiltWorld['bobbers'] = [];

    const addBox = (
      parent: THREE.Object3D,
      mat: THREE.Material | THREE.Material[],
      w: number,
      h: number,
      d: number,
      x: number,
      y: number,
      z: number,
      castShadow = false,
    ): THREE.Mesh => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(x, y, z);
      m.castShadow = castShadow;
      m.receiveShadow = true;
      parent.add(m);
      return m;
    };

    const addCylinder = (
      parent: THREE.Object3D,
      mat: THREE.Material,
      rt: number,
      rb: number,
      h: number,
      x: number,
      y: number,
      z: number,
      seg = 12,
      castShadow = false,
    ): THREE.Mesh => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
      m.position.set(x, y, z);
      m.castShadow = castShadow;
      m.receiveShadow = true;
      parent.add(m);
      return m;
    };

    // ───────────── Platform construction ─────────────
    const root = new THREE.Group();
    scene.add(root);

    const decoratePlatform = (group: THREE.Group, def: PlatformDef, nodeW: number, nodeD: number) => {
      const w = nodeW;
      const d = nodeD;
      const world = theme.id;
      const isStartOrEnd = def.kind === 'start' || def.kind === 'end';

      // Corner lights on every main island.
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const cg = new THREE.Group();
          cg.position.set(sx * (w / 2 - 0.38), 0, sz * (d / 2 - 0.38));
          addCylinder(cg, darkMetal, 0.11, 0.15, 0.55, 0, 0.275, 0, 8);
          addCylinder(cg, sx * sz > 0 ? neonAMat : neonBMat, 0.085, 0.085, 0.08, 0, 0.58, 0, 8);
          const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.035, 8), darkMetal);
          cap.position.y = 0.63;
          cg.add(cap);
          group.add(cg);
        }
      }

      if (world === 0) {
        // Glass towers and warm signal beacons: a silent financial district.
        const count = 2 + (rng() > 0.55 ? 1 : 0);
        for (let i = 0; i < count; i++) {
          const side = i % 2 === 0 ? 1 : -1;
          const towerW = rand(rng, 1.5, 2.7);
          const towerD = rand(rng, 1.4, 2.4);
          const towerH = rand(rng, 8, 19) * (isStartOrEnd ? 1.15 : 1);
          const lx = side * (w / 2 + rand(rng, 1.05, 2.2) + towerW / 2);
          const lz = rand(rng, -d * 0.42, d * 0.42);
          const baseY = -def.h - 4;
          const topY = towerH;
          const tower = addBox(group, glassMat, towerW, topY - baseY, towerD, lx, (baseY + topY) / 2, lz, true);
          tower.rotation.y = rand(rng, -0.15, 0.15);
          // Vertical glowing spine on the side facing the walkway.
          const faceX = lx - side * (towerW / 2 + 0.03);
          addBox(group, neonAMat, 0.06, topY - baseY - 2, 0.06, faceX, (baseY + topY) / 2, lz - towerD * 0.3, false);
          // Window strips.
          const floors = Math.floor(rand(rng, 4, 9));
          for (let f = 0; f < floors; f++) {
            const fy = rand(rng, 1.2, topY - 0.8);
            const strip = addBox(group, f % 4 === 0 ? trimWarmMat : trimMat, 0.045, 0.1, towerD * rand(rng, 0.35, 0.68), faceX - side * 0.01, fy, lz + rand(rng, -towerD * 0.15, towerD * 0.15), false);
            strip.material = f % 4 === 0 ? trimWarmMat : trimMat;
          }
          // Roof antenna.
          addCylinder(group, darkMetal, 0.03, 0.05, rand(rng, 1.2, 2.6), lx, topY + 0.9, lz, 6);
          addBox(group, neonAMat, 0.1, 0.1, 0.1, lx, topY + 2.15, lz, false);
        }
        // Sleek holographic frame at one side.
        if (rng() > 0.35) {
          const fx = (rng() > 0.5 ? 1 : -1) * (w / 2 + 0.25);
          const fz = -d * 0.25;
          addBox(group, darkMetal, 0.12, 3.4, 0.12, fx, 1.7, fz, true);
          addBox(group, darkMetal, 0.12, 0.12, 2.0, fx, 3.35, fz + 1.0, true);
          addBox(group, trimMat, 0.05, 2.8, 0.05, fx - Math.sign(fx) * 0.09, 1.7, fz, false);
          const panel = addBox(group, glassMat, 0.04, 1.7, 1.55, fx, 2.35, fz + 0.95, false);
          panel.rotation.y = Math.PI / 2;
          addBox(group, trimWarmMat, 0.05, 0.04, 1.5, fx, 1.52, fz + 0.95, false);
        }
        if (isStartOrEnd) {
          // Monumental entry arch.
          const az = def.kind === 'start' ? -d / 2 + 0.55 : d / 2 - 0.55;
          for (const sx of [-1, 1]) {
            addBox(group, darkMetal, 0.48, 4.6, 0.48, sx * (w * 0.32), 2.3, az, true);
            addBox(group, trimMat, 0.1, 3.6, 0.1, sx * (w * 0.32), 2.3, az + 0.28, false);
          }
          addBox(group, darkMetal, w * 0.64 + 0.48, 0.5, 0.6, 0, 4.75, az, true);
          addBox(group, trimWarmMat, w * 0.5, 0.08, 0.08, 0, 4.46, az + 0.3, false);
        }
      } else if (world === 1) {
        // Refineries: tanks, thick pipes, chimneys and warning lamps.
        for (const side of [-1, 1]) {
          const tankR = rand(rng, 0.95, 1.5);
          const tankH = rand(rng, 4.5, 7.5);
          const lx = side * (w / 2 + tankR + rand(rng, 0.35, 0.9));
          const lz = rand(rng, -d * 0.28, d * 0.28);
          const baseY = -def.h - tankH / 2 - 1.2;
          addCylinder(group, midMetal, tankR, tankR, tankH, lx, baseY + tankH / 2, lz, 16, true);
          addCylinder(group, darkMetal, tankR * 0.55, tankR * 0.62, 0.35, lx, baseY + tankH + 0.15, lz, 16);
          const band = new THREE.Mesh(new THREE.TorusGeometry(tankR + 0.02, 0.06, 6, 20), trimWarmMat);
          band.rotation.x = Math.PI / 2;
          band.position.set(lx, baseY + tankH - 0.5, lz);
          group.add(band);
          // High pipe run along the platform edge.
          const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, d * 0.95, 10), i2(world, side) ? midMetal : darkMetal);
          pipe.rotation.x = Math.PI / 2;
          pipe.position.set(side * (w / 2 + 0.24), 0.55, 0);
          pipe.castShadow = true;
          group.add(pipe);
          for (let k = -1; k <= 1; k++) {
            const clamp = new THREE.Mesh(new THREE.TorusGeometry(0.215, 0.035, 6, 14), trimWarmMat);
            clamp.rotation.x = 0;
            clamp.position.set(side * (w / 2 + 0.24), 0.55, k * d * 0.26);
            group.add(clamp);
          }
          // Chimney stack.
          if (rng() > 0.25) {
            const chH = rand(rng, 7, 12);
            const cx = side * (w / 2 + rand(rng, 1.0, 1.6));
            const cz = (rng() > 0.5 ? 1 : -1) * d * 0.36;
            addCylinder(group, darkMetal, 0.32, 0.58, chH, cx, chH / 2 - def.h - 0.8, cz, 12, true);
            addCylinder(group, trimWarmMat, 0.37, 0.37, 0.14, cx, chH - def.h - 0.9, cz, 12);
            addCylinder(group, trimMat, 0.2, 0.36, 0.12, cx, chH - def.h - 0.7, cz, 12);
          }
        }
        // Catwalk railings.
        for (const side of [-1, 1]) {
          const rx = side * (w / 2 + 0.1);
          for (let k = -2; k <= 2; k++) {
            addBox(group, darkMetal, 0.06, 0.95, 0.06, rx, 0.48, (k * d) / 5.4, false);
          }
          addBox(group, darkMetal, 0.06, 0.06, d * 0.85, rx, 0.96, 0, false);
          addBox(group, trimWarmMat, 0.035, 0.035, d * 0.7, rx - side * 0.04, 0.93, 0, false);
        }
        // Decorative gear on some islands.
        if (rng() > 0.35) {
          const side = rng() > 0.5 ? 1 : -1;
          const gear = new THREE.Group();
          gear.position.set(side * (w / 2 + 0.75), 1.75, d * 0.2);
          gear.rotation.y = Math.PI / 2;
          const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.18, 8, 18), midMetal);
          wheel.castShadow = true;
          gear.add(wheel);
          for (let k = 0; k < 8; k++) {
            const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, 0.32), midMetal);
            const a = (k / 8) * Math.PI * 2;
            tooth.position.set(Math.cos(a) * 1.15, Math.sin(a) * 1.15, 0);
            tooth.rotation.z = a + Math.PI / 2;
            gear.add(tooth);
          }
          const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.36, 12), darkMetal);
          hub.rotation.x = Math.PI / 2;
          gear.add(hub);
          const core = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.42, 12), trimWarmMat);
          core.rotation.x = Math.PI / 2;
          gear.add(core);
          group.add(gear);
          spinners.push({ obj: gear, sx: 0, sy: 0, sz: rand(rng, 0.35, 0.6) * (side > 0 ? 1 : -1) });
        }
      } else if (world === 2) {
        // Neon cavern: rock spires, crystals, mirror monoliths and glowing gates.
        for (const side of [-1, 1]) {
          const rockH = rand(rng, 4.5, 10);
          const rockR = rand(rng, 0.9, 1.8);
          const rx = side * (w / 2 + rockR * 0.55 + rand(rng, 0.3, 1.1));
          const rz = rand(rng, -d * 0.36, d * 0.36);
          const cone = new THREE.Mesh(new THREE.ConeGeometry(rockR, rockH, 6, 1), rockMat);
          cone.position.set(rx, -def.h - rockH * 0.25 + rockH * 0.5, rz);
          cone.rotation.y = rng() * Math.PI;
          cone.castShadow = true;
          cone.receiveShadow = true;
          group.add(cone);
          // Crystal cluster at platform edge.
          if (rng() > 0.3) {
            const cluster = new THREE.Group();
            cluster.position.set(side * (w / 2 - 0.55), 0.1, rz * 0.8);
            const cmat = rng() > 0.5 ? trimMat : trimWarmMat;
            for (let c = 0; c < 4; c++) {
              const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(rand(rng, 0.16, 0.3), 0), cmat);
              crystal.scale.y = rand(rng, 2.2, 3.8);
              crystal.position.set(rand(rng, -0.28, 0.28), rand(rng, 0.15, 0.45), rand(rng, -0.25, 0.25));
              crystal.rotation.z = rand(rng, -0.35, 0.35);
              crystal.rotation.x = rand(rng, -0.25, 0.25);
              cluster.add(crystal);
            }
            group.add(cluster);
          }
        }
        // Tall mirror slab.
        {
          const side = rng() > 0.5 ? 1 : -1;
          const mx = side * (w / 2 + 0.55);
          const mz = -d * 0.12;
          const mirror = addBox(group, mirrorMat, 0.14, rand(rng, 3.2, 4.6), rand(rng, 1.5, 2.2), mx, 2.05, mz, true);
          mirror.rotation.y = side * -0.35;
          addBox(group, trimMat, 0.2, 0.12, 2.0, mx, 0.28, mz, false);
          addBox(group, trimMat, 0.2, 0.12, 2.0, mx, 4.0, mz, false);
          const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: makeGlowTexture(theme.accentCss), color: accent, transparent: true, opacity: 0.42, blending: THREE.AdditiveBlending, depthWrite: false }));
          glow.position.set(mx - side * 0.3, 2.3, mz);
          glow.scale.set(4.2, 5.2, 1);
          group.add(glow);
        }
        // Neon frame arch.
        if (rng() > 0.28 || isStartOrEnd) {
          const az = rng() > 0.5 ? -d / 2 + 0.5 : d / 2 - 0.5;
          for (const sx of [-1, 1]) {
            addBox(group, darkMetal, 0.3, 4.4, 0.3, sx * (w * 0.36), 2.2, az, true);
            addBox(group, sx > 0 ? neonAMat : neonBMat, 0.075, 3.7, 0.075, sx * (w * 0.36), 2.2, az + (az > 0 ? -0.19 : 0.19), false);
          }
          addBox(group, darkMetal, w * 0.72 + 0.3, 0.3, 0.36, 0, 4.45, az, true);
          addBox(group, neonBMat, w * 0.6, 0.075, 0.075, 0, 4.45, az + (az > 0 ? -0.22 : 0.22), false);
          addBox(group, neonAMat, w * 0.22, 0.05, 0.05, 0, 4.62, az, false);
        }
      } else {
        // Final transmission: marble monoliths, gold seams, floating rings.
        for (const side of [-1, 1]) {
          const count = 1 + (rng() > 0.6 ? 1 : 0);
          for (let k = 0; k < count; k++) {
            const monW = rand(rng, 0.8, 1.35);
            const monD = rand(rng, 0.55, 0.95);
            const monH = rand(rng, 6, 13);
            const lx = side * (w / 2 + rand(rng, 0.85, 1.8));
            const lz = rand(rng, -d * 0.4, d * 0.4);
            addBox(group, k === 0 ? whiteMat : darkMetal, monW, monH, monD, lx, monH / 2 - def.h - 1.6, lz, true);
            addBox(group, k === 0 ? trimWarmMat : trimMat, 0.055, monH * 0.8, 0.055, lx - side * (monW / 2 + 0.02), monH / 2 - def.h - 1.0, lz, false);
            addBox(group, trimWarmMat, monW * 0.66, 0.09, 0.09, lx, monH - def.h - 2.0, lz + monD / 2 + 0.02, false);
          }
        }
        // Gold inlay lines on the deck.
        addBox(group, trimWarmMat, w * 0.72, 0.025, 0.045, 0, 0.018, 0, false);
        addBox(group, trimWarmMat, 0.045, 0.025, d * 0.55, 0, 0.018, 0, false);
        // Floating ring overhead.
        const ringR = Math.min(w, d) * rand(rng, 0.34, 0.44);
        const ring = new THREE.Mesh(new THREE.TorusGeometry(ringR, 0.055, 8, 44), rng() > 0.45 ? trimWarmMat : trimMat);
        ring.position.set(0, 5.6 + rand(rng, 0, 1.2), 0);
        ring.rotation.x = Math.PI / 2 + rand(rng, -0.25, 0.25);
        ring.rotation.y = rand(rng, -0.3, 0.3);
        group.add(ring);
        spinners.push({ obj: ring, sx: 0, sy: 0, sz: rand(rng, 0.12, 0.3) });
        const smallRing = new THREE.Mesh(new THREE.TorusGeometry(ringR * 0.62, 0.032, 6, 32), trimMat);
        smallRing.position.set(0, 6.2, 0);
        smallRing.rotation.x = Math.PI / 2 - 0.35;
        group.add(smallRing);
        spinners.push({ obj: smallRing, sx: 0, sy: 0, sz: -rand(rng, 0.2, 0.4) });
        // Floating crystal shards.
        for (let k = 0; k < 2; k++) {
          const shard = new THREE.Mesh(new THREE.OctahedronGeometry(rand(rng, 0.22, 0.42), 0), k === 0 ? trimWarmMat : trimMat);
          shard.scale.y = 2.4;
          const sx = (rng() > 0.5 ? 1 : -1) * (w / 2 + rand(rng, 0.6, 1.5));
          const sy = rand(rng, 1.2, 3.4);
          const sz = rand(rng, -d * 0.45, d * 0.45);
          shard.position.set(sx, sy, sz);
          group.add(shard);
          bobbers.push({ obj: shard, baseY: sy, amp: rand(rng, 0.2, 0.45), speed: rand(rng, 0.6, 1.1), phase: rng() * 6 });
        }
        // Grand spire behind the final gate.
        if (def.kind === 'end') {
          const spireH = 22;
          addCylinder(group, darkMetal, 0.25, 1.7, spireH, 0, spireH / 2 - def.h - 2.0, -d / 2 - 2.8, 6, true);
          addCylinder(group, trimWarmMat, 0.08, 0.36, spireH * 0.72, 0, spireH / 2 - def.h - 1.2, -d / 2 - 2.8, 6, false);
          for (let k = 0; k < 4; k++) {
            const halo = new THREE.Mesh(new THREE.TorusGeometry(1.4 - k * 0.25, 0.045, 6, 28), k % 2 === 0 ? trimWarmMat : trimMat);
            halo.position.set(0, spireH - def.h - 0.2 - k * 1.8, -d / 2 - 2.8);
            halo.rotation.x = Math.PI / 2;
            group.add(halo);
            spinners.push({ obj: halo, sx: 0, sy: 0, sz: 0.2 + k * 0.08 });
          }
        }
      }
    };

    const i2 = (_world: number, side: number) => side > 0;

    for (const def of level.platforms) {
      if (def.kind === 'hidden') {
        const geo = new THREE.BoxGeometry(def.w, def.h, def.d);
        const mesh = new THREE.Mesh(geo, hiddenMat);
        mesh.position.set(def.x, def.y - def.h / 2, def.z);
        mesh.rotation.y = def.yaw;
        mesh.renderOrder = 8;
        mesh.receiveShadow = false;
        mesh.castShadow = false;
        root.add(mesh);
        hiddenMeshes.push(mesh);
        continue;
      }

      if (def.kind === 'moving') {
        const group = new THREE.Group();
        group.position.set(def.x, def.y, def.z);
        group.rotation.y = def.yaw;
        const deck = addBox(group, bridgeMat, def.w, def.h, def.d, 0, -def.h / 2, 0, true);
        deck.castShadow = quality !== 'low';
        addBox(group, trimMat, def.w + 0.08, 0.075, 0.12, 0, 0.01, def.d / 2, false);
        addBox(group, trimMat, def.w + 0.08, 0.075, 0.12, 0, 0.01, -def.d / 2, false);
        addBox(group, trimWarmMat, 0.12, 0.075, def.d + 0.08, def.w / 2, 0.01, 0, false);
        addBox(group, trimWarmMat, 0.12, 0.075, def.d + 0.08, -def.w / 2, 0.01, 0, false);
        // Direction arrows on top.
        for (const z of [-0.7, 0.7]) {
          const arrow = addBox(group, trimWarmMat, 0.7, 0.025, 0.08, 0, 0.025, z, false);
          arrow.rotation.y = Math.PI / 4;
          const arrow2 = addBox(group, trimWarmMat, 0.7, 0.025, 0.08, 0, 0.025, z, false);
          arrow2.rotation.y = -Math.PI / 4;
        }
        addCylinder(group, darkMetal, 0.28, 0.34, 0.22, 0, -def.h - 0.1, 0, 10);
        addCylinder(group, trimMat, 0.2, 0.2, 0.06, 0, -def.h - 0.23, 0, 10);
        root.add(group);
        platformMeshes.push(deck);
        cameraColliders.push(deck);
        moving.set(def.id, { def, group, deck });
        continue;
      }

      // Visible static platforms.
      const group = new THREE.Group();
      group.position.set(def.x, def.y, def.z);
      group.rotation.y = def.yaw;
      const material = def.kind === 'bridge' ? bridgeMat : deckMat;
      const deck = addBox(group, material, def.w, def.h, def.d, 0, -def.h / 2, 0, true);
      deck.castShadow = quality !== 'low' && def.kind !== 'bridge';

      // Edge trims.
      const trimH = def.kind === 'bridge' ? 0.045 : 0.075;
      addBox(group, trimMat, def.w + 0.06, trimH, 0.11, 0, 0.02, def.d / 2, false);
      addBox(group, trimMat, def.w + 0.06, trimH, 0.11, 0, 0.02, -def.d / 2, false);
      addBox(group, trimWarmMat, 0.11, trimH, def.d + 0.06, def.w / 2, 0.02, 0, false);
      addBox(group, trimWarmMat, 0.11, trimH, def.d + 0.06, -def.w / 2, 0.02, 0, false);

      if (def.kind !== 'bridge') {
        // Core structure under the deck.
        addBox(group, darkMetal, def.w * 0.78, def.h * 0.9, def.d * 0.78, 0, -def.h - 0.4, 0, false);
        addCylinder(group, darkMetal, def.w * 0.2, def.w * 0.07, 9 + rand(rng, 0, 5), 0, -def.h - 5.2, 0, 8);
        addCylinder(group, trimMat, def.w * 0.22, def.w * 0.22, 0.05, 0, -def.h - 0.55, 0, 16);
        // Underside glow strips.
        addBox(group, trimMat, def.w * 0.62, 0.05, 0.09, 0, -def.h - 0.04, def.d * 0.3, false);
        addBox(group, trimWarmMat, def.w * 0.62, 0.05, 0.09, 0, -def.h - 0.04, -def.d * 0.3, false);
        decoratePlatform(group, def, def.w, def.d);
      } else {
        // Bridge support struts.
        for (const sx of [-1, 1]) {
          addBox(group, darkMetal, 0.12, 0.24, def.d * 0.8, sx * (def.w / 2 - 0.2), -def.h - 0.1, 0, false);
        }
      }
      root.add(group);
      platformMeshes.push(deck);
      if (def.kind !== 'bridge') cameraColliders.push(deck);
    }

    // ───────────── Floating Signal Shards ─────────────
    const shards: ShardVisual[] = [];
    level.shards.forEach((s, idx) => {
      const group = new THREE.Group();
      group.position.set(s.x, s.y, s.z);
      const isBonus = idx >= level.def.shards;
      const col = isBonus ? accent2 : accent;
      const colCss = isBonus ? theme.accent2Css : theme.accentCss;
      const coreMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: col,
        emissiveIntensity: 2.0,
        metalness: 0.3,
        roughness: 0.15,
      });
      const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.27, 0), coreMat);
      group.add(core);
      const shellMat = new THREE.MeshBasicMaterial({ color: col, wireframe: true, transparent: true, opacity: 0.75, toneMapped: false });
      const shell = new THREE.Mesh(new THREE.IcosahedronGeometry(0.48, 0), shellMat);
      group.add(shell);
      const spinner = new THREE.Group();
      spinner.rotation.x = Math.PI / 2;
      const ringMat = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.85, toneMapped: false });
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.66, 0.022, 6, 30), ringMat);
      spinner.add(ring);
      const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.014, 6, 26), ringMat);
      ring2.rotation.y = Math.PI / 2.5;
      spinner.add(ring2);
      group.add(spinner);
      const glow = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: makeGlowTexture(colCss), color: col, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false }),
      );
      glow.scale.set(2.2, 2.2, 1);
      group.add(glow);
      root.add(group);
      const sv: ShardVisual = {
        def: s,
        group,
        core,
        shell,
        spinner,
        glow,
        baseY: s.y,
        phase: idx * 1.37,
        collected: false,
        hidden: s.hidden,
        reveal: s.hidden ? 0 : 1,
      };
      group.visible = !s.hidden;
      shards.push(sv);
    });

    // ───────────── Beacons (Signal Resonators) ─────────────
    const beacons: BeaconVisual[] = [];
    level.beacons.forEach((b) => {
      const group = new THREE.Group();
      group.position.set(b.x, b.y, b.z);
      group.rotation.y = b.yaw;
      // Pedestal and prongs.
      addCylinder(group, darkMetal, 0.62, 0.82, 0.38, 0, 0.19, 0, 16, true);
      addCylinder(group, midMetal, 0.42, 0.52, 0.24, 0, 0.5, 0, 16, true);
      const baseRing = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.045, 8, 28), trimMat);
      baseRing.rotation.x = Math.PI / 2;
      baseRing.position.y = 0.4;
      group.add(baseRing);
      for (const sx of [-1, 1]) {
        const prong = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.11, 1.65, 8), darkMetal);
        prong.position.set(sx * 0.46, 1.28, 0);
        prong.rotation.z = sx * 0.16;
        prong.castShadow = true;
        group.add(prong);
        const tip = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.2, 0.08), trimWarmMat);
        tip.position.set(sx * 0.59, 2.12, 0);
        group.add(tip);
      }
      const crystalMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: accent,
        emissiveIntensity: 0.9,
        metalness: 0.4,
        roughness: 0.12,
      });
      const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.4, 0), crystalMat);
      crystal.scale.y = 1.55;
      crystal.position.y = 2.25;
      crystal.castShadow = true;
      group.add(crystal);
      const ringMat = new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: 0.6, toneMapped: false });
      const ringA = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.026, 6, 32), ringMat);
      ringA.position.y = 2.25;
      ringA.rotation.x = Math.PI / 2;
      group.add(ringA);
      const ringB = new THREE.Mesh(new THREE.TorusGeometry(0.84, 0.017, 6, 32), ringMat);
      ringB.position.y = 2.25;
      ringB.rotation.x = Math.PI / 2.6;
      group.add(ringB);
      const beamMat = new THREE.MeshBasicMaterial({
        color: accent,
        transparent: true,
        opacity: 0.3,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.55, 46, 12, 1, true), beamMat);
      beam.position.y = 2.2 + 23;
      beam.visible = false;
      group.add(beam);
      const glow = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: makeGlowTexture(theme.accentCss), color: accent, transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, depthWrite: false }),
      );
      glow.position.y = 2.25;
      glow.scale.set(2.8, 2.8, 1);
      group.add(glow);
      const light = new THREE.PointLight(accent, 0, 11, 2);
      light.position.set(0, 2.3, 0);
      group.add(light);
      const label = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: makeNumberTexture(b.order, theme.accentCss), transparent: true, depthWrite: false, depthTest: false, toneMapped: false }),
      );
      label.position.set(0, 3.6, 0);
      label.scale.set(1.3, 1.3, 1);
      label.renderOrder = 30;
      group.add(label);
      group.visible = false;
      root.add(group);
      beacons.push({
        def: b,
        group,
        crystal,
        crystalMat,
        ringA,
        ringB,
        beam,
        beamMat,
        light,
        label,
        active: false,
        hidden: true,
        reveal: 0,
      });
    });

    // ───────────── Hazards ─────────────
    const hazards: HazardVisual[] = [];
    level.hazards.forEach((hz) => {
      const group = new THREE.Group();
      group.position.set(hz.x, hz.y, hz.z);
      // Vent grating.
      addCylinder(group, darkMetal, hz.radius * 0.62, hz.radius * 0.72, 0.14, 0, 0.07, 0, 18);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(hz.radius * 0.72, 0.055, 6, 26), trimWarmMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.15;
      group.add(ring);
      for (let k = -2; k <= 2; k++) {
        addBox(group, darkMetal, hz.radius * 1.05, 0.04, 0.07, 0, 0.16, k * hz.radius * 0.2, false);
      }
      const jetMat = new THREE.MeshBasicMaterial({
        color: theme.id === 1 ? 0xff9b45 : theme.id === 2 ? 0xff5fe0 : theme.id === 3 ? 0xc29bff : 0xffc36b,
        transparent: true,
        opacity: 0.0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
      });
      const jet = new THREE.Mesh(new THREE.ConeGeometry(hz.radius * 0.68, 5.0, 14, 1, true), jetMat);
      jet.position.y = 2.65;
      jet.visible = false;
      group.add(jet);
      const glow = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: makeGlowTexture(theme.id === 1 ? '#ff9b45' : theme.id === 2 ? '#ff5fe0' : theme.id === 3 ? '#b78aff' : '#ffc36b'), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }),
      );
      glow.position.y = 0.5;
      glow.scale.set(hz.radius * 4.2, 2.4, 1);
      group.add(glow);
      const light = new THREE.PointLight(jetMat.color, 0, 9, 2);
      light.position.y = 1.4;
      group.add(light);
      root.add(group);
      hazards.push({ def: hz, group, jet, jetMat, glow, light });
    });

    // ───────────── Exit Gate ─────────────
    const gateGroup = new THREE.Group();
    gateGroup.position.set(level.gate.x, level.gate.y + 2.55, level.gate.z);
    gateGroup.rotation.y = level.gate.yaw;
    const gateRingMat = new THREE.MeshStandardMaterial({
      color: 0x0e141c,
      metalness: 0.9,
      roughness: 0.22,
      emissive: accent,
      emissiveIntensity: 0.35,
      envMapIntensity: 1.4,
    });
    const gateOuter = new THREE.Mesh(new THREE.TorusGeometry(2.55, 0.24, 12, 56), gateRingMat);
    gateOuter.castShadow = quality !== 'low';
    gateGroup.add(gateOuter);
    const innerRingMat = new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: 0.35, toneMapped: false });
    const gateInner = new THREE.Mesh(new THREE.TorusGeometry(2.22, 0.055, 8, 48), innerRingMat);
    gateGroup.add(gateInner);
    const gateInner2 = new THREE.Mesh(new THREE.TorusGeometry(1.95, 0.025, 6, 48), innerRingMat);
    gateGroup.add(gateInner2);
    // Side pylons.
    for (const sx of [-1, 1]) {
      addBox(gateGroup, darkMetal, 0.55, 5.6, 0.7, sx * 3.0, -0.15, 0, true);
      addBox(gateGroup, trimWarmMat, 0.08, 4.2, 0.08, sx * 3.0, -0.1, 0.38, false);
      addBox(gateGroup, trimMat, 0.08, 4.2, 0.08, sx * 3.0, -0.1, -0.38, false);
    }
    addBox(gateGroup, darkMetal, 6.6, 0.55, 0.8, 0, 2.75, 0, true);
    addBox(gateGroup, trimWarmMat, 4.2, 0.07, 0.08, 0, 2.75, 0.43, false);
    const discMat = new THREE.ShaderMaterial({
      vertexShader: GATE_VERT,
      fragmentShader: GATE_FRAG,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.NormalBlending,
      uniforms: {
        uTime: { value: 0 },
        uOpen: { value: 0 },
        uColorA: { value: accent.clone() },
        uColorB: { value: accent2.clone() },
      },
    });
    const disc = new THREE.Mesh(new THREE.CircleGeometry(2.2, 48), discMat);
    disc.renderOrder = 4;
    gateGroup.add(disc);
    const beamMat = new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 2.1, 40, 20, 1, true), beamMat);
    beam.position.y = 21;
    gateGroup.add(beam);
    const gateLight = new THREE.PointLight(accent, 2, 16, 2);
    gateLight.position.set(0, 0.5, 1.2);
    gateGroup.add(gateLight);
    const labelOpen = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: makeTextTexture('دروازه‌ی خروج', theme.accentCss, 512, 128, 62, 800), transparent: true, depthWrite: false, depthTest: false, toneMapped: false }),
    );
    labelOpen.position.set(0, 3.75, 0);
    labelOpen.scale.set(4.4, 1.1, 1);
    labelOpen.visible = false;
    labelOpen.renderOrder = 20;
    gateGroup.add(labelOpen);
    const labelLocked = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: makeTextTexture('دروازه قفل است', theme.accent2Css, 512, 128, 54, 700), transparent: true, opacity: 0.9, depthWrite: false, depthTest: false, toneMapped: false }),
    );
    labelLocked.position.set(0, 3.75, 0);
    labelLocked.scale.set(4.6, 1.15, 1);
    labelLocked.renderOrder = 20;
    gateGroup.add(labelLocked);
    root.add(gateGroup);
    const gate: GateVisual = {
      group: gateGroup,
      discMat,
      ringMat: gateRingMat,
      innerRingMat,
      beam,
      beamMat,
      light: gateLight,
      labelOpen,
      labelLocked,
    };

    // ───────────── Distant megastructures ─────────────
    buildBackground(scene, theme, level, quality, rng, accent, accent2);

    return {
      scene,
      theme,
      level,
      platformMeshes,
      cameraColliders,
      hiddenMat,
      hiddenMeshes,
      shards,
      beacons,
      hazards,
      gate,
      moving,
      spinners,
      bobbers,
      skyMat,
      abyssMat,
      particleMat,
      particles,
      sunLight,
      hemi,
      fillLights,
      quality,
    };
  }
}

function buildBackground(
  scene: THREE.Scene,
  theme: Theme,
  level: GeneratedLevel,
  quality: Quality,
  rng: Rng,
  accent: THREE.Color,
  accent2: THREE.Color,
) {
  const count = quality === 'low' ? 38 : quality === 'medium' ? 58 : 86;
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const mat = new THREE.MeshStandardMaterial({ color: new THREE.Color(theme.skyTop).multiplyScalar(1.9), metalness: 0.5, roughness: 0.72, envMapIntensity: 0.55 });
  const towers = new THREE.InstancedMesh(geo, mat, count);
  const strips = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ color: 0xb8b8b8 }), count * 2);
  const dummy = new THREE.Object3D();
  const colors = [accent, accent2, new THREE.Color(theme.sunColor)];
  const baseR = level.radius + 10;

  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + rand(rng, -0.05, 0.05);
    const r = baseR + Math.pow(rng(), 0.75) * (quality === 'low' ? 80 : 125);
    const x = level.center.x + Math.cos(a) * r;
    const z = level.center.z + Math.sin(a) * r;
    const isMega = rng() < 0.16;
    const w = isMega ? rand(rng, 11, 22) : rand(rng, 4.5, 12);
    const d = isMega ? rand(rng, 11, 20) : rand(rng, 4.5, 11);
    const h = isMega ? rand(rng, 65, 125) : rand(rng, 22, 72);
    const baseY = theme.id === 2 ? -34 : -32;
    dummy.position.set(x, baseY + h / 2, z);
    dummy.rotation.set(0, rand(rng, -0.5, 0.5), 0);
    dummy.scale.set(w, h, d);
    dummy.updateMatrix();
    towers.setMatrixAt(i, dummy.matrix);

    // Thin lit strips on the face of each tower toward the play space.
    const toward = Math.atan2(level.center.z - z, level.center.x - x);
    for (let k = 0; k < 2; k++) {
      const off = (k === 0 ? -0.26 : 0.3) * w;
      const sx = x + Math.cos(toward + Math.PI / 2) * off + Math.cos(toward) * (d / 2 + 0.1);
      const sz = z + Math.sin(toward + Math.PI / 2) * off + Math.sin(toward) * (d / 2 + 0.1);
      const sh = h * rand(rng, 0.22, 0.55);
      dummy.position.set(sx, baseY + h * rand(rng, 0.5, 0.85), sz);
      dummy.rotation.set(0, -toward, 0);
      dummy.scale.set(0.28, sh, rand(rng, 0.6, 1.6));
      dummy.updateMatrix();
      strips.setMatrixAt(i * 2 + k, dummy.matrix);
      strips.setColorAt(i * 2 + k, colors[Math.floor(rng() * colors.length)]);
    }
  }
  towers.instanceMatrix.needsUpdate = true;
  strips.instanceMatrix.needsUpdate = true;
  if (strips.instanceColor) strips.instanceColor.needsUpdate = true;
  towers.frustumCulled = false;
  strips.frustumCulled = false;
  scene.add(towers, strips);

  // World-specific landmark silhouettes.
  if (theme.id === 0) {
    // A colossal arcology spire on the horizon.
    const spireMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(theme.skyTop).multiplyScalar(2.4), metalness: 0.6, roughness: 0.5 });
    const spire = new THREE.Group();
    const px = level.center.x - baseR * 0.35;
    const pz = level.center.z - baseR * 0.9;
    for (let i = 0; i < 5; i++) {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(14 - i * 2.5, 16 - i * 2.2, 26, 8), spireMat);
      m.position.set(px, -25 + i * 22, pz);
      spire.add(m);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(15 - i * 2.4, 0.22, 6, 32), new THREE.MeshBasicMaterial({ color: i % 2 ? theme.accent : theme.sunColor, toneMapped: false }));
      ring.rotation.x = Math.PI / 2;
      ring.position.set(px, -12 + i * 22, pz);
      spire.add(ring);
    }
    const tip = new THREE.Mesh(new THREE.ConeGeometry(4, 26, 8), spireMat);
    tip.position.set(px, 108, pz);
    spire.add(tip);
    scene.add(spire);
  } else if (theme.id === 2) {
    // A giant broken neon halo hanging in the cavern.
    const haloMat = new THREE.MeshBasicMaterial({ color: theme.accent, toneMapped: false, transparent: true, opacity: 0.8 });
    const halo = new THREE.Mesh(new THREE.TorusGeometry(36, 0.5, 8, 90, Math.PI * 1.35), haloMat);
    halo.position.set(level.center.x, 42, level.center.z - 25);
    halo.rotation.set(Math.PI / 2 - 0.25, 0.25, 0.2);
    scene.add(halo);
    const halo2 = new THREE.Mesh(new THREE.TorusGeometry(24, 0.22, 6, 70, Math.PI * 1.15), new THREE.MeshBasicMaterial({ color: theme.accent2, toneMapped: false, transparent: true, opacity: 0.7 }));
    halo2.position.set(level.center.x, 48, level.center.z - 25);
    halo2.rotation.set(Math.PI / 2 + 0.3, -0.3, 0.6);
    scene.add(halo2);
  } else if (theme.id === 3) {
    // Orbital arc rising past the station.
    const arcMat = new THREE.MeshBasicMaterial({ color: theme.accent, transparent: true, opacity: 0.6, toneMapped: false });
    const arc = new THREE.Mesh(new THREE.TorusGeometry(58, 0.45, 8, 110, Math.PI * 0.95), arcMat);
    arc.position.set(level.center.x + 10, 20, level.center.z - 40);
    arc.rotation.set(1.12, 0.35, 0.4);
    scene.add(arc);
    const arc2 = new THREE.Mesh(new THREE.TorusGeometry(46, 0.22, 6, 90, Math.PI * 0.8), new THREE.MeshBasicMaterial({ color: theme.accent2, transparent: true, opacity: 0.55, toneMapped: false }));
    arc2.position.set(level.center.x + 10, 20, level.center.z - 40);
    arc2.rotation.set(1.3, 0.1, 0.2);
    scene.add(arc2);
  } else if (theme.id === 1) {
    // Enormous furnace stack with glowing throat.
    const stackMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(theme.skyTop).multiplyScalar(2.6), metalness: 0.55, roughness: 0.55 });
    const px = level.center.x + baseR * 0.65;
    const pz = level.center.z - baseR * 0.75;
    const stack = new THREE.Mesh(new THREE.CylinderGeometry(7, 11, 105, 12), stackMat);
    stack.position.set(px, 20, pz);
    scene.add(stack);
    for (let i = 0; i < 3; i++) {
      const band = new THREE.Mesh(new THREE.TorusGeometry(8.6 - i * 1.2, 0.24, 6, 28), new THREE.MeshBasicMaterial({ color: theme.accent, toneMapped: false }));
      band.rotation.x = Math.PI / 2;
      band.position.set(px, 20 + i * 20, pz);
      scene.add(band);
    }
    const throat = new THREE.Mesh(new THREE.CircleGeometry(7, 24), new THREE.MeshBasicMaterial({ color: theme.accent2, toneMapped: false }));
    throat.position.set(px, 73.2, pz);
    throat.rotation.x = -Math.PI / 2;
    scene.add(throat);
  }
}

export function disposeWorld(built: BuiltWorld | null) {
  if (!built) return;
  built.scene.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) mesh.geometry.dispose();
    const mat = mesh.material as THREE.Material | THREE.Material[] | undefined;
    if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
    else if (mat) mat.dispose();
  });
  built.scene.clear();
  built.shards.length = 0;
  built.beacons.length = 0;
  built.hazards.length = 0;
  built.moving.clear();
}
