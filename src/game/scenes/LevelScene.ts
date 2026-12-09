import Phaser from "phaser";
import { GAMEPLAY } from "../config/gameplay";
import { BoomerangModel } from "../core/BoomerangModel";
import type { GameDebugApi } from "../debug";
import { BoomerangEntity } from "../entities/BoomerangEntity";
import { EnemyEntity } from "../entities/EnemyEntity";
import { PlayerEntity } from "../entities/PlayerEntity";
import { Projectile } from "../entities/Projectile";
import { resolveEntityTexture } from "../entities/asset-texture";
import { AudioController } from "../systems/AudioController";
import {
  countEnemies,
  EncounterDirector,
} from "../systems/EncounterDirector";
import { InputController } from "../systems/InputController";
import {
  TutorialDirector,
  type TutorialCard,
} from "../systems/TutorialDirector";
import type { EnemyKind, RunResult, Vec2 } from "../types";
import type { HudState } from "../ui/hud-state";

const normalise = (vector: Vec2, fallback: Vec2): Vec2 => {
  const length = Math.hypot(vector.x, vector.y);
  if (length === 0) {
    return fallback;
  }

  return { x: vector.x / length, y: vector.y / length };
};

export class LevelScene extends Phaser.Scene {
  private player!: PlayerEntity;
  private boomerangModel!: BoomerangModel;
  private boomerang!: BoomerangEntity;
  private inputController!: InputController;
  private encounterDirector!: EncounterDirector;
  private tutorialDirector!: TutorialDirector;
  private audio!: AudioController;
  private aimDirection: Vec2 = { x: 1, y: 0 };
  private aimGuide!: Phaser.GameObjects.Graphics;
  private spinRing!: Phaser.GameObjects.Graphics;
  private spinRemainingMs = 0;
  private enemies!: Phaser.Physics.Arcade.Group;
  private projectiles!: Phaser.Physics.Arcade.Group;
  private enemySequence = 0;
  private readonly spinDamagedEnemyIds = new Set<number>();
  private readonly enemyById = new Map<number, EnemyEntity>();
  private readonly zoneEnemyIds = new Map<string, Set<number>>();
  private defeatedEnemies = 0;
  private elapsedMs = 0;
  private damageTaken = 0;
  private ultimateUses = 0;
  private movementTutorialDistance = 0;
  private aimTutorialThrowIssued = false;
  private ultimateWasActive = false;
  private zoneOneThrowSeen = false;
  private paused = false;
  private levelEnded = false;
  private usingDebugScenario = false;

  constructor() {
    super("level");
  }

  init(): void {
    this.aimDirection = { x: 1, y: 0 };
    this.spinRemainingMs = 0;
    this.enemySequence = 0;
    this.spinDamagedEnemyIds.clear();
    this.enemyById.clear();
    this.zoneEnemyIds.clear();
    this.defeatedEnemies = 0;
    this.elapsedMs = 0;
    this.damageTaken = 0;
    this.ultimateUses = 0;
    this.movementTutorialDistance = 0;
    this.aimTutorialThrowIssued = false;
    this.ultimateWasActive = false;
    this.zoneOneThrowSeen = false;
    this.paused = false;
    this.levelEnded = false;
    this.usingDebugScenario = false;
  }

  create(): void {
    this.setGameStatus("playing");
    this.physics.world.setBounds(
      0,
      0,
      GAMEPLAY.world.width,
      GAMEPLAY.world.height,
    );
    this.cameras.main.setBounds(
      0,
      0,
      GAMEPLAY.world.width,
      GAMEPLAY.world.height,
    );

    this.drawField();
    this.player = new PlayerEntity(this, 300, GAMEPLAY.world.height / 2);
    this.boomerangModel = new BoomerangModel();
    this.boomerangModel.reset({ x: this.player.x, y: this.player.y });
    this.boomerang = new BoomerangEntity(this, this.boomerangModel);
    this.enemies = this.physics.add.group();
    this.projectiles = this.physics.add.group();
    this.inputController = new InputController(this);
    this.audio = new AudioController();
    this.encounterDirector = new EncounterDirector();
    this.tutorialDirector = new TutorialDirector((cards) => {
      this.events.emit("tutorial-state", cards);
    });

    this.registerCombatOverlaps();
    this.cameras.main.startFollow(this.player, true, 0.12, 0.12);
    this.cameras.main.setDeadzone(120, 70);
    this.aimGuide = this.add.graphics().setDepth(22);
    this.spinRing = this.add.graphics().setDepth(24);

    this.events.on("hud-ready", this.emitUiState, this);
    window.addEventListener("blur", this.handleWindowBlur);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.handleShutdown, this);

