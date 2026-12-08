export class Cooldown {
  private remaining = 0;

  get remainingMs(): number {
    return this.remaining;
  }

  get ready(): boolean {
    return this.remaining <= 0;
  }

  start(durationMs: number): void {
    this.remaining = Math.max(0, durationMs);
  }

  setRemaining(durationMs: number): void {
    this.remaining = Math.max(0, durationMs);
  }

  update(deltaMs: number): void {
    this.remaining = Math.max(0, this.remaining - Math.max(0, deltaMs));
  }
}
