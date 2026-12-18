import { type Enemy, dist, bearing } from "./Encounter";
import type { Run } from "./Run";
export class Falcon {
  move: "dive" | "claw" | "sweep" | "bolt" = "dive";
  marks: { x: number; y: number; delay: number }[] = [];
  second = false;
  phase = 1;
  update(e: Enemy, r: Run, dt: number) {
    const b = e.boss!,
      d = dist(e, r.p);
    b.time -= dt;
    if (b.state === "track") {
      e.angle = b.angle = bearing(e, r.p);
      if (d > 155) e.travel(r, dt, 175);
      if (b.time > 0) return;
      this.phase = e.hp > e.max * 0.7 ? 1 : e.hp > e.max * 0.35 ? 2 : 3;
      this.move =
        this.phase === 3
          ? "dive"
          : this.phase === 2
            ? b.round % 2
              ? "sweep"
              : "bolt"
            : b.round % 2
              ? "claw"
              : "dive";
      b.state = "warn";
      b.time = this.move === "bolt" ? 1600 : this.move === "dive" ? 900 : 700;
      if (this.move === "bolt") this.marks = [{ ...r.p, delay: 1005 }];
      r.sound("enemyWindup");
    } else if (b.state === "warn") {
      if (this.move === "bolt") {
        if (b.time === 1000) this.marks.push({ ...r.p, delay: 1005 });
        for (const m of this.marks) {
          m.delay -= dt;
          if (m.delay === 0) {
            r.effect(m, "thunder", 0);
            r.sound("slam");
            if (dist(r.p, m) < 90) r.hurt(e, 1, true);
          }
        }
        this.marks = this.marks.filter((m) => m.delay > 0);
      } else if (b.time > 350) e.angle = b.angle = bearing(e, r.p);
      if (b.time > 0) return;
      r.sound("slam");
      if (this.move === "dive") {
        b.state = "charge";
        b.time = 510;
        return;
      }
      if (
        this.move !== "bolt" &&
        d < (this.move === "sweep" ? 240 : 180) &&
        Math.cos(bearing(e, r.p) - b.angle) > -0.35
      ) {
        r.hurt(e);
      }
      this.land(e, r);
    } else if (b.state === "charge") {
      e.travel(r, dt, 1010);
      if (dist(e, r.p) < 74) r.hurt(e, 1, true);
      if (b.time <= 0) {
        if (this.phase === 3 && !this.second) {
          this.second = true;
          b.state = "warn";
          b.time = 900;
          r.sound("enemyWindup");
        } else this.land(e, r);
      }
    } else if (b.time <= 0) {
      b.state = "track";
      b.time = 950;
      b.round++;
    }
  }
  land(e: Enemy, r: Run) {
    this.second = false;
    const b = e.boss!;
    b.state = "stun";
    b.time = this.phase === 3 ? 2200 : this.move === "bolt" ? 250 : 1600;
    r.effect(e, "break", 0);
    r.sound("break");
  }
}
