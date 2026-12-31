import { Howl, Howler } from 'howler';

export type SoundKey =
  | 'shoot'
  | 'slash'
  | 'heavySlam'
  | 'skill'
  | 'shatter'
  | 'timeStop'
  | 'timeResume'
  | 'mark'
  | 'dash'
  | 'pickup'
  | 'loot'
  | 'portal'
  | 'warn'
  | 'hit'
  | 'hurt'
  | 'revive'
  | 'levelUp'
  | 'boss';

function encodeWavDataUri(samples: Float32Array, sampleRate = 22050): string {
  const numSamples = samples.length;
  const buffer = new ArrayBuffer(44 + numSamples * 2);
  const view = new DataView(buffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i += 1) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + numSamples * 2, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, numSamples * 2, true);

  let offset = 44;
  for (let i = 0; i < numSamples; i += 1) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
    offset += 2;
  }

  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return `data:audio/wav;base64,${btoa(binary)}`;
}

function synthTone(
  durationSec: number,
  fn: (t: number, progress: number) => number,
  sampleRate = 22050
): string {
  const len = Math.floor(durationSec * sampleRate);
  const samples = new Float32Array(len);
  for (let i = 0; i < len; i += 1) {
    const t = i / sampleRate;
    const p = i / len;
    const env = Math.min(1, i / 90) * Math.pow(1 - p, 1.32);
    samples[i] = fn(t, p) * env;
  }
  return encodeWavDataUri(samples, sampleRate);
}

// D-minor Cyberpunk Synthwave step sequences (16 steps per bar @ 128 BPM)
const BASS_NOTES = [73.42, 73.42, 146.83, 73.42, 87.31, 87.31, 110.0, 98.0, 73.42, 73.42, 146.83, 130.81, 110.0, 98.0, 87.31, 82.41];
const ARP_NOTES = [293.66, 349.23, 440.0, 523.25, 587.33, 523.25, 440.0, 349.23, 293.66, 440.0, 587.33, 659.25, 587.33, 523.25, 440.0, 329.63];
const BOSS_LEAD = [587.33, 0, 698.46, 659.25, 587.33, 0, 880.0, 783.99, 698.46, 0, 659.25, 587.33, 523.25, 587.33, 440.0, 0];

class SoundEngine {
  private sounds: Partial<Record<SoundKey, Howl>> = {};
  private muted = false;
  private initialized = false;
  private lastPlayedAt: Partial<Record<SoundKey, number>> = {};

  // Procedural Web Audio API Cyberpunk BGM + Time-Stop Low-Pass Filter Engine
  private bgmCtx: AudioContext | null = null;
  private bgmMaster: GainNode | null = null;
  private bgmFilter: BiquadFilterNode | null = null;
  private bgmTimerId: number | null = null;
  private bgmRunning = false;
  private bgmStep = 0;
  private timeStopMode = false;
  private bossMode = false;

