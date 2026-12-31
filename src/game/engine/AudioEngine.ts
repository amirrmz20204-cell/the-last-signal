/**
 * Web Audio synthesizer for THE LAST SIGNAL.
 * All music and sound effects are generated at runtime (no external audio files),
 * with a four-world adaptive score, ambient beds, reverb and cinematic SFX.
 */

type MusicKey = 'menu' | 0 | 1 | 2 | 3;

interface MusicDef {
  tempo: number;
  chords: number[][];
  scale: number[];
  padWave: OscillatorType;
  padGain: number;
  padCutoff: number;
  bass: 'none' | 'sub' | 'pulse';
  arp: 'none' | 'sparse' | 'arp' | 'high';
  percussion: 'none' | 'industrial' | 'synthwave';
  padDetune: number;
  ambient: 'wind' | 'fire' | 'neon' | 'cosmos';
}

const MUSIC: Record<string, MusicDef> = {
  menu: {
    tempo: 60,
    chords: [
      [38, 45, 53, 60], // D A F C
      [34, 41, 50, 57], // Bb F D A
      [31, 38, 46, 55], // G D Bb G
      [33, 40, 48, 52], // A E C E
    ],
    scale: [62, 65, 69, 72, 74, 77, 81],
    padWave: 'sawtooth',
    padGain: 0.085,
    padCutoff: 820,
    bass: 'sub',
    arp: 'sparse',
    percussion: 'none',
    padDetune: 11,
    ambient: 'wind',
  },
  0: {
    tempo: 64,
    chords: [
      [38, 45, 53, 61], // D A F C#
      [35, 42, 50, 57], // B F# D A
      [31, 38, 47, 54], // G D B F#
      [33, 40, 49, 55], // A E C# G
    ],
    scale: [62, 64, 66, 69, 71, 74, 76, 78],
    padWave: 'triangle',
    padGain: 0.1,
    padCutoff: 950,
    bass: 'sub',
    arp: 'sparse',
    percussion: 'none',
    padDetune: 9,
    ambient: 'wind',
  },
  1: {
    tempo: 86,
    chords: [
      [26, 33, 38, 45], // D A D A
      [27, 34, 39, 46], // Eb Bb Eb Bb
      [24, 31, 36, 43], // C G C G
      [23, 30, 35, 42], // B F# B F#
    ],
    scale: [50, 53, 55, 57, 60, 62, 65, 67],
    padWave: 'sawtooth',
    padGain: 0.06,
    padCutoff: 520,
    bass: 'pulse',
    arp: 'none',
    percussion: 'industrial',
    padDetune: 14,
    ambient: 'fire',
  },
  2: {
    tempo: 104,
    chords: [
      [33, 40, 45, 52, 57], // A E A E A
      [29, 36, 41, 48, 53], // F C F C F
      [31, 38, 43, 50, 55], // G D G D G
      [28, 35, 40, 47, 52], // E B E B E
    ],
    scale: [57, 60, 62, 64, 67, 69, 72, 74],
    padWave: 'sawtooth',
    padGain: 0.055,
    padCutoff: 860,
    bass: 'pulse',
    arp: 'arp',
    percussion: 'synthwave',
    padDetune: 13,
    ambient: 'neon',
  },
  3: {
    tempo: 72,
    chords: [
      [36, 43, 48, 55, 60], // C G C G C
      [32, 39, 44, 51, 56], // Ab Eb Ab Eb Ab
      [34, 41, 46, 53, 58], // Bb F Bb F Bb
      [31, 38, 43, 50, 55], // G D G D G
    ],
    scale: [60, 62, 64, 67, 69, 72, 74, 76, 79],
    padWave: 'sawtooth',
    padGain: 0.07,
    padCutoff: 1250,
    bass: 'sub',
    arp: 'high',
    percussion: 'none',
    padDetune: 18,
    ambient: 'cosmos',
  },
};

