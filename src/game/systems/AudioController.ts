import { style } from "../look";
import { areas } from "./EncounterDirector";
import { GAMEPLAY } from "../config/gameplay";
import bankUrl from "./sounds/foley.mp3?inline";
import fieldUrl from "./sounds/terraces.mp3?inline";
import bossUrl from "./sounds/caldera.mp3?inline";
import { cues } from "./sounds/cues";

export type SoundName = Exclude<
  keyof typeof cues,
  "breeze" | "flight" | "turn"
>;
type Cue = SoundName | "turn";
type Voice = { source: AudioBufferSourceNode; level: GainNode };
type Flight = Voice & { stereo: StereoPannerNode; tone: BiquadFilterNode };
type Layer = "effects" | "music" | "ambience";

const levels: Record<Cue, number> = {
  throw: 0.67,
  turn: 0.46,
  catch: 0.63,
  dash: 0.64,
  spin: 0.82,
  hit: 0.68,
  double: 0.86,
  break: 0.8,
  slam: 0.95,
  heal: 0.65,
  enemyShot: 0.33,
  enemyWindup: 0.39,
  enemyDeath: 0.53,
  playerDamage: 0.81,
  ultimateStart: 0.86,
  ultimateEnd: 0.47,
  victory: 0.87,
  defeat: 0.77,
};

const clamp = (x: number, lo: number, hi: number) =>
  Math.max(lo, Math.min(x, hi));

function hold(param: AudioParam, time: number) {
  if (typeof param.cancelAndHoldAtTime === "function") {
    param.cancelAndHoldAtTime(time);
  } else {
    const current = param.value;
    param.cancelScheduledValues(time);
    param.setValueAtTime(current, time);
  }
}

function fadeOut(voice: Voice | undefined, time: number) {
  if (!voice) return;
  hold(voice.level.gain, time);
  voice.level.gain.linearRampToValueAtTime(0, time + 0.028);
  voice.source.stop(time + 0.03);
}

// Decode the inlined data directly so opening the portable HTML needs no fetch.
function decode(context: AudioContext, url: string) {
  const data = atob(url.slice(url.indexOf(",") + 1));
  const bytes = Uint8Array.from(data, (char) => char.charCodeAt(0));
  return context.decodeAudioData(bytes.buffer);
}

export class AudioController {
  private context?: AudioContext;
  private buses?: Record<Layer, GainNode>;
  private volume = { effects: 6, music: 5, ambience: 4 };
  private bank?: AudioBuffer;
  private tracks: Array<AudioBuffer | undefined> = [];
  private theme?: Voice;
  private trackIndex = -1;
  private breeze?: Voice;
  private flight?: Flight;
  private playing = false;
  private phase = "ready";
  private lastX = 0;
  private lastY = 0;
  private lastTime = 0;
  private readonly lastPlayed = new Map<Cue, number>();
  private readonly variants = new Map<Cue, number>();
  private readonly voices = new Set<Voice>();
  private ending?: Voice;

  constructor() {
    window.addEventListener("pointerdown", this.unlock, true);
    window.addEventListener("keydown", this.unlock, true);
    document.addEventListener("visibilitychange", this.visibility);
  }

  private readonly visibility = () => {
    if (document.hidden) this.update(false, 0, "ready", 0, 0, false);
  };

  private readonly unlock = () => {
    if (!window.AudioContext) return;
    if (!this.context) {
      const c = (this.context = new AudioContext());
      const limiter = c.createDynamicsCompressor();
      limiter.threshold.value = -9;
      limiter.knee.value = 7;
      limiter.ratio.value = 8;
      limiter.attack.value = 0.003;
      limiter.release.value = 0.165;
      limiter.connect(c.destination);
      this.buses = {
        effects: c.createGain(),
        music: c.createGain(),
        ambience: c.createGain(),
      };
      for (const key of Object.keys(this.buses) as Layer[]) {
        this.buses[key].gain.value = this.volume[key] / 10;
        this.buses[key].connect(limiter);
      }
      void decode(c, bankUrl)
        .then((buffer) => {
          if (this.context === c) this.bank = buffer;
        })
        .catch(console.warn);
      [fieldUrl, bossUrl].forEach((url, index) => {
        void decode(c, url)
          .then((buffer) => {
            if (this.context === c) this.tracks[index] = buffer;
          })
          .catch(console.warn);
      });
    }
    if (this.context.state === "suspended") void this.context.resume();
  };

