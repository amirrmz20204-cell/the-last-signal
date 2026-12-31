import * as THREE from 'three';

/**
 * Procedural third-person wanderer: hooded signal-bearer with a glowing Signal Core backpack.
 * All limbs are animated procedurally so the character works without external model downloads.
 */
export class PlayerAvatar {
  group = new THREE.Group();
  private torso = new THREE.Group();
  private head = new THREE.Group();
  private armL = new THREE.Group();
  private armR = new THREE.Group();
  private legL = new THREE.Group();
  private legR = new THREE.Group();
  private scarfA!: THREE.Mesh;
  private scarfB!: THREE.Mesh;
  private coreRingA!: THREE.Mesh;
  private coreRingB!: THREE.Mesh;
  private coreGlow!: THREE.Mesh;
  private coreLight!: THREE.PointLight;
  private trimMats: THREE.MeshStandardMaterial[] = [];
  private visorMat!: THREE.MeshStandardMaterial;
  private phase = 0;
  private blink = 0;
  private lastSpeed = 0;
  private jumpBlend = 0;
  private runBlend = 0;

  constructor(accent: number, accent2: number) {
    const suit = new THREE.MeshStandardMaterial({ color: 0x0b1622, metalness: 0.55, roughness: 0.42, envMapIntensity: 0.9 });
    const armor = new THREE.MeshStandardMaterial({ color: 0x21394a, metalness: 0.88, roughness: 0.24, envMapIntensity: 1.25 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x05090f, metalness: 0.4, roughness: 0.6 });
    const trim = new THREE.MeshStandardMaterial({
      color: 0x07151c,
      emissive: accent,
      emissiveIntensity: 1.1,
      metalness: 0.3,
      roughness: 0.3,
    });
    const trim2 = new THREE.MeshStandardMaterial({
      color: 0x120d08,
      emissive: accent2,
      emissiveIntensity: 0.95,
      metalness: 0.3,
      roughness: 0.35,
    });
    const visor = new THREE.MeshStandardMaterial({
      color: 0x9ffcff,
      emissive: 0xbffcff,
      emissiveIntensity: 2.4,
      metalness: 0.5,
      roughness: 0.1,
    });
    this.visorMat = visor;
    this.trimMats = [trim, trim2];

    const mesh = (
      geo: THREE.BufferGeometry,
      mat: THREE.Material,
      parent: THREE.Object3D,
      x = 0,
      y = 0,
      z = 0,
      sx = 1,
      sy = 1,
      sz = 1,
    ) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      m.scale.set(sx, sy, sz);
      m.castShadow = true;
      m.receiveShadow = true;
      parent.add(m);
      return m;
    };

    this.group.add(this.torso);
    // Legs attach at hip height, below torso.
    this.legL.position.set(-0.145, 0.86, 0);
    this.legR.position.set(0.145, 0.86, 0);
    this.group.add(this.legL, this.legR);

    const buildLeg = (leg: THREE.Group) => {
      mesh(new THREE.CapsuleGeometry(0.105, 0.34, 4, 10), suit, leg, 0, -0.23, 0);
      mesh(new THREE.CapsuleGeometry(0.09, 0.3, 4, 10), armor, leg, 0, -0.58, 0.015);
      mesh(new THREE.BoxGeometry(0.2, 0.13, 0.34), armor, leg, 0, -0.8, 0.06);
      mesh(new THREE.BoxGeometry(0.215, 0.035, 0.36), trim, leg, 0, -0.87, 0.06);
      mesh(new THREE.BoxGeometry(0.12, 0.16, 0.05), armor, leg, 0, -0.43, 0.1);
      mesh(new THREE.BoxGeometry(0.08, 0.04, 0.02), trim, leg, 0, -0.43, 0.13);
    };
    buildLeg(this.legL);
    buildLeg(this.legR);

    // Torso.
    mesh(new THREE.CapsuleGeometry(0.22, 0.34, 6, 14), suit, this.torso, 0, 1.28, 0, 1.0, 1.0, 0.72);
    mesh(new THREE.BoxGeometry(0.46, 0.34, 0.3), armor, this.torso, 0, 1.42, 0.01);
    mesh(new THREE.BoxGeometry(0.34, 0.26, 0.08), armor, this.torso, 0, 1.42, 0.16);
    mesh(new THREE.BoxGeometry(0.22, 0.045, 0.02), trim, this.torso, 0, 1.47, 0.21);
    mesh(new THREE.BoxGeometry(0.06, 0.105, 0.02), trim, this.torso, 0, 1.42, 0.21);
    mesh(new THREE.CylinderGeometry(0.27, 0.31, 0.12, 14), dark, this.torso, 0, 1.09, 0, 1, 1, 0.78);
    mesh(new THREE.TorusGeometry(0.235, 0.022, 8, 24), trim2, this.torso, 0, 1.13, 0).rotation.x = Math.PI / 2;
    // Belt pouches.
    mesh(new THREE.BoxGeometry(0.1, 0.12, 0.09), armor, this.torso, -0.25, 1.08, 0.08);
    mesh(new THREE.BoxGeometry(0.1, 0.12, 0.09), armor, this.torso, 0.25, 1.08, 0.08);