  init(): void {
    if (this.initialized) return;
    this.initialized = true;

    const specs: Record<SoundKey, { src: string; volume: number }> = {
      shoot: {
        volume: 0.22,
        src: synthTone(0.085, (t, p) => {
          const freq = 960 - 600 * p;
          return Math.sin(2 * Math.PI * freq * t) * 0.62 + (Math.random() * 2 - 1) * 0.18 * (1 - p);
        }),
      },
      slash: {
        volume: 0.34,
        src: synthTone(0.145, (t, p) => {
          const freq = 1620 - 1280 * p;
          return (Math.random() * 2 - 1) * 0.42 * (1 - p) + Math.sin(2 * Math.PI * freq * t) * 0.52;
        }),
      },
      heavySlam: {
        volume: 0.48,
        src: synthTone(0.3, (t, p) => {
          const freq = 140 * Math.pow(0.3, p);
          return Math.sin(2 * Math.PI * freq * t) * 0.82 + (Math.random() * 2 - 1) * 0.36 * (1 - p);
        }),
      },
      skill: {
        volume: 0.42,
        src: synthTone(0.26, (t, p) => {
          const f1 = 440 + 820 * p;
          const f2 = 220 + 410 * p;
          return Math.sin(2 * Math.PI * f1 * t) * 0.46 + Math.sin(2 * Math.PI * f2 * t) * 0.46;
        }),
      },
      shatter: {
        volume: 0.34,
        src: synthTone(0.21, (t, p) => {
          const crack = (Math.random() * 2 - 1) * 0.56 * (1 - p);
          const ping = Math.sin(2 * Math.PI * (720 - 410 * p) * t) * 0.38;
          return crack + ping;
        }),
      },
      timeStop: {
        volume: 0.58,
        src: synthTone(0.52, (t, p) => {
          const freq = 420 * Math.pow(0.12, p);
          const sub = Math.sin(2 * Math.PI * (105 - 66 * p) * t) * 0.78;
          const shimmer = Math.sin(2 * Math.PI * freq * t) * 0.42;
          return sub + shimmer;
        }),
      },
      timeResume: {
        volume: 0.58,
        src: synthTone(0.42, (t, p) => {
          const freq = 180 + 1350 * p;
          const chime = Math.sin(2 * Math.PI * freq * t) * 0.56;
          const subBoom = Math.sin(2 * Math.PI * (90 * Math.pow(0.45, p)) * t) * 0.65;
          const burst = (Math.random() * 2 - 1) * 0.35 * Math.max(0, 1 - p * 2.4);
          return chime * 0.5 + subBoom * 0.5 + burst;
        }),
      },
      mark: {
        volume: 0.42,
        src: synthTone(0.14, (t, p) => {
          const f1 = 1320 + 660 * p;
          const f2 = 1980 + 440 * p;
          return Math.sin(2 * Math.PI * f1 * t) * 0.5 + Math.sin(2 * Math.PI * f2 * t) * 0.4;
        }),
      },
      dash: {
        volume: 0.32,
        src: synthTone(0.13, (t, p) => {
          const freq = 300 + 560 * p;
          return Math.sin(2 * Math.PI * freq * t) * 0.36 + (Math.random() * 2 - 1) * 0.34 * (1 - p);
        }),
      },
      pickup: {
        volume: 0.28,
        src: synthTone(0.125, (t, p) => {
          const freq = p < 0.5 ? 760 : 1140;
          return Math.sin(2 * Math.PI * freq * t) * 0.68;
        }),
      },
      loot: {
        volume: 0.45,
        src: synthTone(0.45, (t, p) => {
          const f = p < 0.25 ? 587.3 : p < 0.5 ? 880 : 1174.6;
          return Math.sin(2 * Math.PI * f * t) * 0.65;
        }),
      },
      portal: {
        volume: 0.46,
        src: synthTone(0.42, (t, p) => {
          const f1 = 300 + 620 * p;
          const f2 = 450 + 930 * p;
          return Math.sin(2 * Math.PI * f1 * t) * 0.42 + Math.sin(2 * Math.PI * f2 * t) * 0.42;
        }),
      },
      warn: {
        volume: 0.24,
        src: synthTone(0.11, (t, p) => Math.sin(2 * Math.PI * (880 + 180 * p) * t) * 0.55),
      },
      hit: {
        volume: 0.24,
        src: synthTone(0.075, (t, p) => Math.sin(2 * Math.PI * (240 - 115 * p) * t) * 0.78),
      },
      hurt: {
        volume: 0.45,
        src: synthTone(0.22, (t, p) => {
          const freq = 155 - 75 * p;
          return Math.sign(Math.sin(2 * Math.PI * freq * t)) * 0.48 + (Math.random() * 2 - 1) * 0.22;
        }),
      },
      revive: {
        volume: 0.54,
        src: synthTone(0.58, (t, p) => {
          const f1 = 440 + 240 * p;
          const f2 = 660 + 360 * p;
          return Math.sin(2 * Math.PI * f1 * t) * 0.48 + Math.sin(2 * Math.PI * f2 * t) * 0.48;
        }),
      },
      levelUp: {
        volume: 0.44,
        src: synthTone(0.42, (t, p) => {
          const step = p < 0.33 ? 523.25 : p < 0.66 ? 659.25 : 783.99;
          return Math.sin(2 * Math.PI * step * t) * 0.68;
        }),
      },
      boss: {
        volume: 0.52,
        src: synthTone(0.68, (t, p) => {
          const freq = 105 + 32 * Math.sin(2 * Math.PI * 6 * t);
          return Math.sin(2 * Math.PI * freq * t) * 0.7 * (1 - p * 0.25);
        }),
      },
    };

    (Object.keys(specs) as SoundKey[]).forEach((key) => {
      this.sounds[key] = new Howl({
        src: [specs[key].src],
        format: ['wav'],
        volume: specs[key].volume,
        preload: true,
      });
    });
  }

