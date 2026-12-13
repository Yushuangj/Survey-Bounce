import { GAMEPLAY } from "../config/gameplay";

export class PlayerHealth {
  private currentHealth: number = GAMEPLAY.player.maxHealth;
  private lastAcceptedDamageAt = Number.NEGATIVE_INFINITY;

  get current(): number {
    return this.currentHealth;
  }

  get maximum(): number {
    return GAMEPLAY.player.maxHealth;
  }

  get isAlive(): boolean {
    return this.currentHealth > 0;
  }

  tryDamage(amount: number, now: number): boolean {
    const acceptedAmount = Math.max(0, amount);
    if (acceptedAmount === 0 || !this.isAlive || this.isInvulnerable(now)) {
      return false;
    }

    this.currentHealth = Math.max(0, this.currentHealth - acceptedAmount);
    this.lastAcceptedDamageAt = now;
    return true;
  }

  isInvulnerable(now: number): boolean {
    return (
      now - this.lastAcceptedDamageAt < GAMEPLAY.player.hitInvulnerabilityMs
    );
  }

  recover() {
    this.currentHealth = Math.min(this.maximum, this.currentHealth + 1);
  }
  reset(): void {
    this.currentHealth = GAMEPLAY.player.maxHealth;
    this.lastAcceptedDamageAt = Number.NEGATIVE_INFINITY;
  }
}
