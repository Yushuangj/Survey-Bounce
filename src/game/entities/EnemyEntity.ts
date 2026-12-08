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

    this.attackCooldown.update(deltaMs);
    const body = this.body as Phaser.Physics.Arcade.Body;

    if (this.windupRemainingMs > 0) {
      body.setVelocity(0, 0);
      this.windupRemainingMs = Math.max(0, this.windupRemainingMs - deltaMs);
      if (this.windupRemainingMs === 0) {
        onAttack(this);
        this.attackCooldown.start(this.attackIntervalMs);
        this.clearTint();
        this.setScale(1);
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

    this.setTint(0xf7eee0);
    this.scene.time.delayedCall(85, () => {
      if (this.active) {
        if (this.isWindingUp) {
          this.setTint(0xf1bd5b);
        } else {
          this.clearTint();
        }
      }
    });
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
    this.setTint(0xf1bd5b);
    this.setScale(1.14);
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
    (this.body as Phaser.Physics.Arcade.Body).setVelocity(
      direction.x * speed,
      direction.y * speed,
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

    (this.body as Phaser.Physics.Arcade.Body).setVelocity(
      direction.x * tuning.wanderSpeed,
      direction.y * tuning.wanderSpeed,
    );
    this.setFlipX(direction.x < 0);
  }
}
