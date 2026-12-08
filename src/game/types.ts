export type Vec2 = {
  x: number;
  y: number;
};

export type BoomerangPhase = "ready" | "outbound" | "returning" | "spinning";

export type EnemyKind = "melee" | "ranged" | "practice";

export type RunResult = {
  outcome: "victory" | "defeat";
  elapsedMs: number;
  damageTaken: number;
  ultimateUses: number;
  defeatedEnemies: number;
  totalEnemies: number;
};