    // Head / hood.
    this.torso.add(this.head);
    this.head.position.set(0, 1.76, 0.01);
    mesh(new THREE.SphereGeometry(0.18, 18, 14), armor, this.head, 0, 0, 0, 1, 1.08, 1.02).castShadow = true;
    mesh(new THREE.BoxGeometry(0.235, 0.105, 0.13), dark, this.head, 0, 0.0, 0.125);
    mesh(new THREE.BoxGeometry(0.2, 0.052, 0.03), visor, this.head, 0, 0.005, 0.198);
    mesh(new THREE.BoxGeometry(0.24, 0.03, 0.06), trim, this.head, 0, 0.09, 0.15);
    // Hood shape: swept-back cone/cape.
    const hood = mesh(new THREE.ConeGeometry(0.24, 0.4, 8, 1, true), suit, this.head, 0, 0.1, -0.09);
    hood.rotation.x = -0.85;
    hood.scale.set(1.05, 1.0, 0.8);
    const hoodMat = suit.clone();
    hoodMat.side = THREE.DoubleSide;
    hood.material = hoodMat;
    // Antenna / sensor fin.
    mesh(new THREE.BoxGeometry(0.02, 0.17, 0.07), armor, this.head, 0.14, 0.12, -0.02).rotation.z = -0.25;
    mesh(new THREE.SphereGeometry(0.026, 8, 8), trim, this.head, 0.165, 0.215, -0.02);

    // Shoulders + arms.
    this.armL.position.set(-0.33, 1.55, 0);
    this.armR.position.set(0.33, 1.55, 0);
    this.torso.add(this.armL, this.armR);
    const buildArm = (arm: THREE.Group, side: number) => {
      mesh(new THREE.SphereGeometry(0.15, 12, 10), armor, arm, side * 0.035, 0.0, 0, 1.15, 0.85, 1.0);
      mesh(new THREE.BoxGeometry(0.08, 0.035, 0.2), trim, arm, side * 0.1, 0.04, 0);
      mesh(new THREE.CapsuleGeometry(0.085, 0.24, 4, 10), suit, arm, side * 0.02, -0.21, 0).rotation.z = side * 0.1;
      mesh(new THREE.CapsuleGeometry(0.075, 0.23, 4, 10), armor, arm, side * 0.02, -0.5, 0.03).rotation.x = -0.15;
      mesh(new THREE.TorusGeometry(0.078, 0.02, 6, 16), trim2, arm, side * 0.02, -0.39, 0.02).rotation.x = Math.PI / 2;
      mesh(new THREE.SphereGeometry(0.08, 10, 8), dark, arm, side * 0.02, -0.7, 0.07);
      mesh(new THREE.BoxGeometry(0.075, 0.03, 0.05), trim, arm, side * 0.02, -0.63, 0.12);
    };
    buildArm(this.armL, -1);
    buildArm(this.armR, 1);

