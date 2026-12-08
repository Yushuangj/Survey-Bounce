import { GAMEPLAY } from "../config/gameplay";
import { Cooldown } from "./Cooldown";
import { EnergyMeter } from "./EnergyMeter";

export class AbilityModel {
  readonly energy = new EnergyMeter(GAMEPLAY.ultimate.maxEnergy);
  readonly fCooldown = new Cooldown();
  readonly dashCooldown = new Cooldown();
  private ultimateTimeRemainingMs = 0;

  get ultimateRemainingMs(): number {
    return this.ultimateTimeRemainingMs;
  }

  get isUltimateActive(): boolean {
    return this.ultimateTimeRemainingMs > 0;
  }

  addActualDamage(amount: number): void {
    this.energy.addActualDamage(amount);
  }

  activateUltimate(): boolean {
    if (!this.energy.isReady || this.isUltimateActive) {
      return false;
    }

    this.energy.consumeAll();
    this.ultimateTimeRemainingMs = GAMEPLAY.ultimate.durationMs;

    if (
      !this.fCooldown.ready &&
      this.fCooldown.remainingMs > GAMEPLAY.ultimate.spinCooldownMs
    ) {
      this.fCooldown.setRemaining(GAMEPLAY.ultimate.spinCooldownMs);
    }

    return true;
  }

  canUseF(): boolean {
    return this.fCooldown.ready;
  }

  consumeF(): void {
    this.fCooldown.start(
      this.isUltimateActive
        ? GAMEPLAY.ultimate.spinCooldownMs
        : GAMEPLAY.spin.normalCooldownMs,
    );
  }

  canDash(): boolean {
    return this.dashCooldown.ready;
  }

  consumeDash(): void {
    this.dashCooldown.start(GAMEPLAY.dash.cooldownMs);
  }

  update(deltaMs: number): void {
    const safeDeltaMs = Math.max(0, deltaMs);
    this.fCooldown.update(safeDeltaMs);
    this.dashCooldown.update(safeDeltaMs);
    this.ultimateTimeRemainingMs = Math.max(
      0,
      this.ultimateTimeRemainingMs - safeDeltaMs,
    );
  }

  reset(): void {
    this.energy.consumeAll();
    this.fCooldown.start(0);
    this.dashCooldown.start(0);
    this.ultimateTimeRemainingMs = 0;
  }
}
