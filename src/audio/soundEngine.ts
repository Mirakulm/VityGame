import { Howl, Howler } from 'howler';

type SoundKey =
  | 'shoot'
  | 'slash'
  | 'timeStop'
  | 'timeResume'
  | 'dash'
  | 'pickup'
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
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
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
    const env = Math.min(1, i / 120) * Math.pow(1 - p, 1.4);
    samples[i] = fn(t, p) * env;
  }
  return encodeWavDataUri(samples, sampleRate);
}

class SoundEngine {
  private sounds: Partial<Record<SoundKey, Howl>> = {};
  private muted = false;
  private initialized = false;
  private lastPlayedAt: Partial<Record<SoundKey, number>> = {};

  init(): void {
    if (this.initialized) return;
    this.initialized = true;

    const specs: Record<SoundKey, { src: string; volume: number }> = {
      shoot: {
        volume: 0.24,
        src: synthTone(0.085, (t, p) => {
          const freq = 920 - 540 * p;
          return Math.sin(2 * Math.PI * freq * t) * 0.7 + (Math.random() * 2 - 1) * 0.15 * (1 - p);
        }),
      },
      slash: {
        volume: 0.3,
        src: synthTone(0.14, (t, p) => {
          const freq = 1400 - 1100 * p;
          return (Math.random() * 2 - 1) * 0.45 * (1 - p) + Math.sin(2 * Math.PI * freq * t) * 0.45;
        }),
      },
      timeStop: {
        volume: 0.5,
        src: synthTone(0.45, (t, p) => {
          const freq = 340 * Math.pow(0.16, p);
          const sub = Math.sin(2 * Math.PI * (90 - 50 * p) * t) * 0.65;
          const shimmer = Math.sin(2 * Math.PI * freq * t) * 0.4;
          return sub + shimmer;
        }),
      },
      timeResume: {
        volume: 0.48,
        src: synthTone(0.32, (t, p) => {
          const freq = 220 + 980 * p;
          const chime = Math.sin(2 * Math.PI * freq * t) * 0.5;
          const burst = (Math.random() * 2 - 1) * 0.35 * Math.max(0, 1 - p * 2.5);
          return chime + burst;
        }),
      },
      dash: {
        volume: 0.3,
        src: synthTone(0.13, (t, p) => {
          const freq = 260 + 480 * p;
          return Math.sin(2 * Math.PI * freq * t) * 0.35 + (Math.random() * 2 - 1) * 0.35 * (1 - p);
        }),
      },
      pickup: {
        volume: 0.28,
        src: synthTone(0.13, (t, p) => {
          const freq = p < 0.5 ? 740 : 1110;
          return Math.sin(2 * Math.PI * freq * t) * 0.7;
        }),
      },
      hit: {
        volume: 0.2,
        src: synthTone(0.06, (t, p) => Math.sin(2 * Math.PI * (190 - 90 * p) * t) * 0.75),
      },
      hurt: {
        volume: 0.42,
        src: synthTone(0.2, (t, p) => {
          const freq = 150 - 70 * p;
          return Math.sign(Math.sin(2 * Math.PI * freq * t)) * 0.45 + (Math.random() * 2 - 1) * 0.2;
        }),
      },
      revive: {
        volume: 0.52,
        src: synthTone(0.55, (t, p) => {
          const f1 = 440 + 220 * p;
          const f2 = 660 + 330 * p;
          return Math.sin(2 * Math.PI * f1 * t) * 0.45 + Math.sin(2 * Math.PI * f2 * t) * 0.45;
        }),
      },
      levelUp: {
        volume: 0.42,
        src: synthTone(0.42, (t, p) => {
          const step = p < 0.33 ? 523.25 : p < 0.66 ? 659.25 : 783.99;
          return Math.sin(2 * Math.PI * step * t) * 0.65;
        }),
      },
      boss: {
        volume: 0.5,
        src: synthTone(0.65, (t, p) => {
          const freq = 110 + 28 * Math.sin(2 * Math.PI * 6 * t);
          return Math.sin(2 * Math.PI * freq * t) * 0.65 * (1 - p * 0.3);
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

  play(key: SoundKey): void {
    if (this.muted) return;
    this.init();
    const now = performance.now();
    const minGap = key === 'shoot' || key === 'hit' ? 45 : 30;
    const prev = this.lastPlayedAt[key] || 0;
    if (now - prev < minGap) return;
    this.lastPlayedAt[key] = now;
    this.sounds[key]?.play();
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    Howler.mute(this.muted);
    return this.muted;
  }

  isMuted(): boolean {
    return this.muted;
  }
}

export const soundEngine = new SoundEngine();
