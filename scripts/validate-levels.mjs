// Generates every level and checks that the platforming chain and objectives are structurally valid.
// Run with: npm run validate:levels
import { createServer } from 'vite';

const server = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
try {
  const { LEVELS } = await server.ssrLoadModule('/src/game/levels.ts');
  const { generateLevel } = await server.ssrLoadModule('/src/game/engine/LevelGenerator.ts');
  let failed = 0;
  for (const def of LEVELS) {
    const g = generateLevel(def);
    const errors = [];
    const fin = (n) => Number.isFinite(n);
    const allNums = [
      g.start.x, g.start.y, g.start.z, g.gate.x, g.gate.y, g.gate.z,
      ...g.platforms.flatMap((p) => [p.x, p.y, p.z, p.w, p.d, p.h, p.yaw]),
      ...g.shards.flatMap((s) => [s.x, s.y, s.z]),
      ...g.beacons.flatMap((b) => [b.x, b.y, b.z]),
      ...g.hazards.flatMap((h) => [h.x, h.y, h.z]),
    ];
    if (!allNums.every(fin)) errors.push('non-finite coordinate');

    const gapKinds = g.gapKinds;
    const countKind = (k) => gapKinds.filter((x) => x === k).length;
    if (countKind('hidden') !== Math.min(def.hiddenCount, gapKinds.length)) errors.push(`hidden gaps ${countKind('hidden')} != ${def.hiddenCount}`);
    if (countKind('moving') !== Math.min(def.movingCount, gapKinds.length)) errors.push(`moving gaps ${countKind('moving')} != ${def.movingCount}`);
    if (countKind('jump') !== Math.min(def.jumpCount, gapKinds.length)) errors.push(`jump gaps ${countKind('jump')} != ${def.jumpCount}`);

    if (g.nodeCenters.length !== def.nodes) errors.push('node count mismatch');
    if (g.beacons.length !== def.beacons) errors.push('beacon count mismatch');
    if (g.hazards.length !== def.hazardCount) errors.push('hazard count mismatch');
    if (g.shards.length !== def.shards + 2) errors.push('shard count mismatch');
    const visibleShards = g.shards.filter((s) => !s.hidden).length;
    if (visibleShards < Math.min(2, def.shards)) errors.push('not enough always-visible shards');

    // Beacons must sit on distinct main islands and inside the platform footprint.
    const beaconNodes = new Set();
    for (const b of g.beacons) {
      const node = g.nodeCenters.reduce((best, n) => (Math.hypot(n.x - b.x, n.z - b.z) < Math.hypot(best.x - b.x, best.z - b.z) ? n : best), g.nodeCenters[0]);
      const key = g.nodeCenters.indexOf(node);
      if (key === 0 || key === g.nodeCenters.length - 1) errors.push('beacon on start/end island');
      if (beaconNodes.has(key)) errors.push('two beacons on one island');
      beaconNodes.add(key);
      const dx = b.x - node.x, dz = b.z - node.z;
      const lx = dx * Math.cos(node.yaw) - dz * Math.sin(node.yaw);
      const lz = dx * Math.sin(node.yaw) + dz * Math.cos(node.yaw);
      if (Math.abs(lx) > node.w / 2 - 0.4 || Math.abs(lz) > node.d / 2 - 0.4) errors.push('beacon outside island');
    }

    // Check that gaps between consecutive islands are actually bridged or jumpable.
    const gapReport = [];
    for (let i = 0; i < def.nodes - 1; i++) {
      const a = g.nodeCenters[i], b = g.nodeCenters[i + 1];
      const dist = Math.hypot(b.x - a.x, b.z - a.z);
      const dirx = (b.x - a.x) / dist, dirz = (b.z - a.z) / dist;
      const halfAlong = (n) => {
        const c = Math.cos(n.yaw), s = Math.sin(n.yaw);
        const lx = dirx * c - dirz * s;
        const lz = dirx * s + dirz * c;
        return Math.abs(lx) * (n.w / 2) + Math.abs(lz) * (n.d / 2);
      };
      const exactGap = dist - halfAlong(a) - halfAlong(b);
      const kind = gapKinds[i];
      const between = g.platforms.filter((p) => p.nodeIndex === -1 && (() => {
        // Rough check: a bridge platform lies near the segment between the two islands.
        const abx = b.x - a.x, abz = b.z - a.z;
        const t = ((p.x - a.x) * abx + (p.z - a.z) * abz) / (abx * abx + abz * abz);
        if (t < 0.05 || t > 0.95) return false;
        const px = a.x + abx * t, pz = a.z + abz * t;
        return Math.hypot(px - p.x, pz - p.z) < 2.5;
      })());
      if (kind === 'jump') {
        const gap = exactGap;
        gapReport.push(`J:${gap.toFixed(1)}`);
        if (gap > 3.85) errors.push(`jump gap too wide at ${i}: ${gap.toFixed(2)}`);
      } else {
        gapReport.push(`${kind[0].toUpperCase()}:${between.length}`);
        const pieces = between.filter((p) => (kind === 'hidden' ? p.kind === 'hidden' : kind === 'moving' ? p.kind === 'moving' : p.kind === 'bridge'));
        if (pieces.length === 0) errors.push(`gap ${i} (${kind}) has no bridge pieces`);
      }
    }

    const line = `${def.id + 1}. [${def.world + 1}-${def.index + 1}] ${def.name} | platforms ${g.platforms.length} | shards ${g.shards.length} (req ${def.shards}) | beacons ${g.beacons.length} | gaps ${gapReport.join(' ')}`;
    console.log(line);
    if (errors.length) {
      failed++;
      console.error('   ERRORS:', errors.join('; '));
    }
  }
  console.log(failed === 0 ? `OK — all ${LEVELS.length} levels generated and validated.` : `FAILED — ${failed} levels have problems.`);
  process.exitCode = failed === 0 ? 0 : 1;
} finally {
  await server.close();
}
