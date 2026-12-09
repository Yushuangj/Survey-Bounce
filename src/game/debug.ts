import type { BoomerangPhase } from "./types";

export type GameDebugSnapshot = {
  assetMode: "atlas" | "fallback";
  playerX: number;
  playerY: number;
  boomerangX: number;
  boomerangY: number;
  boomerangPhase: BoomerangPhase;
  health: number;
  maxHealth: number;
  energy: number;
  maxEnergy: number;
  fCooldownMs: number;
  dashCooldownMs: number;
  spinRemainingMs: number;
  ultimateRemainingMs: number;
  enemyCount: number;
  enemyHp: number;
  hitEffectCount: number;
  projectileCount: number;
  projectileX: number;
  projectileY: number;
  projectileVelocityX: number;
  projectileVelocityY: number;
  paused: boolean;
};

export type GameDebugApi = {
  snapshot(): GameDebugSnapshot;
  startScenario(name: "spin-hit" | "throw-hit" | "ranged-shot"): void;
  completeLevelForTest(): void;
  defeatForTest(): void;
};

declare global {
  interface Window {
    __GAME_DEBUG__?: GameDebugApi;
  }
}
