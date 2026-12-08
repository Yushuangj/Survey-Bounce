import { GAMEPLAY } from "../config/gameplay";
import type { EnemyKind } from "../types";

export type EncounterZone = {
  readonly id: string;
  readonly practice: number;
  readonly melee: number;
  readonly ranged: number;
};

export const ENCOUNTERS: readonly EncounterZone[] = [
  { id: "training", practice: 1, melee: 0, ranged: 0 },
  { id: "zone-1", practice: 0, melee: 2, ranged: 0 },
  { id: "zone-2", practice: 0, melee: 3, ranged: 0 },
  { id: "zone-3", practice: 0, melee: 2, ranged: 1 },
  { id: "zone-4", practice: 0, melee: 2, ranged: 2 },
  { id: "zone-5", practice: 0, melee: 3, ranged: 1 },
  { id: "final", practice: 0, melee: 2, ranged: 1 },
];

const enemyHealth = (kind: EnemyKind): number => {
  if (kind === "practice") {
    return GAMEPLAY.meleeEnemy.maxHealth;
  }

  return kind === "melee"
    ? GAMEPLAY.meleeEnemy.maxHealth
    : GAMEPLAY.rangedEnemy.maxHealth;
};

export function countEnemies(): { total: number; preFinalHp: number } {
  let total = 0;
  let preFinalHp = 0;

  for (const zone of ENCOUNTERS) {
    const zoneEnemies =
      zone.practice + zone.melee + zone.ranged;
    total += zoneEnemies;

    if (zone.id !== "final") {
      preFinalHp +=
        zone.practice * enemyHealth("practice") +
        zone.melee * enemyHealth("melee") +
        zone.ranged * enemyHealth("ranged");
    }
  }

  return { total, preFinalHp };
}
