import type { GapKind, LevelDef } from '../types';
import { mulberry32, rand, type Rng } from './Procedural';

export interface MovingMotion {
  ax: number;
  ay: number;
  az: number;
  bx: number;
  by: number;
  bz: number;
  speed: number;
  phase: number;
}

export type PlatformKind = 'start' | 'main' | 'end' | 'bridge' | 'hidden' | 'moving';

export interface PlatformDef {
  id: number;
  x: number;
  y: number; // top surface
  z: number;
  w: number;
  d: number;
  h: number;
  yaw: number;
  kind: PlatformKind;
  hidden: boolean;
  nodeIndex: number;
  moving?: MovingMotion;
}

export interface ShardDef {
  id: number;
  x: number;
  y: number;
  z: number;
  hidden: boolean;
}

export interface BeaconDef {
  id: number;
  order: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  hidden: boolean;
}

export interface HazardDef {
  id: number;
  x: number;
  y: number;
  z: number;
  radius: number;
  period: number;
  phase: number;
}

export interface GateDef {
  x: number;
  y: number;
  z: number;
  yaw: number;
  radius: number;
}

export interface GeneratedLevel {
  def: LevelDef;
  platforms: PlatformDef[];
  shards: ShardDef[];
  beacons: BeaconDef[];
  hazards: HazardDef[];
  gate: GateDef;
  start: { x: number; y: number; z: number };
  startDir: { x: number; z: number };
  center: { x: number; z: number };
  radius: number;
  gapKinds: GapKind[];
  nodeCenters: Array<{ x: number; y: number; z: number; yaw: number; w: number; d: number }>;
}

export function movingState(p: PlatformDef, t: number): { x: number; y: number; z: number; s: number } {
  const m = p.moving!;
  const s = 0.5 - 0.5 * Math.cos(m.phase + t * m.speed);
  return {
    x: m.ax + (m.bx - m.ax) * s,
    y: m.ay + (m.by - m.ay) * s,
    z: m.az + (m.bz - m.az) * s,
    s,
  };
}

function localPoint(x: number, y: number, z: number, yaw: number, lx: number, lz: number) {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  return { x: x + lx * c + lz * s, y, z: z - lx * s + lz * c };
}

function halfAlong(w: number, d: number, yaw: number, dir: { x: number; z: number }): number {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const lx = dir.x * c - dir.z * s;
  const lz = dir.x * s + dir.z * c;
  return Math.abs(lx) * (w / 2) + Math.abs(lz) * (d / 2);
}

