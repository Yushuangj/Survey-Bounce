import Phaser from "phaser";
import { GAMEPLAY } from "../config/gameplay";
import type { BoomerangModel } from "../core/BoomerangModel";
import type { Vec2 } from "../types";
import { resolveEntityTexture } from "./asset-texture";

export class BoomerangEntity extends Phaser.Physics.Arcade.Sprite {
  private visualAngle = 0;

  constructor(
    scene: Phaser.Scene,
    readonly model: BoomerangModel,
  ) {
    const texture = resolveEntityTexture(scene, "boomerang", "boomerang");
    super(scene, 0, 0, texture.key, texture.frame);
    scene.add.existing(this);
    scene.physics.add.existing(this);

    const body = this.body as Phaser.Physics.Arcade.Body;
    body.setAllowGravity(false);
    body.setCircle(
      GAMEPLAY.boomerang.collisionRadius,
      this.width / 2 - GAMEPLAY.boomerang.collisionRadius,
      this.height / 2 - GAMEPLAY.boomerang.collisionRadius,
    );
    this.setDepth(28);
    this.updateBodyState(false);
  }

  sync(
    deltaMs: number,
    playerPosition: Vec2,
    aimDirection: Vec2,
  ): void {
    this.visualAngle += deltaMs * 0.018;

    if (this.model.phase === "ready") {
      this.setPosition(
        playerPosition.x - aimDirection.x * 20,
        playerPosition.y - aimDirection.y * 20,
      );
      this.updateBodyState(false);
    } else if (this.model.phase === "spinning") {
      const orbitRadius = 44;
      this.setPosition(
        playerPosition.x + Math.cos(this.visualAngle) * orbitRadius,
        playerPosition.y + Math.sin(this.visualAngle) * orbitRadius,
      );
      this.updateBodyState(false);
    } else {
      this.setPosition(this.model.position.x, this.model.position.y);
      this.updateBodyState(true);
    }

    this.setRotation(this.visualAngle);
    this.setAlpha(this.model.phase === "ready" ? 0.78 : 1);
  }

  private updateBodyState(enabled: boolean): void {
    const body = this.body as Phaser.Physics.Arcade.Body;
    body.enable = enabled;
    if (enabled) {
      body.reset(this.x, this.y);
    }
  }
}