  private ensureBgmContext(): AudioContext | null {
    if (this.bgmCtx) {
      if (this.bgmCtx.state === 'suspended') {
        this.bgmCtx.resume().catch(() => {});
      }
      return this.bgmCtx;
    }
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;

    const ctx = new Ctor();
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 16000;
    filter.Q.value = 1.4;

    const master = ctx.createGain();
    master.gain.value = this.muted ? 0 : 0.2;

    filter.connect(master);
    master.connect(ctx.destination);

    this.bgmCtx = ctx;
    this.bgmFilter = filter;
    this.bgmMaster = master;
    return ctx;
  }

  startBgm(): void {
    this.init();
    const ctx = this.ensureBgmContext();
    if (!ctx || this.bgmRunning) return;
    this.bgmRunning = true;
    this.bgmStep = 0;

    // 128 BPM sixteenth-note step = ~117ms
    this.bgmTimerId = window.setInterval(() => {
      if (!this.bgmRunning || this.muted || !this.bgmCtx || !this.bgmFilter) return;
      if (this.bgmCtx.state !== 'running') return;
      this.scheduleBgmStep(this.bgmCtx, this.bgmFilter, this.bgmStep);
      this.bgmStep = (this.bgmStep + 1) % 16;
    }, 117);
  }

  stopBgm(): void {
    this.bgmRunning = false;
    if (this.bgmTimerId !== null) {
      window.clearInterval(this.bgmTimerId);
      this.bgmTimerId = null;
    }
    this.setTimeStopAudio(false);
    this.setBossMusic(false);
  }

  // Smoothly sweeps cyberpunk BGM underwater during Time Stop & slams back bright on Unfreeze!
  setTimeStopAudio(active: boolean): void {
    if (this.timeStopMode === active) return;
    this.timeStopMode = active;
    if (!this.bgmCtx || !this.bgmFilter || !this.bgmMaster) return;
    const now = this.bgmCtx.currentTime;
    this.bgmFilter.frequency.cancelScheduledValues(now);
    this.bgmFilter.frequency.setTargetAtTime(active ? 320 : 16000, now, active ? 0.08 : 0.04);
    if (!this.muted) {
      this.bgmMaster.gain.cancelScheduledValues(now);
      this.bgmMaster.gain.setTargetAtTime(active ? 0.14 : 0.21, now, 0.06);
    }
  }

  setBossMusic(active: boolean): void {
    this.bossMode = active;
  }

