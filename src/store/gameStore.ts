import { create } from 'zustand';
import type {
  HudState,
  LevelRecord,
  Progress,
  Settings,
  UpgradeState,
  Quality,
} from '../game/types';
import { LEVELS, TOTAL_LEVELS, rankForTime, getLevel } from '../game/levels';
import { ACHIEVEMENTS, UPGRADES, upgradeCost } from '../game/achievements';
import { clearSave, loadSave, writeSave, type SaveData } from '../save/db';

export type Screen =
  | 'boot'
  | 'menu'
  | 'worlds'
  | 'levels'
  | 'upgrades'
  | 'achievements'
  | 'settings'
  | 'tutorial'
  | 'playing'
  | 'paused'
  | 'victory'
  | 'gameover';

export interface LevelResult {
  levelId: number;
  time: number;
  rank: 'S' | 'A' | 'B' | 'C';
  shards: number;
  beacons: number;
  crystalsEarned: number;
  noDamage: boolean;
  isFinal: boolean;
  newRecord: boolean;
  unlockedAchievements: string[];
  story: string;
}

export interface AchievementToast {
  id: string;
  nonce: number;
}

interface GameStore {
  screen: Screen;
  settingsReturn: Screen;
  selectedWorld: number;
  activeLevel: number | null;
  runNonce: number;
  progress: Progress;
  settings: Settings;
  records: Record<number, LevelRecord>;
  hydrated: boolean;
  loading: boolean;
  hud: HudState;
  result: LevelResult | null;
  failure: { reason: string; time: number } | null;
  toast: AchievementToast | null;
  saveIndicator: number;
  introSeen: Record<number, boolean>;

  hydrate: () => Promise<void>;
  setScreen: (screen: Screen) => void;
  openWorlds: () => void;
  openLevels: (world: number) => void;
  openSettings: () => void;
  closeSettings: () => void;
  startGame: (levelId?: number) => void;
  startLevel: (levelId: number) => void;
  restartLevel: () => void;
  nextLevel: () => void;
  pause: () => void;
  resume: () => void;
  exitToMenu: () => void;
  updateSettings: (patch: Partial<Settings>) => void;
  setQuality: (quality: Quality) => void;
  buyUpgrade: (id: keyof UpgradeState) => boolean;
  resetProgress: () => Promise<void>;
  setHud: (patch: Partial<HudState>) => void;
  pulseFired: () => void;
  shardCollected: () => void;
  beaconActivated: () => void;
  completeLevel: (data: { time: number; shardsCollected: number; noDamage: boolean; beacons: number }) => void;
  failLevel: (reason: string) => void;
  clearToast: () => void;
  save: () => void;
  markIntroSeen: (levelId: number) => void;
  setLoading: (loading: boolean) => void;
}

function detectQuality(): Quality {
  if (typeof navigator === 'undefined') return 'high';
  const ua = navigator.userAgent;
  const mobile = /Android|iPhone|iPad|iPod|Mobile/i.test(ua);
  const cores = navigator.hardwareConcurrency ?? 4;
  const mem = (navigator as unknown as { deviceMemory?: number }).deviceMemory ?? 4;
  if (mobile) return cores >= 8 ? 'medium' : 'low';
  if (cores <= 4 || mem <= 4) return 'medium';
  return 'high';
}

export function defaultSettings(): Settings {
  return {
    quality: detectQuality(),
    master: 0.85,
    music: 0.55,
    sfx: 0.85,
    sensitivity: 1,
    damageFlash: true,
    showHints: true,
  };
}

export function defaultProgress(): Progress {
  return {
    unlockedLevel: 0,
    lastLevel: 0,
    crystals: 30,
    totalShards: 0,
    totalBeacons: 0,
    totalPulses: 0,
    totalDeaths: 0,
    levelsCompleted: 0,
    noDamageClears: 0,
    perfectClears: 0,
    fastestClear: 0,
    upgrades: { capacity: 0, radius: 0, recharge: 0, shield: 0 },
    records: {},
    achievements: [],
    seenTutorial: false,
    finished: false,
  };
}

function emptyHud(): HudState {
  return {
    energy: 100,
    maxEnergy: 100,
    charges: 3,
    maxCharges: 3,
    crystals: 0,
    time: 0,
    objective: {
      shards: 0,
      shardsNeeded: 3,
      beacons: 0,
      beaconsNeeded: 2,
      nextBeacon: 1,
      gateOpen: false,
    },
    pulseActive: false,
    pulseRemaining: 0,
    pulseCooldown: 0,
    prompt: '',
    promptKey: '',
    message: '',
    messageId: 0,
    messageTone: 'info',
    damagedAt: 0,
    beaconOrder: 2,
    currentBeacon: 1,
    loading: true,
    introAt: 0,
  };
}

function safeMerge(progress: Partial<Progress> | undefined): Progress {
  const base = defaultProgress();
  if (!progress) return base;
  return {
    ...base,
    ...progress,
    upgrades: { ...base.upgrades, ...(progress.upgrades ?? {}) },
    records: progress.records ?? {},
    achievements: Array.isArray(progress.achievements) ? progress.achievements : [],
  };
}