    // Signal Core backpack.
    const pack = new THREE.Group();
    pack.position.set(0, 1.4, -0.26);
    this.torso.add(pack);
    mesh(new THREE.BoxGeometry(0.38, 0.46, 0.16), dark, pack, 0, 0, -0.03);
    mesh(new THREE.BoxGeometry(0.42, 0.08, 0.2), armor, pack, 0, 0.21, -0.03);
    mesh(new THREE.BoxGeometry(0.42, 0.08, 0.2), armor, pack, 0, -0.21, -0.03);
    mesh(new THREE.TorusGeometry(0.17, 0.03, 10, 28), trim, pack, 0, 0, -0.14);
    this.coreRingA = mesh(new THREE.TorusGeometry(0.215, 0.016, 8, 30), trim2, pack, 0, 0, -0.17);
    this.coreRingB = mesh(new THREE.TorusGeometry(0.26, 0.01, 6, 30), trim, pack, 0, 0, -0.2);
    const coreMat = new THREE.MeshBasicMaterial({ color: 0x8fe9e4 });
    this.coreGlow = mesh(new THREE.IcosahedronGeometry(0.1, 2), coreMat, pack, 0, 0, -0.14);
    this.coreLight = new THREE.PointLight(accent, 0.9, 7, 2);
    this.coreLight.position.set(0, 1.4, -0.5);
    this.torso.add(this.coreLight);
    // Side energy tubes.
    mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.3, 8), trim, pack, -0.22, 0, -0.05);
    mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.3, 8), trim, pack, 0.22, 0, -0.05);

    // Long scarf ribbons that trail behind the wanderer.
    const scarfMat = new THREE.MeshStandardMaterial({
      color: accent2,
      emissive: accent2,
      emissiveIntensity: 0.32,
      roughness: 0.75,
      metalness: 0.05,
      side: THREE.DoubleSide,
    });
    this.scarfA = mesh(new THREE.PlaneGeometry(0.15, 0.95, 1, 6), scarfMat, this.torso, -0.09, 1.38, -0.33);
    this.scarfA.geometry.translate(0, -0.475, 0);
    this.scarfA.rotation.x = 0.45;
    this.scarfB = mesh(new THREE.PlaneGeometry(0.1, 0.72, 1, 6), scarfMat, this.torso, -0.02, 1.48, -0.36);
    this.scarfB.geometry.translate(0, -0.36, 0);
    this.scarfB.rotation.x = 0.62;
    this.scarfB.rotation.z = 0.25;

    this.group.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        o.frustumCulled = true;
      }
    });
    this.group.scale.setScalar(1.0);
  }

  setAccent(accent: number, accent2: number) {
    this.trimMats[0].color.setHex(accent);
    this.trimMats[0].emissive.setHex(accent);
    this.trimMats[1].color.setHex(accent2);
    this.trimMats[1].emissive.setHex(accent2);
    this.coreLight.color.setHex(accent);
  }

  update(dt: number, time: number, speed: number, grounded: boolean, vy: number, energyPct: number, pulseGlow: number) {
    this.phase += dt * (3.0 + speed * 1.35);
    this.lastSpeed = speed;
    const targetRun = grounded && speed > 0.4 ? Math.min(1, speed / 6.5) : 0;
    const targetJump = grounded ? 0 : 1;
    this.runBlend += (targetRun - this.runBlend) * Math.min(1, dt * 10);
    this.jumpBlend += (targetJump - this.jumpBlend) * Math.min(1, dt * 9);

    const run = this.runBlend;
    const air = this.jumpBlend;
    const swing = Math.sin(this.phase) * run;
    const swing2 = Math.sin(this.phase + Math.PI) * run;

    // Legs.
    const legAmp = 0.72;
    this.legL.rotation.x = swing * legAmp + air * -0.35 + air * Math.max(-0.3, Math.min(0.35, -vy * 0.03));
    this.legR.rotation.x = swing2 * legAmp + air * 0.42 + air * Math.max(-0.25, Math.min(0.3, vy * 0.025));
    this.legL.rotation.z = 0;
    this.legR.rotation.z = 0;

    // Arms counter-swing, raised slightly in the air.
    this.armL.rotation.x = swing2 * 0.6 - air * 0.5;
    this.armR.rotation.x = swing * 0.6 - air * 0.7;
    this.armL.rotation.z = 0.12 + air * 0.35 - run * 0.08;
    this.armR.rotation.z = -0.12 - air * 0.35 + run * 0.08;

    // Torso bob and lean.
    const bob = Math.abs(Math.sin(this.phase)) * 0.055 * run + Math.sin(time * 1.7) * 0.012 * (1 - run);
    this.torso.position.y = bob;
    this.torso.rotation.x = 0.12 * run + air * (vy > 0 ? 0.08 : -0.05);
    this.torso.rotation.z = Math.sin(this.phase) * 0.035 * run;
    this.head.rotation.x = -0.08 * run - air * 0.08;

    // Scarf follows motion.
    this.scarfA.rotation.x = 0.42 + run * 0.78 + air * 0.55 + Math.sin(time * 2.6 + this.phase) * 0.11;
    this.scarfA.rotation.z = Math.sin(time * 1.9 + this.phase * 0.6) * 0.16 + run * 0.1;
    this.scarfB.rotation.x = 0.62 + run * 0.5 + air * 0.4 + Math.sin(time * 3.1 + 1.3) * 0.15;
    this.scarfB.rotation.z = 0.25 + Math.sin(time * 2.3 + 0.5) * 0.12;

    // Core animation.
    this.coreRingA.rotation.z = time * 0.9;
    this.coreRingB.rotation.z = -time * 1.35;
    this.coreRingA.rotation.x = Math.PI / 2 + Math.sin(time * 0.7) * 0.22;
    this.coreRingB.rotation.x = Math.sin(time * 0.5 + 1.2) * 0.3;
    const pulse = 1 + Math.sin(time * 4.2) * 0.06 + pulseGlow * 0.55 + (energyPct - 0.5) * 0.2;
    this.coreGlow.scale.setScalar(pulse);
    this.coreLight.intensity = 0.75 + pulseGlow * 4.5 + Math.sin(time * 3.1) * 0.15;
    this.visorMat.emissiveIntensity = 2.3 + Math.sin(time * 2.2) * 0.3 + pulseGlow * 1.2;
    this.blink += dt;
  }
}
