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
  ultimateRemainingMs: number;
  enemyCount: number;
  enemyHp: number;
  projectileCount: number;
  paused: boolean;
};

export type GameDebugApi = {
  snapshot(): GameDebugSnapshot;
  startScenario(name: "spin-hit" | "throw-hit"): void;
  completeLevelForTest(): void;
  defeatForTest(): void;
};

declare global {
  interface Window {
    __GAME_DEBUG__?: GameDebugApi;
  }
}