  private scheduleBgmStep(ctx: AudioContext, dest: AudioNode, step: number): void {
    const now = ctx.currentTime;

    // During Time Stop: crisp pocket-watch tick-tock every 4 steps (bypassing lowpass directly to master!)
    if (this.timeStopMode) {
      if (step % 4 === 0 && this.bgmMaster) {
        const tick = ctx.createOscillator();
        const tg = ctx.createGain();
        tick.type = 'triangle';
        tick.frequency.setValueAtTime(step % 8 === 0 ? 1480 : 1120, now);
        tg.gain.setValueAtTime(0.28, now);
        tg.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
        tick.connect(tg);
        tg.connect(this.bgmMaster);
        tick.start(now);
        tick.stop(now + 0.05);
      }
      // Still let muffled deep bass pulse faintly underwater
      if (step % 4 !== 0) return;
    }

    // Punchy synth kick on beats 0, 4, 8, 12
    if (step % 4 === 0) {
      const kick = ctx.createOscillator();
      const kg = ctx.createGain();
      kick.type = 'sine';
      kick.frequency.setValueAtTime(125, now);
      kick.frequency.exponentialRampToValueAtTime(38, now + 0.11);
      kg.gain.setValueAtTime(0.65, now);
      kg.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
      kick.connect(kg);
      kg.connect(dest);
      kick.start(now);
      kick.stop(now + 0.14);
    }

    // Crisp offbeat snare/clap pulse on beats 4, 12
    if (step === 4 || step === 12) {
      const sn = ctx.createOscillator();
      const sg = ctx.createGain();
      sn.type = 'triangle';
      sn.frequency.setValueAtTime(210, now);
      sn.frequency.exponentialRampToValueAtTime(95, now + 0.07);
      sg.gain.setValueAtTime(0.25, now);
      sg.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
      sn.connect(sg);
      sg.connect(dest);
      sn.start(now);
      sn.stop(now + 0.085);
    }

    // Driving 16th-note cyberpunk sawtooth bass
    const bassFreq = BASS_NOTES[step];
    const bass = ctx.createOscillator();
    const bg = ctx.createGain();
    bass.type = 'sawtooth';
    bass.frequency.setValueAtTime(bassFreq, now);
    bg.gain.setValueAtTime(step % 2 === 0 ? 0.22 : 0.14, now);
    bg.gain.exponentialRampToValueAtTime(0.001, now + 0.105);
    bass.connect(bg);
    bg.connect(dest);
    bass.start(now);
    bass.stop(now + 0.11);

    // Sparkling neon arpeggio on alternating steps
    if (step % 2 === 1 || this.bossMode) {
      const arpFreq = ARP_NOTES[step];
      const arp = ctx.createOscillator();
      const ag = ctx.createGain();
      arp.type = 'square';
      arp.frequency.setValueAtTime(arpFreq, now);
      ag.gain.setValueAtTime(0.075, now);
      ag.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      arp.connect(ag);
      ag.connect(dest);
      arp.start(now);
      arp.stop(now + 0.095);
    }

    // High-energy Boss Lead Riff when fighting Boss!
    if (this.bossMode) {
      const leadFreq = BOSS_LEAD[step];
      if (leadFreq > 0) {
        const lead = ctx.createOscillator();
        const lg = ctx.createGain();
        lead.type = 'sawtooth';
        lead.frequency.setValueAtTime(leadFreq, now);
        lg.gain.setValueAtTime(0.11, now);
        lg.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
        lead.connect(lg);
        lg.connect(dest);
        lead.start(now);
        lead.stop(now + 0.19);
      }
    }
  }

  play(key: SoundKey, pitchRate = 1.0): void {
    if (this.muted) return;
    this.init();
    const now = performance.now();
    const minGap = key === 'shoot' || key === 'hit' ? 42 : 28;
    const prev = this.lastPlayedAt[key] || 0;
    if (now - prev < minGap) return;
    this.lastPlayedAt[key] = now;
    const howl = this.sounds[key];
    if (!howl) return;
    const id = howl.play();
    if (pitchRate !== 1.0) {
      howl.rate(Math.max(0.6, Math.min(1.65, pitchRate)), id);
    }
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    Howler.mute(this.muted);
    if (this.bgmMaster && this.bgmCtx) {
      this.bgmMaster.gain.setTargetAtTime(this.muted ? 0 : this.timeStopMode ? 0.14 : 0.21, this.bgmCtx.currentTime, 0.04);
    }
    return this.muted;
  }

  isMuted(): boolean {
    return this.muted;
  }
}

export const soundEngine = new SoundEngine();
