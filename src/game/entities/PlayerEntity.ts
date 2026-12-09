import Phaser from "phaser";
import { GAMEPLAY } from "../config/gameplay";
import { AbilityModel } from "../core/AbilityModel";
import { PlayerHealth } from "../core/PlayerHealth";
import type { Vec2 } from "../types";
import { resolveEntityTexture } from "./asset-texture";

const normalise = (vector: Vec2): Vec2 | null => {
  const length = Math.hypot(vector.x, vector.y);
  if (length === 0) {
    return null;
  }

  return { x: vector.x / length, y: vector.y / length };
};

export class PlayerEntity extends Phaser.Physics.Arcade.Sprite {
  readonly health = new PlayerHealth();
  readonly abilities = new AbilityModel();
  private dashRemainingMs = 0;
  private dashDirection: Vec2 = { x: 1, y: 0 };
  private spinInvulnerable = false;
  private movementLocked = false;

  constructor(scene: Phaser.Scene, x: number, y: number) {
    const texture = resolveEntityTexture(scene, "player", "player");
    super(scene, x, y, texture.key, texture.frame);
    scene.add.existing(this);
    scene.physics.add.existing(this);

    const body = this.body as Phaser.Physics.Arcade.Body;
    body.setAllowGravity(false);
    body.setCircle(
      GAMEPLAY.player.collisionRadius,
      this.width / 2 - GAMEPLAY.player.collisionRadius,
      this.height / 2 - GAMEPLAY.player.collisionRadius,
    );

    this.setCollideWorldBounds(true);
    this.setDepth(30);
  }

  get isDashing(): boolean {
    return this.dashRemainingMs > 0;
  }

  get isSpinning(): boolean {
    return this.spinInvulnerable;
  }

  step(deltaMs: number, movement: Vec2): void {
    const safeDeltaMs = Math.max(0, deltaMs);
    this.abilities.update(safeDeltaMs);
    this.updateDash(safeDeltaMs);

    if (!this.isDashing) {
      if (this.movementLocked) {
        (this.body as Phaser.Physics.Arcade.Body).setVelocity(0, 0);
      } else {
        (this.body as Phaser.Physics.Arcade.Body).setVelocity(
          movement.x * GAMEPLAY.player.moveSpeed,
          movement.y * GAMEPLAY.player.moveSpeed,
        );
      }
    }

    this.updateInvulnerabilityAppearance();
  }

  startDash(movement: Vec2, aimDirection: Vec2): boolean {
    if (!this.abilities.canDash() || this.isDashing || this.movementLocked) {
      return false;
    }

    const direction =
      normalise(movement) ?? normalise(aimDirection) ?? { x: 1, y: 0 };
    this.dashDirection = direction;
    this.dashRemainingMs = GAMEPLAY.dash.durationMs;
    this.abilities.consumeDash();
    return true;
  }

  teleportTo(position: Vec2): void {
    (this.body as Phaser.Physics.Arcade.Body).reset(position.x, position.y);
  }

  beginSpin(): void {
    this.spinInvulnerable = true;
    this.movementLocked = true;
    (this.body as Phaser.Physics.Arcade.Body).setVelocity(0, 0);
    this.setAlpha(1);
  }

  endSpin(): void {
    this.spinInvulnerable = false;
    this.movementLocked = false;
  }

  isInvulnerable(now: number): boolean {
    return (
      this.isDashing || this.spinInvulnerable || this.health.isInvulnerable(now)
    );
  }

  tryDamage(amount: number, now: number): boolean {
    if (this.isInvulnerable(now)) {
      return false;
    }

    const accepted = this.health.tryDamage(amount, now);
    if (accepted) {
      this.scene.tweens.add({
        targets: this,
        alpha: 0.42,
        duration: 70,
        yoyo: true,
        repeat: 1,
      });
    }
    return accepted;
  }

  private updateDash(deltaMs: number): void {
    if (this.dashRemainingMs <= 0) {
      return;
    }

    this.dashRemainingMs = Math.max(0, this.dashRemainingMs - deltaMs);
    const body = this.body as Phaser.Physics.Arcade.Body;
    if (this.dashRemainingMs === 0) {
      body.setVelocity(0, 0);
      return;
    }

    const dashSpeed = GAMEPLAY.dash.distance / (GAMEPLAY.dash.durationMs / 1000);
    body.setVelocity(
      this.dashDirection.x * dashSpeed,
      this.dashDirection.y * dashSpeed,
    );
  }

  private updateInvulnerabilityAppearance(): void {
    if (this.spinInvulnerable) {
      this.setAlpha(1);
      return;
    }

    if (this.isInvulnerable(this.scene.time.now)) {
      this.setAlpha(Math.floor(this.scene.time.now / 70) % 2 === 0 ? 0.5 : 1);
      return;
    }

    this.setAlpha(1);
  }
}
