import { Spear, blocked } from "./Spear";
import { control } from "./control";
import { AbilityModel } from "./AbilityModel";
import { BladeWeapon, type Weapon } from "./BladeWeapon";
import { PlayerHealth } from "./PlayerHealth";
import { bossDamage } from "./RockBeast";
import { Enemy, dist, bearing, step, timer, type Kind } from "./Encounter";
import {
  areas,
  formation,
  at,
  route,
  kindOf,
  landing,
  type Rock,
} from "../systems/EncounterDirector";
import { GAMEPLAY as G } from "../config/gameplay";
import type { Vec2, BoomerangPhase } from "../types";
import { nodes, rocks as worldRocks } from "../world";
type SoundName = Exclude<
  keyof typeof import("../systems/sounds/cues").cues,
  "flight" | "breeze" | "turn"
>;

type Effect = Vec2 & {
  type:
    | "thunder"
    | "death"
    | "hit"
    | "double"
    | "slash"
    | "shot"
    | "break"
    | "hurt"
    | "echo"
    | "spin"
    | "catch"
    | "trail"
    | "return"
    | "launch"
    | "heal"
    | "burst";
  boosted?: boolean;
  angle: number;
  age: number;
  kind?: Kind;
  value?: number;
};
export interface GameSimulation {
  advance(ms: number): void;
}
export type GameMode = "arena" | "adventure";
export const tick = 5;
export class Run implements GameSimulation {
  mode: GameMode = "adventure";
  weaponSound: (name: "thrust" | "parry" | "rush") => void = () => {};
  spear = new Spear();
  nextAttack = 0;
  candidates = 0;
  p = { x: 300, y: 360 };
  aim = { x: 850, y: 360 };
  move = { x: 0, y: 0 };
  health = new PlayerHealth();
  skill = new AbilityModel();
  disc: Weapon = new BladeWeapon();
  stage = 0;
  wave = 0;
  elapsed = 0;
  clock = 0;
  stageTime = 0;
  combo = 0;
  best = 0;
  returns = 0;
  taken = 0;
  throws = 0;
  wait = 0;
  used = 0;
  heals = 0;
  spinHits = 0;
  enemies: Enemy[] = [];
  shots: (Vec2 & { owner?: number; angle: number; range: number })[] = [];
  effects: Effect[] = [];
  rocks: Rock[] = [];
  status: "play" | "victory" | "defeat" = "play";
  dashRequest = false;
  spinRequest = false;
  ultRequest = false;
  dash = 0;
  spin = 0;
  dashAngle = 0;
  stop = 0;
  transition = 0;
  hitTime = -5000;
  action = "idle";
  actionTime = 0;
  get windup() {
    return this.disc.windup;
  }
  get throwAngle() {
    return this.disc.throwAngle;
  }
  hurtTime = 0;
  recoilAngle = 0;
  private carry = 0;
  private seq = 0;
  private checkpointEnergy = 0;
  lastMove = false;
  constructor(
    readonly obstacles: (stage: number) => Rock[] = () => worldRocks,
    readonly sound: (name: SoundName) => void = () => {},
  ) {
    this.enter();
  }
  get area() {
    return areas[this.stage]!;
  }
  fighting = false;
  cleared = false;
  preview: ReturnType<typeof formation> = [];
  get gate() {
    return this.stage === 4 && this.cleared && !this.transition;
  }
  get portal() {
    return nodes[22]!;
  }
  chapterMs = 0;
  attempts = [0, 0];
  cross(finish = false) {
    if (!this.gate || this.status !== "play" || dist(this.p, this.portal) > 115)
      return;
    if (finish) {
      this.status = "victory";
      this.clearInput();
      this.sound("victory");
      return;
    }
    const held = this.spear.held,
      cd = this.spear.cooldown,
      f = this.skill.fCooldown.remainingMs,
      d = this.skill.dashCooldown.remainingMs;
    this.checkpointEnergy = this.skill.energy.value;
    this.stage = 5;
    this.enter();
    this.spear.held = held;
    this.spear.cooldown = cd;
    this.skill.fCooldown.setRemaining(f);
    this.skill.dashCooldown.setRemaining(d);
    this.sound("ultimateStart");
  }
  get limit() {
    if (this.stage === 4) return 22;
    return this.cleared
      ? this.area.next === null
        ? this.area.end
        : areas[this.area.next]!.start
      : this.area.end;
  }
  get progress() {
    return route(this.p, this.limit);
  }
  get direction() {
    if (this.stage === 5 && this.p.y > 530)
      return { x: 11120, y: this.p.x > 10880 ? 390 : 690 };
    if (this.gate) return this.portal;
    return this.fighting
      ? nodes[this.area.end]!
      : at(Math.min(this.limit, this.progress + 0.72));
  }
  get left() {
    return (
      this.enemies.filter((e) => !e.home).length +
      (this.cleared
        ? 0
        : this.area.waves
            .slice(this.wave + Number(this.fighting && !this.transition))
            .join("").length)
    );
  }
  get tip() {
    if (this.gate)
      return dist(this.p, this.portal) > 115
        ? "前往中央传送门"
        : "E 进入群岛（单程） · X 结束本章";
    if (this.stage === 8) {
      const boss = this.enemies[0];
      if (boss?.boss?.state === "stun") return "雷晶暴露 · 立即反击";
      if (boss?.boss?.state === "warn") {
        const move = boss.falcon?.move;
        return move === "bolt"
          ? "落雷不可挡 · 离开雷圈"
          : move === "dive"
            ? "俯冲不可挡 · 向侧面闪避"
            : "正面爪击 · 长枪 F 可格挡";
      }
      return "雷翼巨隼 · 侧闪俯冲，落地反击";
    }
    if (this.spear.guard) return "回锋 · 正面格挡中";
    if (this.spear.counter) return "格挡成功 · 反刺";
    if (this.spear.rushing)
      return this.skill.canDash()
        ? "破阵连星 · Shift 撤出"
        : "闪避冷却中 · 鼠标控制转向";
    if (
      this.spear.held &&
      !this.spear.rushing &&
      !this.cleared &&
      !this.area.boss
    )
      return "枪尖增伤 · F 正面格挡 · Q 换刃";
    if (
      this.stage === 0 &&
      this.throws &&
      !this.spear.held &&
      this.stageTime < 16000
    )
      return "Q 切换长枪 · 飞刃仍会折返";
    if (this.cleared)
      return this.area.boss
        ? "岩兽已倒下"
        : "前路已开  ·  沿金色路标前往" + areas[this.area.next!]!.name;
    if (this.transition)
      return "注意地面印记  ·  第 " + (this.wave + 1) + " 波";
    if (this.stage === 0) {
      if (!this.throws && !this.fighting)
        return "鼠标瞄准  ·  左键投掷  /  WASD 沿小路前进";
      if (this.fighting) return "飞行时按 F 发动旋风斩  ·  Shift 闪避";
      return "WASD 横移改变回程  ·  接镖前点击可连投";
    }
    if (this.area.boss)
      return !this.fighting
        ? "沿火光进入神殿"
        : this.enemies[0]?.boss?.state === "stun"
          ? "破防！立即反击"
          : "回程命中背部晶核  ·  Shift 穿越震波";
    if (this.skill.energy.isReady && !this.skill.isUltimateActive)
      return "Space 开启爆发  ·  回复一颗心";
    if (this.fighting)
      return "守住路口  ·  " + (this.wave + 1) + " / " + this.area.waves.length;
    return this.stageTime < 7000
      ? [
          "",
          "沿途敌群可绕行  ·  Shift 闪避",
          "横移躲开红色瞄准线",
          "下一站 · 追随林间萤火",
          "",
          "猎犬会绕行 · 借断柱藏身",
          "绕背破盾 · F 格挡盾击",
          "离开雷圈 · 枪尖可打断施法",
        ][this.stage]!
      : "";
  }
  private enter(retry = true) {
    this.rocks = this.obstacles(this.stage);
    const entry = nodes[this.area.start]!;
    this.nextAttack = 0;
    this.wave = 0;
    this.stageTime = 0;
    this.status = "play";
    this.fighting = this.cleared = false;
    this.preview = [];
    this.transition = 0;
    if (retry) {
      this.health.reset();
      this.hurtTime = 0;
    } else
      while (this.health.current < this.health.maximum) this.health.recover();
    this.shots = [];
    this.enemies = [];
    if (retry) {
      this.p = { x: entry.x, y: entry.y };
      this.skill.reset();
      this.skill.addActualDamage(this.checkpointEnergy);
      this.spear = new Spear();
      this.disc.reset(this.p);
      this.clearInput();
      this.dash = this.spin = this.stop = 0;
      this.combo = 0;
      this.action = "idle";
      this.actionTime = 0;
      this.effects = [];
      this.lastMove = false;
    }
    this.area.roads.forEach((group, k) => {
      const home = at(this.area.start + 0.65 + k * 1.24);
      for (let i = 0; i < group.length; i++) {
        const pos =
          this.stage === 0 && !k
            ? { x: 550, y: 360 }
            : this.safe({
                x: home.x + (i - 1) * 58,
                y: home.y + ((i % 2) * 2 - 1) * 64,
              });
        const e = new Enemy(
          ++this.seq,
          kindOf(group[i]!),
          pos.x,
          pos.y,
          this.stage ? this.area.hp - 2 : 3,
        );
        e.role = group[i]!;
        e.home = { x: e.x, y: e.y };
        this.enemies.push(e);
      }
    });
  }
  retry() {
    if (this.area.boss) this.attempts[this.stage === 4 ? 0 : 1]!++;
    this.enter();
  }
  safe(point: Vec2, radius = 18) {
    return landing(point, this.rocks, radius, this.limit);
  }
  // Teleport across the gap, projecting only the endpoint onto unlocked ground.
  blinkTarget() {
    return this.safe(this.disc.position);
  }
  private warn() {
    this.transition = 900;
    this.preview = formation(this.stage, this.wave, this.p);
  }
  private encounters(dt: number) {
    if (this.cleared) {
      if (this.area.boss) {
        this.transition = timer(this.transition, dt);
        if (!this.transition && this.stage !== 4) {
          this.status = "victory";
          this.clearInput();
          this.sound("victory");
        }
      } else if (this.progress >= this.limit - 0.22) {
        this.stage = this.area.next!;
        this.checkpointEnergy = this.skill.energy.value;
        this.enter(false);
      }
      return;
    }
    if (!this.fighting) {
      if (dist(this.p, nodes[this.area.end]!) <= 375) {
        this.fighting = true;
        this.warn();
      }
      return;
    }
    if (this.transition) {
      this.transition = timer(this.transition, dt);
      // Reposition an occupied warning before the final 300 ms. Newly spawned
      // enemies still have a windup, so the player can cross a mark safely.
      if (
        this.transition >= 300 &&
        this.preview.some((p) => dist(p, this.p) < 120)
      ) {
        this.preview = formation(this.stage, this.wave, this.p);
      }
      if (!this.transition) {
        for (const pos of this.preview) {
          const spawn =
            dist(pos, this.p) < 60
              ? this.safe(step(pos, bearing(this.p, pos), 95))
              : pos;
          const enemy = new Enemy(
            ++this.seq,
            kindOf(pos.letter),
            spawn.x,
            spawn.y,
            this.area.hp,
          );
          enemy.role = this.stage === 8 ? "F" : pos.letter;
          this.enemies.push(enemy);
        }
        this.preview = [];
      }
    } else if (!this.enemies.some((e) => !e.home)) {
      if (++this.wave < this.area.waves.length) {
        if (this.wave % 2 === 0) this.health.recover();
        this.warn();
      } else {
        this.cleared = true;
        this.fighting = false;
        this.shots = [];
        if (this.area.boss) {
          this.transition = 900;
          if (this.stage === 4) this.chapterMs = this.elapsed;
        }
      }
    }
  }
  queue(aim: Vec2) {
    if (this.spear.held) {
      this.aim = { ...aim };
      this.spear.attack(this);
    } else this.disc.queue(this, aim);
  }
  clearInput() {
    this.move = { x: 0, y: 0 };
    this.spear.pending = 0;
    this.disc.cancelThrow();
    this.dashRequest = this.spinRequest = this.ultRequest = false;
  }
  effect(
    p: Vec2,
    type: Effect["type"],
    angle: number,
    kind?: Kind,
    value?: number,
  ) {
    this.effects.push({
      x: p.x,
      y: p.y,
      type,
      angle,
      age: 0,
      kind,
      value,
      boosted: this.skill.isUltimateActive,
    });
  }
  freeze(ms: number) {
    this.stop = Math.max(this.stop, ms);
  }
  hurt(source?: Vec2, damage = 1, unblockable = false) {
    if (this.status !== "play") return;
    if (source && !unblockable && this.spear.block(this, source)) return;
    if (this.spear.rushing) {
      if (this.skill.ultimateRemainingMs > 1850) return;
      damage *= 0.5;
    }
    if (this.dash || this.spin || !this.health.tryDamage(damage, this.clock))
      return;
    this.taken++;
    this.combo = 0;
    this.hurtTime = 250;
    this.recoilAngle = source
      ? bearing(source, this.p)
      : bearing(this.aim, this.p);
    this.sound("playerDamage");
    this.effect(this.p, "hurt", this.recoilAngle);
    if (!this.health.isAlive) {
      this.status = "defeat";
      this.clearInput();
      this.sound("defeat");
    }
  }
  hit(enemy: Enemy, phase: BoomerangPhase, from: Vec2, spearPower = 0) {
    if (enemy.hp <= 0) return;
    if (phase === "spinning") this.spinHits++;
    const back = phase === "returning";
    const double = back && this.disc.doubleHit(enemy.id);
    let amount: number =
      phase === "spinning" ? G.spin.damage : double ? 2 : G.boomerang.damage;
    if (spearPower) amount = spearPower;
    if (enemy.boss) {
      const rear = Math.cos(bearing(enemy, from) - enemy.angle) < -0.18;
      amount = bossDamage(phase, rear, enemy.boss.state === "stun", amount);
    }
    if (
      enemy.role === "S" &&
      !enemy.ai.stun &&
      Math.cos(bearing(enemy, from) - enemy.angle) > 0.35
    ) {
      if (this.spear.counter && spearPower) enemy.ai.stun = 1200;
      else amount = Math.max(0.5, amount / 2);
    }
    if (
      enemy.role === "L" &&
      (back || phase === "spinning" || spearPower >= 2)
    ) {
      enemy.ai.stun = 600;
      enemy.cool = 1500;
      enemy.windup = 0;
      enemy.ai.mark = undefined;
    }
    amount = Math.min(enemy.hp, amount);
    enemy.hp -= amount;
    if (!this.skill.isUltimateActive) this.skill.addActualDamage(amount);
    enemy.flash = G.enemyFeedback.hitFlashDurationMs;
    enemy.slow = G.enemyFeedback.hitSlowDurationMs;
    if (back) this.returns++;
    this.combo++;
    this.best = Math.max(this.best, this.combo);
    this.hitTime = this.clock;
    const angle = bearing(from, enemy);
    if (enemy.kind === "melee")
      Object.assign(enemy, this.safe(step(enemy, angle, 9)));
    this.effect(
      enemy,
      double ? "double" : "hit",
      phase === "spinning" ? angle + Math.PI / 2 : angle,
      undefined,
      amount,
    );
    if (!this.spear.rushing || this.skill.ultimateRemainingMs <= 100)
      this.freeze(double ? 45 : 25);
    this.sound(double ? "double" : "hit");
    if (enemy.hp === 0) {
      this.effect(
        enemy,
        "death",
        enemy.angle,
        enemy.role === "F" ? undefined : enemy.kind,
      );
      this.sound("enemyDeath");
    }
  }
  advance(ms: number) {
    this.carry += ms;
    while (this.carry + 1e-7 >= tick) {
      this.carry -= tick;
      if (this.status !== "play") continue;
      this.elapsed += tick;
      if (this.stop > 0) {
        this.stop = timer(this.stop, tick);
        continue;
      }
      this.update(tick);
    }
  }
  private update(dt: number) {
    this.clock += dt;
    this.stageTime += dt;
    if (this.clock - this.hitTime > 2300) this.combo = 0;
    this.effects = this.effects.filter(
      (e) =>
        (e.age += dt) <
        (e.type === "trail" || e.type === "return"
          ? 110
          : e.type === "echo"
            ? 155
            : e.type === "heal"
              ? 800
              : 450),
    );
    const boosted = this.skill.isUltimateActive;
    this.skill.update(dt);
    if (boosted && !this.skill.isUltimateActive) this.sound("ultimateEnd");
    this.actionTime = timer(this.actionTime, dt);
    this.hurtTime = timer(this.hurtTime, dt);
    const before = this.throws;
    this.spear.update(this, dt);
    this.disc.prepareThrow(this, dt);
    control(this, dt);
    if (
      !this.spear.rushing &&
      this.hurtTime >= 110 &&
      !this.spin &&
      !this.dash
    ) {
      // Ease out over the first 140ms. Project every small step against walls.
      const u = (this.hurtTime - 110) / 140;
      this.p = this.safe(
        step(this.p, this.recoilAngle, 20 * ((u + dt / 140) ** 2 - u ** 2)),
      );
    }
    if (this.throws === before) this.disc.flight(this, dt);
    if (this.mode === "arena") return;
    this.enemies = this.enemies.filter((e) => e.hp > 0);
    this.encounters(dt);
    for (const enemy of this.enemies) enemy.update(this, dt);
    // Leave room to read attack poses when a pack closes in.
    this.candidates = 0;
    if (this.stage !== 0)
      for (const a of this.enemies)
        for (const b of this.enemies) {
          if (
            a.id >= b.id ||
            Math.abs(a.x - b.x) >= 62 ||
            Math.abs(a.y - b.y) >= 62
          )
            continue;
          this.candidates++;
          const gap = 62 - dist(a, b);
          if (gap <= 0) continue;
          const angle = bearing(a, b),
            push = Math.min(1, gap / 2);
          Object.assign(a, this.safe(step(a, angle, -push)));
          Object.assign(b, this.safe(step(b, angle, push)));
        }
    this.shots = this.shots.filter((s) => {
      const travel = (dt * G.rangedEnemy.projectileSpeed) / 1000;
      Object.assign(s, step(s, s.angle, travel));
      s.range -= travel;
      if (this.stage >= 2 && blocked(this, s, s, 6)) return false;
      if (
        dist(s, this.p) <
        G.player.collisionRadius + G.rangedEnemy.projectileRadius
      ) {
        this.hurt(step(s, s.angle, -35));
        return false;
      }
      return s.range > 0;
    });
  }
}
