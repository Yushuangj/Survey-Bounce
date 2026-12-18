import type { Run } from "./Run";
import { type Enemy, dist, bearing, step, timer } from "./Encounter";
import type { Vec2 } from "../types";
import { blocked } from "./Spear";
import { nodes } from "../world";

// Bounded A* on a local grid. Keep only the next visible waypoint.
function waypoint(r: Run, e: Enemy, goal: Vec2) {
  if (!blocked(r, e, goal, e.radius)) return goal;
  const open = [
    { x: e.x, y: e.y, cost: 0, first: undefined as Vec2 | undefined },
  ];
  const seen = new Set<string>();
  let best: Vec2 | undefined,
    score = Infinity;
  for (let i = 0; i < 96 && open.length; i++) {
    const rank = (p: (typeof open)[number]) => p.cost + dist(p, goal);
    open.sort((a, b) => rank(b) - rank(a));
    const p = open.pop()!;
    const key = Math.round(p.x) + "," + Math.round(p.y);
    if (seen.has(key)) continue;
    seen.add(key);
    if (p.first && dist(p, goal) < score) {
      score = dist(p, goal);
      best = p.first;
    }
    if (p.first && !blocked(r, p, goal, e.radius)) return p.first;
    for (let j = 0; j < 8; j++) {
      const x = p.x + 32 * Math.round(Math.cos((j * Math.PI) / 4)),
        y = p.y + 32 * Math.round(Math.sin((j * Math.PI) / 4));
      const q = { x, y };
      if (
        seen.has(Math.round(x) + "," + Math.round(y)) ||
        dist(q, r.safe(q, e.radius)) > 0.01 ||
        blocked(r, p, q, e.radius - 0.2)
      )
        continue;
      open.push({ ...q, cost: p.cost + dist(p, q), first: p.first ?? q });
    }
  }
  return best ?? goal;
}
export class Tactics {
  memory?: Vec2;
  until = 0;
  next = 0;
  waypoint?: Vec2;
  mode = "patrol";
  stun = 0;
  mark?: Vec2;
  lunge = 0;
  visible = false;
  update(e: Enemy, r: Run, dt: number) {
    const t = r.clock,
      d = dist(e, r.p),
      hound = e.role === "H",
      mage = e.role === "L",
      bow = e.role === "C",
      close = e.kind === "melee";
    const range = hound ? 185 : mage ? 370 : bow ? 405 : close ? 56 : 340;
    const camp = e.home ?? nodes[r.area.end]!;
    const leash = e.home ? 550 : 650;
    if (this.stun) {
      this.stun = timer(this.stun, dt);
      e.windup = this.lunge = 0;
      this.mark = undefined;
      return;
    }
    if (this.lunge) {
      this.lunge = timer(this.lunge, dt);
      e.travel(r, dt, 780);
      if (dist(e, r.p) < 44) {
        this.lunge = 0;
        r.hurt(e);
      }
      return;
    }
    if (e.windup) {
      if (bow && e.windup > 300 && !blocked(r, e, r.p))
        e.angle = bearing(e, r.p);
      e.windup = timer(e.windup, dt);
      if (!e.windup) {
        if (mage && this.mark) {
          r.effect(this.mark, "thunder", 0);
          r.sound("slam");
          if (dist(this.mark, r.p) < 81) r.hurt(e, 1, true);
          this.mark = undefined;
          e.cool = 2800;
        } else if (hound) {
          this.lunge = 225;
          e.cool = 1800;
          r.sound("dash");
        } else if (!blocked(r, e, r.p)) e.fire(r);
      }
      return;
    }
    if (e.attack) return;
    if (t >= this.next || e.flash >= 140) {
      this.next = t + 100 + (e.id % 5) * 5;
      const returning = dist(r.p, camp) > leash || dist(e, camp) > leash + 40;
      this.visible =
        !returning &&
        d < 420 &&
        (d < 100 ||
          this.until > t ||
          Math.cos(bearing(e, r.p) - e.angle) > 0.342) &&
        !blocked(r, e, r.p);
      if (returning) {
        this.until = 0;
        this.memory = undefined;
      } else if (this.visible) {
        if (this.until <= t)
          for (const ally of r.enemies) {
            if (
              ally !== e &&
              !!ally.home === !!e.home &&
              dist(e, ally) < 300 &&
              ally.ai.until <= t
            ) {
              ally.ai.memory = { ...r.p };
              ally.ai.until = t + 2000;
            }
          }
        this.memory = { ...r.p };
        this.until = t + 2000;
      } else if (
        e.flash ||
        (r.action === "throw" && r.actionTime > 110 && d < 315)
      ) {
        this.memory = { ...r.p };
        this.until = t + 2000;
      }
      if (this.until <= t) this.memory = undefined;
      this.mode = returning
        ? "return"
        : this.visible
          ? "track"
          : this.memory
            ? "search"
            : "patrol";
      let goal: Vec2 = this.memory ?? camp;
      if (this.visible && close && d > range + 60) {
        const flank = step(
          goal,
          bearing(goal, e) + (e.id % 2 ? 1 : -1) * 1.25,
          hound ? 92 : 38,
        );
        goal = r.safe(flank, e.radius);
      }
      if (this.mode === "patrol" && !e.home && dist(e, camp) < 145)
        goal = step(camp, e.id * 2.4, 90);
      this.waypoint = waypoint(r, e, goal);
    }
    if (this.visible && d < range && !blocked(r, e, r.p)) {
      e.angle = bearing(e, r.p);
      const active = r.enemies.filter(
        (a) => a.hp > 0 && (a.windup || a.ai.lunge) && a.kind === e.kind,
      ).length;
      if (
        !e.cool &&
        active < (close && e.home === undefined ? 2 : 1) &&
        t >= r.nextAttack &&
        Math.abs(e.y - r.p.y) < 300 &&
        Math.abs(e.x - r.p.x) < 510
      ) {
        e.windup = hound
          ? 500
          : mage
            ? 1100
            : bow
              ? 850
              : e.role === "S"
                ? 700
                : close
                  ? 350
                  : 450;
        if (mage) this.mark = { ...r.p };
        r.nextAttack = t + 350;
        r.sound("enemyWindup");
      }
      return;
    }
    if (this.waypoint && dist(e, this.waypoint) > 10) {
      e.angle = bearing(e, this.waypoint);
      e.travel(r, dt, (hound ? 206 : close ? 136 : 108) * (e.slow ? 0.45 : 1));
    } else e.angle += dt * 0.0017;
  }
}
