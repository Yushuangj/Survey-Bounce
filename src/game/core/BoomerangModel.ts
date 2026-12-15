import { GAMEPLAY } from "../config/gameplay";
import type { BoomerangPhase, Vec2 } from "../types";

const normalise = (vector: Vec2): Vec2 | null => {
  const magnitude = Math.hypot(vector.x, vector.y);
  if (magnitude === 0) {
    return null;
  }

  return {
    x: vector.x / magnitude,
    y: vector.y / magnitude,
  };
};

const distanceBetween = (from: Vec2, to: Vec2): number =>
  Math.hypot(to.x - from.x, to.y - from.y);

export function launchRange(unit: Vec2, move: Vec2, boost: boolean) {
  const m = normalise(move);
  const projection = m
    ? Math.max(0, Math.min(1, m.x * unit.x + m.y * unit.y))
    : 0;
  const v =
    GAMEPLAY.boomerang.outboundSpeed *
    (boost ? GAMEPLAY.ultimate.boomerangSpeedMultiplier : 1);
  return (
    (GAMEPLAY.boomerang.range * v) /
    (v - GAMEPLAY.player.moveSpeed * projection)
  );
}
export class BoomerangModel {
  private reach: number = GAMEPLAY.boomerang.range;
  get lockedRange() {
    return this.reach;
  }
  private currentPosition: Vec2 = { x: 0, y: 0 };
  private throwOrigin: Vec2 = { x: 0, y: 0 };
  private throwDirection: Vec2 = { x: 1, y: 0 };
  private travelledDistance = 0;
  private currentPhase: BoomerangPhase = "ready";
  private speedMultiplier = 1;
  private readonly outbound = new Set<number>();
  private readonly returning = new Set<number>();

  get phase(): BoomerangPhase {
    return this.currentPhase;
  }

  get position(): Readonly<Vec2> {
    return this.currentPosition;
  }

  get origin(): Readonly<Vec2> {
    return this.throwOrigin;
  }

  get distanceTravelled(): number {
    return this.travelledDistance;
  }

  get isMoving(): boolean {
    return (
      this.currentPhase === "outbound" || this.currentPhase === "returning"
    );
  }

  setSpeedMultiplier(multiplier: number): void {
    this.speedMultiplier = Math.max(0, multiplier);
  }

  throwAt(
    origin: Vec2,
    direction: Vec2,
    now: number,
    move: Vec2 = { x: 0, y: 0 },
    boost = false,
  ): boolean {
    if (this.currentPhase !== "ready") {
      return false;
    }

    const normalisedDirection = normalise(direction);
    if (!normalisedDirection) {
      return false;
    }

    this.currentPosition = { ...origin };
    this.throwOrigin = { ...origin };
    this.throwDirection = normalisedDirection;
    this.reach = launchRange(normalisedDirection, move, boost);
    this.travelledDistance = 0;
    this.currentPhase = "outbound";
    this.outbound.clear();
    this.returning.clear();
    void now;
    return true;
  }

  update(deltaMs: number, playerPosition: Vec2): void {
    const safeDeltaMs = Math.max(0, deltaMs);

    if (this.currentPhase === "outbound") {
      const step =
        (GAMEPLAY.boomerang.outboundSpeed *
          this.speedMultiplier *
          safeDeltaMs) /
        1000;
      this.travelledDistance = Math.min(
        this.reach,
        this.travelledDistance + step,
      );
      this.currentPosition = {
        x: this.throwOrigin.x + this.throwDirection.x * this.travelledDistance,
        y: this.throwOrigin.y + this.throwDirection.y * this.travelledDistance,
      };

      if (this.travelledDistance >= this.reach) {
        this.currentPhase = "returning";
      }
      return;
    }

    if (this.currentPhase !== "returning") {
      return;
    }

    const toPlayer = {
      x: playerPosition.x - this.currentPosition.x,
      y: playerPosition.y - this.currentPosition.y,
    };
    const distanceToPlayer = Math.hypot(toPlayer.x, toPlayer.y);
    const step =
      (GAMEPLAY.boomerang.returnSpeed * this.speedMultiplier * safeDeltaMs) /
      1000;

    if (
      distanceToPlayer <= GAMEPLAY.boomerang.catchRadius ||
      step >= distanceToPlayer - GAMEPLAY.boomerang.catchRadius
    ) {
      this.currentPosition = { ...playerPosition };
      this.currentPhase = "ready";
      this.reach = GAMEPLAY.boomerang.range;
      return;
    }

    const direction = normalise(toPlayer);
    if (!direction) {
      this.currentPosition = { ...playerPosition };
      this.currentPhase = "ready";
      this.reach = GAMEPLAY.boomerang.range;
      return;
    }

    this.currentPosition = {
      x: this.currentPosition.x + direction.x * step,
      y: this.currentPosition.y + direction.y * step,
    };
  }

  activateSpin(): boolean {
    if (!this.isMoving) {
      return false;
    }

    this.currentPhase = "spinning";
    this.reach = GAMEPLAY.boomerang.range;
    return true;
  }

  finishSpin(): void {
    if (this.currentPhase === "spinning") {
      this.currentPhase = "ready";
      this.reach = GAMEPLAY.boomerang.range;
    }
  }

  canDamage(id: number, _now: number, phase = this.phase): boolean {
    return phase === "outbound"
      ? !this.outbound.has(id)
      : phase === "returning" && !this.returning.has(id);
  }
  markDamaged(id: number, _now: number, phase = this.phase) {
    (phase === "outbound" ? this.outbound : this.returning).add(id);
  }
  doubleHit(id: number) {
    return this.outbound.has(id);
  }
  reset(playerPosition: Vec2 = this.currentPosition): void {
    this.currentPosition = { ...playerPosition };
    this.travelledDistance = 0;
    this.currentPhase = "ready";
    this.reach = GAMEPLAY.boomerang.range;
    this.outbound.clear();
    this.returning.clear();
  }
}
