import type { Run } from "./Run";
import { bearing, dist, step, timer } from "./Encounter";
import type { Vec2 } from "../types";

export function blocked(r: Run, a: Vec2, b: Vec2, pad = 0) {
  const dx = b.x - a.x,
    dy = b.y - a.y;
  return r.rocks.some((o) => {
    const t = Math.max(
      0,
      Math.min(
        1,
        ((o.x - a.x) * dx + (o.y - a.y) * dy) / (dx * dx + dy * dy || 1),
      ),
    );
    return Math.hypot(o.x - a.x - t * dx, o.y - a.y - t * dy) < o.r + pad;
  });
}
export class Spear {
  held = false;
  angle = 0;
  cooldown = 0;
  swap = 0;
  pending = 0;
  guard = 0;
  thrust = 0;
  counter = 0;
  recovery = 0;
  rushing = false;
  strikes = 0;
  rushAge = 0;
  get extension() {
    const age = this.rushAge,
      t = 420 - this.thrust,
      cycle = age > 1800 ? age - 1800 : age % 160;
    return this.counter
      ? Math.min(1, this.counter / 140)
      : this.rushing
        ? Math.max(0, 1 - Math.abs(cycle - 100) / 75)
        : this.thrust
          ? Math.min(1, t / 85, Math.max(0, (245 - t) / 100))
          : 0;
  }
  private struck = new Set<number>();
  get busy() {
    return this.guard || this.thrust || this.counter || this.recovery;
  }
  switch(r: Run) {
    if (this.rushing || this.swap || r.mode === "arena") return;
    if (r.windup || r.spin || this.busy) {
      this.pending = 150;
      return;
    }
    this.held = !this.held;
    this.swap = 180;
    this.pending = 0;
    r.disc.cancelThrow();
    r.actionTime = 0;
    r.sound("catch");
  }
  attack(r: Run) {
    if (this.busy || this.rushing || r.dash) return;
    this.thrust = 420;
    this.angle = bearing(r.p, r.aim);
    this.struck.clear();
  }
  block(r: Run, source: Vec2) {
    if (!this.guard || Math.cos(bearing(r.p, source) - this.angle) < 0.5)
      return false;
    this.guard = 0;
    this.counter = 220;
    this.angle = bearing(r.p, source);
    r.weaponSound("parry");
    r.effect(r.p, "break", this.angle);
    this.struck.clear();
    this.pierce(r, 210, 3);
    return true;
  }
  private pierce(r: Run, length: number, power = 0) {
    for (const e of r.enemies) {
      if (e.hp <= 0 || this.struck.has(e.id)) continue;
      const a = bearing(r.p, e) - this.angle,
        d = dist(r.p, e),
        x = d * Math.cos(a),
        y = Math.abs(d * Math.sin(a));
      if (x < 0 || y > 15 + e.radius) continue;
      const contact =
        x - Math.sqrt(Math.max(0, e.radius ** 2 - Math.max(0, y - 15) ** 2));
      if (contact > length || blocked(r, r.p, e, 2)) continue;
      this.struck.add(e.id);
      const tip = contact >= 130;
      r.hit(e, "outbound", r.p, power || (tip ? 2 : 1));
      if (tip && !power) r.sound("double");
    }
  }
  update(r: Run, dt: number) {
    this.swap = timer(this.swap, dt);
    this.cooldown = timer(this.cooldown, dt);
    this.counter = timer(this.counter, dt);
    this.recovery = timer(this.recovery, dt);
    if (this.guard) {
      this.guard = timer(this.guard, dt);
      if (!this.guard) this.recovery = 160;
    }
    if (this.thrust) {
      this.thrust = timer(this.thrust, dt);
      if (this.thrust > 335) this.angle = bearing(r.p, r.aim);
      if (this.thrust === 335) r.weaponSound("thrust");
      if (this.thrust <= 335 && this.thrust > 275) this.pierce(r, 175);
    }
    if (this.pending) {
      if (!r.windup && !r.spin && !this.busy) this.switch(r);
      this.pending = timer(this.pending, dt);
    }
    if (this.rushing && !r.skill.isUltimateActive) this.rushing = false;
  }
  rush(r: Run, dt: number) {
    const ms = (this.rushAge = 2000 - r.skill.ultimateRemainingMs);
    const d = dist(r.p, r.aim),
      a = d > 4 ? bearing(r.p, r.aim) : this.angle;
    const delta = Math.atan2(
      Math.sin(a - this.angle),
      Math.cos(a - this.angle),
    );
    const turn = (dt * Math.PI) / 600;
    this.angle += Math.max(-turn, Math.min(turn, delta));
    const speed =
      420 *
      Math.min(1, Math.max(0, (d - 135) / 125)) *
      Math.max(0, Math.cos(a - this.angle));
    r.p = r.safe(step(r.p, this.angle, (speed * dt) / 1000));
    if (ms % 35 === 0) r.effect(r.p, "echo", this.angle);
    if ((ms >= 100 && ms <= 1700 && (ms - 100) % 160 === 0) || ms === 1900) {
      this.strikes++;
      this.struck.clear();
      this.pierce(r, 190, ms === 1900 ? 3 : 1);
      if (ms === 1900) r.sound("slam");
      else r.weaponSound("rush");
      r.effect(r.p, "slash", this.angle);
    }
  }
}
