import type { BoomerangPhase } from "./types";

export type GameDebugSnapshot = {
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
};

export type GameDebugApi = {
  snapshot(): GameDebugSnapshot;
  startScenario(name: "spin-hit"): void;
};

declare global {
  interface Window {
    __GAME_DEBUG__?: GameDebugApi;
  }
}
