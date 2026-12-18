import { Tactics } from "./Tactics";
import { Falcon } from "./Falcon";
import type { Vec2 } from "../types";
import { EnemyBrain } from "./EnemyBrain";
import { RockBeast } from "./RockBeast";

import type { Run } from "./Run";
import { GAMEPLAY as G } from "../config/gameplay";

export type Kind = "practice" | "melee" | "ranged" | "boss";
export const dist = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.y - b.y);
export const bearing = (a: Vec2, b: Vec2) => Math.atan2(b.y - a.y, b.x - a.x);
export const step = (p: Vec2, angle: number, d: number) => ({
  x: p.x + Math.cos(angle) * d,
  y: p.y + Math.sin(angle) * d,
});
export const timer = (n: number, dt: number) => Math.max(0, n - dt);
export class Enemy {
  ai = new Tactics();
  falcon?: Falcon;
  role = "";
  home?: Vec2;
  slow = 0;
  flash = 0;
  attack = 0;
  windup = 0;
  cool = 600;
  speed = 0;
  angle = Math.PI;
  age = 0;
  boss?: RockBeast;
  brain?: EnemyBrain;
  max: number;
  constructor(
    public id: number,
    public kind: Kind,
    public x: number,
    public y: number,
    public hp: number,
  ) {
    this.max = hp;
    if (kind === "boss") this.boss = new RockBeast();
    else this.brain = new EnemyBrain(kind);
  }
  get alpha() {
    return this.flash > 0 ? 0.48 : 1;
  }
  get scale() {
    return this.attack > 0 ? 1 + (0.18 * this.attack) / 160 : 1;
  }
  get radius() {
    return this.boss
      ? 56
      : this.kind === "ranged"
        ? G.rangedEnemy.collisionRadius
        : G.meleeEnemy.collisionRadius;
  }
  fire(run: Run) {
    this.windup = 0;
    this.attack = G.enemyFeedback.attackMotionDurationMs;
    const melee = this.kind === "melee";
    this.cool = melee
      ? G.meleeEnemy.attackCooldownMs
      : G.rangedEnemy.attackCooldownMs;
    run.effect(this, melee ? "slash" : "shot", this.angle);
    if (melee) {
      if (dist(this, run.p) < G.meleeEnemy.attackRange + 12) run.hurt(this);
    } else {
      run.shots.push({
        owner: this.id,
        x: this.x,
        y: this.y,
        angle: this.angle,
        range: G.rangedEnemy.projectileRange,
      });
      run.sound("enemyShot");
    }
  }
  update(run: Run, dt: number) {
    this.age += dt;
    this.speed = 0;
    this.slow = timer(this.slow, dt);
    this.flash = timer(this.flash, dt);
    this.attack = timer(this.attack, dt);
    this.cool = timer(this.cool, dt);
    const d = dist(this, run.p);
    if (this.hp <= 0 || this.kind === "practice") return;
    if (run.mode === "adventure" && run.stage >= 2) {
      if (this.role === "F") {
        this.falcon ??= new Falcon();
        this.falcon.update(this, run, dt);
        return;
      }
      if (!this.boss) {
        this.ai.update(this, run, dt);
        return;
      }
    }
    if (
      this.home &&
      (d > 390 || dist(this, this.home) > 490 || dist(run.p, this.home) > 510)
    ) {
      this.windup = 0;
      if (dist(this, this.home) > 12) {
        this.angle = bearing(this, this.home);
        this.travel(run, dt, 125);
      }
      return;
    }
    if (this.boss) {
      const b = this.boss;
      const cue = b.update(dt, this, run.p, this.hp <= this.max / 2);
      this.angle = b.angle;
      if (cue === "break") {
        run.freeze(80);
        run.effect(this, "break", 0);
        run.sound("break");
      }
      if (cue === "warn") run.sound("enemyWindup");
      if (cue === "attack") run.sound("slam");
      if (b.state === "charge") {
        this.travel(run, dt, 1040);
        if (dist(this, run.p) < 74) run.hurt(this, 1, true);
      }
      if (b.state === "quake" && Math.abs(d - (450 - b.time) * 0.56) < 24)
        run.hurt(this, 1, true);
      if (b.state === "track" && d > 215) this.travel(run, dt, 88);
      return;
    }
    if (this.windup > 0) {
      this.windup = timer(this.windup, dt);
      if (!this.windup) this.fire(run);
      return;
    }
    if (this.attack > 0) return;
    this.angle = bearing(this, run.p);
    const tuning = this.kind === "melee" ? G.meleeEnemy : G.rangedEnemy;
    if (this.brain?.nextDecision(d) === "attack" && this.cool === 0) {
      this.windup = tuning.windupMs;
      run.sound("enemyWindup");
    } else if (d > tuning.attackRange * 0.85) {
      this.travel(
        run,
        dt,
        tuning.chaseSpeed * (this.slow ? G.enemyFeedback.hitSlowMultiplier : 1),
      );
    }
  }
  travel(run: Run, dt: number, speed: number) {
    this.speed = speed;
    const dir = this.angle;
    const next = step(this, dir, (dt * speed) / 1000);
    const projected = run.safe(next, this.radius);
    // Slide around a boulder even when aimed exactly at its centre.
    if (
      !this.boss &&
      dist(projected, next) > 0.001 &&
      dist(projected, this) < speed * dt * 0.00055
    ) {
      const tangent = dir + ((this.id % 2 ? 1 : -1) * Math.PI) / 2;
      Object.assign(
        this,
        run.safe(step(this, tangent, (speed * dt) / 1000), this.radius),
      );
    } else Object.assign(this, projected);
  }
}
