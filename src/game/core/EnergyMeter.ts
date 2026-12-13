export class EnergyMeter {
  private current = 0;

  constructor(readonly maximum: number) {}

  get value(): number {
    return this.current;
  }

  get isReady(): boolean {
    return this.current >= this.maximum;
  }

  addActualDamage(amount: number): void {
    this.current = Math.min(
      this.maximum,
      Math.round((this.current + Math.max(0, amount)) * 10) / 10,
    );
  }

  consumeAll(): void {
    this.current = 0;
  }
}