    this.installDebugApi();
    this.tutorialDirector.request("move");
    this.updateEncounters();

    if (!this.scene.isActive("hud")) {
      this.scene.launch("hud");
    }
  }

  update(_time: number, delta: number): void {
    if (this.levelEnded) {
      return;
    }

    if (this.inputController.isPausePressed()) {
      this.setPaused(!this.paused);
    }

    if (this.paused) {
      this.inputController.clearPendingActions();
      this.emitHudState();
      return;
    }

    const deltaMs = Math.min(50, Math.max(0, delta));
    const now = this.time.now;
    const movement = this.inputController.movementVector();
    const requests = {
      throw: this.inputController.consumeThrow(),
      spin: this.inputController.consumeSpin(),
      ultimate: this.inputController.consumeUltimate(),
      dash: this.inputController.consumeDash(),
    };
    const rawAimPoint = this.inputController.aimPoint(this.cameras.main);
    this.aimDirection = normalise(
      {
        x: rawAimPoint.x - this.player.x,
        y: rawAimPoint.y - this.player.y,
      },
      this.aimDirection,
    );

    this.elapsedMs += deltaMs;
    const ultimateAtFrameStart = this.player.abilities.isUltimateActive;
    this.player.step(deltaMs, movement);
    this.updateMovementTutorial(movement, deltaMs);
    this.updateEncounterTutorials();

    if (ultimateAtFrameStart && !this.player.abilities.isUltimateActive) {
      this.audio.play("ultimateEnd");
      this.events.emit("ultimate-ended");
    }
    this.ultimateWasActive = this.player.abilities.isUltimateActive;
    this.boomerangModel.setSpeedMultiplier(
      this.player.abilities.isUltimateActive
        ? GAMEPLAY.ultimate.boomerangSpeedMultiplier
        : 1,
    );

    if (requests.ultimate && this.player.abilities.activateUltimate()) {
      this.ultimateUses += 1;
      this.ultimateWasActive = true;
      this.audio.play("ultimateStart");
      this.tutorialDirector.complete("ultimate");
      this.events.emit("ultimate-started");
    }

    if (requests.dash && this.player.startDash(movement, this.aimDirection)) {
      this.audio.play("dash");
      this.tutorialDirector.complete("dash");
      this.events.emit("player-dashed");
    }

    const spinTarget = { ...this.boomerangModel.position };
    if (
      this.spinRemainingMs <= 0 &&
      requests.spin &&
      this.boomerangModel.isMoving &&
      this.player.abilities.canUseF() &&
      this.boomerangModel.activateSpin()
    ) {
      this.player.teleportTo(spinTarget);
      this.player.abilities.consumeF();
      this.player.beginSpin();
      this.spinRemainingMs = GAMEPLAY.spin.durationMs;
      this.spinDamagedEnemyIds.clear();
      this.audio.play("spin");
      this.tutorialDirector.complete("spin");
      this.events.emit("spin-started");
    }

    const phaseBeforeUpdate = this.boomerangModel.phase;
    if (
      this.spinRemainingMs <= 0 &&
      requests.throw &&
      this.boomerangModel.throwAt(
        { x: this.player.x, y: this.player.y },
        this.aimDirection,
        now,
      )
    ) {
      this.aimTutorialThrowIssued = true;
      this.audio.play("throw");
      this.handleBoomerangThrown();
      this.events.emit("boomerang-thrown");
    }

    if (this.spinRemainingMs > 0) {
      this.applySpinDamage();
      this.spinRemainingMs = Math.max(0, this.spinRemainingMs - deltaMs);
      if (this.spinRemainingMs === 0) {
        this.boomerangModel.finishSpin();
        this.player.endSpin();
        this.events.emit("spin-ended");
      }
    } else {
      this.boomerangModel.update(deltaMs, {
        x: this.player.x,
        y: this.player.y,
      });
    }

    if (
      (phaseBeforeUpdate === "outbound" ||
        phaseBeforeUpdate === "returning") &&
      this.boomerangModel.phase === "ready"
    ) {
      this.audio.play("catch");
      if (this.aimTutorialThrowIssued) {
        this.tutorialDirector.complete("aim");
      }
      this.events.emit("boomerang-caught");
    }

    this.updateEncounters();
    this.updateEnemies(deltaMs);
    this.updateProjectiles(deltaMs);
    this.boomerang.sync(
      deltaMs,
      { x: this.player.x, y: this.player.y },
      this.aimDirection,
    );
    this.drawCombatGuides();
    this.emitHudState();
  }

  damagePlayer(amount: number, _sourceX: number, _sourceY: number): boolean {
    if (this.levelEnded) {
      return false;
    }

    const accepted = this.player.tryDamage(amount, this.time.now);
    if (!accepted) {
      return false;
    }

    this.damageTaken += 1;
    this.audio.play("playerDamage");
    this.events.emit("player-damaged", this.player.health.current);

    if (!this.matchesReducedMotion()) {
      this.cameras.main.shake(90, 0.0025);
    }

    if (this.player.health.current <= 0) {
      this.finishLevel(false);
    }
    return true;
  }

  isPlayerInvulnerable(): boolean {
    return this.player.isInvulnerable(this.time.now);
  }

  onEnergyChanged(value: number): void {
    if (value >= GAMEPLAY.ultimate.maxEnergy) {
      this.tutorialDirector.request("ultimate");
    }
    this.events.emit("energy-changed", value);
  }

  private updateMovementTutorial(movement: Vec2, deltaMs: number): void {
    this.movementTutorialDistance +=
      Math.hypot(movement.x, movement.y) *
      (GAMEPLAY.player.moveSpeed * deltaMs) /
      1000;

    if (this.movementTutorialDistance >= 24) {
      this.tutorialDirector.request("aim");
    }
    if (this.movementTutorialDistance >= 120) {
      this.tutorialDirector.complete("move");
    }
  }

  private updateEncounterTutorials(): void {
    if (this.encounterDirector.isZoneSpawned("zone-3")) {
      this.tutorialDirector.request("ranged");
    }
  }

  private updateEncounters(): void {
    if (this.usingDebugScenario) {
      return;
    }

    for (const request of this.encounterDirector.update(this.player.x)) {
      this.spawnEnemy(
        request.kind,
        request.x,
        request.y,
        request.zoneId,
      );
    }
  }

  private spawnEnemy(
    kind: EnemyKind,
    x: number,
    y: number,
    zoneId: string,
  ): EnemyEntity {
    const enemy = new EnemyEntity(this, ++this.enemySequence, kind, x, y);
    this.enemies.add(enemy);
    this.enemyById.set(enemy.id, enemy);
    const zoneEnemies = this.zoneEnemyIds.get(zoneId) ?? new Set<number>();
    zoneEnemies.add(enemy.id);
    this.zoneEnemyIds.set(zoneId, zoneEnemies);
    return enemy;
  }

  private handleBoomerangThrown(): void {
    if (
      this.encounterDirector.isZoneSpawned("zone-1") &&
      !this.zoneOneThrowSeen
    ) {
      this.zoneOneThrowSeen = true;
      this.tutorialDirector.request("spin");
    }
  }

  private registerCombatOverlaps(): void {
    this.physics.add.overlap(
      this.boomerang,
      this.enemies,
      (_boomerang, enemyObject) => {
        this.handleBoomerangEnemy(enemyObject as EnemyEntity);
      },
    );

    this.physics.add.overlap(
      this.player,
      this.enemies,
      (_player, enemyObject) => {
        const enemy = enemyObject as EnemyEntity;
        if (enemy.isAlive) {
          this.damagePlayer(GAMEPLAY.meleeEnemy.damage, enemy.x, enemy.y);
        }
      },
    );

    this.physics.add.overlap(
      this.player,
      this.projectiles,
      (_player, projectileObject) => {
        const projectile = projectileObject as Projectile;
        if (!projectile.active) {
          return;
        }
        projectile.expire();
        this.damagePlayer(
          GAMEPLAY.rangedEnemy.damage,
          projectile.x,
          projectile.y,
        );
      },
    );
  }

  private updateEnemies(deltaMs: number): void {
    for (const child of this.enemies.getChildren()) {
      const enemy = child as EnemyEntity;
      if (!enemy.isAlive) {
        continue;
      }

      enemy.updateAi(
        deltaMs,
        { x: this.player.x, y: this.player.y },
        (attacker) => this.performEnemyAttack(attacker),
      );
      if (enemy.consumeWindupStarted()) {
        this.audio.play("enemyWindup");
      }
    }
  }

  private updateProjectiles(deltaMs: number): void {
    for (const child of this.projectiles.getChildren()) {
      const projectile = child as Projectile;
      if (projectile.active) {
        projectile.updateFlight(deltaMs);
      }
    }
  }

  private handleBoomerangEnemy(enemy: EnemyEntity): void {
    if (
      !enemy.isAlive ||
      !this.boomerangModel.canDamage(enemy.id, this.time.now)
    ) {
      return;
    }

    this.boomerangModel.markDamaged(enemy.id, this.time.now);
    this.audio.play("hit");
    this.damageEnemy(enemy, GAMEPLAY.boomerang.damage);
  }

  private applySpinDamage(): void {
    for (const child of this.enemies.getChildren()) {
      const enemy = child as EnemyEntity;
      if (
        !enemy.isAlive ||
        this.spinDamagedEnemyIds.has(enemy.id) ||
        Phaser.Math.Distance.Between(
          this.player.x,
          this.player.y,
          enemy.x,
          enemy.y,
        ) >
          GAMEPLAY.spin.radius + 18
      ) {
        continue;
      }

      this.spinDamagedEnemyIds.add(enemy.id);
      this.damageEnemy(enemy, GAMEPLAY.spin.damage);
    }
  }

  private damageEnemy(enemy: EnemyEntity, amount: number): void {
    const actualDamage = enemy.takeDamage(amount);
    if (actualDamage <= 0) {
      return;
    }

    this.spawnEnemyHitEffect(enemy, actualDamage);
    this.player.abilities.addActualDamage(actualDamage);
    this.onEnergyChanged(this.player.abilities.energy.value);
    const defeated = !enemy.isAlive;
    this.events.emit("enemy-damaged", {
      id: enemy.id,
      damage: actualDamage,
      defeated,
    });

    if (!defeated) {
      return;
    }

    this.defeatedEnemies += 1;
    this.audio.play("enemyDeath");
    if (enemy.kind === "practice") {
      this.tutorialDirector.request("dash");
    }
    this.handleZoneClear(enemy.id);

    if (
      !this.usingDebugScenario &&
      this.encounterDirector.allZonesSpawned &&
      this.defeatedEnemies >= countEnemies().total
    ) {
      this.finishLevel(true);
    }
  }

  private spawnEnemyHitEffect(enemy: EnemyEntity, damage: number): void {
    const texture = resolveEntityTexture(this, "hit-spark", "hit-spark");
    const spark = this.add
      .sprite(enemy.x, enemy.y, texture.key, texture.frame)
      .setName("enemy-hit-spark")
      .setDepth(42)
      .setScale(0.55)
      .setAlpha(0.95);
    this.tweens.add({
      targets: spark,
      scale: 1.4,
      alpha: 0,
      rotation: 0.6,
      duration: 220,
      ease: "Cubic.Out",
      onComplete: () => spark.destroy(),
    });

    const damageNumber = this.add
      .text(enemy.x, enemy.y - 28, `-${damage}`, {
        fontFamily: "monospace",
        fontSize: "20px",
        fontStyle: "bold",
        color: "#c84b31",
        stroke: "#f7eee0",
        strokeThickness: 4,
      })
      .setName("enemy-hit-damage-number")
      .setOrigin(0.5)
      .setDepth(43);
    this.tweens.add({
      targets: damageNumber,
      y: enemy.y - 54,
      alpha: 0,
      duration: 360,
      ease: "Cubic.Out",
      onComplete: () => damageNumber.destroy(),
    });
  }

  private handleZoneClear(enemyId: number): void {
    for (const [zoneId, ids] of this.zoneEnemyIds) {
      if (!ids.has(enemyId)) {
        continue;
      }

      const cleared = [...ids].every((id) => {
        const enemy = this.enemyById.get(id);
        return !enemy || !enemy.isAlive;
      });
      if (!cleared) {
        return;
      }

      if (zoneId === "zone-1") {
        this.tutorialDirector.complete("spin");
      } else if (zoneId === "zone-3") {
        this.tutorialDirector.complete("ranged");
      }
      this.events.emit("encounter-cleared", zoneId);
      return;
    }
  }

  private performEnemyAttack(enemy: EnemyEntity): void {
    if (!enemy.isAlive) {
      return;
    }

    this.spawnEnemyAttackEffect(enemy);

    if (enemy.kind === "melee") {
      const distance = Phaser.Math.Distance.Between(
        enemy.x,
        enemy.y,
        this.player.x,
        this.player.y,
      );
      if (distance <= GAMEPLAY.meleeEnemy.attackRange + 6) {
        this.damagePlayer(GAMEPLAY.meleeEnemy.damage, enemy.x, enemy.y);
      }
      return;
    }

    if (enemy.kind !== "ranged") {
      return;
    }

    const projectile = new Projectile(
      this,
      enemy.x,
      enemy.y,
      { x: this.player.x, y: this.player.y },
    );
    this.projectiles.add(projectile);
    // A Physics Group reinitializes member bodies, so apply launch after membership.
    projectile.launch();
    this.audio.play("enemyShot");
  }

  private spawnEnemyAttackEffect(enemy: EnemyEntity): void {
    const angle = Phaser.Math.Angle.Between(
      enemy.x,
      enemy.y,
      this.player.x,
      this.player.y,
    );
    const effect = this.add
      .graphics()
      .setPosition(enemy.x, enemy.y)
      .setDepth(41)
      .setName(
        enemy.kind === "ranged"
          ? "enemy-attack-ranged"
          : "enemy-attack-melee",
      );

    if (enemy.kind === "ranged") {
      const muzzleX = Math.cos(angle) * 24;
      const muzzleY = Math.sin(angle) * 24;
      effect.lineStyle(4, 0xffe39a, 0.95);
      effect.lineBetween(
        Math.cos(angle) * 8,
        Math.sin(angle) * 8,
        muzzleX,
        muzzleY,
      );
      effect.fillStyle(0xfff1b8, 0.95);
      effect.fillCircle(muzzleX, muzzleY, 9);
      effect.lineStyle(2, 0xe56b3f, 0.8);
      effect.strokeCircle(0, 0, 19);
    } else {
      effect.lineStyle(7, 0xffd36b, 0.9);
      effect.beginPath();
      effect.arc(0, 0, 35, angle - 0.78, angle + 0.78, false);
      effect.strokePath();
      effect.lineStyle(2, 0xfff4c6, 0.95);
      effect.beginPath();
      effect.arc(0, 0, 41, angle - 0.5, angle + 0.5, false);
      effect.strokePath();
    }

    this.tweens.add({
      targets: effect,
      alpha: 0,
      scaleX: 1.35,
      scaleY: 1.35,
      duration: GAMEPLAY.enemyFeedback.attackMotionDurationMs,
      ease: "Cubic.Out",
      onComplete: () => effect.destroy(),
    });
  }

  private drawField(): void {
    this.add
      .tileSprite(
        GAMEPLAY.world.width / 2,
        GAMEPLAY.world.height / 2,
        GAMEPLAY.world.width,
        GAMEPLAY.world.height,
        "field-tile",
      )
      .setDepth(-10);

    const markings = this.add.graphics().setDepth(-5);
    markings.lineStyle(3, 0x76694f, 0.2);
    for (let x = 160; x < GAMEPLAY.world.width; x += 420) {
      markings.strokeCircle(x, 180 + ((x / 420) % 3) * 220, 44);
      markings.lineBetween(x - 20, 70, x + 52, 96);
    }
    markings.lineStyle(2, 0x4d594d, 0.22);
    markings.lineBetween(0, 70, GAMEPLAY.world.width, 70);
    markings.lineBetween(
      0,
      GAMEPLAY.world.height - 70,
      GAMEPLAY.world.width,
      GAMEPLAY.world.height - 70,
    );

    for (const centerX of [500, 1000, 1550, 2150, 2750, 3300, 3950]) {
      this.add
        .text(centerX - 52, 175, `样点 ${String(centerX).padStart(4, "0")}`, {
          fontFamily: '"Microsoft YaHei", sans-serif',
          fontSize: "14px",
          color: "#696652",
          backgroundColor: "#e6dcc2b8",
          padding: { x: 7, y: 4 },
        })
        .setDepth(-4);
    }
  }

  private drawCombatGuides(): void {
    this.aimGuide.clear();
    this.spinRing.clear();

    if (
      this.boomerangModel.phase === "ready" &&
      this.spinRemainingMs <= 0
    ) {
      const guideLength = 120;
      this.aimGuide.lineStyle(2, 0x315c4e, 0.38);
      this.aimGuide.lineBetween(
        this.player.x,
        this.player.y,
        this.player.x + this.aimDirection.x * guideLength,
        this.player.y + this.aimDirection.y * guideLength,
      );
      this.aimGuide.fillStyle(0xf0d47a, 0.9);
      this.aimGuide.fillCircle(
        this.player.x + this.aimDirection.x * guideLength,
        this.player.y + this.aimDirection.y * guideLength,
        5,
      );
    }

    if (this.spinRemainingMs > 0) {
      const progress = this.spinRemainingMs / GAMEPLAY.spin.durationMs;
      this.spinRing.fillStyle(0xf3cf6c, 0.09 + (1 - progress) * 0.08);
      this.spinRing.fillCircle(
        this.player.x,
        this.player.y,
        GAMEPLAY.spin.radius,
      );
      this.spinRing.lineStyle(4, 0xf0c553, 0.86);
      this.spinRing.strokeCircle(
        this.player.x,
        this.player.y,
        GAMEPLAY.spin.radius,
      );
    }
  }

  private emitUiState(): void {
    this.events.emit("tutorial-state", this.tutorialDirector.cards);
    this.events.emit("paused-state", this.paused);
    this.emitHudState();
  }

  private emitHudState(): void {
    if (!this.player) {
      return;
    }

    const state: HudState = {
      health: this.player.health.current,
      maxHealth: this.player.health.maximum,
      energy: this.player.abilities.energy.value,
      maxEnergy: this.player.abilities.energy.maximum,
      fCooldownMs: this.player.abilities.fCooldown.remainingMs,
      dashCooldownMs: this.player.abilities.dashCooldown.remainingMs,
      ultimateRemainingMs: this.player.abilities.ultimateRemainingMs,
      enemiesRemaining: this.usingDebugScenario
        ? Math.max(0, 1 - this.defeatedEnemies)
        : Math.max(0, countEnemies().total - this.defeatedEnemies),
      elapsedMs: this.elapsedMs,
      boomerangReady: this.boomerangModel.phase === "ready",
      paused: this.paused,
    };
    this.events.emit("hud-update", state);
  }

  private setPaused(paused: boolean): void {
    if (this.levelEnded || this.paused === paused) {
      return;
    }

    this.paused = paused;
    this.inputController.clearPendingActions();
    if (paused) {
      this.physics.world.pause();
      this.tweens.pauseAll();
    } else {
      this.physics.world.resume();
      this.tweens.resumeAll();
    }
    this.events.emit("paused-state", paused);
    this.emitHudState();
  }

  private finishLevel(victory: boolean): void {
    if (this.levelEnded) {
      return;
    }

    this.levelEnded = true;
    this.physics.world.pause();
    this.tutorialDirector.complete("ultimate");
    this.audio.play(victory ? "victory" : "defeat");
    this.setGameStatus(victory ? "victory" : "defeat");

    const result: RunResult = {
      outcome: victory ? "victory" : "defeat",
      elapsedMs: this.elapsedMs,
      damageTaken: this.damageTaken,
      ultimateUses: this.ultimateUses,
      defeatedEnemies: this.defeatedEnemies,
      totalEnemies: countEnemies().total,
    };
    this.scene.stop("hud");
    this.scene.start("result", result);
  }

  private prepareSpinScenario(): void {
    this.usingDebugScenario = true;
    this.clearEnemiesAndProjectiles();
    this.tutorialDirector.completeAll();
    this.spinDamagedEnemyIds.clear();
    this.spinRemainingMs = 0;
    this.player.endSpin();
    this.player.health.reset();
    this.player.abilities.reset();
    this.player.setPosition(300, GAMEPLAY.world.height / 2);
    (this.player.body as Phaser.Physics.Arcade.Body).reset(
      this.player.x,
      this.player.y,
    );
    this.boomerangModel.reset({ x: this.player.x, y: this.player.y });
    this.spawnEnemy(
      "practice",
      this.player.x + 72,
      this.player.y,
      "scenario",
    );
    this.boomerangModel.throwAt(
      { x: this.player.x, y: this.player.y },
      { x: 0, y: -1 },
      this.time.now,
    );
    this.boomerangModel.update(100, {
      x: this.player.x,
      y: this.player.y,
    });
  }

  private prepareThrowScenario(): void {
    this.usingDebugScenario = true;
    this.clearEnemiesAndProjectiles();
    this.tutorialDirector.completeAll();
    this.spinRemainingMs = 0;
    this.player.endSpin();
    this.player.health.reset();
    this.player.abilities.reset();
    this.player.setPosition(300, GAMEPLAY.world.height / 2);
    (this.player.body as Phaser.Physics.Arcade.Body).reset(
      this.player.x,
      this.player.y,
    );
    this.boomerangModel.reset({ x: this.player.x, y: this.player.y });
    this.spawnEnemy(
      "practice",
      this.player.x + 180,
      this.player.y,
      "scenario",
    );
  }

  private prepareRangedScenario(): void {
    this.usingDebugScenario = true;
    this.clearEnemiesAndProjectiles();
    this.tutorialDirector.completeAll();
    this.spinRemainingMs = 0;
    this.player.endSpin();
    this.player.health.reset();
    this.player.abilities.reset();
    this.player.setPosition(300, GAMEPLAY.world.height / 2);
    (this.player.body as Phaser.Physics.Arcade.Body).reset(
      this.player.x,
      this.player.y,
    );
    this.boomerangModel.reset({ x: this.player.x, y: this.player.y });
    const enemy = this.spawnEnemy(
      "ranged",
      this.player.x + 180,
      this.player.y,
      "scenario",
    );
    this.performEnemyAttack(enemy);
    enemy.setActive(false);
    enemy.setVisible(false);
    (enemy.body as Phaser.Physics.Arcade.Body).enable = false;
  }

  private prepareEnemyHitSlowScenario(): void {
    this.usingDebugScenario = true;
    this.clearEnemiesAndProjectiles();
    this.tutorialDirector.completeAll();
    this.spinRemainingMs = 0;
    this.player.endSpin();
    this.player.health.reset();
    this.player.abilities.reset();
    this.player.setPosition(300, GAMEPLAY.world.height / 2);
    (this.player.body as Phaser.Physics.Arcade.Body).reset(
      this.player.x,
      this.player.y,
    );
    this.boomerangModel.reset({ x: this.player.x, y: this.player.y });
    const enemy = this.spawnEnemy(
      "melee",
      this.player.x + 220,
      this.player.y,
      "scenario",
    );
    this.damageEnemy(enemy, 1);
  }

  private prepareEnemyAttackScenario(kind: "melee" | "ranged"): void {
    this.usingDebugScenario = true;
    this.clearEnemiesAndProjectiles();
    this.tutorialDirector.completeAll();
    this.spinRemainingMs = 0;
    this.player.endSpin();
    this.player.health.reset();
    this.player.abilities.reset();
    this.player.setPosition(300, GAMEPLAY.world.height / 2);
    (this.player.body as Phaser.Physics.Arcade.Body).reset(
      this.player.x,
      this.player.y,
    );
    this.boomerangModel.reset({ x: this.player.x, y: this.player.y });

    const tuning =
      kind === "melee" ? GAMEPLAY.meleeEnemy : GAMEPLAY.rangedEnemy;
    const enemy = this.spawnEnemy(
      kind,
      this.player.x + (kind === "melee" ? 42 : 180),
      this.player.y,
      "scenario",
    );
    const playerPosition = { x: this.player.x, y: this.player.y };
    const onAttack = (attacker: EnemyEntity): void => {
      this.performEnemyAttack(attacker);
    };
    enemy.updateAi(16, playerPosition, onAttack);
    enemy.updateAi(tuning.windupMs, playerPosition, onAttack);
  }

  private completeLevelForTest(): void {
    this.usingDebugScenario = false;
    for (const request of this.encounterDirector.forceSpawnRemaining()) {
      this.spawnEnemy(
        request.kind,
        request.x,
        request.y,
        request.zoneId,
      );
    }

    for (const child of [...this.enemies.getChildren()]) {
      const enemy = child as EnemyEntity;
      if (enemy.isAlive) {
        this.damageEnemy(enemy, 999);
      }
    }
  }

  private defeatForTest(): void {
    if (this.levelEnded) {
      return;
    }
    this.player.health.reset();
    this.player.health.tryDamage(GAMEPLAY.player.maxHealth, this.time.now);
    this.damageTaken = GAMEPLAY.player.maxHealth;
    this.finishLevel(false);
  }

  private clearEnemiesAndProjectiles(): void {
    for (const child of this.enemies.getChildren()) {
      child.destroy();
    }
    for (const child of this.projectiles.getChildren()) {
      child.destroy();
    }
    this.enemies.clear(false, false);
    this.projectiles.clear(false, false);
    this.enemyById.clear();
    this.zoneEnemyIds.clear();
  }

  private installDebugApi(): void {
    const testMode =
      import.meta.env.DEV || new URLSearchParams(location.search).has("test");
    if (!testMode) {
      return;
    }

    const api: GameDebugApi = {
      snapshot: () => {
        const activeProjectile = this.projectiles
          .getChildren()
          .find((child) => child.active) as Projectile | undefined;
        const firstEnemy = this.enemies
          .getChildren()
          .find((child) => (child as EnemyEntity).isAlive) as
          | EnemyEntity
          | undefined;
        const firstEnemyBody = firstEnemy?.body as
          | Phaser.Physics.Arcade.Body
          | null
          | undefined;
        const firstEnemyTintMode =
          firstEnemy?.tintMode === Phaser.TintModes.FILL
            ? "fill"
            : firstEnemy?.tintMode === Phaser.TintModes.MULTIPLY
              ? "multiply"
              : "other";
        return {
          assetMode:
            this.textures.exists("game-assets") &&
            this.textures.get("game-assets").has("player") &&
            this.textures.get("game-assets").has("boomerang")
              ? "atlas"
              : "fallback",
          playerX: this.player.x,
          playerY: this.player.y,
          boomerangX: this.boomerang.x,
          boomerangY: this.boomerang.y,
          boomerangPhase: this.boomerangModel.phase,
          health: this.player.health.current,
          maxHealth: this.player.health.maximum,
          energy: this.player.abilities.energy.value,
          maxEnergy: this.player.abilities.energy.maximum,
          fCooldownMs: this.player.abilities.fCooldown.remainingMs,
          dashCooldownMs: this.player.abilities.dashCooldown.remainingMs,
          spinRemainingMs: this.spinRemainingMs,
          ultimateRemainingMs: this.player.abilities.ultimateRemainingMs,
          enemyCount: this.enemies
            .getChildren()
            .filter((child) => (child as EnemyEntity).isAlive).length,
          enemyHp: firstEnemy?.health ?? 0,
          firstEnemySpeed: firstEnemyBody
            ? Math.hypot(
                firstEnemyBody.velocity.x,
                firstEnemyBody.velocity.y,
              )
            : 0,
          firstEnemySlowRemainingMs: firstEnemy?.slowRemainingMs ?? 0,
          firstEnemyFlashRemainingMs: firstEnemy?.flashRemainingMs ?? 0,
          firstEnemyAttackMotionRemainingMs: firstEnemy?.attackMotion ?? 0,
          firstEnemyAlpha: firstEnemy?.alpha ?? 1,
          firstEnemyScaleX: firstEnemy?.scaleX ?? 1,
          firstEnemyTintMode,
          hitEffectCount: this.children.list.filter((child) =>
            child.name.startsWith("enemy-hit-"),
          ).length,
          enemyAttackEffectCount: this.children.list.filter((child) =>
            child.name.startsWith("enemy-attack-"),
          ).length,
          projectileCount: this.projectiles
            .getChildren()
            .filter((child) => child.active).length,
          projectileX: activeProjectile?.x ?? 0,
          projectileY: activeProjectile?.y ?? 0,
          projectileVelocityX:
            activeProjectile?.body?.velocity.x ?? 0,
          projectileVelocityY:
            activeProjectile?.body?.velocity.y ?? 0,
          paused: this.paused,
        };
      },
      startScenario: (name) => {
        if (name === "spin-hit") {
          this.prepareSpinScenario();
        } else if (name === "throw-hit") {
          this.prepareThrowScenario();
        } else if (name === "ranged-shot") {
          this.prepareRangedScenario();
        } else if (name === "enemy-hit-slow") {
          this.prepareEnemyHitSlowScenario();
        } else if (name === "melee-attack") {
          this.prepareEnemyAttackScenario("melee");
        } else if (name === "ranged-attack") {
          this.prepareEnemyAttackScenario("ranged");
        }
      },
      completeLevelForTest: () => {
        this.completeLevelForTest();
      },
      defeatForTest: () => {
        this.defeatForTest();
      },
    };

    window.__GAME_DEBUG__ = api;
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      if (window.__GAME_DEBUG__ === api) {
        delete window.__GAME_DEBUG__;
      }
    });
  }

  private readonly handleWindowBlur = (): void => {
    if (!this.levelEnded) {
      this.setPaused(true);
    }
  };

  private handleShutdown(): void {
    window.removeEventListener("blur", this.handleWindowBlur);
    this.events.off("hud-ready", this.emitUiState, this);
    this.audio.destroy();
  }

  private matchesReducedMotion(): boolean {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  private setGameStatus(text: string): void {
    const status = document.querySelector<HTMLElement>("#game-status");
    if (status) {
      status.textContent = text;
    }
  }
}
