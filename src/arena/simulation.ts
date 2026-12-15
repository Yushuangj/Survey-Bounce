import { Run, tick, type GameSimulation } from "../game/core/Run";
import { Enemy, bearing, dist, step } from "../game/core/Encounter";
import { bossDamage } from "../game/core/RockBeast";
import { GAMEPLAY as G } from "../game/config/gameplay";
import type { Vec2, BoomerangPhase } from "../game/types";
import {
  bases,
  landing,
  camps,
  prices,
  caps,
  rewards,
  duration,
  type InputCommand,
} from "./map";

export interface Entity extends Vec2 {
  id: number;
}
export type DamageEvent = { source: number; target: number; amount: number };
export type GameEvent = {
  id: number;
  kind: string;
  x: number;
  y: number;
  owner: number;
  damage?: DamageEvent;
};
const tenth = (v: number) => Math.round(v * 10) / 10;
class Fighter extends Run {
  score = 0;
  coins = 0;
  kills = 0;
  deaths = 0;
  farm = 0;
  dealt = 0;
  levels = [0, 0, 0, 0];
  respawn = 0;
  shield = 0;
  lastHit = -Infinity;
  ack = 0;
  inputAt = 0;
  proxy: Enemy;
  constructor(
    readonly id: number,
    readonly match: Arena,
  ) {
    super(
      () => [],
      (name) => match.emit(name, id, match.players[id]?.p ?? bases[id]!),
    );
    this.mode = "arena";
    this.health.capacity = 8;
    this.health.reset();
    this.p = { ...bases[id]! };
    this.aim = { x: 1600, y: 1000 };
    this.proxy = new Enemy(id, "practice", this.p.x, this.p.y, 8);
    this.enemies = [];
  }
  get other() {
    return this.match.players[1 - this.id]!;
  }
  safe(p: Vec2, r = 18) {
    return landing(p, r);
  }
  freeze() {}
  hurt(source?: Vec2, amount = 1) {
    if (this.shield || this.respawn) return;
    super.hurt(source, amount);
  }
  revive() {
    this.health.reset();
    this.p = { ...bases[this.id]! };
    this.disc.reset(this.p);
    this.status = "play";
    this.shield = 2000;
    this.hurtTime = this.dash = this.spin = this.actionTime = 0;
    this.lastHit = -Infinity;
    this.clearInput();
  }
  award(tier: number) {
    const [score, coins] = rewards[tier]!;
    this.score += score;
    this.coins += coins;
    if (tier === 3) this.kills++;
    else this.farm++;
    this.match.emit("award" + tier, this.id, this.p);
  }
  hit(e: Enemy, phase: BoomerangPhase, from: Vec2) {
    if (e.hp <= 0) return;
    const spin = phase === "spinning",
      double = phase === "returning" && this.disc.doubleHit(e.id);
    let amount = spin
      ? 3 + this.levels[2]!
      : ((double ? 2 : 1) * (10 + 2 * this.levels[1]!)) / 10;
    if (e.boss)
      amount = bossDamage(
        phase,
        Math.cos(bearing(e, from) - e.angle) < -0.18,
        e.boss.state === "stun",
        amount,
      );
    amount = Math.min(e.hp, tenth(amount));
    if (e === this.other.proxy) {
      const victim = this.other,
        before = victim.health.current;
      victim.hurt(from, amount);
      amount = tenth(before - victim.health.current);
      if (!amount) return;
      victim.lastHit = this.match.time;
      this.dealt = tenth(this.dealt + amount);
      e.hp = victim.health.current;
    } else {
      e.hp = tenth(e.hp - amount);
      e.flash = G.enemyFeedback.hitFlashDurationMs;
      e.slow = G.enemyFeedback.hitSlowDurationMs;
      if (!e.hp) this.match.kill(e, this);
    }
    if (!this.skill.isUltimateActive) this.skill.addActualDamage(amount);
    this.match.emit(double ? "double" : "hit", this.id, e, {
      source: this.id,
      target: e.id,
      amount,
    });
  }
  input(c: InputCommand) {
    if (
      !Number.isSafeInteger(c.seq) ||
      c.seq <= this.ack ||
      ![c.x, c.y, c.ax, c.ay].every(Number.isFinite)
    )
      return;
    this.ack = c.seq;
    this.inputAt = this.match.time;
    if (this.respawn || this.match.time < 0) return;
    this.move = { x: Math.sign(c.x), y: Math.sign(c.y) };
    this.aim = {
      x: Math.max(-2000, Math.min(5200, c.ax)),
      y: Math.max(-2000, Math.min(4000, c.ay)),
    };
    switch (c.key) {
      case "fire":
        this.queue(this.aim);
        this.shield = 0;
        break;
      case "f":
        this.spinRequest = true;
        break;
      case "dash":
        this.dashRequest = true;
        break;
      case "burst":
        this.ultRequest = true;
        break;
      case "1":
      case "2":
      case "3":
      case "4": {
        const i = Number(c.key) - 1,
          l = this.levels[i]!,
          cost = prices[l];
        if (cost === undefined || this.coins < cost || l >= caps[i]!) break;
        this.coins -= cost;
        this.levels[i] = l + 1;
        if (!i) {
          this.health.capacity += 2;
          this.health.recover();
          this.health.recover();
        }
        this.skill.dashFactor = 1 - 0.08 * this.levels[3]!;
        this.match.emit("upgrade", this.id, this.p);
      }
    }
  }
  view() {
    const s = this.skill;
    return {
      id: this.id,
      ...this.p,
      seq: this.ack,
      hp: this.health.current,
      max: this.health.maximum,
      energy: s.energy.value,
      ult: s.ultimateRemainingMs,
      f: s.fCooldown.remainingMs,
      shift: s.dashCooldown.remainingMs,
      walk: { ...this.move },
      facing: bearing(this.p, this.aim),
      dashMs: this.dash,
      spinMs: this.spin,
      catchAngle: this.disc.catchAngle,
      throwAngle: this.throwAngle,
      recoil: this.recoilAngle,
      range: this.disc.lockedRange,
      angle: this.dash ? this.dashAngle : bearing(this.p, this.aim),
      pose: this.respawn
        ? "death"
        : this.spin
          ? "spin"
          : this.dash
            ? "dash"
            : this.hurtTime
              ? "hurt"
              : this.windup
                ? "draw"
                : this.actionTime
                  ? this.action
                  : this.move.x || this.move.y
                    ? "run"
                    : "idle",
      progress: this.hurtTime
        ? 1 - this.hurtTime / 250
        : this.windup
          ? 1 - this.windup / 70
          : this.actionTime
            ? 1 - this.actionTime / (this.action === "catch" ? 115 : 230)
            : 0,
      disc: this.disc.isMoving
        ? { ...this.disc.position, owner: this.id, phase: this.disc.phase }
        : null,
      guard: this.shield > 0 || this.health.isInvulnerable(this.clock),
      respawn: this.respawn,
      score: this.score,
      coins: this.coins,
      levels: [...this.levels],
      kills: this.kills,
      deaths: this.deaths,
      farm: this.farm,
      dealt: this.dealt,
    };
  }
}
export type PlayerState = ReturnType<Fighter["view"]>;
export class Arena implements GameSimulation {
  time = -3000;
  winner: number | null = null;
  events: GameEvent[] = [];
  serial = 0;
  players = [new Fighter(0, this), new Fighter(1, this)];
  mobs = new Map<number, Enemy>();
  spawn: number[] = camps.map((c) => (c.tier === 2 ? 150000 : 0));
  shots: Run["shots"] = [];
  private carry = 0;
  emit(kind: string, owner: number, p: Vec2, damage?: DamageEvent) {
    this.events.push({
      kind,
      owner,
      id: ++this.serial,
      x: p.x,
      y: p.y,
      damage,
    });
    if (this.events.length > 40) this.events.shift();
  }
  kill(e: Enemy, p: Fighter) {
    const i = e.id - 10,
      tier = camps[i]!.tier;
    this.mobs.delete(i);
    this.spawn[i] = this.time + rewards[tier]![2];
    p.award(tier);
  }
  advance(ms: number) {
    this.carry += ms;
    while (this.carry >= tick && this.winner === null) {
      this.carry -= tick;
      this.time += tick;
      if (this.time < 0) continue;
      if (this.time === 135000) this.emit("warning", -1, camps[6]!);
      camps.forEach((c, i) => {
        if (!this.mobs.has(i) && this.time >= this.spawn[i]!) {
          const e = new Enemy(
            i + 10,
            c.tier === 2 ? "boss" : c.tier ? "ranged" : "melee",
            c.x,
            c.y,
            [4, 10, 85][c.tier]!,
          );
          e.home = { x: c.x, y: c.y };
          this.mobs.set(i, e);
        }
      });
      for (const p of this.players) {
        if (p.respawn) {
          p.respawn -= tick;
          p.skill.update(tick);
          if (!p.respawn) p.revive();
        }
        Object.assign(p.proxy, p.p, { hp: p.health.current });
      }
      const mobs = [...this.mobs.values()];
      for (const p of this.players) {
        if (!p.health.isAlive) continue;
        if (this.time - p.inputAt > 500) p.move = { x: 0, y: 0 };
        p.shield = Math.max(0, p.shield - tick);
        p.enemies = [...mobs, p.other.proxy];
        p.advance(tick);
      }
      const alive = this.players.filter((p) => p.health.isAlive);
      for (const e of this.mobs.values()) {
        if (!alive.length) break;
        const target = alive.reduce((a, b) =>
          dist(e, a.p) <= dist(e, b.p) ? a : b,
        );
        e.update(target, tick);
        this.shots.push(...target.shots.splice(0));
      }
      this.shots = this.shots.filter((s) => {
        const d = (tick * G.rangedEnemy.projectileSpeed) / 1000;
        Object.assign(s, step(s, s.angle, d));
        s.range -= d;
        const victim = alive.find((p) => dist(p.p, s) < 25);
        victim?.hurt(s);
        return !victim && s.range > 0;
      });
      for (const p of this.players)
        if (!p.health.isAlive && !p.respawn) {
          p.deaths++;
          p.respawn = 5000;
          p.disc.reset(p.p);
          if (this.time - p.lastHit <= 5000) p.other.award(3);
        }
      if (this.time >= duration) {
        const a = this.players[0]!,
          b = this.players[1]!;
        const diff =
          a.score - b.score || a.kills - b.kills || a.dealt - b.dealt;
        this.winner = diff === 0 ? -1 : diff > 0 ? 0 : 1;
      }
    }
  }
  snapshot() {
    return {
      time: this.time,
      winner: this.winner,
      players: this.players.map((p) => p.view()),
      events: this.events.slice(-16),
      mobs: [...this.mobs.values()].map((e) => ({
        id: e.id,
        x: e.x,
        y: e.y,
        hp: e.hp,
        max: e.max,
        kind: e.kind,
        angle: e.angle,
        state: e.boss?.state,
        remaining: e.boss?.time,
        pulse: e.boss?.pulse,
        pose:
          e.boss?.state === "warn" || e.windup
            ? "windup"
            : e.attack
              ? "attack"
              : e.flash
                ? "hurt"
                : e.speed
                  ? "run"
                  : "idle",
      })),
      shots: this.shots.map((s) => ({ ...s })),
      spawn: this.spawn.map((t) => (Number.isFinite(t) ? t : -1)),
    };
  }
}
export type WorldSnapshot = ReturnType<Arena["snapshot"]>;
