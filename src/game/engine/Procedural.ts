import * as THREE from 'three';
import type { Theme } from './themes';
import { fa } from '../../utils/format';

export type Rng = () => number;

export function mulberry32(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function rand(rng: Rng, min: number, max: number): number {
  return min + (max - min) * rng();
}
export function pick<T>(rng: Rng, arr: T[]): T {
  return arr[Math.floor(rng() * arr.length) % arr.length];
}

function makeCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

interface WorldTextures {
  panel: THREE.CanvasTexture;
  panelBump: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
  normal: THREE.CanvasTexture;
}

const textureCache = new Map<number, WorldTextures>();
const envCache = new Map<number, THREE.Texture>();
const numberCache = new Map<string, THREE.CanvasTexture>();
const glowCache = new Map<string, THREE.CanvasTexture>();

function hexCss(n: number): string {
  return '#' + n.toString(16).padStart(6, '0');
}

function createPanelTexture(theme: Theme): THREE.CanvasTexture {
  const S = 512;
  const [c, ctx] = makeCanvas(S);
  const rng = mulberry32(9000 + theme.id * 131);
  ctx.fillStyle = theme.panelBase;
  ctx.fillRect(0, 0, S, S);

  // Worn panel tiles.
  const cols = 4;
  const rows = 4;
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const w = S / cols;
      const h = S / rows;
      const shade = Math.floor(rand(rng, -14, 16));
      ctx.fillStyle = `rgba(${shade > 0 ? 160 : 0},${shade > 0 ? 210 : 0},${shade > 0 ? 220 : 0},${Math.abs(shade) / 130})`;
      ctx.fillRect(x * w + 3, y * h + 3, w - 6, h - 6);

      // Fine brushed metal streaks.
      for (let i = 0; i < 9; i++) {
        ctx.strokeStyle = `rgba(255,255,255,${rand(rng, 0.012, 0.045)})`;
        ctx.lineWidth = 1;
        const sy = y * h + rand(rng, 4, h - 4);
        ctx.beginPath();
        ctx.moveTo(x * w + rand(rng, 2, w * 0.4), sy);
        ctx.lineTo(x * w + rand(rng, w * 0.6, w - 2), sy + rand(rng, -1, 1));
        ctx.stroke();
      }
    }
  }

  // Panel seams.
  ctx.strokeStyle = 'rgba(0,0,0,0.55)';
  ctx.lineWidth = 5;
  for (let i = 0; i <= cols; i++) {
    ctx.beginPath();
    ctx.moveTo((i * S) / cols, 0);
    ctx.lineTo((i * S) / cols, S);
    ctx.stroke();
  }
  for (let i = 0; i <= rows; i++) {
    ctx.beginPath();
    ctx.moveTo(0, (i * S) / rows);
    ctx.lineTo(S, (i * S) / rows);
    ctx.stroke();
  }
  ctx.strokeStyle = theme.panelLine;
  ctx.lineWidth = 1;
  ctx.globalAlpha = 0.7;
  for (let i = 0; i <= cols; i++) {
    ctx.beginPath();
    ctx.moveTo((i * S) / cols + 3, 0);
    ctx.lineTo((i * S) / cols + 3, S);
    ctx.stroke();
  }
  for (let i = 0; i <= rows; i++) {
    ctx.beginPath();
    ctx.moveTo(0, (i * S) / rows + 3);
    ctx.lineTo(S, (i * S) / rows + 3);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // Emissive circuit / inlay traces.
  ctx.strokeStyle = theme.panelEdge;
  ctx.shadowColor = theme.panelEdge;
  ctx.shadowBlur = 8;
  for (let i = 0; i < 14; i++) {
    const x = Math.floor(rand(rng, 0, cols)) * (S / cols) + S / cols / 2;
    const y = Math.floor(rand(rng, 0, rows)) * (S / rows) + S / rows / 2;
    const len = rand(rng, 25, 85);
    const horiz = rng() > 0.5;
    ctx.globalAlpha = rand(rng, 0.25, 0.7);
    ctx.lineWidth = rand(rng, 1, 2.2);
    ctx.beginPath();
    ctx.moveTo(x - (horiz ? len / 2 : 0), y - (horiz ? 0 : len / 2));
    ctx.lineTo(x + (horiz ? len / 2 : 0), y + (horiz ? 0 : len / 2));
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, y, 3.5, 0, Math.PI * 2);
    ctx.fillStyle = theme.panelEdge;
    ctx.fill();
  }
  ctx.shadowBlur = 0;
  ctx.globalAlpha = 0.5;

  // Weathering streaks / rust / neon grime.
  const grime = theme.id === 1 ? '90,40,18' : theme.id === 2 ? '120,30,160' : theme.id === 3 ? '120,90,190' : '20,80,95';
  for (let i = 0; i < 34; i++) {
    const x = rand(rng, 0, S);
    const y = rand(rng, 0, S);
    const g = ctx.createLinearGradient(x, y, x + rand(rng, -18, 18), y + rand(rng, 30, 120));
    g.addColorStop(0, `rgba(${grime},${rand(rng, 0.08, 0.28)})`);
    g.addColorStop(1, `rgba(${grime},0)`);
    ctx.fillStyle = g;
    ctx.fillRect(x, y, rand(rng, 2, 8), rand(rng, 30, 120));
  }
  ctx.globalAlpha = 1;

  // Bright edge lines at every tile corner (machine-cut plate look).
  ctx.strokeStyle = 'rgba(255,255,255,0.07)';
  ctx.lineWidth = 1;
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const w = S / cols;
      const h = S / rows;
      ctx.strokeRect(x * w + 5, y * h + 5, w - 10, h - 10);
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function createRoughnessTexture(theme: Theme): THREE.CanvasTexture {
  const S = 256;
  const [c, ctx] = makeCanvas(S);
  const rng = mulberry32(4000 + theme.id * 91);
  const img = ctx.createImageData(S, S);
  // Tileable value-noise field for wet / worn metal variation.
  const N = 32;
  const grid: number[] = [];
  for (let i = 0; i < N * N; i++) grid.push(rng());
  const sample = (x: number, y: number) => {
    const fx = (x / S) * N;
    const fy = (y / S) * N;
    const x0 = Math.floor(fx) % N;
    const y0 = Math.floor(fy) % N;
    const x1 = (x0 + 1) % N;
    const y1 = (y0 + 1) % N;
    const tx = fx - Math.floor(fx);
    const ty = fy - Math.floor(fy);
    const sx = tx * tx * (3 - 2 * tx);
    const sy = ty * ty * (3 - 2 * ty);
    const a = grid[y0 * N + x0];
    const b = grid[y0 * N + x1];
    const cc = grid[y1 * N + x0];
    const d = grid[y1 * N + x1];
    return (a * (1 - sx) + b * sx) * (1 - sy) + (cc * (1 - sx) + d * sx) * sy;
  };
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const v = sample(x, y) * 0.65 + sample((x * 2) % S, (y * 2) % S) * 0.35;
      const g = Math.floor(THREE.MathUtils.clamp(0.28 + v * 0.62, 0, 1) * 255);
      const i = (y * S + x) * 4;
      img.data[i] = g;
      img.data[i + 1] = g;
      img.data[i + 2] = g;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

function createNormalTexture(seed: number): THREE.CanvasTexture {
  const S = 128;
  const [c, ctx] = makeCanvas(S);
  const rng = mulberry32(seed);
  const h = new Float32Array(S * S);
  for (let i = 0; i < h.length; i++) h[i] = rng();
  // Smooth the height field a few times.
  for (let pass = 0; pass < 3; pass++) {
    const copy = h.slice();
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        const l = copy[y * S + ((x + S - 1) % S)];
        const r = copy[y * S + ((x + 1) % S)];
        const u = copy[((y + S - 1) % S) * S + x];
        const d = copy[((y + 1) % S) * S + x];
        h[y * S + x] = (copy[y * S + x] * 2 + l + r + u + d) / 6;
      }
    }
  }
  const img = ctx.createImageData(S, S);
  const strength = 2.4;
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const dx = h[y * S + ((x + 1) % S)] - h[y * S + ((x + S - 1) % S)];
      const dy = h[((y + 1) % S) * S + x] - h[((y + S - 1) % S) * S + x];
      const nx = -dx * strength;
      const ny = -dy * strength;
      const nz = 1;
      const len = Math.hypot(nx, ny, nz);
      const i = (y * S + x) * 4;
      img.data[i] = ((nx / len) * 0.5 + 0.5) * 255;
      img.data[i + 1] = ((ny / len) * 0.5 + 0.5) * 255;
      img.data[i + 2] = ((nz / len) * 0.5 + 0.5) * 255;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export function getWorldTextures(theme: Theme): WorldTextures {
  let t = textureCache.get(theme.id);
  if (!t) {
    t = {
      panel: createPanelTexture(theme),
      roughness: createRoughnessTexture(theme),
      normal: createNormalTexture(1300 + theme.id * 77),
      panelBump: createRoughnessTexture(theme),
    };
    t.panel.repeat.set(2, 2);
    t.roughness.repeat.set(3, 3);
    t.normal.repeat.set(3, 3);
    textureCache.set(theme.id, t);
  }
  return t;
}

