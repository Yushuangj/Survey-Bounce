import type { Vec2, BoomerangPhase } from "../types";
export function bossDamage(
  phase: BoomerangPhase,
  back: boolean,
  stunned: boolean,
  base: number,
) {
  if (phase === "returning" && back) return base * 3 + 2;
  if (stunned) return base * 2;
  return back ? base : Math.max(1, Math.floor(base / 2));
}
export class RockBeast {
  state: "track" | "warn" | "charge" | "quake" | "stun" = "track";
  time = 1400;
  round = 0;
  pulse = false;
  angle = Math.PI;
  update(delta: number, pos: Vec2, target: Vec2, fury: boolean) {
    this.time -= delta;
    if (this.state === "track") {
      this.angle = Math.atan2(target.y - pos.y, target.x - pos.x);
      if (this.time <= 0) {
        this.state = "warn";
        this.time = fury ? 670 : 950;
        this.pulse = this.round % 2 === 1;
        return "warn";
      }
    } else if (this.state === "warn" && this.time <= 0) {
      this.state = this.pulse ? "quake" : "charge";
      this.time = this.pulse ? 450 : 520;
      return "attack";
    } else if (this.state === "stun" && this.time <= 0) {
      this.state = "track";
      this.time = fury ? 750 : 1200;
    } else if (
      (this.state === "charge" || this.state === "quake") &&
      this.time <= 0
    ) {
      this.round++;
      if (fury && this.round % 2 === 1) {
        this.state = "track";
        this.time = 280;
      } else {
        this.state = "stun";
        this.time = fury ? 1350 : 1800;
        return "break";
      }
    }
  }
}
