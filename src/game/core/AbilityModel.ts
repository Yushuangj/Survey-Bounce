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

  endUltimate() {
    this.ultimateTimeRemainingMs = 0;
  }
  activateUltimate(duration: number = GAMEPLAY.ultimate.durationMs): boolean {
    if (!this.energy.isReady || this.isUltimateActive) {
      return false;
    }

    this.energy.consumeAll();
    this.ultimateTimeRemainingMs = duration;

    this.fCooldown.setRemaining(0);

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

  dashFactor = 1;
  consumeDash(): void {
    this.dashCooldown.start(
      Math.round(GAMEPLAY.dash.cooldownMs * this.dashFactor),
    );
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
