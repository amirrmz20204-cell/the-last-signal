import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { FXAAPass } from 'three/addons/postprocessing/FXAAPass.js';
import RAPIER, {
  type World as RapierWorld,
  type RigidBody,
  type Collider,
  type KinematicCharacterController,
} from '@dimforge/rapier3d-compat';
import { useGame } from '../../store/gameStore';
import { getLevel, LEVELS } from '../levels';
import type { LevelDef, Quality, Settings } from '../types';
import { fa } from '../../utils/format';
import { audio } from './AudioEngine';
import { Input } from './Input';
import { PlayerAvatar } from './PlayerAvatar';
import { WorldBuilder, disposeWorld, type BuiltWorld, type GateVisual, type ShardVisual, type BeaconVisual, type HazardVisual } from './WorldBuilder';
import { generateLevel, movingState, type GeneratedLevel, type PlatformDef, type MovingMotion } from './LevelGenerator';
import { THEMES, type Theme } from './themes';
import { GRADE_SHADER, WAVE_RING_FRAG, WAVE_RING_VERT, WAVE_SHELL_FRAG, WAVE_SHELL_VERT } from './Shaders';
import { mulberry32 } from './Procedural';

let rapierPromise: Promise<void> | null = null;
function ensureRapier(): Promise<void> {
  if (!rapierPromise) rapierPromise = RAPIER.init();
  return rapierPromise;
}

const FEET_OFFSET = 0.93;
const GRAVITY = 26;
const JUMP_V = 10.4;
const WALK_SPEED = 6.8;
const SPRINT_MULT = 1.17;
const PULSE_COST = 22;
const PULSE_SPEED = 40;
const PULSE_COOLDOWN = 0.65;
const CAM_DIST = 5.9;
const GATE_RANGE = 4.8;
const BEACON_RANGE = 3.3;
const SHARD_RANGE = 1.55;

type Mode = 'boot' | 'attract' | 'playing' | 'victory' | 'gameover';

interface MovingRuntime {
  def: PlatformDef;
  body: RigidBody;
  cx: number;
  cy: number;
  cz: number;
}

interface WaveObjects {
  ring: THREE.Mesh;
  ringMat: THREE.ShaderMaterial;
  shell: THREE.Mesh;
  shellMat: THREE.ShaderMaterial;
}

/**
 * THE LAST SIGNAL — game runtime.
 * Owns the WebGL renderer, post-processing, Rapier physics, gameplay loop and visual effects.
 */
export class Game {
  private canvas: HTMLCanvasElement | null = null;
  private renderer!: THREE.WebGLRenderer;
  private camera!: THREE.PerspectiveCamera;
  private composer!: EffectComposer;
  private renderPass!: RenderPass;
  private bloomPass!: UnrealBloomPass;
  private gradePass!: ShaderPass;
  private fxaaPass!: FXAAPass;
  private outputPass!: OutputPass;
  private raf = 0;
  private lastNow = 0;
  private initialized = false;
  private destroyed = false;

  readonly input = new Input();

  private quality: Quality = 'high';
  private settings: Settings | null = null;
  private mode: Mode = 'boot';
  private paused = false;
  private time = 0;
  private mechTime = 0;
  private playTime = 0;
  private attractT = 0;
  private celebrateT = 0;
  private hudTimer = 0;
  private forceHud = false;
  private camSnap = true;
  private runToken = 0;

  private built: BuiltWorld | null = null;
  private scene: THREE.Scene | null = null;
  private avatar: PlayerAvatar | null = null;
  private theme: Theme = THEMES[0];
  private level: GeneratedLevel | null = null;
  private wave: WaveObjects | null = null;

  // Physics.
  private world: RapierWorld | null = null;
  private controller: KinematicCharacterController | null = null;
  private playerBody: RigidBody | null = null;
  private playerCollider: Collider | null = null;
  private platformDefs: PlatformDef[] = [];
  private movingRuntimes: MovingRuntime[] = [];
  private frameCarry = new THREE.Vector3();

  // Player state.
  private center = new THREE.Vector3();
  private velX = 0;
  private velY = 0;
  private velZ = 0;
  private grounded = true;
  private coyote = 0;
  private camYaw = 0;
  private camPitch = 0.26;
  private playerRot = 0;
  private lastSafe = new THREE.Vector3();
  private stepAccum = 0;
  private invuln = 0;
  private shake = 0;
  private damageFlash = 0;

  // Gameplay state.
  private energy = 100;
  private maxEnergy = 100;
  private charges = 3;
  private maxCharges = 3;
  private rechargeRate = 19;
  private pulseRadius = 32;
  private revealWindow = 14;
  private pulseAge = -1;
  private pulseCooldown = 0;
  private pulseGlow = 0;
  private pulseOrigin = new THREE.Vector3();
  private pulseTravel = 0.8;
  private collectedShards = 0;
  private shardsNeeded = 3;
  private beaconsActivated = 0;
  private beaconsNeeded = 2;
  private nextBeacon = 1;
  private gateOpen = false;
  private gateBlend = 0;
  private noDamage = true;
  private healMessageShown = false;

  private prompt = '';
  private promptKey = 'E';
  private interactionAction: (() => void) | null = null;
  private beaconFlash: number[] = [0, 0, 0, 0, 0, 0];

  // Camera helpers.
  private camTarget = new THREE.Vector3();
  private camSnapNext = true;
  private raycaster = new THREE.Raycaster();
  private attractTarget = new THREE.Vector3();
  private attractInit = false;
  private _v1 = new THREE.Vector3();
  private _v2 = new THREE.Vector3();
  private _v3 = new THREE.Vector3();
  private _q = new THREE.Quaternion();

  // ───────────────────────── Lifecycle ─────────────────────────

  async init(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: false,
      alpha: false,
      powerPreference: 'high-performance',
      stencil: false,
      depth: true,
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.info.autoReset = true;
    this.renderer = renderer;

    this.camera = new THREE.PerspectiveCamera(56, window.innerWidth / window.innerHeight, 0.1, 900);
    this.camera.position.set(0, 6, 12);

    // Post-processing chain: render → bloom → cinema grade → FXAA → tone mapping / sRGB output.
    this.composer = new EffectComposer(renderer);
    this.renderPass = new RenderPass(new THREE.Scene(), this.camera);
    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.4, 0.52, 0.9);
    this.gradePass = new ShaderPass(GRADE_SHADER);
    const gu = this.gradePass.material.uniforms;
    gu.uResolution.value = new THREE.Vector2(1, 1);
    gu.uShadowTint.value = new THREE.Vector3(0.92, 1.0, 1.08);
    gu.uHighlightTint.value = new THREE.Vector3(1.05, 1.0, 0.94);
    gu.uWaveCenter.value = new THREE.Vector2(0.5, 0.47);
    this.fxaaPass = new FXAAPass();
    this.outputPass = new OutputPass();
    this.composer.addPass(this.renderPass);
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(this.gradePass);
    this.composer.addPass(this.fxaaPass);
    this.composer.addPass(this.outputPass);

    this.settings = useGame.getState().settings;
    this.quality = this.settings.quality;
    this.renderer.shadowMap.enabled = this.quality !== 'low';
    this.bloomPass.enabled = this.quality !== 'low';
    this.fxaaPass.enabled = this.quality !== 'low';

    this.input.attach(canvas);
    this.input.onEscape = () => this.pauseFromUser();
    this.input.onLockLost = () => {
      if (this.mode === 'playing' && !this.paused) useGame.getState().pause();
    };
    this.input.onAnyGesture = () => {
      void audio.unlock();
    };
    window.addEventListener('resize', this.onResize);
    window.addEventListener('orientationchange', this.onResize);
    document.addEventListener('visibilitychange', this.onVisibility);
    this.applyQuality(false);
    this.resize();

    // Warm up Rapier while the menu is showing.
    void ensureRapier();

