import { GAMEPLAY } from "../config/gameplay";
import type { EnemyKind } from "../types";

export type EncounterZone = {
  readonly id: string;
  readonly centerX: number;
  readonly practice: number;
  readonly melee: number;
  readonly ranged: number;
};

export type EnemySpawnRequest = {
  readonly zoneId: string;
  readonly kind: EnemyKind;
  readonly x: number;
  readonly y: number;
};

export const ENCOUNTERS: readonly EncounterZone[] = [
  { id: "training", centerX: 500, practice: 1, melee: 0, ranged: 0 },
  { id: "zone-1", centerX: 1000, practice: 0, melee: 2, ranged: 0 },
  { id: "zone-2", centerX: 1550, practice: 0, melee: 3, ranged: 0 },
  { id: "zone-3", centerX: 2150, practice: 0, melee: 2, ranged: 1 },
  { id: "zone-4", centerX: 2750, practice: 0, melee: 2, ranged: 2 },
  { id: "zone-5", centerX: 3300, practice: 0, melee: 3, ranged: 1 },
  { id: "final", centerX: 3950, practice: 0, melee: 2, ranged: 1 },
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
    total += zone.practice + zone.melee + zone.ranged;

    if (zone.id !== "final") {
      preFinalHp +=
        zone.practice * enemyHealth("practice") +
        zone.melee * enemyHealth("melee") +
        zone.ranged * enemyHealth("ranged");
    }
  }

  return { total, preFinalHp };
}

const offsets: ReadonlyArray<Readonly<{ x: number; y: number }>> = [
  { x: -72, y: -82 },
  { x: 78, y: 74 },
  { x: -96, y: 104 },
  { x: 94, y: -108 },
  { x: 12, y: 118 },
  { x: -20, y: -4 },
];

export class EncounterDirector {
  private readonly spawnedZones = new Set<string>();
  private spawnedEnemyCount = 0;

  update(playerX: number): EnemySpawnRequest[] {
    const requests: EnemySpawnRequest[] = [];
    for (const zone of ENCOUNTERS) {
      if (
        this.spawnedZones.has(zone.id) ||
        Math.abs(playerX - zone.centerX) > 500
      ) {
        continue;
      }

      this.spawnedZones.add(zone.id);
      requests.push(...this.requestsForZone(zone));
    }

    this.spawnedEnemyCount += requests.length;
    return requests;
  }

  forceSpawnRemaining(): EnemySpawnRequest[] {
    const requests: EnemySpawnRequest[] = [];
    for (const zone of ENCOUNTERS) {
      if (this.spawnedZones.has(zone.id)) {
        continue;
      }

      this.spawnedZones.add(zone.id);
      requests.push(...this.requestsForZone(zone));
    }

    this.spawnedEnemyCount += requests.length;
    return requests;
  }

  isZoneSpawned(zoneId: string): boolean {
    return this.spawnedZones.has(zoneId);
  }

  get totalSpawned(): number {
    return this.spawnedEnemyCount;
  }

  get allZonesSpawned(): boolean {
    return this.spawnedZones.size === ENCOUNTERS.length;
  }

  private requestsForZone(zone: EncounterZone): EnemySpawnRequest[] {
    const kinds: EnemyKind[] = [
      ...Array.from({ length: zone.practice }, () => "practice" as const),
      ...Array.from({ length: zone.melee }, () => "melee" as const),
      ...Array.from({ length: zone.ranged }, () => "ranged" as const),
    ];

    return kinds.map((kind, index) => {
      const offset =
        kinds.length === 1 ? { x: 0, y: 0 } : offsets[index % offsets.length]!;
      return {
        zoneId: zone.id,
        kind,
        x: zone.centerX + offset.x,
        y: GAMEPLAY.world.height / 2 + offset.y,
      };
    });
  }
}