function midi(n: number): number {
  return 440 * Math.pow(2, (n - 69) / 12);
}

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private musicGain!: GainNode;
  private sfxGain!: GainNode;
  private musicFilter!: BiquadFilterNode;
  private reverb!: ConvolverNode;
  private reverbGain!: GainNode;
  private musicSend!: GainNode;
  private sfxSend!: GainNode;
  private ambientGain!: GainNode;
  private ambientFilter!: BiquadFilterNode;
  private noiseBuffer: AudioBuffer | null = null;

  private volumes = { master: 0.85, music: 0.55, sfx: 0.85 };
  private paused = false;
  private unlocked = false;
  private musicKey: MusicKey | null = 'menu';
  private musicTimer: number | null = null;
  private step = 0;
  private nextStepTime = 0;
  private ambientKey: string | null = null;
  private ambientSource: AudioBufferSourceNode | null = null;
  private stepCounter = 0;

  get context() {
    return this.ctx;
  }

  async unlock() {
    if (!this.ctx) {
      try {
        const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        this.ctx = new Ctor();
        this.buildGraph();
        this.unlocked = true;
        this.applyVolumes();
        if (this.musicKey !== null) this.beginMusic(this.musicKey);
      } catch {
        return;
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      try {
        await this.ctx.resume();
      } catch {
        /* ignore */
      }
    }
  }

  private buildGraph() {
    const ctx = this.ctx!;
    this.master = ctx.createGain();
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.knee.value = 20;
    comp.ratio.value = 5;
    comp.attack.value = 0.006;
    comp.release.value = 0.25;
    this.master.connect(comp);
    comp.connect(ctx.destination);

    this.musicFilter = ctx.createBiquadFilter();
    this.musicFilter.type = 'lowpass';
    this.musicFilter.frequency.value = 20000;
    this.musicFilter.Q.value = 0.4;
    this.musicGain = ctx.createGain();
    this.musicFilter.connect(this.musicGain);
    this.musicGain.connect(this.master);

    this.sfxGain = ctx.createGain();
    this.sfxGain.connect(this.master);

    // Reverb bus.
    const len = Math.floor(ctx.sampleRate * 3.0);
    const ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const data = ir.getChannelData(c);
      for (let i = 0; i < len; i++) {
        const t = i / len;
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, 2.6) * (i < 200 ? i / 200 : 1);
      }
    }
    this.reverb = ctx.createConvolver();
    this.reverb.buffer = ir;
    this.reverbGain = ctx.createGain();
    this.reverbGain.gain.value = 0.55;
    this.reverb.connect(this.reverbGain);
    this.reverbGain.connect(this.master);
    this.musicSend = ctx.createGain();
    this.musicSend.gain.value = 0.55;
    this.musicSend.connect(this.reverb);
    this.sfxSend = ctx.createGain();
    this.sfxSend.gain.value = 0.38;
    this.sfxSend.connect(this.reverb);

    // Ambient noise bed.
    const nlen = Math.floor(ctx.sampleRate * 4);
    const nb = ctx.createBuffer(1, nlen, ctx.sampleRate);
    const nd = nb.getChannelData(0);
    for (let i = 0; i < nlen; i++) nd[i] = Math.random() * 2 - 1;
    this.noiseBuffer = nb;
    this.ambientFilter = ctx.createBiquadFilter();
    this.ambientFilter.type = 'bandpass';
    this.ambientFilter.frequency.value = 420;
    this.ambientFilter.Q.value = 0.7;
    this.ambientGain = ctx.createGain();
    this.ambientGain.gain.value = 0;
    this.ambientFilter.connect(this.ambientGain);
    this.ambientGain.connect(this.master);
    this.ambientGain.connect(this.musicSend);
  }

  setVolumes(v: { master?: number; music?: number; sfx?: number }) {
    this.volumes = { ...this.volumes, ...v };
    this.applyVolumes();
  }

  private applyVolumes() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const m = this.paused ? 0.4 : 1;
    this.master.gain.setTargetAtTime(this.volumes.master, t, 0.05);
    this.musicGain.gain.setTargetAtTime(this.volumes.music * 0.7 * m, t, 0.08);
    this.sfxGain.gain.setTargetAtTime(this.volumes.sfx * 0.9 * (this.paused ? 0.5 : 1), t, 0.05);
  }

  setPaused(paused: boolean) {
    this.paused = paused;
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.musicFilter.frequency.setTargetAtTime(paused ? 520 : 20000, t, 0.15);
    this.applyVolumes();
  }

  // ───────────────────────── MUSIC ─────────────────────────

  startMusic(key: MusicKey) {
    this.musicKey = key;
    if (!this.ctx || !this.unlocked) return;
    this.beginMusic(key);
  }

  stopMusic() {
    this.musicKey = null;
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    if (this.ctx) {
      this.musicGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.25);
    }
    this.setAmbient(null);
  }

  private beginMusic(key: MusicKey) {
    if (!this.ctx) return;
    if (this.musicTimer !== null) window.clearInterval(this.musicTimer);
    this.step = 0;
    this.nextStepTime = this.ctx.currentTime + 0.15;
    const def = MUSIC[String(key)];
    const stepDur = 60 / def.tempo / 2;
    this.musicGain.gain.cancelScheduledValues(this.ctx.currentTime);
    this.musicGain.gain.setTargetAtTime(this.volumes.music * 0.7 * (this.paused ? 0.4 : 1), this.ctx.currentTime, 0.4);
    this.musicFilter.frequency.setTargetAtTime(this.paused ? 520 : 20000, this.ctx.currentTime, 0.3);
    this.setAmbient(def.ambient);
    // Schedule the first bar immediately, then keep a short look-ahead loop.
    for (let i = 0; i < 16; i++) {
      this.scheduleStep(key, this.step, this.nextStepTime);
      this.step++;
      this.nextStepTime += stepDur;
    }
    this.musicTimer = window.setInterval(() => {
      if (!this.ctx) return;
      const d = MUSIC[String(this.musicKey ?? key)];
      const sd = 60 / d.tempo / 2;
      let guard = 0;
      while (this.nextStepTime < this.ctx.currentTime + 0.5 && guard++ < 8) {
        this.scheduleStep((this.musicKey ?? key) as MusicKey, this.step, this.nextStepTime);
        this.step++;
        this.nextStepTime += sd;
      }
    }, 110);
  }

  private setAmbient(kind: MusicDef['ambient'] | null) {
    if (!this.ctx) return;
    if (kind === this.ambientKey) return;
    this.ambientKey = kind;
    const t = this.ctx.currentTime;
    if (this.ambientSource) {
      try {
        this.ambientSource.stop(t + 0.1);
      } catch {
        /* ignore */
      }
      this.ambientSource = null;
    }
    this.ambientGain.gain.setTargetAtTime(0, t, 0.35);
    if (!kind || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;
    const cfg = {
      wind: { f: 380, q: 0.55, gain: 0.2, lfo: 0.07 },
      fire: { f: 170, q: 0.8, gain: 0.26, lfo: 0.3 },
      neon: { f: 640, q: 1.2, gain: 0.13, lfo: 0.12 },
      cosmos: { f: 980, q: 0.6, gain: 0.12, lfo: 0.05 },
    }[kind];
    this.ambientFilter.type = kind === 'neon' ? 'bandpass' : 'lowpass';
    this.ambientFilter.frequency.setValueAtTime(cfg.f, t);
    this.ambientFilter.Q.setValueAtTime(cfg.q, t);
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    lfo.frequency.value = cfg.lfo;
    lfoGain.gain.value = cfg.f * 0.35;
    lfo.connect(lfoGain);
    lfoGain.connect(this.ambientFilter.frequency);
    lfo.start();
    // Slow amplitude tremor for life.
    const amp = this.ctx.createOscillator();
    const ampGain = this.ctx.createGain();
    amp.frequency.value = 0.11 + Math.random() * 0.05;
    ampGain.gain.value = cfg.gain * 0.25;
    const base = this.ctx.createGain();
    base.gain.value = cfg.gain;
    amp.connect(ampGain);
    ampGain.connect(base.gain);
    amp.start();
    src.connect(this.ambientFilter);
    src.start();
    this.ambientGain.gain.setTargetAtTime(1, t, 1.0);
    this.ambientSource = src;
  }

  private route(env: AudioNode, bus: 'music' | 'sfx', wet = 0) {
    if (!this.ctx) return;
    env.connect(bus === 'music' ? this.musicGain : this.sfxGain);
    if (wet > 0) {
      const send = this.ctx.createGain();
      send.gain.value = wet;
      env.connect(send);
      send.connect(bus === 'music' ? this.musicSend : this.sfxSend);
    }
  }

  private scheduleStep(key: MusicKey, step: number, t: number) {
    const def = MUSIC[String(key)];
    const s = step % 16;
    const chordIdx = Math.floor(step / 16) % def.chords.length;
    const chord = def.chords[chordIdx];
    const stepDur = 60 / def.tempo / 2;

    if (s === 0) this.schedulePad(chord, t, stepDur * 16, def, key);
    if (def.bass !== 'none' && s % 8 === 0) {
      this.scheduleBass(chord[0] - (key === 2 || key === 1 ? 0 : 12), t, stepDur * (def.bass === 'pulse' ? 3.2 : 14), def.bass, key);
    } else if (def.bass === 'pulse' && (s === 6 || s === 10 || s === 11)) {
      this.scheduleBass(chord[0] - 12, t, stepDur * 0.9, 'pluck', key);
    }

    if (def.arp === 'sparse') {
      const pattern = [1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0];
      if (pattern[s] && (s !== 0 || Math.floor(step / 16) % 2 === 0)) {
        const idx = (step * 3 + chordIdx * 2) % def.scale.length;
        this.schedulePluck(def.scale[idx], t, 1.8, 0.17, key, 0.75);
      }
    } else if (def.arp === 'arp') {
      const pattern = [1, 1, 0, 1, 1, 0, 1, 1, 1, 0, 1, 1, 0, 1, 1, 0];
      if (pattern[s]) {
        const seq = [0, 2, 4, 2, 5, 4, 2, 6];
        const idx = seq[(step * 3) % seq.length];
        const n = def.scale[idx % def.scale.length] + (step % 32 > 15 ? 12 : 0);
        this.schedulePluck(n, t, 0.22, 0.105, key, 0.25);
      }
    } else if (def.arp === 'high') {
      if (s % 2 === 0) {
        const seq = [0, 4, 2, 5, 7, 4, 6, 2];
        const n = def.scale[seq[(step / 2) % seq.length] % def.scale.length] + 12;
        this.schedulePluck(n, t, 1.2, 0.065, key, 0.65);
      }
      if (s === 0) this.scheduleChoir(chord, t, stepDur * 16);
    }

    if (def.percussion === 'industrial') {
      if (s === 0 || s === 6 || s === 10) this.scheduleKick(t, s === 0 ? 0.5 : 0.32, 46);
      if (s % 2 === 0) this.scheduleHat(t, 0.1, 0.055);
      if (s === 4 || s === 12) this.scheduleClank(t, 0.2);
      if (s === 14) this.scheduleHat(t, 0.18, 0.09);
    } else if (def.percussion === 'synthwave') {
      if (s % 4 === 0) this.scheduleKick(t, 0.44, 52);
      if (s % 4 === 2) this.scheduleHat(t, 0.34, 0.085);
      if (s === 4 || s === 12) this.scheduleClank(t, 0.12);
    }
  }

  private schedulePad(chord: number[], t: number, dur: number, def: MusicDef, key: MusicKey) {
    const ctx = this.ctx!;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(def.padCutoff * 0.65, t);
    filter.frequency.linearRampToValueAtTime(def.padCutoff, t + dur * 0.45);
    filter.frequency.linearRampToValueAtTime(def.padCutoff * 0.7, t + dur);
    filter.Q.value = 0.6;
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, t);
    env.gain.linearRampToValueAtTime(def.padGain, t + Math.min(3.2, dur * 0.35));
    env.gain.setValueAtTime(def.padGain, Math.max(t + 0.01, t + dur * 0.72));
    env.gain.exponentialRampToValueAtTime(0.0001, t + dur + 2.0);
    filter.connect(env);
    this.route(env, 'music', 0.65);
    chord.forEach((n, i) => {
      for (let d = 0; d < 2; d++) {
        const osc = ctx.createOscillator();
        osc.type = def.padWave === 'sawtooth' && key === 3 ? 'sawtooth' : def.padWave;
        osc.frequency.value = midi(n + (key === 0 && def.padWave === 'triangle' ? 0 : 0));
        osc.detune.value = (d === 0 ? -1 : 1) * def.padDetune + (i - 1.5) * 1.5;
        const g = ctx.createGain();
        g.gain.value = 0.34 / Math.sqrt(chord.length);
        osc.connect(g);
        g.connect(filter);
        osc.start(t);
        osc.stop(t + dur + 2.1);
      }
    });
  }

  private scheduleChoir(chord: number[], t: number, dur: number) {
    const ctx = this.ctx!;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(700, t);
    filter.frequency.linearRampToValueAtTime(1700, t + dur * 0.45);
    filter.frequency.linearRampToValueAtTime(900, t + dur);
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, t);
    env.gain.linearRampToValueAtTime(0.035, t + dur * 0.4);
    env.gain.exponentialRampToValueAtTime(0.0001, t + dur + 2.5);
    filter.connect(env);
    this.route(env, 'music', 0.85);
    chord.slice(2).forEach((n) => {
      [0, 4, 7, -5].forEach((det) => {
        const osc = ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.value = midi(n + 12);
        osc.detune.value = det + (Math.random() - 0.5) * 6;
        const g = ctx.createGain();
        g.gain.value = 0.11;
        osc.connect(g);
        g.connect(filter);
        osc.start(t);
        osc.stop(t + dur + 2.6);
      });
    });
  }

  private scheduleBass(note: number, t: number, dur: number, style: 'sub' | 'pulse' | 'pluck', key: MusicKey) {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    const f = midi(Math.max(18, note));
    if (style === 'sub') {
      osc.type = 'sine';
      osc.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.22, t + 0.8);
      g.gain.setValueAtTime(0.22, t + dur * 0.6);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 1.0);
      osc.connect(g);
      this.route(g, 'music', 0.1);
      osc.start(t);
      osc.stop(t + dur + 1.1);
    } else if (style === 'pulse') {
      osc.type = 'sawtooth';
      osc.frequency.value = f;
      const flt = ctx.createBiquadFilter();
      flt.type = 'lowpass';
      flt.Q.value = 4;
      flt.frequency.setValueAtTime(420, t);
      flt.frequency.exponentialRampToValueAtTime(120, t + Math.max(0.1, dur));
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.2, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.3);
      osc.connect(flt);
      flt.connect(g);
      this.route(g, 'music', 0.05);
      osc.start(t);
      osc.stop(t + dur + 0.35);
    } else {
      osc.type = 'triangle';
      osc.frequency.value = f * 2;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.13, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(g);
      this.route(g, 'music', 0.1);
      osc.start(t);
      osc.stop(t + dur + 0.05);
    }
  }

  private schedulePluck(note: number, t: number, dur: number, gain: number, key: MusicKey, wet: number) {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const g = ctx.createGain();
    const flt = ctx.createBiquadFilter();
    flt.type = 'lowpass';
    flt.frequency.setValueAtTime(key === 2 ? 3400 : 2600, t);
    flt.frequency.exponentialRampToValueAtTime(key === 2 ? 900 : 700, t + dur);
    flt.Q.value = 1.2;
    osc.type = key === 2 ? 'square' : 'triangle';
    osc2.type = 'sine';
    osc.frequency.value = midi(note);
    osc2.frequency.value = midi(note + 12);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.35);
    osc.connect(flt);
    const g2 = ctx.createGain();
    g2.gain.value = 0.25;
    osc2.connect(g2);
    g2.connect(flt);
    flt.connect(g);
    this.route(g, 'music', wet);
    osc.start(t);
    osc2.start(t);
    osc.stop(t + dur + 0.4);
    osc2.stop(t + dur + 0.4);
  }

  private scheduleKick(t: number, gain: number, f0: number) {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(f0 * 2.6, t);
    osc.frequency.exponentialRampToValueAtTime(f0, t + 0.09);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.34);
    osc.connect(g);
    this.route(g, 'music', 0);
    osc.start(t);
    osc.stop(t + 0.36);
  }

  private scheduleHat(t: number, gain: number, dur: number) {
    if (!this.noiseBuffer || !this.ctx) return;
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const flt = ctx.createBiquadFilter();
    flt.type = 'highpass';
    flt.frequency.value = 6500;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(flt);
    flt.connect(g);
    this.route(g, 'music', 0.08);
    src.start(t, Math.random() * 2, dur + 0.02);
  }

  private scheduleClank(t: number, gain: number) {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const flt = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(180 + Math.random() * 80, t);
    osc.frequency.exponentialRampToValueAtTime(70, t + 0.16);
    osc2.type = 'triangle';
    osc2.frequency.value = 640 + Math.random() * 300;
    flt.type = 'bandpass';
    flt.frequency.value = 560;
    flt.Q.value = 2.5;
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.34);
    osc.connect(flt);
    osc2.connect(flt);
    flt.connect(g);
    this.route(g, 'music', 0.6);
    osc.start(t);
    osc2.start(t);
    osc.stop(t + 0.36);
    osc2.stop(t + 0.36);
  }

  // ───────────────────────── SFX ─────────────────────────

  private tone(opts: {
    type?: OscillatorType;
    f0: number;
    f1?: number;
    dur: number;
    gain: number;
    attack?: number;
    delay?: number;
    wet?: number;
    bus?: 'sfx' | 'music';
    curve?: 'exp' | 'lin';
  }) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime + (opts.delay ?? 0);
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = opts.type ?? 'sine';
    osc.frequency.setValueAtTime(Math.max(20, opts.f0), t);
    if (opts.f1 !== undefined) {
      if (opts.curve === 'lin') osc.frequency.linearRampToValueAtTime(Math.max(20, opts.f1), t + opts.dur);
      else osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.f1), t + opts.dur);
    }
    const a = Math.max(0.004, opts.attack ?? 0.006);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(opts.gain, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + opts.dur);
    osc.connect(g);
    this.route(g, opts.bus ?? 'sfx', opts.wet ?? 0.2);
    osc.start(t);
    osc.stop(t + opts.dur + 0.05);
  }

  private noise(opts: { dur: number; gain: number; type?: BiquadFilterType; f0: number; f1?: number; q?: number; delay?: number; wet?: number }) {
    if (!this.ctx || !this.noiseBuffer) return;
    const ctx = this.ctx;
    const t = ctx.currentTime + (opts.delay ?? 0);
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;
    const flt = ctx.createBiquadFilter();
    flt.type = opts.type ?? 'bandpass';
    flt.frequency.setValueAtTime(opts.f0, t);
    if (opts.f1) flt.frequency.exponentialRampToValueAtTime(Math.max(20, opts.f1), t + opts.dur);
    flt.Q.value = opts.q ?? 0.8;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(opts.gain, t + Math.min(0.05, opts.dur * 0.2));
    g.gain.exponentialRampToValueAtTime(0.0001, t + opts.dur);
    src.connect(flt);
    flt.connect(g);
    this.route(g, 'sfx', opts.wet ?? 0.25);
    src.start(t, Math.random() * 3, opts.dur + 0.05);
  }

  uiClick() {
    this.tone({ type: 'sine', f0: 880, f1: 1320, dur: 0.09, gain: 0.08, wet: 0.15 });
    this.tone({ type: 'triangle', f0: 440, dur: 0.06, gain: 0.035, wet: 0 });
  }

  uiHover() {
    this.tone({ type: 'sine', f0: 1320, dur: 0.045, gain: 0.022, wet: 0 });
  }

  sfxJump() {
    this.tone({ type: 'sine', f0: 240, f1: 520, dur: 0.16, gain: 0.09, wet: 0.1 });
    this.noise({ dur: 0.14, gain: 0.035, f0: 1600, f1: 3000, q: 0.6 });
  }

  sfxLand(strength = 1) {
    this.tone({ type: 'sine', f0: 110, f1: 45, dur: 0.18, gain: 0.16 * strength, wet: 0.1 });
    this.noise({ dur: 0.12, gain: 0.06 * strength, type: 'lowpass', f0: 900, f1: 200 });
  }

  sfxStep(surface = 0) {
    this.stepCounter++;
    if (this.stepCounter % 2 === 0) {
      this.noise({ dur: 0.055, gain: 0.022, type: 'bandpass', f0: 520 + surface * 60, f1: 380, q: 1.2 });
    }
  }

  sfxCollect(combo = 0) {
    const base = [84, 88, 91, 96, 100][Math.min(4, combo % 5)];
    [0, 4, 7, 12].forEach((semi, i) => {
      this.tone({ type: 'sine', f0: midi(base + semi), dur: 0.5, gain: 0.095 - i * 0.012, delay: i * 0.055, wet: 0.55 });
      this.tone({ type: 'triangle', f0: midi(base + semi + 12), dur: 0.22, gain: 0.03, delay: i * 0.055, wet: 0.3 });
    });
    this.noise({ dur: 0.3, gain: 0.035, type: 'highpass', f0: 5200, q: 0.5, wet: 0.5 });
  }

  sfxPulse() {
    // Cinematic Signal Core burst: sub drop, rising energy sweep, air whoosh, crystal shimmer.
    this.tone({ type: 'sine', f0: 130, f1: 36, dur: 1.4, gain: 0.55, wet: 0.35, attack: 0.01 });
    this.tone({ type: 'triangle', f0: 180, f1: 1480, dur: 0.42, gain: 0.15, wet: 0.5, attack: 0.015 });
    this.tone({ type: 'sawtooth', f0: 300, f1: 60, dur: 0.8, gain: 0.07, wet: 0.4 });
    this.noise({ dur: 1.1, gain: 0.22, type: 'bandpass', f0: 320, f1: 5200, q: 0.9, wet: 0.7 });
    this.noise({ dur: 1.5, gain: 0.1, type: 'highpass', f0: 3600, f1: 8000, q: 0.6, wet: 0.8, delay: 0.18 });
    [88, 92, 95, 99, 104].forEach((n, i) => {
      this.tone({ type: 'sine', f0: midi(n), dur: 1.3, gain: 0.05, delay: 0.16 + i * 0.07, wet: 0.9 });
    });
    this.tone({ type: 'sine', f0: 55, f1: 42, dur: 2.1, gain: 0.2, wet: 0.3, delay: 0.1 });
  }

  sfxPulseReady() {
    this.tone({ type: 'sine', f0: 660, f1: 880, dur: 0.18, gain: 0.035, wet: 0.4 });
  }

  sfxDenied() {
    this.tone({ type: 'square', f0: 150, f1: 110, dur: 0.16, gain: 0.07, wet: 0.05 });
    this.tone({ type: 'square', f0: 118, f1: 86, dur: 0.22, gain: 0.07, wet: 0.05, delay: 0.14 });
  }

  sfxBeacon(order: number) {
    const root = [50, 52, 55, 57][Math.min(3, Math.max(0, order - 1))];
    [0, 7, 12, 16, 19].forEach((semi, i) => {
      this.tone({ type: 'triangle', f0: midi(root + semi), dur: 1.6, gain: 0.085, delay: i * 0.09, wet: 0.75, attack: 0.02 });
      this.tone({ type: 'sine', f0: midi(root + semi + 12), dur: 0.9, gain: 0.045, delay: i * 0.09, wet: 0.8 });
    });
    this.tone({ type: 'sawtooth', f0: midi(root - 12), f1: midi(root - 12), dur: 1.6, gain: 0.08, wet: 0.25 });
    this.noise({ dur: 0.7, gain: 0.07, type: 'bandpass', f0: 700, f1: 4200, q: 1.6, wet: 0.6 });
  }

  sfxGateOpen() {
    [0, 5, 7, 12, 16, 19, 24].forEach((semi, i) => {
      this.tone({ type: 'sine', f0: midi(62 + semi), dur: 2.2, gain: 0.08, delay: i * 0.085, wet: 0.85 });
    });
    this.tone({ type: 'sine', f0: 70, f1: 48, dur: 1.8, gain: 0.32, wet: 0.3 });
    this.noise({ dur: 1.6, gain: 0.11, type: 'bandpass', f0: 250, f1: 3600, q: 1.0, wet: 0.7 });
  }

  sfxHurt() {
    this.noise({ dur: 0.35, gain: 0.22, type: 'lowpass', f0: 2200, f1: 180, q: 0.8 });
    this.tone({ type: 'sawtooth', f0: 220, f1: 55, dur: 0.4, gain: 0.16, wet: 0.3 });
  }

  sfxRespawn() {
    this.tone({ type: 'sine', f0: 180, f1: 720, dur: 0.5, gain: 0.11, wet: 0.6 });
    this.noise({ dur: 0.4, gain: 0.07, type: 'bandpass', f0: 900, f1: 4400, q: 1.5, wet: 0.6 });
  }

  sfxCheckpoint() {
    this.tone({ type: 'sine', f0: 784, dur: 0.25, gain: 0.045, wet: 0.5 });
    this.tone({ type: 'sine', f0: 1175, dur: 0.35, gain: 0.035, wet: 0.5, delay: 0.09 });
  }

  sfxVictory() {
    const notes = [50, 57, 62, 66, 69, 74, 78, 81, 86];
    notes.forEach((n, i) => {
      this.tone({ type: 'triangle', f0: midi(n), dur: 2.4, gain: 0.11, delay: i * 0.13, wet: 0.8, attack: 0.02 });
      this.tone({ type: 'sine', f0: midi(n + 12), dur: 1.4, gain: 0.05, delay: i * 0.13, wet: 0.8 });
    });
    this.tone({ type: 'sine', f0: 65, f1: 44, dur: 2.6, gain: 0.35, wet: 0.25, delay: 0.05 });
    this.noise({ dur: 2.2, gain: 0.09, type: 'highpass', f0: 4200, f1: 9000, q: 0.5, wet: 0.8, delay: 0.5 });
  }

  sfxGameOver() {
    [50, 45, 41, 38, 33].forEach((n, i) => {
      this.tone({ type: 'sawtooth', f0: midi(n), dur: 2.2, gain: 0.075, delay: i * 0.28, wet: 0.8 });
      this.tone({ type: 'sine', f0: midi(n - 12), dur: 2.4, gain: 0.1, delay: i * 0.28, wet: 0.4 });
    });
    this.tone({ type: 'sine', f0: 90, f1: 30, dur: 2.8, gain: 0.28, wet: 0.3, delay: 0.5 });
  }
}

export const audio = new AudioEngine();