  private setLevel(key: Layer, value: number) {
    this.volume[key] = clamp(value, 0, 10);
    if (this.context && this.buses)
      this.buses[key].gain.setTargetAtTime(
        this.volume[key] / 10,
        this.context.currentTime,
        0.012,
      );
  }
  setVolume(level: number) {
    this.setLevel("effects", level);
  }
  setMusic(level: number) {
    this.setLevel("music", level);
  }
  setAmbience(level: number) {
    this.setLevel("ambience", level);
  }

  private voice(buffer: AudioBuffer, key: Layer, volume: number): Voice {
    const c = this.context!;
    const source = c.createBufferSource();
    source.buffer = buffer;
    const level = c.createGain();
    level.gain.value = volume;
    source.connect(level).connect(this.buses![key]);
    return { source, level };
  }

  private tones = new Map<string, AudioBuffer>();
  private nextVoice = 0;
  private foot?: { x: number; y: number };
  private travelled = 0;
  walk(active: boolean, p: { x: number; y: number }, material: string) {
    const d = this.foot ? Math.hypot(p.x - this.foot.x, p.y - this.foot.y) : 0;
    this.foot = active ? { x: p.x, y: p.y } : undefined;
    if (!active || d > 55) {
      this.travelled = 0;
      return;
    }
    this.travelled += d;
    if (this.travelled >= 53) {
      this.travelled %= 53;
      this.accent(material, 0.17, 0);
    }
  }
  private accent(key: string, gain: number, pan: number, vocal = false) {
    const c = this.context;
    if (!gain || !c || !this.buses || document.hidden || c.state !== "running")
      return;
    let b = this.tones.get(key);
    if (!b) {
      const rate = 24000,
        duration = vocal
          ? key === "ultimateStart"
            ? 0.33
            : 0.205
          : key === "cloth"
            ? 0.18
            : 0.11;
      b = c.createBuffer(1, Math.floor(rate * duration), rate);
      const a = b.getChannelData(0);
      let filter = 0,
        phase = 0;
      const pitch: Record<string, number> = {
        wood: 240,
        stone: 427,
        water: 710,
        sand: 152,
        grass: 123,
        cloth: 85,
        metal: 2200,
        bronze: 1280,
        shaft: 325,
      };
      const hz = pitch[key] ?? 220;
      for (let i = 0; i < a.length; i++) {
        const u = i / a.length,
          t = i / rate,
          n = Math.random() * 2 - 1;
        filter += (n - filter) * (key === "sand" ? 0.18 : 0.4);
        if (vocal) {
          const f =
            (key === "playerDamage" ? 228 : 184) *
            (1 + 0.19 * Math.sin(5 * u) - 0.16 * u);
          phase += (2 * Math.PI * f) / rate;
          let voiced = 0;
          for (let h = 1; h <= 14; h++) {
            const freq = h * f;
            voiced +=
              Math.sin(h * phase) *
              (0.44 / h +
                0.23 * Math.exp(-(((freq - 760 + u * 350) / 204) ** 2)) +
                0.095 * Math.exp(-(((freq - 1360) / 270) ** 2)));
          }
          a[i] =
            Math.tanh(voiced + filter * (0.17 + u * 0.64)) *
            Math.sin(Math.PI * u) ** 0.8;
        } else {
          const tap = Math.sin(
            6.283 * t * hz * (key === "water" ? 1 + u * 0.48 : 1),
          );
          a[i] =
            key === "cloth"
              ? filter * Math.sin(Math.PI * u) ** 2
              : Math.min(1, u * 40) *
                Math.exp(-5 * u) *
                (tap * (["grass", "sand"].includes(key) ? 0.13 : 0.54) +
                  filter * 0.75);
        }
      }
      this.tones.set(key, b);
    }
    const src = c.createBufferSource(),
      g = c.createGain(),
      st = c.createStereoPanner();
    src.buffer = b;
    src.playbackRate.value = 0.92 + Math.random() * 0.16;
    g.gain.value = gain;
    st.pan.value = pan;
    src.connect(g).connect(st).connect(this.buses.effects);
    src.start();
  }
  spear(name: "thrust" | "parry" | "rush") {
    if (name === "parry") {
      this.accent("metal", 0.43, 0);
      this.accent("bronze", 0.31, 0);
      this.effect("break", 0, 0.52);
    } else {
      const rush = name === "rush";
      this.accent("cloth", rush ? 0.22 : 0.46, 0);
      this.accent("shaft", rush ? 0.15 : 0.24, 0);
      this.effect("turn", 0, rush ? 0.32 : 0.64);
    }
  }
  play(name: SoundName, pan = 0, level = 1) {
    if (!Object.hasOwn(levels, name) || !level) return;
    this.effect(name, pan, level);
  }
  private effect(name: Cue, pan = 0, attenuation = 1) {
    const c = this.context;
    if (!this.bank || !c || c.state !== "running" || document.hidden) return;
    const now = c.currentTime;
    const interval =
      name === "enemyShot" || name === "enemyWindup" ? 0.095 : 0.039;
    if (now - (this.lastPlayed.get(name) ?? -1) < interval) return;
    this.lastPlayed.set(name, now);

    if (name === "dash" || name === "throw")
      this.accent("cloth", 0.29 * attenuation, pan);
    if (name === "double" || name === "catch")
      this.accent("metal", 0.17 * attenuation, pan);
    if (
      style.voice &&
      now > this.nextVoice &&
      (["spin", "ultimateStart", "playerDamage"].includes(name) ||
        (name === "dash" && Math.random() < 0.2))
    ) {
      this.nextVoice = now + 1.6;
      this.accent(name, style.voice * 0.086 * attenuation, pan, true);
    }
    const pool = cues[name];
    // Randomize the first cue, then exclude the most recent take.
    const previous = this.variants.get(name);
    const index =
      previous === undefined
        ? Math.floor(Math.random() * pool.length)
        : (previous + 1 + Math.floor(Math.random() * (pool.length - 1))) %
          pool.length;
    this.variants.set(name, index);
    const [start, duration] = pool[index]!;
    if (this.voices.size >= 12) {
      const oldest = this.voices.values().next().value!;
      fadeOut(oldest, now);
      this.voices.delete(oldest);
    }
    const voice = this.voice(this.bank, "effects", levels[name] * attenuation);
    const { source } = voice;
    if (pan) {
      const stereo = c.createStereoPanner();
      stereo.pan.value = pan;
      source.disconnect();
      source.connect(stereo).connect(voice.level);
    }
    if (pool.length > 1)
      source.playbackRate.value = 0.973 + Math.random() * 0.054;
    this.voices.add(voice);
    if (name === "victory" || name === "defeat") this.ending = voice;
    source.onended = () => {
      this.voices.delete(voice);
      if (this.ending === voice) this.ending = undefined;
    };
    source.start(now, start, duration);
    if (this.theme && levels[name] * attenuation >= 0.62) {
      const gain = this.theme.level.gain;
      const heavy = levels[name] * attenuation >= 0.8;
      hold(gain, now);
      gain.linearRampToValueAtTime(heavy ? 0.086 : 0.154, now + 0.023);
      gain.setTargetAtTime(0.24, now + (heavy ? 0.21 : 0.09), 0.132);
    }
  }

