export type SoundName =
  | "throw"
  | "hit"
  | "catch"
  | "dash"
  | "spin"
  | "ultimateStart"
  | "ultimateEnd"
  | "playerDamage"
  | "enemyWindup"
  | "enemyShot"
  | "enemyDeath"
  | "victory"
  | "defeat";

type Tone = {
  startFrequency: number;
  endFrequency: number;
  durationMs: number;
  type: OscillatorType;
  volume: number;
};

const TONES: Record<SoundName, Tone> = {
  throw: {
    startFrequency: 430,
    endFrequency: 220,
    durationMs: 110,
    type: "triangle",
    volume: 0.06,
  },
  hit: {
    startFrequency: 180,
    endFrequency: 90,
    durationMs: 90,
    type: "square",
    volume: 0.045,
  },
  catch: {
    startFrequency: 760,
    endFrequency: 1040,
    durationMs: 90,
    type: "sine",
    volume: 0.045,
  },
  dash: {
    startFrequency: 250,
    endFrequency: 620,
    durationMs: 100,
    type: "triangle",
    volume: 0.04,
  },
  spin: {
    startFrequency: 280,
    endFrequency: 880,
    durationMs: 360,
    type: "sawtooth",
    volume: 0.035,
  },
  ultimateStart: {
    startFrequency: 160,
    endFrequency: 520,
    durationMs: 520,
    type: "triangle",
    volume: 0.07,
  },
  ultimateEnd: {
    startFrequency: 460,
    endFrequency: 130,
    durationMs: 380,
    type: "sine",
    volume: 0.05,
  },
  playerDamage: {
    startFrequency: 130,
    endFrequency: 62,
    durationMs: 180,
    type: "sawtooth",
    volume: 0.06,
  },
  enemyWindup: {
    startFrequency: 340,
    endFrequency: 440,
    durationMs: 150,
    type: "square",
    volume: 0.025,
  },
  enemyShot: {
    startFrequency: 640,
    endFrequency: 270,
    durationMs: 130,
    type: "triangle",
    volume: 0.04,
  },
  enemyDeath: {
    startFrequency: 220,
    endFrequency: 70,
    durationMs: 220,
    type: "square",
    volume: 0.04,
  },
  victory: {
    startFrequency: 360,
    endFrequency: 920,
    durationMs: 720,
    type: "sine",
    volume: 0.07,
  },
  defeat: {
    startFrequency: 280,
    endFrequency: 74,
    durationMs: 650,
    type: "triangle",
    volume: 0.06,
  },
};

export class AudioController {
  private context: AudioContext | null = null;
  private readonly lastPlayed = new Map<SoundName, number>();

  constructor() {
    window.addEventListener("pointerdown", this.unlock, { passive: true });
    window.addEventListener("keydown", this.unlock);
  }

  play(name: SoundName): void {
    if (!this.context || this.context.state !== "running") {
      return;
    }

    const nowMs = performance.now();
    const previous = this.lastPlayed.get(name) ?? 0;
    if (nowMs - previous < 35) {
      return;
    }
    this.lastPlayed.set(name, nowMs);

    const tone = TONES[name];
    const now = this.context.currentTime;
    const duration = tone.durationMs / 1000;
    const oscillator = this.context.createOscillator();
    const gain = this.context.createGain();

    oscillator.type = tone.type;
    oscillator.frequency.setValueAtTime(tone.startFrequency, now);
    oscillator.frequency.exponentialRampToValueAtTime(
      Math.max(20, tone.endFrequency),
      now + duration,
    );
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(tone.volume, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    oscillator.connect(gain);
    gain.connect(this.context.destination);
    oscillator.start(now);
    oscillator.stop(now + duration + 0.02);
  }

  destroy(): void {
    window.removeEventListener("pointerdown", this.unlock);
    window.removeEventListener("keydown", this.unlock);
    if (this.context && this.context.state !== "closed") {
      void this.context.close();
    }
    this.context = null;
  }

  private readonly unlock = (): void => {
    if (!this.context) {
      this.context = new AudioContext();
    }
    if (this.context.state === "suspended") {
      void this.context.resume();
    }
  };
}
