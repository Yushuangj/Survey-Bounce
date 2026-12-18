import type { Run } from "./Run";
import { GAMEPLAY as G } from "../config/gameplay";
import { bearing, step, timer } from "./Encounter";
// Execute a single fixed movement/ability step, even during spawn warnings.
export function control(r: Run, dt: number) {
  const moving = r.move.x !== 0 || r.move.y !== 0;
  const s = r.spear;
  if (
    r.ultRequest &&
    (!s.held || (!s.busy && !r.dash)) &&
    r.skill.activateUltimate(s.held ? 2000 : undefined)
  ) {
    s.cooldown = 0;
    if (s.held) {
      s.rushing = true;
      s.strikes = 0;
      s.angle = bearing(r.p, r.aim);
    }
    r.used++;
    r.effect(r.p, "burst", 0);
    if (r.health.current < r.health.maximum) {
      r.health.recover();
      r.heals++;
      r.effect(r.p, "heal", 0);
      r.sound("heal");
    }
    r.sound("ultimateStart");
  }
  r.disc.setSpeedMultiplier(
    r.skill.isUltimateActive && !s.rushing
      ? G.ultimate.boomerangSpeedMultiplier
      : 1,
  );
  if (s.rushing) {
    if (r.dashRequest && r.skill.canDash()) {
      s.rushing = false;
      r.skill.endUltimate();
    } else {
      s.rush(r, dt);
      r.spinRequest = r.ultRequest = r.dashRequest = false;
      return;
    }
  }
  if (!s.held) r.disc.special(r);
  else if (r.spinRequest && !s.cooldown && !s.busy && !r.dash) {
    s.guard = 180;
    s.angle = bearing(r.p, r.aim);
    s.cooldown = 4000;
    r.sound("catch");
  }
  if (!r.spin && r.dashRequest && r.skill.canDash()) {
    s.guard = s.thrust = 0;
    r.dashAngle = moving ? Math.atan2(r.move.y, r.move.x) : bearing(r.p, r.aim);
    r.skill.consumeDash();
    r.dash = G.dash.durationMs;
    r.sound("dash");
  }
  r.dashRequest = r.spinRequest = r.ultRequest = false;
  if (r.spin) {
    r.spin = timer(r.spin, dt);
    if (!r.spin) r.disc.finishSpin();
  } else if (r.dash) {
    if (r.dash % 20 === 0) r.effect(r.p, "echo", r.dashAngle);
    r.p = r.safe(
      step(r.p, r.dashAngle, (G.dash.distance * dt) / G.dash.durationMs),
    );
    r.dash = timer(r.dash, dt);
  } else if (moving) {
    r.p = r.safe(
      step(
        r.p,
        Math.atan2(r.move.y, r.move.x),
        (G.player.moveSpeed * dt) / 1000,
      ),
    );
  }
  if (moving !== r.lastMove) {
    r.effect(r.p, "launch", 0);
    r.lastMove = moving;
  }
}
