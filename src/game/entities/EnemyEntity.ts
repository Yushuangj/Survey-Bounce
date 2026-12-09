import Phaser from "phaser";
import { GAMEPLAY } from "../config/gameplay";
import { Cooldown } from "../core/Cooldown";
import { EnemyBrain } from "../core/EnemyBrain";
import type { EnemyKind, Vec2 } from "../types";
import { resolveEntityTexture } from "./asset-texture";

const textureFor = (kind: EnemyKind): string => {
  if (kind === "practice") {
    return "practice-target";
  }
  return kind === "melee" ? "shale-crawler" : "prism-beacon";
};

const radiusFor = (kind: EnemyKind): number => {
  if (kind === "practice") {
    return 20;
  }
  return kind === "melee"
    ? GAMEPLAY.meleeEnemy.collisionRadius
    : GAMEPLAY.rangedEnemy.collisionRadius;
};

export class EnemyEntity extends Phaser.Physics.Arcade.Sprite {
  readonly brain: EnemyBrain;
  private currentHealth: number;
  private readonly spawnPoint: Vec2;
  private readonly attackCooldown = new Cooldown();
  private windupRemainingMs = 0;
  private windupStarted = false;
  private hitSlowRemainingMs = 0;
  private hitFlashRemainingMs = 0;
  private attackMotionRemainingMs = 0;
  private attackAngle = 0;
  private engaged = false;
  private wanderAngle = Math.random() * Math.PI * 2;
  private wanderChangeRemainingMs = Math.random() * 900 + 700;

  constructor(
    scene: Phaser.Scene,
    readonly id: number,
    readonly kind: EnemyKind,
    x: number,
    y: number,
  ) {
    const frame = textureFor(kind);
    const texture = resolveEntityTexture(scene, frame, frame);
    super(scene, x, y, texture.key, texture.frame);
    scene.add.existing(this);
    scene.physics.add.existing(this);

    this.brain = new EnemyBrain(kind);
    this.currentHealth =
      kind === "ranged"
        ? GAMEPLAY.rangedEnemy.maxHealth
        : GAMEPLAY.meleeEnemy.maxHealth;
    this.spawnPoint = { x, y };

    const radius = radiusFor(kind);
    const body = this.body as Phaser.Physics.Arcade.Body;
    body.setAllowGravity(false);
    body.setCircle(
      radius,
      this.width / 2 - radius,
      this.height / 2 - radius,
    );
    this.setDepth(20);
  }

  get health(): number {
    return this.currentHealth;
  }

  get isAlive(): boolean {
    return this.active && this.currentHealth > 0;
  }

  get isWindingUp(): boolean {
    return this.windupRemainingMs > 0;
  }

  get slowRemainingMs(): number {
    return this.hitSlowRemainingMs;
  }

  get flashRemainingMs(): number {
    return this.hitFlashRemainingMs;
  }

  get attackMotion(): number {
    return this.attackMotionRemainingMs;
  }

  consumeWindupStarted(): boolean {
    const started = this.windupStarted;
    this.windupStarted = false;
    return started;
  }

  updateAi(
    deltaMs: number,
    playerPosition: Vec2,
    onAttack: (enemy: EnemyEntity) => void,
  ): void {
    if (!this.isAlive) {
      return;
    }

    this.tickHitFeedback(deltaMs);
    this.attackCooldown.update(deltaMs);
    const body = this.body as Phaser.Physics.Arcade.Body;

    if (this.attackMotionRemainingMs > 0) {
      body.setVelocity(0, 0);
      this.attackMotionRemainingMs = Math.max(
        0,
        this.attackMotionRemainingMs - deltaMs,
      );
      if (this.attackMotionRemainingMs === 0) {
        this.finishAttackMotion();
      } else {
        this.applyAttackMotionPose();
      }
      return;
    }

    if (this.windupRemainingMs > 0) {
      body.setVelocity(0, 0);
      this.windupRemainingMs = Math.max(0, this.windupRemainingMs - deltaMs);
      if (this.windupRemainingMs === 0) {
        this.beginAttackMotion(playerPosition);
        onAttack(this);
        this.attackCooldown.start(this.attackIntervalMs);
      }
      return;
    }

    if (this.kind === "practice") {
      body.setVelocity(0, 0);
      return;
    }

    const distanceToPlayer = Phaser.Math.Distance.Between(
      this.x,
      this.y,
      playerPosition.x,
      playerPosition.y,
    );
    const tuning =
      this.kind === "melee" ? GAMEPLAY.meleeEnemy : GAMEPLAY.rangedEnemy;

    if (!this.engaged && distanceToPlayer <= tuning.detectRadius) {
      this.engaged = true;
    } else if (this.engaged && distanceToPlayer > tuning.loseRadius) {
      this.engaged = false;
    }

    if (this.engaged) {
      const decision = this.brain.nextDecision(distanceToPlayer);
      if (decision === "attack") {
        body.setVelocity(0, 0);
        if (this.attackCooldown.ready) {
          this.beginWindup(tuning.windupMs);
        }
        return;
      }

      this.moveToward(playerPosition, tuning.chaseSpeed);
      return;
    }

    this.wander(deltaMs);
  }