export function getEnvMap(renderer: THREE.WebGLRenderer, theme: Theme): THREE.Texture {
  let env = envCache.get(theme.id);
  if (env) return env;
  const envScene = new THREE.Scene();
  const sphere = new THREE.Mesh(
    new THREE.SphereGeometry(40, 24, 16),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(theme.skyHorizon).multiplyScalar(0.22), side: THREE.BackSide }),
  );
  envScene.add(sphere);

  const panel = (color: number, intensity: number, pos: [number, number, number], scale: [number, number], lookAt = [0, 0, 0]) => {
    const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(intensity), side: THREE.DoubleSide });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
    m.position.set(...pos);
    m.scale.set(scale[0], scale[1], 1);
    m.lookAt(lookAt[0], lookAt[1], lookAt[2]);
    envScene.add(m);
  };
  // Studio-style softboxes tinted by the world palette.
  panel(theme.envTop, 4.6, [0, 16, 0], [26, 26]);
  panel(theme.envAccent, 3.4, [18, 4, -10], [12, 8]);
  panel(theme.envAccent, 2.4, [-20, 2, 8], [11, 6]);
  panel(theme.envWarm, 3.8, [6, 6, 20], [14, 7]);
  panel(theme.envAccent, 1.8, [-8, -4, -22], [16, 4]);
  // Thin light bars to create sharp reflections.
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    panel(i % 2 === 0 ? theme.envAccent : theme.envWarm, 5.5, [Math.cos(a) * 22, 7 + (i % 3) * 2, Math.sin(a) * 22], [0.6, 12]);
  }
  const pmrem = new THREE.PMREMGenerator(renderer);
  const target = pmrem.fromScene(envScene, 0.035, 0.1, 120);
  env = target.texture;
  envCache.set(theme.id, env);
  pmrem.dispose();
  envScene.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (mesh.isMesh) {
      mesh.geometry.dispose();
      (mesh.material as THREE.Material).dispose();
    }
  });
  return env;
}

