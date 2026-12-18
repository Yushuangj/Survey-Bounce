import { Run } from "../src/game/core/Run";
import { dist, bearing, step } from "../src/game/core/Encounter";
import { blocked } from "../src/game/core/Spear";
for (const mixed of [false, true]) {
  const r = new Run();
  let deaths = 0,
    old = -1;
  for (let frame = 0; frame < 22000 && r.status !== "victory"; frame++) {
    if (r.status === "defeat") {
      r.retry();
      if (++deaths > 8) break;
    }
    if (r.gate) r.cross();
    const e = r.enemies
      .filter((x) => !x.home || dist(x, r.p) < 245)
      .sort((a, b) => dist(a, r.p) - dist(b, r.p))[0];
    const d = e ? dist(e, r.p) : 999;
    if (r.stage !== old) {
      console.log(mixed, r.stage, r.elapsed, deaths);
      old = r.stage;
    }
    const combat = e && (r.fighting || d < 175);
    const goal = combat ? e : r.direction;
    const a = bearing(r.p, goal),
      range = e?.boss ? 196 : 158;
    let dir = a;
    if (combat && d < range + 10) dir += d < range - 10 ? 2.5 : 1.57;
    if (combat && e.boss?.state === "warn") dir = a + 1.57;
    if (combat && e.ai.mark && dist(e.ai.mark, r.p) < 105) dir = a + 1.57;
    if (combat && blocked(r, r.p, e, 18)) dir = a + 1.2;
    if (r.shots.some((q) => dist(q, r.p) < 100)) dir = a + 1.57;
    r.move = step({ x: 0, y: 0 }, dir, 1);
    if (!combat && dist(r.safe(step(r.p, dir, 12)), r.p) < 6)
      r.move = step({ x: 0, y: 0 }, dir + 1.2, 1);
    r.aim = e ? { x: e.x, y: e.y } : goal;
    if (mixed && r.spear.held && r.disc.phase === "ready" && d > 200)
      r.spear.switch(r);
    if (!r.spear.held && (!mixed || r.disc.isMoving || d <= 200))
      r.spear.switch(r);
    if (e?.boss) {
      const b = e.boss;
      if (b.state === "warn" && b.pulse)
        r.move = step({ x: 0, y: 0 }, a + Math.PI, 1);
      if (b.state === "warn" && !b.pulse)
        r.move = step({ x: 0, y: 0 }, a + Math.PI / 2, 1);
      if (b.state === "charge" && d < 240)
        r.move = step({ x: 0, y: 0 }, a + Math.PI / 2, 1);
      if (b.state === "stun" && d < range + 15) r.move = { x: 0, y: 0 };
      if (b.state === "warn" && b.time < 100 && d < 260) r.dashRequest = true;
      if (b.state === "quake") r.move = step({ x: 0, y: 0 }, a + Math.PI, 1);
    }
    if (e) {
      if (
        (!e.boss || e.boss.state === "stun") &&
        r.skill.energy.isReady &&
        !r.spear.busy &&
        d < 260
      )
        r.ultRequest = true;
      else if (
        r.spear.held &&
        e.windup > 0 &&
        e.windup < 145 &&
        !r.spear.cooldown
      )
        r.spinRequest = true;
      else if (d < (r.spear.held ? range + 22 : 355)) r.queue(r.aim);
      if (
        (e.boss?.state === "charge" && d < 165) ||
        (e.boss?.state === "quake" && d < 180) ||
        r.shots.some((q) => dist(r.p, q) < 44) ||
        (e.windup > 0 && e.windup <= 75 && d < 80)
      )
        r.dashRequest = true;
    }
    r.advance(50);
  }
  if (r.status !== "victory" || (!mixed && r.throws))
    throw Error("incomplete route " + r.stage);
  console.log(
    r.status,
    r.stage,
    r.wave,
    r.elapsed,
    r.throws,
    r.p,
    r.enemies.map((e) => [e.role, e.hp]),
  );
}