  private loop(
    buffer: AudioBuffer,
    key: Layer,
    volume: number,
    region?: readonly [number, number],
  ) {
    const voice = this.voice(buffer, key, 0);
    const { source } = voice;
    source.loop = true;
    const [offset, duration] = region ?? [0, buffer.duration];
    source.loopStart = offset;
    source.loopEnd = offset + duration;
    const now = this.context!.currentTime;
    voice.level.gain.setTargetAtTime(volume, now, 0.085);
    source.start(now, offset);
    return voice;
  }

  update(
    playing: boolean,
    stage: number,
    phase: string,
    dx: number,
    dy: number,
    boosted: boolean,
  ) {
    const c = this.context;
    if (!c) return;
    const now = c.currentTime;
    if (!playing || document.hidden) {
      if (this.playing) {
        fadeOut(this.flight, now);
        fadeOut(this.breeze, now);
        fadeOut(this.theme, now);
        this.flight = this.breeze = this.theme = undefined;
        for (const voice of this.voices)
          if (voice !== this.ending) fadeOut(voice, now);
        this.phase = "ready";
        this.playing = false;
      }
      return;
    }
    if (!this.playing) {
      fadeOut(this.ending, now);
      this.ending = undefined;
      this.playing = true;
    }
    const track = areas[stage]?.boss ? 1 : 0;
    if (track !== this.trackIndex) {
      fadeOut(this.theme, now);
      this.trackIndex = track;
      this.theme = undefined;
    }
    const music = this.tracks[track];
    if (!this.theme && music) this.theme = this.loop(music, "music", 0.24);
    if (!this.bank) return;
    if (!this.breeze)
      this.breeze = this.loop(this.bank, "ambience", 0.134, cues.breeze[0]);

    if (phase === "outbound" || phase === "returning") {
      const returning = phase === "returning";
      const pan = clamp(dx / 404, -0.92, 0.92);
      if (returning && this.phase === "outbound") this.effect("turn", pan);
      if (!this.flight) {
        const voice = this.loop(this.bank, "effects", 0, cues.flight[0]);
        const stereo = c.createStereoPanner();
        const tone = c.createBiquadFilter();
        tone.type = "lowpass";
        voice.source.disconnect();
        voice.source.connect(tone).connect(stereo).connect(voice.level);
        this.flight = { ...voice, stereo, tone };
      }
      const distance = Math.hypot(dx, dy);
      const dt = now - this.lastTime;
      const speed =
        this.phase === phase && dt > 0.003 && dt < 0.1
          ? Math.hypot(dx - this.lastX, dy - this.lastY) / dt
          : (returning
              ? GAMEPLAY.boomerang.returnSpeed
              : GAMEPLAY.boomerang.outboundSpeed) *
            (boosted ? GAMEPLAY.ultimate.boomerangSpeedMultiplier : 1);
      const velocity = clamp(speed / 850, 0.26, 2);
      const proximity = 1 / (1 + distance / 460);
      const { source, stereo, level, tone } = this.flight;
      stereo.pan.setTargetAtTime(pan, now, 0.021);
      tone.frequency.setTargetAtTime(
        980 + proximity * 1840 - dy * 1.45 + velocity * 485,
        now,
        0.036,
      );
      level.gain.setTargetAtTime(
        (0.265 + 0.076 * velocity) * proximity,
        now,
        0.026,
      );
      source.playbackRate.setTargetAtTime(
        0.645 +
          0.32 * velocity +
          (returning ? 0.175 : 0) +
          (boosted ? 0.085 : 0),
        now,
        0.039,
      );
      this.lastX = dx;
      this.lastY = dy;
      this.lastTime = now;
    } else if (this.flight) {
      fadeOut(this.flight, now);
      this.flight = undefined;
    }
    this.phase = phase;
  }

  destroy() {
    window.removeEventListener("pointerdown", this.unlock, true);
    window.removeEventListener("keydown", this.unlock, true);
    document.removeEventListener("visibilitychange", this.visibility);
    if (this.context && this.context.state !== "closed")
      void this.context.close();
    this.context = undefined;
    this.buses = undefined;
    this.flight = this.breeze = this.theme = this.ending = undefined;
    this.bank = undefined;
    this.tracks = [];
    this.voices.clear();
  }
}