export function makeNumberTexture(value: number, color: string): THREE.CanvasTexture {
  const key = `${value}:${color}`;
  const cached = numberCache.get(key);
  if (cached) return cached;
  const S = 256;
  const [c, ctx] = makeCanvas(S);
  ctx.clearRect(0, 0, S, S);
  const grad = ctx.createRadialGradient(S / 2, S / 2, 10, S / 2, S / 2, 120);
  grad.addColorStop(0, 'rgba(4,10,18,0.92)');
  grad.addColorStop(0.62, 'rgba(4,10,18,0.55)');
  grad.addColorStop(1, 'rgba(4,10,18,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, S, S);
  ctx.beginPath();
  ctx.arc(S / 2, S / 2, 94, 0, Math.PI * 2);
  ctx.strokeStyle = color;
  ctx.lineWidth = 4;
  ctx.shadowColor = color;
  ctx.shadowBlur = 18;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(S / 2, S / 2, 82, 0, Math.PI * 2);
  ctx.lineWidth = 1.5;
  ctx.globalAlpha = 0.6;
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#f4fdff';
  ctx.shadowColor = color;
  ctx.shadowBlur = 26;
  ctx.font = '900 128px Vazirmatn, Tahoma, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(fa(value), S / 2, S / 2 + 8);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  numberCache.set(key, tex);
  return tex;
}

export function makeGlowTexture(color: string): THREE.CanvasTexture {
  const cached = glowCache.get(color);
  if (cached) return cached;
  const S = 256;
  const [c, ctx] = makeCanvas(S);
  const g = ctx.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.18, color);
  g.addColorStop(0.48, color + 'aa');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  glowCache.set(color, tex);
  return tex;
}

export function makeTextTexture(text: string, color: string, width = 512, height = 128, fontSize = 56, weight = 700): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(4);
  c.width = width;
  c.height = height;
  ctx.clearRect(0, 0, width, height);
  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `${weight} ${fontSize}px Vazirmatn, Tahoma, sans-serif`;
  ctx.shadowColor = color;
  ctx.shadowBlur = 18;
  ctx.fillStyle = '#f6feff';
  ctx.fillText(text, width / 2, height / 2 + 2);
  ctx.shadowBlur = 0;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function cssHex(n: number): string {
  return hexCss(n);
}