    this.initialized = true;
    this.lastNow = performance.now();
    this.raf = requestAnimationFrame(this.frame);
  }

  destroy() {
    this.destroyed = true;
    cancelAnimationFrame(this.raf);
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('orientationchange', this.onResize);
    document.removeEventListener('visibilitychange', this.onVisibility);
    this.input.detach();
    this.runToken++;
    this.stopPhysics();
    disposeWorld(this.built);
    this.built = null;
    this.scene = null;
    if (this.renderer) this.renderer.dispose();
    this.initialized = false;
  }

  get ready() {
    return this.initialized;
  }

  get currentMode() {
    return this.mode;
  }

  private onResize = () => this.resize();
  private onVisibility = () => {
    if (!document.hidden) this.lastNow = performance.now();
  };

  private applyQuality(configureRenderer = true) {
    const q = this.quality;
    const pr = q === 'high' ? Math.min(window.devicePixelRatio || 1, 2) : q === 'medium' ? Math.min(window.devicePixelRatio || 1, 1.35) : Math.min(window.devicePixelRatio || 1, 0.85);
    this.renderer.setPixelRatio(pr);
    this.composer.setPixelRatio(pr);
    this.bloomPass.enabled = q !== 'low';
    this.fxaaPass.enabled = q !== 'low';
    if (configureRenderer) this.renderer.shadowMap.enabled = q !== 'low';
    this.resize();
  }

  private resize() {
    if (!this.renderer) return;
    const w = Math.max(320, window.innerWidth);
    const h = Math.max(240, window.innerHeight);
    const pr = this.renderer.getPixelRatio();
    this.renderer.setSize(w, h, false);
    this.composer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    const gu = this.gradePass.material.uniforms;
    (gu.uResolution.value as THREE.Vector2).set(w * pr, h * pr);
    const fu = this.fxaaPass.material.uniforms;
    if (fu.resolution) (fu.resolution.value as THREE.Vector2).set(1 / (w * pr), 1 / (h * pr));
  }

  // ───────────────────────── Settings ─────────────────────────

  applySettings(settings: Settings) {
    const prevQuality = this.quality;
    this.settings = settings;
    audio.setVolumes({ master: settings.master, music: settings.music, sfx: settings.sfx });
    if (settings.quality !== prevQuality) {
      this.quality = settings.quality;
      this.applyQuality(true);
      if (this.mode === 'attract') {
        void this.enterAttract();
      } else if (this.built) {
        const shadows = settings.quality !== 'low';
        this.built.sunLight.castShadow = shadows;
        this.built.scene.traverse((obj) => {
          const mesh = obj as THREE.Mesh;
          if (!mesh.isMesh) return;
          const mat = mesh.material as THREE.Material | THREE.Material[];
          const transparent = Array.isArray(mat) ? mat.some((m) => m.transparent) : mat.transparent;
          mesh.castShadow = shadows && !transparent;
          if (Array.isArray(mat)) mat.forEach((m) => (m.needsUpdate = true));
          else mat.needsUpdate = true;
        });
      }
    }
  }

  requestPointerLock() {
    this.input.requestPointerLock();
  }

  setPaused(paused: boolean) {
    if (this.mode !== 'playing') return;
    this.paused = paused;
    this.input.setEnabled(!paused);
    audio.setPaused(paused);
    if (paused) {
      this.input.exitPointerLock();
      this.velX = 0;
      this.velZ = 0;
    } else {
      this.lastNow = performance.now();
      this.input.requestPointerLock();
    }
  }

  private pauseFromUser() {
    if (this.mode !== 'playing') return;
    this.input.exitPointerLock();
    useGame.getState().pause();
  }

  // ───────────────────────── Menu / attract mode ─────────────────────────

  async enterAttract() {
    if (!this.initialized || this.destroyed) return;
    const token = ++this.runToken;
    this.teardownScene();
    this.mode = 'boot';
    this.paused = false;
    this.input.setEnabled(false);
    audio.setPaused(false);

    const gen = generateLevel(LEVELS[0]);
    const theme = THEMES[gen.def.world];
    const built = WorldBuilder.build(this.renderer, gen, this.quality);
    this.built = built;
    this.scene = built.scene;
    this.theme = theme;
    this.level = gen;

    this.avatar = new PlayerAvatar(theme.accent, theme.accent2);
    this.avatar.group.position.set(gen.start.x, gen.start.y, gen.start.z);
    this.avatar.group.rotation.y = Math.atan2(gen.startDir.x, gen.startDir.z);
    built.scene.add(this.avatar.group);

    this.createWave(built.scene, theme);
    this.configurePost(theme);

    // Attract mode shows the hidden layer of the world fully revealed.
    const hu = built.hiddenMat.uniforms;
    hu.uOrigin.value.set(gen.start.x, gen.start.y, gen.start.z);
    hu.uAge.value = 100;
    hu.uWindow.value = 600;
    hu.uRange.value = 999;
    built.shards.forEach((s) => {
      s.hidden = false;
      s.reveal = 1;
      s.group.visible = true;
    });
    built.beacons.forEach((b) => {
      b.hidden = false;
      b.reveal = 1;
      b.group.visible = true;
      b.label.visible = false;
    });
    this.gateOpen = true;
    this.gateBlend = 1;
    this.prompt = '';
    this.pulseAge = -1;
    built.gate.labelOpen.visible = true;
    built.gate.labelLocked.visible = false;
    if (this.wave) {
      this.wave.ring.visible = false;
      this.wave.shell.visible = false;
    }

    this.camera.fov = 50;
    this.camera.updateProjectionMatrix();
    this.attractT = 0;
    this.attractInit = false;
    this.mode = 'attract';
    audio.startMusic('menu');
    if (token === this.runToken) useGame.getState().setLoading(false);
  }

  private configurePost(theme: Theme) {
    this.renderer.toneMappingExposure = theme.exposure * 0.94;
    this.bloomPass.strength = theme.id === 1 ? 0.46 : theme.id === 2 ? 0.48 : 0.4;
    this.bloomPass.radius = 0.52;
    this.bloomPass.threshold = 0.9;
    const gu = this.gradePass.material.uniforms;
    (gu.uShadowTint.value as THREE.Vector3).set(...theme.gradeShadow);
    (gu.uHighlightTint.value as THREE.Vector3).set(...theme.gradeHighlight);
    gu.uSaturation.value = theme.saturation;
    gu.uContrast.value = 1.06;
    gu.uVignette.value = 0.5;
    gu.uGrain.value = 0.026;
    gu.uAberration.value = 0.0014;
    gu.uDamage.value = 0;
    gu.uWaveTime.value = -1;
  }

  private createWave(scene: THREE.Scene, theme: Theme) {
    const ringMat = new THREE.ShaderMaterial({
      vertexShader: WAVE_RING_VERT,
      fragmentShader: WAVE_RING_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: {
        uFront: { value: 0 },
        uStrength: { value: 1 },
        uTime: { value: 0 },
        uColor: { value: new THREE.Color(theme.accent) },
        uColor2: { value: new THREE.Color(theme.accent2) },
      },
    });
    const ring = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.renderOrder = 12;
    ring.frustumCulled = false;
    ring.visible = false;
    scene.add(ring);

    const shellMat = new THREE.ShaderMaterial({
      vertexShader: WAVE_SHELL_VERT,
      fragmentShader: WAVE_SHELL_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: {
        uColor: { value: new THREE.Color(theme.accent) },
        uColor2: { value: new THREE.Color(theme.accent2) },
        uTime: { value: 0 },
        uFade: { value: 1 },
      },
    });
    const shell = new THREE.Mesh(new THREE.SphereGeometry(1, 36, 24), shellMat);
    shell.renderOrder = 11;
    shell.frustumCulled = false;
    shell.visible = false;
    scene.add(shell);
    this.wave = { ring, ringMat, shell, shellMat };
  }

  // ───────────────────────── Level start / teardown ─────────────────────────

  private teardownScene() {
    this.stopPhysics();
    disposeWorld(this.built);
    this.built = null;
    this.scene = null;
    this.avatar = null;
    this.level = null;
    this.wave = null;
    this.platformDefs = [];
    this.movingRuntimes = [];
  }

  private stopPhysics() {
    this.controller = null;
    this.playerBody = null;
    this.playerCollider = null;
    this.movingRuntimes = [];
    if (this.world) {
      try {
        this.world.free();
      } catch {
        /* ignore */
      }
      this.world = null;
    }
  }

  async startLevel(levelId: number) {
    if (!this.initialized || this.destroyed) return;
    const token = ++this.runToken;
    const def = getLevel(levelId);
    this.mode = 'boot';
    this.paused = false;
    this.input.setEnabled(false);
    this.input.exitPointerLock();
    audio.setPaused(false);
    this.teardownScene();

    // Request pointer lock while we are still inside the user's click gesture.
    this.input.requestPointerLock();

    const gen = generateLevel(def);
    const theme = THEMES[def.world];
    const built = WorldBuilder.build(this.renderer, gen, this.quality);
    this.built = built;
    this.scene = built.scene;
    this.theme = theme;
    this.level = gen;
    this.avatar = new PlayerAvatar(theme.accent, theme.accent2);
    built.scene.add(this.avatar.group);
    this.createWave(built.scene, theme);
    this.configurePost(theme);

    try {
      await ensureRapier();
    } catch {
      useGame.getState().setLoading(false);
      return;
    }
    if (token !== this.runToken) return;

    this.setupPhysics(gen);
    this.resetRunState(gen, def);
    this.avatar.group.position.set(gen.start.x, gen.start.y, gen.start.z);
    this.avatar.group.rotation.y = Math.atan2(gen.startDir.x, gen.startDir.z);
    this.prompt = '';
    this.promptKey = 'E';
    this.forceHud = true;

    this.mode = 'playing';
    this.input.setEnabled(true);
    this.lastNow = performance.now();
    audio.startMusic(def.world as 0 | 1 | 2 | 3);
    audio.setPaused(false);

    const store = useGame.getState();
    store.setLoading(false);
    store.setHud({
      loading: false,
      introAt: Date.now(),
      energy: Math.round(this.energy),
      maxEnergy: this.maxEnergy,
      charges: this.charges,
      maxCharges: this.maxCharges,
      crystals: store.progress.crystals,
      time: 0,
      objective: {
        shards: 0,
        shardsNeeded: this.shardsNeeded,
        beacons: 0,
        beaconsNeeded: this.beaconsNeeded,
        nextBeacon: 1,
        gateOpen: false,
      },
      pulseActive: false,
      pulseRemaining: 0,
      pulseCooldown: 0,
      prompt: '',
      message: '',
      beaconOrder: this.beaconsNeeded,
      currentBeacon: 1,
    });
    this.syncHud(0.1, true);
  }

  private setupPhysics(gen: GeneratedLevel) {
    const world = new RAPIER.World({ x: 0, y: -GRAVITY, z: 0 });
    world.timestep = 1 / 60;
    this.world = world;
    this.platformDefs = gen.platforms;
    this.movingRuntimes = [];

    for (const def of gen.platforms) {
      const q = { x: 0, y: Math.sin(def.yaw / 2), z: 0, w: Math.cos(def.yaw / 2) };
      if (def.kind === 'moving' && def.moving) {
        const st = movingState(def, 0);
        const body = world.createRigidBody(
          RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(st.x, st.y - def.h / 2, st.z).setRotation(q),
        );
        world.createCollider(RAPIER.ColliderDesc.cuboid(def.w / 2, def.h / 2, def.d / 2).setFriction(0.9), body);
        this.movingRuntimes.push({ def, body, cx: st.x, cy: st.y, cz: st.z });
      } else {
        const body = world.createRigidBody(
          RAPIER.RigidBodyDesc.fixed().setTranslation(def.x, def.y - def.h / 2, def.z).setRotation(q),
        );
        world.createCollider(RAPIER.ColliderDesc.cuboid(def.w / 2, def.h / 2, def.d / 2).setFriction(0.9), body);
      }
    }

    const startCenter = { x: gen.start.x, y: gen.start.y + FEET_OFFSET + 0.06, z: gen.start.z };
    this.playerBody = world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(startCenter.x, startCenter.y, startCenter.z));
    this.playerCollider = world.createCollider(RAPIER.ColliderDesc.capsule(0.55, 0.36).setFriction(0.0), this.playerBody);
    const controller = world.createCharacterController(0.02);
    controller.enableAutostep(0.78, 0.22, true);
    controller.enableSnapToGround(0.55);
    controller.setApplyImpulsesToDynamicBodies(true);
    controller.setUp({ x: 0, y: 1, z: 0 });
    controller.setMaxSlopeClimbAngle((52 * Math.PI) / 180);
    controller.setMinSlopeSlideAngle((34 * Math.PI) / 180);
    controller.setSlideEnabled(true);
    this.controller = controller;
    this.center.set(startCenter.x, startCenter.y, startCenter.z);
  }

  private resetRunState(gen: GeneratedLevel, def: LevelDef) {
    const store = useGame.getState();
    const up = store.progress.upgrades;
    this.maxEnergy = 100 + up.capacity * 25;
    this.energy = this.maxEnergy;
    this.maxCharges = 3 + up.shield;
    this.charges = this.maxCharges;
    this.rechargeRate = 19 * (1 + up.recharge * 0.22);
    this.pulseRadius = 32 + up.radius * 5;
    this.revealWindow = def.revealWindow;
    this.pulseTravel = this.pulseRadius / PULSE_SPEED;
    this.pulseAge = -1;
    this.pulseCooldown = 0;
    this.pulseGlow = 0;
    this.collectedShards = 0;
    this.shardsNeeded = def.shards;
    this.beaconsActivated = 0;
    this.beaconsNeeded = def.beacons;
    this.nextBeacon = 1;
    this.gateOpen = false;
    this.gateBlend = 0;
    this.noDamage = true;
    this.healMessageShown = false;
    this.invuln = 0;
    this.shake = 0;
    this.damageFlash = 0;
    this.velX = 0;
    this.velY = 0;
    this.velZ = 0;
    this.grounded = true;
    this.coyote = 0;
    this.mechTime = 0;
    this.playTime = 0;
    this.hudTimer = 0;
    this.stepAccum = 0;
    this.beaconFlash = [0, 0, 0, 0, 0, 0];
    this.frameCarry.set(0, 0, 0);
    this.lastSafe.set(gen.start.x, gen.start.y, gen.start.z);
    this.center.set(gen.start.x, gen.start.y + FEET_OFFSET + 0.06, gen.start.z);
    this.camYaw = Math.atan2(-gen.startDir.x, -gen.startDir.z);
    this.camPitch = 0.26;
    this.playerRot = Math.atan2(gen.startDir.x, gen.startDir.z);
    this.camSnapNext = true;
    this.camTarget.set(gen.start.x, gen.start.y + 1.45, gen.start.z);

    const built = this.built!;
    // Hidden holograms.
    const hu = built.hiddenMat.uniforms;
    hu.uOrigin.value.set(gen.start.x, gen.start.y, gen.start.z);
    hu.uAge.value = -100;
    hu.uRange.value = this.pulseRadius;
    hu.uWindow.value = this.revealWindow;
    hu.uSpeed.value = PULSE_SPEED;

    built.shards.forEach((s) => {
      s.collected = false;
      s.hidden = s.def.hidden;
      s.reveal = s.hidden ? 0 : 1;
      s.group.visible = !s.hidden;
      s.group.scale.setScalar(1);
    });
    built.beacons.forEach((b) => {
      b.active = false;
      b.hidden = true;
      b.reveal = 0;
      b.group.visible = false;
      b.group.scale.setScalar(1);
      b.label.visible = false;
      b.beam.visible = false;
      b.beamMat.opacity = 0.4;
      b.crystalMat.color.setHex(0xffffff);
      b.crystalMat.emissive.setHex(this.theme.accent);
      b.crystalMat.emissiveIntensity = 1.0;
      b.light.intensity = 0;
    });
    built.hazards.forEach((h) => {
      h.jet.visible = false;
      h.light.intensity = 0;
    });
    built.gate.discMat.uniforms.uOpen.value = 0;
    built.gate.labelOpen.visible = false;
    built.gate.labelLocked.visible = true;
    built.gate.beam.visible = false;
    if (built.gate.labelLocked.material) (built.gate.labelLocked.material as THREE.SpriteMaterial).opacity = 0.9;
    if (this.wave) {
      this.wave.ring.visible = false;
      this.wave.shell.visible = false;
    }
    const gu = this.gradePass.material.uniforms;
    gu.uWaveTime.value = -1;
    gu.uDamage.value = 0;

    // Moving platform visual reset.
    for (const rt of this.movingRuntimes) {
      const st = movingState(rt.def, 0);
      rt.cx = st.x;
      rt.cy = st.y;
      rt.cz = st.z;
      rt.body.setTranslation({ x: st.x, y: st.y - rt.def.h / 2, z: st.z }, true);
      rt.body.setNextKinematicTranslation({ x: st.x, y: st.y - rt.def.h / 2, z: st.z });
      const mv = built.moving.get(rt.def.id);
      if (mv) mv.group.position.set(st.x, st.y, st.z);
    }
  }

  // ───────────────────────── Main loop ─────────────────────────

  private frame = (now: number) => {
    if (this.destroyed) return;
    this.raf = requestAnimationFrame(this.frame);
    if (!this.initialized || !this.renderer) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastNow) / 1000));
    this.lastNow = now;
    if (document.hidden || !this.scene) return;
    if (this.mode === 'boot') return;
    this.time += dt;

    if (this.mode === 'attract') {
      this.attractT += dt;
      this.updateAttractCamera(dt);
      this.updateAvatarAttract(dt);
      this.updateEnvironment(dt);
      this.updateVisuals(dt);
    } else if (this.mode === 'playing') {
      if (!this.paused) {
        this.mechTime += dt;
        this.playTime += dt;
        this.updateMovingPlatforms(dt);
        this.updatePlayer(dt);
        if (this.mode === 'playing') this.updatePulse(dt);
        if (this.mode === 'playing') this.updateInteractions(dt);
        if (this.mode === 'playing') this.updateVisuals(dt);
        if (this.mode === 'playing') this.updateCamera(dt);
        this.updateEnvironment(dt);
        if (this.world) this.world.step();
        this.syncHud(dt);
      }
    } else {
      // victory / gameover celebration camera.
      this.celebrateT += dt;
      this.updateVisuals(dt);
      this.updateEnvironment(dt);
      this.updateCelebrationCamera(dt);
    }

    this.updatePost(dt);
    this.render();
  };

  private render() {
    if (!this.scene) return;
    if (this.quality === 'low') {
      this.renderer.render(this.scene, this.camera);
    } else {
      this.renderPass.scene = this.scene;
      this.renderPass.camera = this.camera;
      this.composer.render();
    }
  }

  private updatePost(dt: number) {
    const gu = this.gradePass.material.uniforms;
    gu.uTime.value = this.time;
    if (this.damageFlash > 0) {
      this.damageFlash = Math.max(0, this.damageFlash - dt * 1.8);
      gu.uDamage.value = this.settings?.damageFlash === false ? 0 : this.damageFlash;
    } else if (gu.uDamage.value !== 0) {
      gu.uDamage.value = 0;
    }
    if (this.mode === 'playing' && this.pulseAge >= 0 && this.pulseAge < 2.0) {
      gu.uWaveTime.value = this.pulseAge;
    } else if (gu.uWaveTime.value !== -1) {
      gu.uWaveTime.value = -1;
    }
  }

  // ───────────────────────── Attract mode ─────────────────────────

  private updateAttractCamera(dt: number) {
    if (!this.level) return;
    const nodes = this.level.nodeCenters;
    const total = Math.max(1, nodes.length - 1);
    const t = this.attractT * 0.062;
    const wrap = t % total;
    const seg = Math.min(total - 1, Math.floor(wrap));
    const a = nodes[seg];
    const b = nodes[Math.min(nodes.length - 1, seg + 1)];
    const dir = this._v1.set(b.x - a.x, 0, b.z - a.z);
    if (dir.lengthSq() < 0.0001) dir.set(0, 0, 1);
    dir.normalize();
    const side = this._v2.set(-dir.z, 0, dir.x);
    const target = this._v3.set(a.x + dir.x * 6.5, a.y + 2.5, a.z + dir.z * 6.5);
    if (!this.attractInit) {
      this.attractTarget.copy(target);
      this.attractInit = true;
    } else {
      this.attractTarget.lerp(target, 1 - Math.exp(-dt * 0.85));
    }
    const orbit = this.attractT * 0.105;
    const rad = 17.5;
    this.camera.position.set(
      this.attractTarget.x + side.x * Math.cos(orbit) * rad * 0.72 - dir.x * Math.sin(orbit) * rad * 0.55,
      a.y + 6.8 + Math.sin(orbit * 0.83) * 1.8,
      this.attractTarget.z + side.z * Math.cos(orbit) * rad * 0.72 - dir.z * Math.sin(orbit) * rad * 0.55,
    );
    this.camera.lookAt(this.attractTarget);
  }

  private updateAvatarAttract(dt: number) {
    if (!this.avatar || !this.level) return;
    const t = this.time;
    this.avatar.group.position.y = this.level.start.y + Math.sin(t * 1.2) * 0.01;
    this.avatar.update(dt, t, 0, true, 0, 0.7, 0.15 + 0.15 * Math.sin(t * 0.8));
  }

  // ───────────────────────── Gameplay: movement & physics ─────────────────────────

  private updateMovingPlatforms(_dt: number) {
    const built = this.built;
    if (!built) return;
    const feet = this.getFeet();
    let carryX = 0;
    let carryY = 0;
    let carryZ = 0;
    for (const rt of this.movingRuntimes) {
      const def = rt.def;
      const st = movingState(def, this.mechTime);
      const dx = feet.x - rt.cx;
      const dz = feet.z - rt.cz;
      const c = Math.cos(def.yaw);
      const s = Math.sin(def.yaw);
      const lx = dx * c - dz * s;
      const lz = dx * s + dz * c;
      if (Math.abs(lx) <= def.w / 2 + 0.28 && Math.abs(lz) <= def.d / 2 + 0.28 && Math.abs(feet.y - rt.cy) <= 0.36) {
        carryX += st.x - rt.cx;
        carryY += st.y - rt.cy;
        carryZ += st.z - rt.cz;
      }
      rt.cx = st.x;
      rt.cy = st.y;
      rt.cz = st.z;
      const vis = built.moving.get(def.id);
      if (vis) vis.group.position.set(st.x, st.y, st.z);
      rt.body.setNextKinematicTranslation({ x: st.x, y: st.y - def.h / 2, z: st.z });
    }
    this.frameCarry.set(carryX, carryY, carryZ);
  }

  private getFeet(out = new THREE.Vector3()) {
    return out.set(this.center.x, this.center.y - FEET_OFFSET, this.center.z);
  }

  private updatePlayer(dt: number) {
    if (!this.controller || !this.playerCollider || !this.playerBody || !this.level) return;

    const settings = this.settings ?? useGame.getState().settings;
    const look = this.input.consumeLook();
    const sens = 0.00225 * settings.sensitivity;
    this.camYaw -= look.dx * sens;
    this.camPitch = THREE.MathUtils.clamp(this.camPitch + look.dy * sens * 0.86, -0.24, 0.98);

    const mv = this.input.getMove();
    const fx = -Math.sin(this.camYaw);
    const fz = -Math.cos(this.camYaw);
    const rx = Math.cos(this.camYaw);
    const rz = -Math.sin(this.camYaw);
    const wx = fx * mv.y + rx * mv.x;
    const wz = fz * mv.y + rz * mv.x;

    const speedCap = WALK_SPEED * (this.input.isSprinting() ? SPRINT_MULT : 1) * (this.grounded ? 1 : 0.94);
    const accel = this.grounded ? (Math.hypot(wx, wz) > 0.05 ? 14 : 16) : 6.2;
    const blend = 1 - Math.exp(-dt * accel);
    this.velX += (wx * speedCap - this.velX) * blend;
    this.velZ += (wz * speedCap - this.velZ) * blend;

    this.invuln = Math.max(0, this.invuln - dt);
    this.pulseGlow = Math.max(0, this.pulseGlow - dt * 2.1);

    // Vertical motion.
    const wasGrounded = this.grounded;
    const prevVy = this.velY;
    if (this.grounded) {
      this.coyote = 0.11;
      this.velY = -2.0;
    } else {
      this.coyote = Math.max(0, this.coyote - dt);
      this.velY = Math.max(-36, this.velY - GRAVITY * dt);
    }

    if (this.input.consumeJump() && (this.grounded || this.coyote > 0)) {
      this.velY = JUMP_V;
      this.grounded = false;
      this.coyote = 0;
      audio.sfxJump();
    }

    const desired = {
      x: this.velX * dt + this.frameCarry.x,
      y: this.velY * dt + this.frameCarry.y,
      z: this.velZ * dt + this.frameCarry.z,
    };
    this.controller.computeColliderMovement(this.playerCollider, desired);
    const cm = this.controller.computedMovement();
    const groundedNow = this.controller.computedGrounded() && this.velY <= 0.02;

    this.center.x += cm.x;
    this.center.y += cm.y;
    this.center.z += cm.z;

    if (!wasGrounded && groundedNow) {
      if (prevVy < -4.5) audio.sfxLand(THREE.MathUtils.clamp(-prevVy / 15, 0.35, 1));
    }
    if (groundedNow) {
      this.grounded = true;
      this.velY = -2.0;
      this.coyote = 0.11;
    } else {
      this.grounded = false;
    }
    this.playerBody.setNextKinematicTranslation({ x: this.center.x, y: this.center.y, z: this.center.z });

    const feet = this.getFeet(this._v1);
    // Actual horizontal speed (for animation + footsteps).
    const actualSpeed = dt > 0.0001 ? Math.hypot(cm.x, cm.z) / dt : 0;
    this.stepAccum += dt > 0.0001 ? Math.hypot(cm.x, cm.z) : 0;
    if (this.grounded && this.stepAccum > 2.15) {
      this.stepAccum = 0;
      audio.sfxStep(this.theme.id);
    }
    if (this.grounded) this.updateSafeGround(feet);

    // Face movement direction.
    if (Math.hypot(this.velX, this.velZ) > 0.5) {
      const target = Math.atan2(this.velX, this.velZ);
      let diff = target - this.playerRot;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.playerRot += diff * Math.min(1, dt * 12);
    }

    // Signal energy regenerates continuously.
    this.pulseCooldown = Math.max(0, this.pulseCooldown - dt);
    this.energy = Math.min(this.maxEnergy, this.energy + this.rechargeRate * dt);

    // Trigger a pulse at the end of the frame so movement stays responsive.
    if (this.input.consumePulse()) this.tryPulse();

    // Apply avatar transform.
    if (this.avatar) {
      this.avatar.group.position.set(feet.x, feet.y, feet.z);
      this.avatar.group.rotation.y = this.playerRot;
      const blink = this.invuln > 0 && Math.floor(this.invuln * 16) % 2 === 0;
      this.avatar.group.visible = !blink;
      const ep = this.maxEnergy > 0 ? this.energy / this.maxEnergy : 0;
      this.avatar.update(dt, this.time, actualSpeed, this.grounded, this.velY, ep, this.pulseGlow);
    }
  }

  private updateSafeGround(feet: THREE.Vector3) {
    for (const def of this.platformDefs) {
      if (def.nodeIndex < 0) continue;
      const dx = feet.x - def.x;
      const dz = feet.z - def.z;
      const c = Math.cos(def.yaw);
      const s = Math.sin(def.yaw);
      const lx = dx * c - dz * s;
      const lz = dx * s + dz * c;
      if (Math.abs(lx) <= def.w / 2 - 0.3 && Math.abs(lz) <= def.d / 2 - 0.3 && Math.abs(feet.y - def.y) < 0.5) {
        this.lastSafe.set(feet.x, def.y, feet.z);
        return;
      }
    }
  }

  private updateCamera(dt: number) {
    if (!this.built) return;
    const feet = this.getFeet(this._v1);
    const desiredTarget = this._v2.set(feet.x, feet.y + 1.45, feet.z);
    if (this.camSnapNext) {
      this.camTarget.copy(desiredTarget);
      this.camSnapNext = false;
    } else {
      this.camTarget.lerp(desiredTarget, 1 - Math.exp(-dt * 17));
    }

    const cp = Math.cos(this.camPitch);
    const sp = Math.sin(this.camPitch);
    const desired = this._v3.set(
      this.camTarget.x + Math.sin(this.camYaw) * cp * CAM_DIST,
      this.camTarget.y + sp * CAM_DIST + 0.55,
      this.camTarget.z + Math.cos(this.camYaw) * cp * CAM_DIST,
    );

    // Camera collision: raycast from the look target toward the ideal camera position.
    this.built.scene.updateMatrixWorld();
    const dir = this._camDir.copy(desired).sub(this.camTarget);
    const len = dir.length();
    dir.normalize();
    this.raycaster.set(this.camTarget, dir);
    this.raycaster.near = 0.1;
    this.raycaster.far = len;
    const hits = this.raycaster.intersectObjects(this.built.cameraColliders, false);
    let camDist = len;
    if (hits.length > 0) camDist = Math.max(1.35, hits[0].distance - 0.35);
    const finalPos = this._camFinal.copy(this.camTarget).addScaledVector(dir, camDist);
    if (this.camSnap) {
      this.camera.position.copy(finalPos);
      this.camSnap = false;
    } else {
      this.camera.position.lerp(finalPos, 1 - Math.exp(-dt * 22));
      if (hits.length > 0) this.camera.position.lerp(finalPos, 0.55);
    }
    if (this.shake > 0.001) {
      this.camera.position.x += (Math.random() - 0.5) * this.shake * 0.34;
      this.camera.position.y += (Math.random() - 0.5) * this.shake * 0.34;
      this.shake = Math.max(0, this.shake - dt * 1.75);
    }
    this.camera.lookAt(this.camTarget);
    this.camera.fov += (this.theme.fov - this.camera.fov) * Math.min(1, dt * 5);
    this.camera.updateProjectionMatrix();
  }

  private _camDir = new THREE.Vector3();
  private _camFinal = new THREE.Vector3();

  private updateCelebrationCamera(dt: number) {
    const feet = this.getFeet(this._v1);
    const radius = this.mode === 'victory' ? 6.4 : 8.2;
    const angle = this.camYaw + Math.PI + this.celebrateT * 0.26;
    const rise = this.mode === 'gameover' ? this.celebrateT * 0.2 : 0;
    const height = 2.3 + Math.sin(this.celebrateT * 0.35) * 0.55 + rise + (this.mode === 'gameover' ? 0.8 : 0);
    const desired = this._v2.set(feet.x + Math.sin(angle) * radius, feet.y + height, feet.z + Math.cos(angle) * radius);
    this.camera.position.lerp(desired, 1 - Math.exp(-dt * 2.4));
    this.camera.lookAt(feet.x, feet.y + 1.3, feet.z);
    if (this.avatar) {
      const target = Math.atan2(this.camera.position.x - feet.x, this.camera.position.z - feet.z);
      let diff = target - this.avatar.group.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.avatar.group.rotation.y += diff * Math.min(1, dt * 2.5);
      this.avatar.group.position.set(feet.x, feet.y, feet.z);
      this.avatar.group.visible = true;
      this.avatar.update(dt, this.time, 0, true, 0, 0.6, this.mode === 'victory' ? 0.5 : 0);
    }
  }

  // ───────────────────────── Signal Core pulse ─────────────────────────

  private tryPulse() {
    if (!this.built || !this.level) return;
    if (this.pulseCooldown > 0) {
      audio.sfxDenied();
      this.msg('هسته هنوز آماده نیست؛ چند لحظه صبر کن.', 'warn');
      return;
    }
    if (this.energy < PULSE_COST) {
      audio.sfxDenied();
      this.msg('انرژی هسته کافی نیست.', 'warn');
      return;
    }
    this.energy -= PULSE_COST;
    this.pulseCooldown = PULSE_COOLDOWN;
    this.pulseGlow = 0.8;
    this.shake = 0.22;
    const feet = this.getFeet(this._v1);
    this.pulseOrigin.set(feet.x, feet.y + 0.9, feet.z);
    this.pulseAge = 0;
    this.pulseTravel = this.pulseRadius / PULSE_SPEED;

    const hu = this.built.hiddenMat.uniforms;
    hu.uOrigin.value.copy(this.pulseOrigin);
    hu.uAge.value = 0;
    hu.uSpeed.value = PULSE_SPEED;
    hu.uWindow.value = this.revealWindow;
    hu.uRange.value = this.pulseRadius;

    if (this.wave) {
      this.wave.ring.position.set(feet.x, feet.y + 0.09, feet.z);
      this.wave.ring.scale.set(this.pulseRadius, this.pulseRadius, 1);
      this.wave.ringMat.uniforms.uFront.value = 0;
      this.wave.ringMat.uniforms.uStrength.value = 1;
      this.wave.ring.visible = true;
      this.wave.shell.position.set(feet.x, feet.y + 0.95, feet.z);
      this.wave.shell.scale.setScalar(0.1);
      this.wave.shellMat.uniforms.uFade.value = 1;
      this.wave.shell.visible = true;
    }
    // Screen-space ripple origin.
    const projected = this._v2.set(feet.x, feet.y + 1.2, feet.z).project(this.camera);
    const gc = this.gradePass.material.uniforms.uWaveCenter.value as THREE.Vector2;
    gc.set(THREE.MathUtils.clamp(projected.x * 0.5 + 0.5, 0.25, 0.75), THREE.MathUtils.clamp(projected.y * 0.5 + 0.5, 0.3, 0.7));
    this.gradePass.material.uniforms.uWaveTime.value = 0;

    audio.sfxPulse();
    useGame.getState().pulseFired();
    this.pulseGlow = 0.85;
    if (this.avatar) {
      // immediate visual pop on the core
      this.avatar.update(0.016, this.time, 0, true, 0, this.energy / this.maxEnergy, 1);
    }
  }

  private updatePulse(dt: number) {
    if (!this.built || this.pulseAge < 0) return;
    this.pulseAge += dt;
    const travel = this.pulseTravel;
    this.built.hiddenMat.uniforms.uAge.value = this.pulseAge;
    const front = Math.min(1, (this.pulseAge * PULSE_SPEED) / this.pulseRadius);
    if (this.wave) {
      this.wave.ringMat.uniforms.uFront.value = front;
      this.wave.ringMat.uniforms.uTime.value = this.time;
      this.wave.ring.visible = this.pulseAge < travel + 0.38;
      if (this.pulseAge > travel + 0.05) {
        this.wave.ringMat.uniforms.uStrength.value = Math.max(0, 1 - (this.pulseAge - travel - 0.05) / 0.33);
      }
      this.wave.shellMat.uniforms.uTime.value = this.time;
      this.wave.shellMat.uniforms.uFade.value = Math.max(0, 1 - Math.max(0, front - 0.8) / 0.2);
      this.wave.shell.scale.setScalar(Math.max(0.1, front * this.pulseRadius));
      this.wave.shell.position.set(this.pulseOrigin.x, this.pulseOrigin.y + 0.05, this.pulseOrigin.z);
      this.wave.shell.visible = front < 0.998;
    }
    if (this.pulseAge > travel + this.revealWindow + 2.6) {
      this.pulseAge = -1;
      this.built.hiddenMat.uniforms.uAge.value = -100;
      if (this.wave) {
        this.wave.ring.visible = false;
        this.wave.shell.visible = false;
      }
      this.gradePass.material.uniforms.uWaveTime.value = -1;
    }
  }

  private revealFactor(x: number, z: number): number {
    if (this.pulseAge < 0) return 0;
    const d = Math.hypot(x - this.pulseOrigin.x, z - this.pulseOrigin.z);
    if (d > this.pulseRadius) return 0;
    const arrival = d / PULSE_SPEED;
    const rel = this.pulseAge - arrival;
    if (rel < 0) return 0;
    return 1 - THREE.MathUtils.smoothstep(rel, this.revealWindow, this.revealWindow + 2.4);
  }

  // ───────────────────────── Interactions, hazards, objectives ─────────────────────────

  private hazardStrength(hz: HazardVisual, t: number): number {
    const period = hz.def.period;
    const local = ((t + hz.def.phase) % period + period) % period;
    const on = period * 0.42;
    if (local < on) return Math.min(1, local / 0.35);
    return Math.max(0, 1 - (local - on) / 0.5);
  }

  private updateInteractions(dt: number) {
    if (!this.built || !this.level) return;
    const feet = this.getFeet(this._v1);
    const built = this.built;

    // 1. Falling into the abyss.
    if (feet.y < this.theme.dropY) {
      this.handleDamage('fall');
      if (this.mode !== 'playing') return;
    }

    // 2. Environmental hazards.
    for (const hz of built.hazards) {
      if (this.invuln > 0) break;
      if (this.hazardStrength(hz, this.mechTime) < 0.5) continue;
      const dx = feet.x - hz.def.x;
      const dz = feet.z - hz.def.z;
      if (dx * dx + dz * dz < (hz.def.radius + 0.28) * (hz.def.radius + 0.28) && Math.abs(feet.y - hz.def.y) < 2.3) {
        this.handleDamage('hazard', hz);
        if (this.mode !== 'playing') return;
      }
    }

    // 3. Shard collection.
    for (const sv of built.shards) {
      if (sv.collected || !sv.group.visible) continue;
      const dx = sv.group.position.x - this.center.x;
      const dy = sv.group.position.y - this.center.y;
      const dz = sv.group.position.z - this.center.z;
      if (dx * dx + dy * dy + dz * dz < SHARD_RANGE * SHARD_RANGE) {
        this.collectShard(sv);
      }
    }

    // 4. Context interaction prompt.
    let prompt = '';
    let action: (() => void) | null = null;
    let best = Infinity;

    for (const bv of built.beacons) {
      if (bv.active || !bv.group.visible || bv.reveal < 0.25) continue;
      const dist = Math.hypot(feet.x - bv.def.x, feet.z - bv.def.z);
      if (dist > BEACON_RANGE || Math.abs(feet.y - bv.def.y) > 2.2) continue;
      const score = dist - 0.4;
      if (score < best) {
        best = score;
        if (bv.def.order === this.nextBeacon) {
          prompt = `فعال‌سازی نشانگر ${fa(bv.def.order)}`;
        } else {
          prompt = `نشانگر ${fa(bv.def.order)} — نوبت نشانگر ${fa(this.nextBeacon)} است`;
        }
        action = () => this.tryActivateBeacon(bv);
      }
    }

    const g = this.level.gate;
    const gd = Math.hypot(feet.x - g.x, feet.z - g.z);
    if (gd < GATE_RANGE && Math.abs(feet.y - g.y) < 3.2) {
      const gateScore = gd * 0.72;
      if (gateScore < best) {
        best = gateScore;
        if (this.gateOpen) {
          prompt = 'عبور از دروازه‌ی خروج';
          action = () => this.completeLevel();
        } else {
          const sh = Math.min(this.collectedShards, this.shardsNeeded);
          const be = Math.min(this.beaconsActivated, this.beaconsNeeded);
          prompt = `دروازه قفل است — انرژی ${fa(sh)}/${fa(this.shardsNeeded)} · نشانگر ${fa(be)}/${fa(this.beaconsNeeded)}`;
          action = () => {
            audio.sfxDenied();
            this.msg('برای باز شدن دروازه، همه‌ی انرژی‌ها و نشانگرها را کامل کن.', 'warn');
          };
        }
      }
    }

    if (prompt !== this.prompt) {
      this.prompt = prompt;
      this.forceHud = true;
    }
    this.interactionAction = action;

    if (this.input.consumeInteract() && action) action();
  }

  private collectShard(sv: ShardVisual) {
    if (sv.collected) return;
    sv.collected = true;
    sv.group.visible = false;
    this.collectedShards++;
    audio.sfxCollect(this.collectedShards - 1);
    useGame.getState().shardCollected();
    const sh = Math.min(this.collectedShards, this.shardsNeeded);
    if (this.collectedShards > this.shardsNeeded) {
      this.msg(`انرژی اضافی پیدا شد! (${fa(this.collectedShards)} از ${fa(this.shardsNeeded)})`, 'good');
    } else {
      this.msg(`انرژی سیگنال جمع شد  ${fa(sh)}/${fa(this.shardsNeeded)}`, 'good');
    }
    this.refreshGate();
    this.forceHud = true;
  }

  private tryActivateBeacon(bv: BeaconVisual) {
    if (bv.active) return;
    if (!bv.group.visible || bv.reveal < 0.25) return;
    if (bv.def.order !== this.nextBeacon) {
      audio.sfxDenied();
      this.msg(`ترتیب نشانگرها را رعایت کن؛ نوبت نشانگر ${fa(this.nextBeacon)} است.`, 'warn');
      return;
    }
    bv.active = true;
    bv.hidden = false;
    bv.reveal = 1;
    bv.group.visible = true;
    bv.group.scale.setScalar(1);
    bv.label.visible = false;
    bv.beam.visible = true;
    bv.beamMat.color.setHex(this.theme.accent2);
    bv.beamMat.opacity = 0.42;
    bv.crystalMat.color.setHex(0xffffff);
    bv.crystalMat.emissive.setHex(this.theme.accent2);
    bv.crystalMat.emissiveIntensity = 4.2;
    bv.light.color.setHex(this.theme.accent2);
    bv.light.intensity = 5;
    this.beaconFlash[bv.def.id] = 1;
    this.beaconsActivated++;
    this.nextBeacon++;
    this.shake = Math.max(this.shake, 0.2);
    audio.sfxBeacon(bv.def.order);
    useGame.getState().beaconActivated();
    this.msg(`نشانگر ${fa(bv.def.order)} بیدار شد و پرتو خود را به آسمان فرستاد.`, 'good');
    this.refreshGate();
    this.forceHud = true;
  }

  private refreshGate() {
    const shouldOpen = this.collectedShards >= this.shardsNeeded && this.beaconsActivated >= this.beaconsNeeded;
    if (shouldOpen && !this.gateOpen) {
      this.gateOpen = true;
      audio.sfxGateOpen();
      this.msg('دروازه‌ی خروج باز شد. به سوی نور برو.', 'good');
      this.shake = Math.max(this.shake, 0.25);
      this.forceHud = true;
    }
    this.gateOpen = shouldOpen;
  }

  private handleDamage(reason: 'fall' | 'hazard', hz?: HazardVisual) {
    if (this.mode !== 'playing' || this.invuln > 0) return;
    this.noDamage = false;
    this.charges = Math.max(0, this.charges - 1);
    this.invuln = 1.85;
    this.damageFlash = 1;
    this.shake = 0.45;
    audio.sfxHurt();
    useGame.getState().setHud({ damagedAt: Date.now() });

    if (reason === 'fall') {
      this.respawnAtSafe();
      audio.sfxRespawn();
    } else if (hz) {
      const feet = this.getFeet(this._v1);
      const dx = feet.x - hz.def.x;
      const dz = feet.z - hz.def.z;
      const len = Math.max(0.001, Math.hypot(dx, dz));
      this.velX = (dx / len) * 7.5;
      this.velZ = (dz / len) * 7.5;
      this.velY = 6.4;
      this.grounded = false;
      this.coyote = 0;
    }

    if (this.charges <= 0) {
      this.fail('سپرهای سیگنال از بین رفت');
      return;
    }
    if (reason === 'fall') {
      this.msg('به خلأ افتادی؛ یک سپر از دست رفت و به آخرین سکوی امن بازگشتی.', 'warn');
    } else {
      this.msg('خطر محیطی! یک سپر از دست رفت.', 'warn');
    }
    this.forceHud = true;
  }

  private respawnAtSafe() {
    const p = this.lastSafe;
    this.center.set(p.x, p.y + FEET_OFFSET + 0.1, p.z);
    this.velX = 0;
    this.velY = 0;
    this.velZ = 0;
    this.grounded = true;
    this.coyote = 0.11;
    if (this.playerBody) {
      const t = { x: this.center.x, y: this.center.y, z: this.center.z };
      this.playerBody.setTranslation(t, true);
      this.playerBody.setNextKinematicTranslation(t);
    }
    this.camSnapNext = true;
    this.camTarget.set(p.x, p.y + 1.45, p.z);
  }

  private completeLevel() {
    if (this.mode !== 'playing' || !this.gateOpen) return;
    this.mode = 'victory';
    this.input.setEnabled(false);
    this.input.exitPointerLock();
    this.celebrateT = 0;
    this.camSnap = false;
    this.prompt = '';
    audio.sfxVictory();
    useGame.getState().completeLevel({
      time: Math.max(1, this.playTime),
      shardsCollected: this.collectedShards,
      noDamage: this.noDamage,
      beacons: this.beaconsActivated,
    });
  }

  private fail(reason: string) {
    if (this.mode !== 'playing') return;
    this.mode = 'gameover';
    this.input.setEnabled(false);
    this.input.exitPointerLock();
    this.celebrateT = 0;
    this.camSnap = false;
    this.prompt = '';
    audio.sfxGameOver();
    useGame.getState().failLevel(reason);
  }

  private msg(text: string, tone: 'info' | 'good' | 'warn' | 'bad') {
    useGame.getState().setHud({ message: text, messageId: Date.now() + Math.random(), messageTone: tone });
  }

  // ───────────────────────── Visual updates ─────────────────────────

  private updateEnvironment(dt: number) {
    const built = this.built;
    if (!built) return;
    built.skyMat.uniforms.uTime.value = this.time;
    built.abyssMat.uniforms.uTime.value = this.time;
    built.particleMat.uniforms.uTime.value = this.time;
    for (const sp of built.spinners) {
      sp.obj.rotation.x += sp.sx * dt;
      sp.obj.rotation.y += sp.sy * dt;
      sp.obj.rotation.z += sp.sz * dt;
    }
    for (const b of built.bobbers) {
      b.obj.position.y = b.baseY + Math.sin(this.time * b.speed + b.phase) * b.amp;
      b.obj.rotation.y += dt * 0.5;
    }
    // Key light + shadow frustum follow the player.
    if (this.mode !== 'attract' && this.level) {
      const feet = this.getFeet(this._v1);
      const sd = this._v2.set(...this.theme.sunDir).normalize();
      built.sunLight.position.set(feet.x + sd.x * 48, feet.y + sd.y * 48 + 12, feet.z + sd.z * 48);
      built.sunLight.target.position.set(feet.x, feet.y, feet.z);
      built.sunLight.target.updateMatrixWorld();
    }
    // Keep the abyss floor centered under the camera so the horizon never ends.
    built.abyssMat.uniforms.uSunDir.value.set(...this.theme.sunDir).normalize();
  }

  private updateVisuals(dt: number) {
    const built = this.built;
    if (!built) return;
    const t = this.time;
    const isAttract = this.mode === 'attract';

    // Shards.
    for (const sv of built.shards) {
      if (sv.collected) {
        sv.group.visible = false;
        continue;
      }
      if (sv.hidden && !isAttract) {
        const r = this.revealFactor(sv.group.position.x, sv.group.position.z);
        sv.reveal = r;
        sv.group.visible = r > 0.015;
        if (sv.group.visible) {
          sv.group.scale.setScalar(0.55 + 0.45 * r);
          (sv.glow.material as THREE.SpriteMaterial).opacity = 0.2 + 0.32 * r;
        }
      } else {
        sv.reveal = 1;
        sv.group.visible = true;
        sv.group.scale.setScalar(1);
      }
      sv.group.position.y = sv.baseY + Math.sin(t * 2.0 + sv.phase) * 0.17;
      sv.core.rotation.x = t * 0.9 + sv.phase;
      sv.core.rotation.y = t * 1.3 + sv.phase;
      sv.shell.rotation.y = -t * 0.6;
      sv.shell.rotation.x = t * 0.35;
      sv.spinner.rotation.z = t * 1.1 + sv.phase;
      const pulse = 1 + Math.sin(t * 3.4 + sv.phase) * 0.08;
      sv.glow.scale.set(2.2 * pulse, 2.2 * pulse, 1);
    }

    // Beacons.
    for (const bv of built.beacons) {
      if (bv.active) {
        bv.group.visible = true;
        bv.group.scale.setScalar(1);
        bv.reveal = 1;
        bv.label.visible = false;
      } else if (bv.hidden && !isAttract) {
        const r = this.revealFactor(bv.def.x, bv.def.z);
        bv.reveal = r;
        bv.group.visible = r > 0.015;
        if (bv.group.visible) bv.group.scale.setScalar(0.82 + 0.18 * r);
        bv.label.visible = r > 0.38;
        bv.beam.visible = false;
      } else {
        // Attract mode: fully materialized, dormant.
        bv.reveal = 1;
        bv.group.visible = true;
        bv.group.scale.setScalar(1);
        bv.label.visible = false;
      }
      const flash = this.beaconFlash[bv.def.id] ?? 0;
      if (flash > 0) this.beaconFlash[bv.def.id] = Math.max(0, flash - dt * 1.6);
      bv.ringA.rotation.z = t * 0.9 + bv.def.id;
      bv.ringB.rotation.z = -t * 1.3 + bv.def.id * 0.7;
      bv.ringB.rotation.y = Math.sin(t * 0.8 + bv.def.id) * 0.35;
      bv.crystal.position.y = 2.25 + Math.sin(t * 2.1 + bv.def.order) * 0.09;
      bv.crystal.rotation.y = t * (bv.active ? 1.3 : 0.45);
      if (bv.active) {
        bv.beam.visible = true;
        bv.beamMat.opacity = 0.3 + 0.08 * Math.sin(t * 3 + bv.def.order) + flash * 0.3;
        bv.beam.scale.set(1 + flash * 0.6, 1, 1 + flash * 0.6);
        bv.crystalMat.emissiveIntensity = 2.5 + Math.sin(t * 4 + bv.def.id) * 0.5 + flash * 2.2;
        bv.light.intensity = 3.6 + Math.sin(t * 3 + bv.def.id) * 0.7 + flash * 8;
      } else {
        bv.crystalMat.emissiveIntensity = 0.7 + 0.2 * Math.sin(t * 2.2 + bv.def.id) + bv.reveal * 0.45;
        bv.light.intensity = 0;
      }
    }

    // Hazards.
    const hazardTime = isAttract ? t : this.mechTime;
    for (const hz of built.hazards) {
      const s = this.hazardStrength(hz, hazardTime);
      hz.jet.visible = s > 0.02;
      hz.jetMat.opacity = 0.44 * s;
      hz.jet.scale.set(0.85 + 0.15 * s, 0.55 + 0.45 * s, 0.85 + 0.15 * s);
      hz.jet.rotation.y = t * 1.2;
      (hz.glow.material as THREE.SpriteMaterial).opacity = 0.78 * s;
      hz.light.intensity = 8 * s;
    }

    // Gate.
    const gateTarget = isAttract ? 1 : this.gateOpen ? 1 : 0;
    this.gateBlend += (gateTarget - this.gateBlend) * Math.min(1, dt * 2.4);
    const gate = built.gate;
    gate.discMat.uniforms.uTime.value = t;
    gate.discMat.uniforms.uOpen.value = this.gateBlend;
    gate.ringMat.emissiveIntensity = 0.32 + 2.0 * this.gateBlend + Math.sin(t * 2.2) * 0.2 * this.gateBlend;
    gate.innerRingMat.opacity = 0.3 + 0.6 * this.gateBlend + 0.12 * Math.sin(t * 3.1) * this.gateBlend;
    gate.beamMat.opacity = 0.32 * this.gateBlend;
    gate.beam.visible = this.gateBlend > 0.02;
    gate.beam.scale.set(1 + Math.sin(t * 2.3) * 0.04, 1, 1 + Math.sin(t * 2.3) * 0.04);
    gate.light.intensity = 2 + 10 * this.gateBlend + Math.sin(t * 3) * 1.1 * this.gateBlend;
    const showOpen = isAttract || this.gateOpen;
    gate.labelOpen.visible = showOpen;
    gate.labelLocked.visible = !showOpen && !isAttract;
    if (showOpen) {
      const mat = gate.labelOpen.material as THREE.SpriteMaterial;
      mat.opacity = 0.8 + 0.2 * Math.sin(t * 3);
    }

    // Hologram global time.
    built.hiddenMat.uniforms.uTime.value = t;

    // Low-energy warning once.
    if (!isAttract && this.mode === 'playing' && this.energy < PULSE_COST && this.pulseCooldown <= 0 && !this.healMessageShown) {
      this.healMessageShown = true;
      this.msg('انرژی هسته کم است؛ چند لحظه صبر کن تا شارژ شود.', 'info');
    } else if (this.energy > PULSE_COST + 20) {
      this.healMessageShown = false;
    }
  }

  // ───────────────────────── HUD sync ─────────────────────────

  private syncHud(dt: number, force = false) {
    this.hudTimer -= dt;
    if (this.hudTimer > 0 && !force && !this.forceHud) return;
    this.hudTimer = 0.08;
    this.forceHud = false;
    const store = useGame.getState();
    store.setHud({
      energy: Math.round(this.energy),
      maxEnergy: this.maxEnergy,
      charges: this.charges,
      maxCharges: this.maxCharges,
      crystals: store.progress.crystals,
      time: Math.floor(this.playTime),
      objective: {
        shards: this.collectedShards,
        shardsNeeded: this.shardsNeeded,
        beacons: this.beaconsActivated,
        beaconsNeeded: this.beaconsNeeded,
        nextBeacon: this.nextBeacon,
        gateOpen: this.gateOpen,
      },
      pulseActive: this.pulseAge >= 0,
      pulseRemaining: this.pulseAge >= 0 ? Math.max(0, this.pulseTravel + this.revealWindow - this.pulseAge) : 0,
      pulseCooldown: this.pulseCooldown,
      prompt: this.prompt,
      promptKey: this.promptKey,
      beaconOrder: this.beaconsNeeded,
      currentBeacon: Math.min(this.nextBeacon, this.beaconsNeeded),
      loading: false,
    });
  }
}

export const game = new Game();