export function generateLevel(def: LevelDef): GeneratedLevel {
  const rng: Rng = mulberry32(def.seed);
  const N = def.nodes;
  const nodes: Array<{ x: number; y: number; z: number; yaw: number; w: number; d: number }> = [];

  // Start island.
  nodes.push({ x: 0, y: 0, z: 0, yaw: 0, w: 9.5, d: 9.0 });

  const gapCount = N - 1;
  const kinds: GapKind[] = new Array(gapCount).fill('solid');
  const specials: GapKind[] = [
    ...Array(Math.min(def.hiddenCount, gapCount)).fill('hidden'),
    ...Array(Math.min(def.movingCount, gapCount)).fill('moving'),
    ...Array(Math.min(def.jumpCount, gapCount)).fill('jump'),
  ];
  // Shuffle special kinds, but never let the first gap of a level be a moving platform.
  for (let i = specials.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [specials[i], specials[j]] = [specials[j], specials[i]];
  }
  specials.slice(0, gapCount).forEach((k, i) => {
    // Spread specials out instead of dumping them all at the start.
    const spread = Math.min(gapCount - 1, Math.floor(((i + 0.5) / Math.max(1, specials.length)) * gapCount));
    let idx = spread;
    while (kinds[idx] !== 'solid' && idx < gapCount) idx++;
    if (idx >= gapCount) {
      idx = kinds.findIndex((x) => x === 'solid');
      if (idx < 0) return;
    }
    kinds[idx] = k;
  });
  if (gapCount > 1 && kinds[0] === 'moving') {
    const swap = kinds.findIndex((k, i) => i > 0 && k === 'solid');
    if (swap > 0) {
      kinds[swap] = 'moving';
      kinds[0] = 'solid';
    }
  }

  let heading = rand(rng, -0.22, 0.22);
  let turnSign = rng() > 0.5 ? 1 : -1;
  let h = 0;
  const directions: Array<{ x: number; z: number; yaw: number }> = [];

  for (let i = 0; i < gapCount; i++) {
    const prev = nodes[i];
    const kind = kinds[i];
    // Change heading smoothly so the path snakes across the skyline.
    if (i > 0) {
      if (Math.abs(heading) > 0.92) turnSign = -Math.sign(heading);
      const step = rand(rng, 0.34, 0.72);
      heading += step * turnSign;
      if (rng() < 0.16) turnSign *= -1;
    }
    heading = Math.max(-1.15, Math.min(1.15, heading));
    const yaw = heading;
    const dir = { x: Math.sin(heading), z: Math.cos(heading) };

    const big = kind !== 'jump';
    const w = big ? rand(rng, 7.4, 9.0) : rand(rng, 6.2, 7.4);
    const d = big ? rand(rng, 7.2, 8.8) : rand(rng, 6.4, 7.4);

    const halfPrev = halfAlong(prev.w, prev.d, prev.yaw, dir) || 0;
    const halfNext = halfAlong(w, d, yaw, dir);
    let gapLen: number;
    if (kind === 'jump') gapLen = rand(rng, 3.0, 3.7);
    else if (kind === 'moving') gapLen = rand(rng, 8.6, 10.2);
    else if (kind === 'hidden') gapLen = rand(rng, 7.8, 9.8);
    else gapLen = rand(rng, 7.4, 9.4);
    const dist = halfPrev + halfNext + gapLen;

    let dy: number;
    if (kind === 'jump') dy = rand(rng, -0.35, 0.7);
    else if (kind === 'moving') dy = rand(rng, -0.5, 0.6);
    else dy = rand(rng, -1.0, 1.0);

    const x = prev.x + dir.x * dist;
    const z = prev.z + dir.z * dist;
    let y = h;
    if (i > 0) {
      y = h + dy;
      if (y > 5.5) y = 5.5 - rand(rng, 0, 0.4);
      if (y < -1.4) y = -1.4 + rand(rng, 0, 0.4);
    }
    h = y;
    nodes.push({ x, y, z, yaw, w, d });
    directions.push({ x: dir.x, z: dir.z, yaw });
  }

  // End platform gets a wider landing pad for the gate.
  const endNode = nodes[N - 1];
  endNode.w = Math.max(endNode.w, 10.5);
  endNode.d = Math.max(endNode.d, 10.0);

  const platforms: PlatformDef[] = [];
  let pid = 0;
  const hiddenPieces: PlatformDef[] = [];
  const movingPieces: PlatformDef[] = [];

  nodes.forEach((n, idx) => {
    platforms.push({
      id: pid++,
      x: n.x,
      y: n.y,
      z: n.z,
      w: n.w,
      d: n.d,
      h: idx === N - 1 ? 2.2 : 1.7,
      yaw: n.yaw,
      kind: idx === 0 ? 'start' : idx === N - 1 ? 'end' : 'main',
      hidden: false,
      nodeIndex: idx,
    });
  });

  // Bridges and hazards.
  for (let i = 0; i < gapCount; i++) {
    const prev = nodes[i];
    const next = nodes[i + 1];
    const d0 = directions[i];
    const dir = { x: d0.x, z: d0.z };
    const yaw = Math.atan2(dir.x, dir.z);
    const halfPrev = halfAlong(prev.w, prev.d, prev.yaw, dir);
    const halfNext = halfAlong(next.w, next.d, next.yaw, dir);
    const edgeA = { x: prev.x + dir.x * halfPrev, y: prev.y, z: prev.z + dir.z * halfPrev };
    const edgeB = { x: next.x - dir.x * halfNext, y: next.y, z: next.z - dir.z * halfNext };
    const gapVec = { x: edgeB.x - edgeA.x, y: edgeB.y - edgeA.y, z: edgeB.z - edgeA.z };
    const gapLen = Math.hypot(gapVec.x, gapVec.z);
    const kind = kinds[i];

    if (kind === 'solid' || kind === 'hidden') {
      const pieces = Math.max(2, Math.ceil(gapLen / 3.1));
      const hidden = kind === 'hidden';
      for (let k = 0; k < pieces; k++) {
        const t = (k + 0.5) / pieces;
        const p: PlatformDef = {
          id: pid++,
          x: edgeA.x + gapVec.x * t,
          y: edgeA.y + gapVec.y * t - 0.02,
          z: edgeA.z + gapVec.z * t,
          w: hidden ? 3.2 : 3.0,
          d: gapLen / pieces + 0.16,
          h: 0.38,
          yaw,
          kind: hidden ? 'hidden' : 'bridge',
          hidden,
          nodeIndex: -1,
        };
        platforms.push(p);
        if (hidden) hiddenPieces.push(p);
      }
    } else if (kind === 'moving') {
      const inset = 1.95;
      const m: MovingMotion = {
        ax: edgeA.x + dir.x * inset,
        ay: edgeA.y,
        az: edgeA.z + dir.z * inset,
        bx: edgeB.x - dir.x * inset,
        by: edgeB.y,
        bz: edgeB.z - dir.z * inset,
        speed: rand(rng, 0.52, 0.8) * (1 + def.world * 0.05),
        phase: rng() * Math.PI * 2,
      };
      const p: PlatformDef = {
        id: pid++,
        x: m.ax,
        y: m.ay,
        z: m.az,
        w: 3.9,
        d: 3.9,
        h: 0.45,
        yaw,
        kind: 'moving',
        hidden: false,
        nodeIndex: -1,
        moving: m,
      };
      platforms.push(p);
      movingPieces.push(p);
    }
  }

  // Shards: visible ones on a spread of main islands, hidden ones over hidden bridges or ledges.
  const shards: ShardDef[] = [];
  let sid = 0;
  const totalShards = def.shards + 2;
  for (let s = 0; s < totalShards; s++) {
    const hidden = s >= def.shards || s % 3 === 2;
    if (hidden && hiddenPieces.length > 0 && s % 2 === 0) {
      const piece = hiddenPieces[sid % hiddenPieces.length];
      shards.push({ id: sid++, x: piece.x, y: piece.y + 1.35, z: piece.z, hidden: true });
    } else {
      const ni = Math.min(N - 1, Math.floor(((s + 0.35) / totalShards) * (N - 1)) + 0);
      const node = nodes[Math.max(0, ni)];
      const side = s % 2 === 0 ? 1 : -1;
      const off = localPoint(node.x, node.y, node.z, node.yaw, side * (node.w / 2 - 1.35), rand(rng, -node.d * 0.22, node.d * 0.22));
      shards.push({ id: sid++, x: off.x, y: node.y + 1.35, z: off.z, hidden });
    }
  }

  // Beacons (resonators) on distinct islands, in a fixed order.
  const beacons: BeaconDef[] = [];
  const availableForBeacons = Math.max(1, N - 2);
  for (let b = 0; b < def.beacons; b++) {
    const ni = 1 + Math.min(availableForBeacons - 1, Math.floor((b * availableForBeacons) / def.beacons));
    const node = nodes[ni];
    const side = b % 2 === 0 ? 1 : -1;
    const off = localPoint(node.x, node.y, node.z, node.yaw, side * (node.w * 0.29), -node.d * 0.16);
    beacons.push({ id: b, order: b + 1, x: off.x, y: node.y, z: off.z, yaw: node.yaw + (rng() - 0.5) * 0.5, hidden: true });
  }

  // Hazards: periodic vents of scalding steam / molten slag / plasma.
  const hazards: HazardDef[] = [];
  for (let hz = 0; hz < def.hazardCount; hz++) {
    const ni = 1 + Math.min(N - 3, Math.floor(((hz + 0.7) * (N - 2)) / Math.max(1, def.hazardCount))) ;
    const node = nodes[Math.max(0, Math.min(N - 2, ni))];
    const side = hz % 2 === 0 ? -1 : 1;
    const off = localPoint(node.x, node.y, node.z, node.yaw, side * (node.w * 0.22), node.d * 0.2);
    // Do not block a beacon.
    const clash = beacons.some((b) => Math.hypot(b.x - off.x, b.z - off.z) < 2.6);
    hazards.push({
      id: hz,
      x: off.x,
      y: node.y,
      z: off.z,
      radius: clash ? 1.25 : 1.55,
      period: rand(rng, 3.8, 5.4),
      phase: rng() * 5,
    });
  }

  const end = nodes[N - 1];
  const gateOff = localPoint(end.x, end.y, end.z, end.yaw, 0, end.d * 0.18);
  const gate: GateDef = { x: gateOff.x, y: end.y, z: gateOff.z, yaw: end.yaw, radius: 3.1 };

  const firstDir = directions[0];
  const startPos = localPoint(nodes[0].x, nodes[0].y, nodes[0].z, nodes[0].yaw, 0, -nodes[0].d * 0.22);

  const cx = nodes.reduce((a, n) => a + n.x, 0) / N;
  const cz = nodes.reduce((a, n) => a + n.z, 0) / N;
  const radius = Math.max(40, Math.max(...nodes.map((n) => Math.hypot(n.x - cx, n.z - cz))) + 30);

  return {
    def,
    platforms,
    shards,
    beacons,
    hazards,
    gate,
    start: { x: startPos.x, y: startPos.y, z: startPos.z },
    startDir: { x: firstDir.x, z: firstDir.z },
    center: { x: cx, z: cz },
    radius,
    gapKinds: kinds,
    nodeCenters: nodes,
  };
}
