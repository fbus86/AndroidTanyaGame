import { gameState } from '../state/GameState';

export const NOTE_FREQUENCIES: Record<string, number> = {
  A3: 220.0,
  'A#3': 233.08,
  B3: 246.94,
  C4: 261.63,
  'C#4': 277.18,
  D4: 293.66,
  'D#4': 311.13,
  E4: 329.63,
  F4: 349.23,
  'F#4': 369.99,
  G4: 392.0,
  'G#4': 415.3,
  A4: 440.0,
  'A#4': 466.16,
  B4: 493.88,
  C5: 523.25,
  'C#5': 554.37,
  D5: 587.33,
  'D#5': 622.25,
  E5: 659.25,
  F5: 698.46,
};

const COLLECT_SCALE = [
  'C4', 'D4', 'E4', 'G4', 'A4', 'C5', 'D5', 'E5',
  'D5', 'C5', 'A4', 'G4', 'E4', 'G4', 'C5',
];

export interface MelodyEvent {
  note: string;
  timeSec: number;
  durationSec: number;
}

// Beethoven's "Für Elise" opening theme (exact piano notes)
export const FUR_ELISE_EXCERPT: MelodyEvent[] = [
  { note: 'E5', timeSec: 1.4, durationSec: 0.35 },
  { note: 'D#5', timeSec: 1.8, durationSec: 0.35 },
  { note: 'E5', timeSec: 2.2, durationSec: 0.35 },
  { note: 'D#5', timeSec: 2.6, durationSec: 0.35 },
  { note: 'E5', timeSec: 3.0, durationSec: 0.35 },
  { note: 'B4', timeSec: 3.4, durationSec: 0.35 },
  { note: 'D5', timeSec: 3.8, durationSec: 0.35 },
  { note: 'C5', timeSec: 4.2, durationSec: 0.35 },
  { note: 'A4', timeSec: 4.6, durationSec: 0.7 },

  { note: 'C4', timeSec: 5.4, durationSec: 0.35 },
  { note: 'E4', timeSec: 5.8, durationSec: 0.35 },
  { note: 'A4', timeSec: 6.2, durationSec: 0.35 },
  { note: 'B4', timeSec: 6.6, durationSec: 0.7 },

  { note: 'E4', timeSec: 7.4, durationSec: 0.35 },
  { note: 'G#4', timeSec: 7.8, durationSec: 0.35 },
  { note: 'B4', timeSec: 8.2, durationSec: 0.35 },
  { note: 'C5', timeSec: 8.6, durationSec: 0.7 },

  { note: 'E4', timeSec: 9.4, durationSec: 0.35 },
  { note: 'E5', timeSec: 9.8, durationSec: 0.35 },
  { note: 'D#5', timeSec: 10.2, durationSec: 0.35 },
  { note: 'E5', timeSec: 10.6, durationSec: 0.35 },
  { note: 'D#5', timeSec: 11.0, durationSec: 0.35 },
  { note: 'E5', timeSec: 11.4, durationSec: 0.35 },
  { note: 'B4', timeSec: 11.8, durationSec: 0.35 },
  { note: 'D5', timeSec: 12.2, durationSec: 0.35 },
  { note: 'C5', timeSec: 12.6, durationSec: 0.35 },
  { note: 'A4', timeSec: 13.0, durationSec: 0.7 },

  { note: 'C4', timeSec: 13.8, durationSec: 0.35 },
  { note: 'E4', timeSec: 14.2, durationSec: 0.35 },
  { note: 'A4', timeSec: 14.6, durationSec: 0.35 },
  { note: 'B4', timeSec: 15.0, durationSec: 0.7 },

  { note: 'E4', timeSec: 15.8, durationSec: 0.35 },
  { note: 'C5', timeSec: 16.2, durationSec: 0.35 },
  { note: 'B4', timeSec: 16.6, durationSec: 0.35 },
  { note: 'A4', timeSec: 17.0, durationSec: 1.0 },
];

class PianoAudioEngine {
  private ctx: AudioContext | null = null;
  private melodyTimers: number[] = [];

  private ensureContext(): AudioContext | null {
    if (!gameState.soundEnabled) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public unlock(): void {
    this.ensureContext();
  }

  public playPianoNote(noteName: string, durationSec = 0.65, volume = 0.28): void {
    const freq = NOTE_FREQUENCIES[noteName];
    if (!freq) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const masterGain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2800, now);
    filter.frequency.exponentialRampToValueAtTime(900, now + durationSec);

    masterGain.gain.setValueAtTime(0.001, now);
    masterGain.gain.linearRampToValueAtTime(volume, now + 0.012);
    masterGain.gain.exponentialRampToValueAtTime(0.001, now + durationSec);

    const osc1 = ctx.createOscillator();
    osc1.type = 'triangle';
    osc1.frequency.setValueAtTime(freq, now);

    const osc2 = ctx.createOscillator();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(freq * 2, now);

    const g2 = ctx.createGain();
    g2.gain.setValueAtTime(0.25, now);

    osc1.connect(filter);
    osc2.connect(g2);
    g2.connect(filter);
    filter.connect(masterGain);
    masterGain.connect(ctx.destination);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + durationSec + 0.05);
    osc2.stop(now + durationSec + 0.05);
  }

  public playCollectNote(index: number, isTreble = false): void {
    const note = COLLECT_SCALE[index % COLLECT_SCALE.length];
    this.playPianoNote(note, 0.5, 0.25);
    if (isTreble) {
      setTimeout(() => this.playPianoNote('E5', 0.55, 0.2), 70);
      setTimeout(() => this.playPianoNote('G4', 0.55, 0.18), 140);
    }
  }

  public playJump(isDouble = false): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    const startF = isDouble ? 440 : 310;
    const endF = isDouble ? 760 : 540;
    osc.frequency.setValueAtTime(startF, now);
    osc.frequency.exponentialRampToValueAtTime(endF, now + 0.14);
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  public playBounce(): void {
    this.playPianoNote('C5', 0.35, 0.2);
    setTimeout(() => this.playPianoNote('G4', 0.35, 0.16), 55);
  }

  public playHurt(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(95, now + 0.25);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.28);
  }

  public playPortalOpen(): void {
    ['C4', 'E4', 'G4', 'C5', 'E5'].forEach((n, i) => {
      setTimeout(() => this.playPianoNote(n, 0.65, 0.22), i * 85);
    });
  }

  public playLevelComplete(): void {
    ['C5', 'E5', 'G4', 'C5'].forEach((n, i) => {
      setTimeout(() => this.playPianoNote(n, 0.75, 0.26), i * 110);
    });
  }

  public playFurEliseFinale(): void {
    this.stopMelody();
    const baseOffset = FUR_ELISE_EXCERPT[0].timeSec - 0.3;
    const loopDurationMs = 17200;

    const scheduleOnce = () => {
      for (const ev of FUR_ELISE_EXCERPT) {
        const delayMs = Math.max(0, (ev.timeSec - baseOffset) * 1000);
        const id = window.setTimeout(() => {
          this.playPianoNote(ev.note, ev.durationSec + 0.35, 0.24);
        }, delayMs);
        this.melodyTimers.push(id);
      }
    };

    scheduleOnce();
    const loopId = window.setInterval(scheduleOnce, loopDurationMs);
    this.melodyTimers.push(loopId as unknown as number);
  }

  public stopMelody(): void {
    for (const id of this.melodyTimers) {
      window.clearTimeout(id);
      window.clearInterval(id);
    }
    this.melodyTimers = [];
  }
}

export const pianoAudio = new PianoAudioEngine();
