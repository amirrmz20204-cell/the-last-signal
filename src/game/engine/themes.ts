import type { WorldId } from '../types';

export interface Theme {
  id: WorldId;
  accent: number;
  accent2: number;
  accentCss: string;
  accent2Css: string;
  skyTop: number;
  skyHorizon: number;
  skyBottom: number;
  sunDir: [number, number, number];
  sunColor: number;
  sunIntensity: number;
  keyColor: number;
  keyIntensity: number;
  planetDir: [number, number, number];
  planetColor: number;
  planetAmount: number;
  stars: number;
  cloud: number;
  fov: number;
  fogColor: number;
  fogDensity: number;
  fogNear: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  waterDeep: number;
  waterShallow: number;
  waterMode: number;
  envTop: number;
  envAccent: number;
  envWarm: number;
  envIntensity: number;
  platformColor: number;
  platformMetalness: number;
  platformRoughness: number;
  panelBase: string;
  panelLine: string;
  panelEdge: string;
  gradeShadow: [number, number, number];
  gradeHighlight: [number, number, number];
  saturation: number;
  exposure: number;
  particleMode: number;
  particleColorA: number;
  particleColorB: number;
  particleSpeed: number;
  particleSize: number;
  particleCount: number;
  waterY: number;
  dropY: number;
}

