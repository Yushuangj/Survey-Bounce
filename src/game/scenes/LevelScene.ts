import { style, save } from "../look";
import { surface } from "../terrain";
import Phaser from "phaser";
import { Run } from "../core/Run";
import { rocks } from "../world";
import { Camera } from "../camera";
import { WorldRenderer, switchBackend } from "../WorldRenderer";
import { paint } from "../field";
import { Interface, type View } from "../interface";
import { AudioController } from "../systems/AudioController";
import { debugApi } from "../debug";
export class LevelScene extends Phaser.Scene {
  private audioFx = new AudioController();
  private run = this.fresh();
  private mode: View["mode"] = "title";
  private keys = new Set<string>();
  private ui = new Interface((action) => this.command(action));
  private frame!: CanvasRenderingContext2D;
  private sampleMs = 0;
  private sampleFrames = 0;
  private volume = 6;
  private music = 4;
  private ambience = 4;
  private view = new Camera();
  private deathTime = 0;
  private shake = style.shake;
  private flash = style.flash;
  private fresh() {
    const r = new Run(
      () => rocks,
      (name) => this.audioFx.play(name),
    );
    r.weaponSound = (name) => this.audioFx.spear(name);
    return r;
  }
  create() {
    const canvas = this.game.canvas;
    const renderer = new WorldRenderer(canvas);
    this.frame = canvas.getContext("2d")!;
    this.audioFx.setMusic(this.music);
    this.audioFx.setAmbience(this.ambience);
    this.audioFx.setVolume(this.volume);
    this.events.on(Phaser.Scenes.Events.RENDER, () => {
      const ctx = this.frame;
      ctx.save();
      ctx.setTransform(canvas.width / 1280, 0, 0, canvas.height / 720, 0, 0);
      paint(
        ctx,
        this.run,
        this.shake,
        this.flash,
        this.mode === "title" ? this.time.now : undefined,
        this.deathTime,
        this.view,
        renderer.ground,
        renderer,
      );
      ctx.restore();
    });
    const controller = new AbortController();
    const options = { signal: controller.signal };
    const point = (event: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      return {
        x: ((event.clientX - rect.x) * 1280) / rect.width,
        y: ((event.clientY - rect.y) * 720) / rect.height,
      };
    };
    canvas.addEventListener(
      "pointermove",
      (e) => (this.view.pointer = point(e)),
      options,
    );
    canvas.addEventListener(
      "pointerdown",
      (e) => {
        if (this.mode === "play" && e.button === 0) {
          this.view.pointer = point(e);
          this.run.aim = this.view.world();
          this.run.queue(this.run.aim);
        }
      },
      options,
    );
    window.addEventListener(
      "keydown",
      (e) => {
        if (
          e.target instanceof HTMLButtonElement &&
          ["Space", "Enter"].includes(e.code)
        )
          return;
        if (["Space", "Escape", "Enter"].includes(e.code)) e.preventDefault();
        if (e.repeat) return;
        if (e.code === "Escape")
          this.command(this.mode === "pause" ? "resume" : "pause");
        if (e.code === "Enter" && this.mode === "title") this.command("start");
        if (
          e.code === "KeyR" &&
          (this.mode === "defeat" || this.mode === "victory")
        )
          this.command(this.mode === "defeat" ? "retry" : "restart");
        if (this.mode !== "play") return;
        this.keys.add(e.code);
        if (e.code === "KeyE" || e.code === "KeyX")
          this.run.cross(e.code === "KeyX");
        if (e.code === "KeyQ") this.run.spear.switch(this.run);
        if (e.code.startsWith("Shift")) this.run.dashRequest = true;
        if (e.code === "KeyF") this.run.spinRequest = true;
        if (e.code === "Space") this.run.ultRequest = true;
      },
      options,
    );
    window.addEventListener("keyup", (e) => this.keys.delete(e.code), options);
    window.addEventListener("blur", () => this.command("pause"), options);
    document.addEventListener(
      "visibilitychange",
      () => {
        if (document.hidden) this.command("pause");
      },
      options,
    );
    if (
      import.meta.env.DEV &&
      new URLSearchParams(location.search).get("test") === "1"
    )
      this.command("start");
    if (import.meta.env.DEV) {
      window.__GAME_DEBUG__ = debugApi(
        () => this.run,
        () => this.mode,
        () => this.command("restart"),
        this.view,
      );
    }
    this.events.once("shutdown", () => {
      renderer.destroy();
      controller.abort();
      this.audioFx.destroy();
      delete window.__GAME_DEBUG__;
    });
  }
  private titleOptions = false;
  private command(action: string) {
    if (action === "arena") {
      location.hash = "arena";
      location.reload();
      return;
    }
    if (action === "renderer" && this.titleOptions) return switchBackend();
    if (action === "settings") {
      this.titleOptions = true;
      this.mode = "pause";
      return;
    }
    if (this.titleOptions && (action === "resume" || action === "restart")) {
      this.titleOptions = false;
      this.mode = "title";
      return;
    }
    if (action.startsWith("music") || action.startsWith("ambience")) {
      const id = action.startsWith("music") ? "music" : "ambience";
      this[id] = Phaser.Math.Clamp(
        this[id] + (action.endsWith("+") ? 1 : -1),
        0,
        10,
      );
      this.audioFx.setMusic(this.music);
      this.audioFx.setAmbience(this.ambience);
      return;
    }
    if (action === "volume+" || action === "volume-") {
      this.volume = Phaser.Math.Clamp(
        this.volume + (action === "volume+" ? 1 : -1),
        0,
        10,
      );
      this.audioFx.setVolume(this.volume);
      this.audioFx.play("catch");
      return;
    }
    if (action === "shake") {
      style.shake = this.shake = !this.shake;
      save();
      return;
    }
    if (action === "flash") {
      style.flash = this.flash = !this.flash;
      save();
      return;
    }
    if (action === "start" || action === "restart") {
      this.run = this.fresh();
      this.mode = "play";
    } else if (action === "retry") {
      this.run.retry();
      this.mode = "play";
    } else if (
      action === "pause" &&
      this.mode === "play" &&
      this.run.status === "play"
    )
      this.mode = "pause";
    else if (action === "resume" && this.mode === "pause") this.mode = "play";
    else return;
    if (action !== "resume")
      this.audioFx.update(false, this.run.stage, "ready", 0, 0, false);
    if (action === "start" || action === "restart" || action === "retry")
      this.view.follow(this.run.p, 1500);
    this.keys.clear();
    this.run.clearInput();
    this.deathTime = 0;
  }
  update(time: number, dt: number) {
    const r = this.run;
    if (this.mode === "play") {
      // Retain native UI resolution. Budget the world separately when a
      // sustained high-DPI frame cost would interfere with input.
      if (this.game.canvas.width > 1280 && dt < 100) {
        this.sampleMs += dt;
        if (++this.sampleFrames === 36) {
          if (this.sampleMs > 650) this.scale.resize(1280, 720);
          this.sampleMs = this.sampleFrames = 0;
        }
      }
      const pressed = (key: string) => Number(this.keys.has("Key" + key));
      r.move = {
        x: pressed("D") - pressed("A"),
        y: pressed("S") - pressed("W"),
      };
      r.aim = this.view.world();
      r.advance(Math.min(100, dt));
      this.view.follow(r.p, dt);
      r.aim = this.view.world();
      if (r.status === "defeat") this.deathTime += dt;
      if (r.status !== "defeat" || this.deathTime >= 400) this.mode = r.status;
    }
    this.audioFx.walk(
      this.mode === "play" && !r.dash,
      r.p,
      surface(r.p.x, r.p.y),
    );
    this.audioFx.update(
      this.mode === "play" && r.status === "play",
      r.stage,
      r.disc.phase,
      r.disc.position.x - r.p.x,
      r.disc.position.y - r.p.y,
      r.skill.isUltimateActive,
    );
    const boss = r.enemies.find((e) => e.kind === "boss");
    this.ui.update({
      settings: this.titleOptions,
      mode: this.mode,
      stage: r.stage,
      name: r.area.name,
      hp: r.health.current,
      maxHp: r.health.maximum,
      energy: r.skill.energy.value,
      ultimate: r.skill.ultimateRemainingMs,
      dash: r.skill.dashCooldown.remainingMs,
      spear: r.spear.held,
      rushing: r.spear.rushing,
      chapterMs: r.chapterMs,
      attempts: r.attempts,
      other: r.spear.held ? r.skill.fCooldown.remainingMs : r.spear.cooldown,
      spin: r.spear.held ? r.spear.cooldown : r.skill.fCooldown.remainingMs,
      elapsed: r.elapsed,
      combo: r.combo,
      best: r.best,
      returns: r.returns,
      taken: r.taken,
      boss: boss?.hp ?? 0,
      bossMax: boss?.max ?? 0,
      tip: r.tip,
      shake: this.shake,
      flash: this.flash,
      volume: this.volume,
      music: this.music,
      ambience: this.ambience,
      left: r.left,
    });
    const status = document.querySelector("#game-status")!;
    const label = this.mode === "play" ? "playing" : this.mode;
    if (status.textContent !== label) {
      status.textContent = label;
      this.game.canvas.style.cursor = this.mode === "play" ? "none" : "default";
    }
  }
}
