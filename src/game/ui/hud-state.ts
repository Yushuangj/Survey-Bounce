export type HudState = {
  health: number;
  maxHealth: number;
  energy: number;
  maxEnergy: number;
  fCooldownMs: number;
  dashCooldownMs: number;
  ultimateRemainingMs: number;
  enemiesRemaining: number;
  elapsedMs: number;
  boomerangReady: boolean;
  paused: boolean;
};
