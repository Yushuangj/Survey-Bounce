import { BoomerangModel } from "./BoomerangModel";
import type { Run } from "./Run";
import { dist, bearing, step, timer } from "./Encounter";
import type { Vec2 } from "../types";
import { GAMEPLAY as G } from "../config/gameplay";

export interface Weapon extends Pick<BoomerangModel, keyof BoomerangModel> {
  readonly windup: number;
  readonly throwAngle: number;
  queue(r: Run, aim: Vec2): void;
  cancelThrow(): void;
  prepareThrow(r: Run, dt: number): void;
  flight(r: Run, dt: number): void;
  special(r: Run): void;
}
export class BladeWeapon extends BoomerangModel implements Weapon {
  private pending?: number;
  windup = 0;
  private bufferedSpin = false;
  throwAngle = 0;
  special(r: Run) {
    if (r.spinRequest && r.skill.canUseF() && this.activateSpin()) {
      r.skill.consumeF();
      r.dash = 0;
      r.spin = G.spin.durationMs;
      const target = r.blinkTarget();
      for (let i = 0; i < 6; i++)
        r.effect(
          step(r.p, bearing(r.p, target), (dist(r.p, target) * i) / 6),
          "echo",
          0,
        );
      r.p = target;
      r.effect(r.p, "spin", 0);
      r.sound("spin");
      for (const enemy of r.enemies)
        if (dist(r.p, enemy) <= G.spin.radius + enemy.radius)
          r.hit(enemy, "spinning", r.p);
    }
  }
  queue(r: Run, aim: Vec2) {
    if (this.windup) return;
    r.aim = { ...aim };
    this.pending = r.elapsed;
  }
  flight(r: Run, dt: number) {
    const phase = this.phase;
    const prev = this.position;
    this.update(dt, r.p);
    if (phase === "outbound" || phase === "returning") {
      const end = this.position;
      if (r.clock % 15 === 0)
        r.effect(end, phase === "outbound" ? "trail" : "return", 0);
      for (const e of r.enemies) {
        if (!this.canDamage(e.id, r.clock, phase)) continue;
        // Swept segment includes the final catch snap including during burst.
        const dx = end.x - prev.x,
          dy = end.y - prev.y;
        const t = Math.min(
          1,
          Math.max(
            0,
            ((e.x - prev.x) * dx + (e.y - prev.y) * dy) /
              (dx * dx + dy * dy || 1),
          ),
        );
        if (
          dist(e, { x: prev.x + dx * t, y: prev.y + dy * t }) <=
          e.radius + G.boomerang.collisionRadius
        ) {
          r.hit(e, phase, prev);
          this.markDamaged(e.id, r.clock, phase);
        }
      }
      if (this.phase === "ready") {
        r.action = "catch";
        r.actionTime = 115;
        r.effect(r.p, "catch", 0);
        r.sound("catch");
      }
    }
    // Claim a buffered click on the catch tick, before the buffer expires.
    this.beginThrow(r);
  }
  cancelThrow() {
    this.pending = undefined;
    this.windup = 0;
    this.bufferedSpin = false;
  }
  private beginThrow(r: Run) {
    if (this.pending === undefined) return;
    const wait = r.elapsed - this.pending;
    if (wait > G.boomerang.bufferMs) this.pending = undefined;
    else if (this.phase === "ready") {
      this.pending = undefined;
      r.wait = wait;
      this.windup = G.boomerang.windupMs;
    }
  }
  prepareThrow(r: Run, dt: number) {
    this.beginThrow(r);
    if (!this.windup) return;
    if (r.dashRequest && r.skill.canDash()) {
      this.cancelThrow();
      return;
    }
    this.bufferedSpin ||= r.spinRequest;
    r.spinRequest = false;
    this.windup = timer(this.windup, dt);
    if (this.windup) return;
    const direction = { x: r.aim.x - r.p.x, y: r.aim.y - r.p.y };
    if (this.throwAt(r.p, direction, r.clock)) {
      this.throwAngle = bearing(r.p, r.aim);
      r.throws++;
      r.action = "throw";
      r.actionTime = 230;
      r.sound("throw");
      r.spinRequest = this.bufferedSpin;
    }
    this.bufferedSpin = false;
  }
}
