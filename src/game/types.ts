export type Quality = 'low' | 'medium' | 'high';

export type WorldId = 0 | 1 | 2 | 3;

export type GapKind = 'solid' | 'hidden' | 'moving' | 'jump';

export interface LevelDef {
  id: number;
  world: WorldId;
  index: number;
  name: string;
  subtitle: string;
  story: string;
  seed: number;
  /** Number of platforms in the main chain. */
  nodes: number;
  /** Number of signal shards needed to open the exit gate. */
  shards: number;
  /** Number of signal resonators that must be activated in order. */
  beacons: number;
  hiddenCount: number;
  movingCount: number;
  jumpCount: number;
  hazardCount: number;
  /** Visibility window of a pulse, in seconds. */
  revealWindow: number;
  /** Time limit in seconds. 0 means no limit. */
  timeLimit: number;
  /** Base par time in seconds, used for the rating. */
  parTime: number;
  tone: 'cyan' | 'amber' | 'violet' | 'crimson';
  difficulty: 1 | 2 | 3 | 4 | 5;
}

export interface WorldDef {
  id: WorldId;
  name: string;
  englishName: string;
  tagline: string;
  description: string;
  accent: string;
  accent2: string;
  bg: string;
  gradient: string;
  motif: string;
  mechanic: string;
}

export interface UpgradeState {
  capacity: number;
  radius: number;
  recharge: number;
  shield: number;
}

export interface Settings {
  quality: Quality;
  master: number;
  music: number;
  sfx: number;
  sensitivity: number;
  damageFlash: boolean;
  showHints: boolean;
}

export interface LevelRecord {
  completed: boolean;
  bestTime: number;
  bestRank: 'S' | 'A' | 'B' | 'C' | '';
  bestShards: number;
}

export interface Progress {
  unlockedLevel: number;
  lastLevel: number;
  crystals: number;
  totalShards: number;
  totalBeacons: number;
  totalPulses: number;
  totalDeaths: number;
  levelsCompleted: number;
  noDamageClears: number;
  perfectClears: number;
  fastestClear: number;
  upgrades: UpgradeState;
  records: Record<number, LevelRecord>;
  achievements: string[];
  seenTutorial: boolean;
  finished: boolean;
}

export interface ObjectiveState {
  shards: number;
  shardsNeeded: number;
  beacons: number;
  beaconsNeeded: number;
  nextBeacon: number;
  gateOpen: boolean;
}

export interface HudState {
  energy: number;
  maxEnergy: number;
  charges: number;
  maxCharges: number;
  crystals: number;
  time: number;
  objective: ObjectiveState;
  pulseActive: boolean;
  pulseRemaining: number;
  pulseCooldown: number;
  prompt: string;
  promptKey: string;
  message: string;
  messageId: number;
  messageTone: 'info' | 'good' | 'warn' | 'bad';
  damagedAt: number;
  beaconOrder: number;
  currentBeacon: number;
  loading: boolean;
  introAt: number;
}
