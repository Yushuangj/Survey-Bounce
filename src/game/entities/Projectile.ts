import Phaser from "phaser";
import { GAMEPLAY } from "../config/gameplay";
import type { Vec2 } from "../types";

export class Projectile extends Phaser.Physics.Arcade.Sprite {
  private readonly origin: Vec2;
  private travelledDistance = 0;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    target: Vec2,
  ) {
    super(scene, x, y, "enemy-projectile");
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.origin = { x, y };

    const body = this.body as Phaser.Physics.Arcade.Body;
    body.setAllowGravity(false);
    body.setCircle(GAMEPLAY.rangedEnemy.projectileRadius, 2, 2);

    const angle = Phaser.Math.Angle.Between(x, y, target.x, target.y);
    body.setVelocity(
      Math.cos(angle) * GAMEPLAY.rangedEnemy.projectileSpeed,
      Math.sin(angle) * GAMEPLAY.rangedEnemy.projectileSpeed,
    );
    this.setRotation(angle);
    this.setDepth(26);
  }

  updateFlight(deltaMs: number): void {
    if (!this.active) {
      return;
    }

    this.travelledDistance +=
      (GAMEPLAY.rangedEnemy.projectileSpeed * Math.max(0, deltaMs)) / 1000;
    if (
      this.travelledDistance >= GAMEPLAY.rangedEnemy.projectileRange ||
      this.x < 0 ||
      this.y < 0 ||
      this.x > GAMEPLAY.world.width ||
      this.y > GAMEPLAY.world.height
    ) {
      this.expire();
    }
  }

  expire(): void {
    if (!this.active) {
      return;
    }

    this.disableBody(true, true);
    void this.origin;
  }
}