function mergeSettings(saved: Partial<Settings> | undefined): Settings {
  return { ...defaultSettings(), ...(saved ?? {}) };
}

let saveTimer: number | null = null;

export const useGame = create<GameStore>((set, get) => {
  const persistNow = () => {
    const s = get();
    const data: SaveData = {
      version: 1,
      progress: { ...s.progress, records: s.records },
      settings: s.settings,
      savedAt: Date.now(),
    };
    void writeSave(data).then(() => set({ saveIndicator: Date.now() }));
  };

  const persistSoon = () => {
    if (saveTimer) window.clearTimeout(saveTimer);
    saveTimer = window.setTimeout(() => {
      saveTimer = null;
      persistNow();
    }, 350);
  };

  const unlockAchievements = (ids: string[], progress: Progress): string[] => {
    const unlocked: string[] = [];
    for (const id of ids) {
      if (!progress.achievements.includes(id) && ACHIEVEMENTS.some((a) => a.id === id)) {
        progress.achievements.push(id);
        unlocked.push(id);
      }
    }
    return unlocked;
  };

  const evaluateAchievements = (progress: Progress): string[] => {
    const ids: string[] = [];
    if (progress.totalPulses >= 1) ids.push('first_pulse');
    if (progress.totalShards >= 25) ids.push('collector');
    if (progress.totalBeacons >= 30) ids.push('resonator');
    if (progress.totalPulses >= 100) ids.push('pulse_master');
    if (progress.noDamageClears >= 1) ids.push('untouched');
    if (progress.perfectClears >= 1) ids.push('perfect');
    const done = (levelId: number) => !!progress.records[levelId]?.completed;
    if ([0, 1, 2, 3, 4].every(done)) ids.push('silent_world');
    if ([5, 6, 7, 8, 9].every(done)) ids.push('industry');
    if ([10, 11, 12, 13, 14].every(done)) ids.push('underground');
    if (done(19)) ids.push('signal_found');
    return ids;
  };

  return {
    screen: 'boot',
    settingsReturn: 'menu',
    selectedWorld: 0,
    activeLevel: null,
    runNonce: 0,
    progress: defaultProgress(),
    settings: defaultSettings(),
    records: {},
    hydrated: false,
    loading: true,
    hud: emptyHud(),
    result: null,
    failure: null,
    toast: null,
    saveIndicator: 0,
    introSeen: {},

    hydrate: async () => {
      const saved = await loadSave();
      const progress = safeMerge(saved?.progress);
      const settings = mergeSettings(saved?.settings);
      set({
        progress,
        records: progress.records,
        settings,
        hydrated: true,
        screen: 'menu',
        hud: { ...emptyHud(), loading: false },
      });
    },

    setScreen: (screen) => set({ screen }),

    openWorlds: () => set({ screen: 'worlds' }),
    openLevels: (world) => set({ selectedWorld: world, screen: 'levels' }),
    openSettings: () => set((s) => ({ settingsReturn: s.screen, screen: 'settings' })),
    closeSettings: () => set((s) => ({ screen: s.settingsReturn === 'settings' ? 'menu' : s.settingsReturn })),

    startGame: (levelId) => {
      const s = get();
      const target = levelId ?? Math.min(s.progress.lastLevel, TOTAL_LEVELS - 1);
      get().startLevel(target);
    },

    startLevel: (levelId) => {
      const s = get();
      const progress = { ...s.progress, lastLevel: levelId };
      const level = getLevel(levelId);
      set({
        progress,
        activeLevel: levelId,
        runNonce: s.runNonce + 1,
        screen: 'playing',
        loading: true,
        result: null,
        failure: null,
        hud: {
          ...emptyHud(),
          objective: {
            shards: 0,
            shardsNeeded: level.shards,
            beacons: 0,
            beaconsNeeded: level.beacons,
            nextBeacon: 1,
            gateOpen: false,
          },
          beaconOrder: level.beacons,
          currentBeacon: 1,
          loading: true,
        },
      });
      persistSoon();
    },

    restartLevel: () => {
      const s = get();
      if (s.activeLevel == null) return;
      set({
        runNonce: s.runNonce + 1,
        screen: 'playing',
        loading: true,
        failure: null,
        hud: { ...emptyHud(), loading: true },
      });
    },

    nextLevel: () => {
      const s = get();
      const cur = s.activeLevel ?? 0;
      const next = cur + 1;
      if (next >= TOTAL_LEVELS) {
        set({ screen: 'menu', activeLevel: null });
        return;
      }
      const unlocked = Math.min(TOTAL_LEVELS - 1, Math.max(s.progress.unlockedLevel, next));
      set({ progress: { ...s.progress, unlockedLevel: unlocked } });
      get().startLevel(next);
    },

    pause: () => {
      if (get().screen === 'playing') set({ screen: 'paused' });
    },

    resume: () => {
      if (get().screen === 'paused') set({ screen: 'playing' });
    },

    exitToMenu: () => {
      set({ screen: 'menu', activeLevel: null, loading: false, hud: { ...get().hud, loading: false } });
      persistNow();
    },

    updateSettings: (patch) => {
      set((s) => ({ settings: { ...s.settings, ...patch } }));
      persistSoon();
    },

    setQuality: (quality) => {
      set((s) => ({ settings: { ...s.settings, quality } }));
      persistSoon();
    },

    buyUpgrade: (id) => {
      const s = get();
      const current = s.progress.upgrades[id];
      const def = UPGRADES.find((u) => u.id === id);
      if (!def || current >= def.max) return false;
      const cost = upgradeCost(id, current);
      if (s.progress.crystals < cost) return false;
      const progress: Progress = {
        ...s.progress,
        crystals: s.progress.crystals - cost,
        upgrades: { ...s.progress.upgrades, [id]: current + 1 },
      };
      set({ progress });
      persistSoon();
      return true;
    },

    resetProgress: async () => {
      await clearSave();
      const progress = defaultProgress();
      set({ progress, records: {}, result: null, introSeen: {} });
      persistSoon();
    },

    setHud: (patch) => set((s) => ({ hud: { ...s.hud, ...patch } })),

    pulseFired: () => {
      const s = get();
      const progress: Progress = { ...s.progress, totalPulses: s.progress.totalPulses + 1 };
      const newly = unlockAchievements(evaluateAchievements(progress), progress);
      set({ progress, ...(newly.length ? { toast: { id: newly[0], nonce: Date.now() } } : {}) });
      persistSoon();
    },

    shardCollected: () => {
      const s = get();
      const progress: Progress = {
        ...s.progress,
        totalShards: s.progress.totalShards + 1,
        crystals: s.progress.crystals + 8,
      };
      const newly = unlockAchievements(evaluateAchievements(progress), progress);
      set({ progress, ...(newly.length ? { toast: { id: newly[0], nonce: Date.now() } } : {}) });
      persistSoon();
    },

    beaconActivated: () => {
      const s = get();
      const progress: Progress = { ...s.progress, totalBeacons: s.progress.totalBeacons + 1 };
      const newly = unlockAchievements(evaluateAchievements(progress), progress);
      set({ progress, ...(newly.length ? { toast: { id: newly[0], nonce: Date.now() } } : {}) });
      persistSoon();
    },

    completeLevel: ({ time, shardsCollected, noDamage, beacons }) => {
      const s = get();
      const levelId = s.activeLevel ?? 0;
      const level = getLevel(levelId);
      const rank = rankForTime(time, level.parTime, noDamage);
      const prev = s.records[levelId];
      const newRecord = !prev?.completed || time < prev.bestTime;
      const crystalBonus = 40 + level.id * 4 + (noDamage ? 15 : 0) + (rank === 'S' ? 25 : 0);
      const progress: Progress = {
        ...s.progress,
        records: {
          ...s.records,
          [levelId]: {
            completed: true,
            bestTime: newRecord ? time : prev.bestTime,
            bestRank: newRecord ? rank : (prev?.bestRank || rank),
            bestShards: Math.max(shardsCollected, prev?.bestShards ?? 0),
          },
        },
        crystals: s.progress.crystals + crystalBonus,
        levelsCompleted: s.progress.levelsCompleted + 1,
        unlockedLevel: Math.min(TOTAL_LEVELS - 1, Math.max(s.progress.unlockedLevel, levelId + 1)),
        noDamageClears: s.progress.noDamageClears + (noDamage ? 1 : 0),
        perfectClears: s.progress.perfectClears + (rank === 'S' ? 1 : 0),
        fastestClear: s.progress.fastestClear === 0 ? time : Math.min(s.progress.fastestClear, time),
        finished: s.progress.finished || levelId === TOTAL_LEVELS - 1,
      };
      if (levelId === 0) progress.achievements.includes('first_light') || progress.achievements.push('first_light');
      const newly = unlockAchievements(evaluateAchievements(progress), progress);
      const result: LevelResult = {
        levelId,
        time,
        rank,
        shards: shardsCollected,
        beacons,
        crystalsEarned: crystalBonus,
        noDamage,
        isFinal: levelId === TOTAL_LEVELS - 1,
        newRecord,
        unlockedAchievements: newly,
        story: level.story,
      };
      set({
        progress,
        records: progress.records,
        result,
        screen: 'victory',
        toast: newly.length ? { id: newly[0], nonce: Date.now() } : s.toast,
      });
      persistNow();
    },

    failLevel: (reason) => {
      const s = get();
      const progress: Progress = { ...s.progress, totalDeaths: s.progress.totalDeaths + 1 };
      set({ progress, failure: { reason, time: s.hud.time }, screen: 'gameover' });
      persistSoon();
    },

    clearToast: () => set({ toast: null }),
    save: () => persistNow(),
    markIntroSeen: (levelId) => set((s) => ({ introSeen: { ...s.introSeen, [levelId]: true } })),
    setLoading: (loading) => set((s) => ({ loading, hud: { ...s.hud, loading } })),
  };
});

export function getLevelTitle(id: number): { world: string; level: string } {
  const def = getLevel(id);
  return { world: '', level: def.name };
}

export { LEVELS, TOTAL_LEVELS };
