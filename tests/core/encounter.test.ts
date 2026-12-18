import { it, expect } from "vitest";
import { areas, landing } from "../../src/game/systems/EncounterDirector";
import { bossDamage } from "../../src/game/core/RockBeast";
it("has two chapters, enough energy before lair and two bosses", () => {
  expect(areas).toHaveLength(9);
  expect(areas[8]?.waves).toEqual(["B"]);
  expect(
    areas
      .slice(0, 4)
      .flatMap((a) => a.waves)
      .join("").length * 3,
  ).toBeGreaterThan(25);
  expect(areas[4]?.waves).toEqual(["B"]);
});
it("projects a blocked landing into walkable bounds", () => {
  const p = landing({ x: 600, y: 240 }, [{ x: 600, y: 240, r: 44 }]);
  expect(Math.hypot(p.x - 600, p.y - 240)).toBeGreaterThanOrEqual(62);
  const q = landing({ x: -40, y: 999 }, []);
  expect(Math.hypot(q.x - 300, q.y - 360)).toBeCloseTo(302);
});
it("rewards a back return and gives ordinary throws a stun opening", () => {
  expect(bossDamage("returning", true, false, 1)).toBeGreaterThan(
    bossDamage("returning", false, false, 1),
  );
  expect(bossDamage("outbound", false, true, 1)).toBeGreaterThan(
    bossDamage("outbound", false, false, 1),
  );
});
