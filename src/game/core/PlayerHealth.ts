import { GAMEPLAY } from "../config/gameplay";

export class PlayerHealth {
  constructor(public capacity: number = GAMEPLAY.player.maxHealth) {
    this.currentHealth = capacity;
  }

  private currentHealth: number;
  private lastAcceptedDamageAt = Number.NEGATIVE_INFINITY;

  get current(): number {
    return this.currentHealth;
  }

  get maximum(): number {
    return this.capacity;
  }

  get isAlive(): boolean {
    return this.current > 0;
  }

  tryDamage(amount: number, now: number): boolean {
    const acceptedAmount = Math.max(0, amount);
    if (acceptedAmount === 0 || !this.isAlive || this.isInvulnerable(now)) {
      return false;
    }

    this.currentHealth = Math.max(
      0,
      Math.round((this.current - acceptedAmount) * 10) / 10,
    );
    this.lastAcceptedDamageAt = now;
    return true;
  }

  isInvulnerable(now: number): boolean {
    return (
      now - this.lastAcceptedDamageAt < GAMEPLAY.player.hitInvulnerabilityMs
    );
  }

  recover() {
    this.currentHealth = Math.min(this.maximum, this.current + 1);
  }
  reset(): void {
    this.currentHealth = this.maximum;
    this.lastAcceptedDamageAt = Number.NEGATIVE_INFINITY;
  }
}