  takeDamage(amount: number): number {
    if (!this.isAlive) {
      return 0;
    }

    const previous = this.currentHealth;
    this.currentHealth = Math.max(0, this.currentHealth - Math.max(0, amount));
    const actualDamage = previous - this.currentHealth;

    if (this.currentHealth === 0) {
      const body = this.body as Phaser.Physics.Arcade.Body;
      body.enable = false;
      this.setActive(false);
      this.setVisible(false);
      this.setVelocity(0, 0);
      return actualDamage;
    }

    this.hitSlowRemainingMs = GAMEPLAY.enemyFeedback.hitSlowDurationMs;
    this.hitFlashRemainingMs = GAMEPLAY.enemyFeedback.hitFlashDurationMs;
    this.setTint(0xffffff);
    this.setTintMode(Phaser.TintModes.FILL);
    this.setAlpha(0.35);
    return actualDamage;
  }

  private get attackIntervalMs(): number {
    return this.kind === "ranged"
      ? GAMEPLAY.rangedEnemy.attackCooldownMs
      : GAMEPLAY.meleeEnemy.attackCooldownMs;
  }

  private beginWindup(durationMs: number): void {
    this.windupRemainingMs = durationMs;
    this.windupStarted = true;
    this.setScale(1.14);
    if (this.hitFlashRemainingMs === 0) {
      this.setAlpha(1);
      this.setTintMode(Phaser.TintModes.MULTIPLY);
      this.setTint(0xf1bd5b);
    }
  }

  private beginAttackMotion(playerPosition: Vec2): void {
    this.attackMotionRemainingMs =
      GAMEPLAY.enemyFeedback.attackMotionDurationMs;
    this.attackAngle = Phaser.Math.Angle.Between(
      this.x,
      this.y,
      playerPosition.x,
      playerPosition.y,
    );
    this.setFlipX(Math.cos(this.attackAngle) < 0);
    this.applyAttackMotionPose();
  }

  private applyAttackMotionPose(): void {
    const duration = GAMEPLAY.enemyFeedback.attackMotionDurationMs;
    const progress = 1 - this.attackMotionRemainingMs / duration;
    const facing = Math.cos(this.attackAngle) < 0 ? -1 : 1;

    if (this.kind === "ranged") {
      this.setScale(0.78 + progress * 0.22, 1.16 - progress * 0.16);
      this.setRotation(-Math.sin(progress * Math.PI) * 0.12 * facing);
      return;
    }

    this.setScale(1.34 - progress * 0.18);
    this.setRotation(Math.sin(progress * Math.PI) * 0.2 * facing);
  }

  private finishAttackMotion(): void {
    this.setScale(1);
    this.setRotation(0);
    if (this.hitFlashRemainingMs === 0) {
      this.restoreBaseVisual();
    }
  }

  private tickHitFeedback(deltaMs: number): void {
    this.hitSlowRemainingMs = Math.max(
      0,
      this.hitSlowRemainingMs - deltaMs,
    );
    const wasFlashing = this.hitFlashRemainingMs > 0;
    this.hitFlashRemainingMs = Math.max(
      0,
      this.hitFlashRemainingMs - deltaMs,
    );
    if (wasFlashing && this.hitFlashRemainingMs === 0) {
      this.restoreBaseVisual();
    }
  }

  private restoreBaseVisual(): void {
    this.setAlpha(1);
    this.setTintMode(Phaser.TintModes.MULTIPLY);
    if (this.isWindingUp) {
      this.setScale(1.14);
      this.setTint(0xf1bd5b);
      return;
    }

    this.clearTint();
    if (this.attackMotionRemainingMs > 0) {
      this.applyAttackMotionPose();
      return;
    }

    this.setScale(1);
    this.setRotation(0);
  }

  private get movementSpeedMultiplier(): number {
    return this.hitSlowRemainingMs > 0
      ? GAMEPLAY.enemyFeedback.hitSlowMultiplier
      : 1;
  }

  private moveToward(target: Vec2, speed: number): void {
    const direction = new Phaser.Math.Vector2(
      target.x - this.x,
      target.y - this.y,
    );
    if (direction.lengthSq() === 0) {
      return;
    }

    direction.normalize();
    const adjustedSpeed = speed * this.movementSpeedMultiplier;
    (this.body as Phaser.Physics.Arcade.Body).setVelocity(
      direction.x * adjustedSpeed,
      direction.y * adjustedSpeed,
    );
    this.setFlipX(direction.x < 0);
  }

  private wander(deltaMs: number): void {
    const tuning =
      this.kind === "melee" ? GAMEPLAY.meleeEnemy : GAMEPLAY.rangedEnemy;
    this.wanderChangeRemainingMs -= deltaMs;
    if (this.wanderChangeRemainingMs <= 0) {
      this.wanderAngle = Math.random() * Math.PI * 2;
      this.wanderChangeRemainingMs = Math.random() * 1200 + 700;
    }

    let direction = new Phaser.Math.Vector2(
      Math.cos(this.wanderAngle),
      Math.sin(this.wanderAngle),
    );
    const distanceFromSpawn = Phaser.Math.Distance.Between(
      this.x,
      this.y,
      this.spawnPoint.x,
      this.spawnPoint.y,
    );
    if (distanceFromSpawn >= tuning.wanderRadius) {
      direction = new Phaser.Math.Vector2(
        this.spawnPoint.x - this.x,
        this.spawnPoint.y - this.y,
      ).normalize();
    }

    const adjustedSpeed = tuning.wanderSpeed * this.movementSpeedMultiplier;
    (this.body as Phaser.Physics.Arcade.Body).setVelocity(
      direction.x * adjustedSpeed,
      direction.y * adjustedSpeed,
    );
    this.setFlipX(direction.x < 0);
  }
}