export const THEMES: Record<WorldId, Theme> = {
  0: {
    id: 0,
    accent: 0x42f5e6,
    accent2: 0xf1b56b,
    accentCss: '#42f5e6',
    accent2Css: '#f1b56b',
    skyTop: 0x04101c,
    skyHorizon: 0x1b4b5c,
    skyBottom: 0x061019,
    sunDir: [-0.52, 0.13, -0.84],
    sunColor: 0xffd39c,
    sunIntensity: 2.8,
    keyColor: 0xffd3a6,
    keyIntensity: 2.6,
    planetDir: [0.45, 0.62, -0.64],
    planetColor: 0x83c7d8,
    planetAmount: 0.65,
    stars: 0.45,
    cloud: 0.8,
    fov: 56,
    fogColor: 0x0b202c,
    fogDensity: 0.0115,
    fogNear: 10,
    hemiSky: 0x7db7d8,
    hemiGround: 0x07151c,
    hemiIntensity: 0.95,
    waterDeep: 0x031019,
    waterShallow: 0x0c3b4b,
    waterMode: 0,
    envTop: 0x9fd9ee,
    envAccent: 0x2ad9d0,
    envWarm: 0xffb16a,
    envIntensity: 1.05,
    platformColor: 0x1b3342,
    platformMetalness: 0.72,
    platformRoughness: 0.26,
    panelBase: '#162a38',
    panelLine: '#2d6c7e',
    panelEdge: '#67e9e2',
    gradeShadow: [0.9, 1.0, 1.1],
    gradeHighlight: [1.08, 1.0, 0.92],
    saturation: 1.08,
    exposure: 1.02,
    particleMode: 0,
    particleColorA: 0x7ff5ec,
    particleColorB: 0xffd9a8,
    particleSpeed: 0.35,
    particleSize: 6,
    particleCount: 1300,
    waterY: -13,
    dropY: -22,
  },
  1: {
    id: 1,
    accent: 0xffa64d,
    accent2: 0xff4b2e,
    accentCss: '#ffb057',
    accent2Css: '#ff5e3a',
    skyTop: 0x170805,
    skyHorizon: 0x843414,
    skyBottom: 0x0d0605,
    sunDir: [0.28, 0.2, -0.94],
    sunColor: 0xff9b52,
    sunIntensity: 3.1,
    keyColor: 0xffb37a,
    keyIntensity: 2.5,
    planetDir: [-0.5, 0.48, -0.7],
    planetColor: 0xa53d22,
    planetAmount: 0.4,
    stars: 0.12,
    cloud: 1.0,
    fov: 56,
    fogColor: 0x2d150d,
    fogDensity: 0.0125,
    fogNear: 8,
    hemiSky: 0xffa86b,
    hemiGround: 0x160806,
    hemiIntensity: 0.8,
    waterDeep: 0x130504,
    waterShallow: 0x6e2108,
    waterMode: 1,
    envTop: 0xffb47a,
    envAccent: 0xff7a2f,
    envWarm: 0xffd08a,
    envIntensity: 1.1,
    platformColor: 0x3b2922,
    platformMetalness: 0.82,
    platformRoughness: 0.38,
    panelBase: '#2a1c18',
    panelLine: '#6c4632',
    panelEdge: '#ff9d4f',
    gradeShadow: [1.02, 0.96, 0.94],
    gradeHighlight: [1.09, 1.0, 0.88],
    saturation: 1.1,
    exposure: 1.02,
    particleMode: 1,
    particleColorA: 0xff8a34,
    particleColorB: 0xffe0a0,
    particleSpeed: 1.1,
    particleSize: 7,
    particleCount: 1200,
    waterY: -12,
    dropY: -21,
  },
  2: {
    id: 2,
    accent: 0xff4fd8,
    accent2: 0x6fd6ff,
    accentCss: '#ff4fd8',
    accent2Css: '#7a6bff',
    skyTop: 0x070212,
    skyHorizon: 0x3a145c,
    skyBottom: 0x040109,
    sunDir: [-0.2, 0.55, -0.81],
    sunColor: 0xff7ae6,
    sunIntensity: 2.1,
    keyColor: 0xcf9bff,
    keyIntensity: 1.7,
    planetDir: [0.52, 0.42, -0.74],
    planetColor: 0x5e42d9,
    planetAmount: 0.55,
    stars: 0.30,
    cloud: 0.45,
    fov: 58,
    fogColor: 0x120723,
    fogDensity: 0.0135,
    fogNear: 8,
    hemiSky: 0xc77bff,
    hemiGround: 0x06020f,
    hemiIntensity: 0.85,
    waterDeep: 0x070213,
    waterShallow: 0x24104d,
    waterMode: 2,
    envTop: 0xb78cff,
    envAccent: 0xff3fd0,
    envWarm: 0x39b9ff,
    envIntensity: 1.15,
    platformColor: 0x1b1333,
    platformMetalness: 0.78,
    platformRoughness: 0.2,
    panelBase: '#160f2c',
    panelLine: '#5a2c86',
    panelEdge: '#ff5fdb',
    gradeShadow: [0.96, 0.9, 1.12],
    gradeHighlight: [1.08, 0.98, 1.02],
    saturation: 1.14,
    exposure: 1.04,
    particleMode: 2,
    particleColorA: 0xff59da,
    particleColorB: 0x6fd6ff,
    particleSpeed: 0.65,
    particleSize: 6.5,
    particleCount: 1300,
    waterY: -12,
    dropY: -21,
  },
  3: {
    id: 3,
    accent: 0xffd27a,
    accent2: 0xb37dff,
    accentCss: '#ffd27a',
    accent2Css: '#b06bff',
    skyTop: 0x03020c,
    skyHorizon: 0x30184c,
    skyBottom: 0x05020c,
    sunDir: [0.4, 0.3, -0.86],
    sunColor: 0xffe0b0,
    sunIntensity: 3.3,
    keyColor: 0xffe2bd,
    keyIntensity: 2.7,
    planetDir: [-0.42, 0.3, -0.86],
    planetColor: 0x8a5cff,
    planetAmount: 0.95,
    stars: 1.0,
    cloud: 0.6,
    fov: 57,
    fogColor: 0x130b26,
    fogDensity: 0.0102,
    fogNear: 12,
    hemiSky: 0xa98cff,
    hemiGround: 0x07030f,
    hemiIntensity: 0.85,
    waterDeep: 0x04020e,
    waterShallow: 0x2a144e,
    waterMode: 3,
    envTop: 0xc4b6ff,
    envAccent: 0xffc56b,
    envWarm: 0x9a5cff,
    envIntensity: 1.15,
    platformColor: 0x282238,
    platformMetalness: 0.82,
    platformRoughness: 0.24,
    panelBase: '#1e1a2e',
    panelLine: '#6c5a98',
    panelEdge: '#ffd27a',
    gradeShadow: [0.94, 0.93, 1.1],
    gradeHighlight: [1.08, 1.0, 0.93],
    saturation: 1.1,
    exposure: 1.03,
    particleMode: 3,
    particleColorA: 0xffe1ac,
    particleColorB: 0xb78aff,
    particleSpeed: 0.3,
    particleSize: 6,
    particleCount: 1700,
    waterY: -15,
    dropY: -24,
  },
};

export const TONE_COLORS: Record<string, number> = {
  cyan: 0x42f5e6,
  amber: 0xffb057,
  violet: 0xff5fdb,
  crimson: 0xffd27a,
};
