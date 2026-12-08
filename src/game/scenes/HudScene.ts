import Phaser from "phaser";
import { GAMEPLAY } from "../config/gameplay";
import type { TutorialCard } from "../systems/TutorialDirector";
import type { HudState } from "../ui/hud-state";

const FONT_FAMILY = '"Microsoft YaHei", "Segoe UI", sans-serif';

export class HudScene extends Phaser.Scene {
  private healthText!: Phaser.GameObjects.Text;
  private energyText!: Phaser.GameObjects.Text;
  private energyBar!: Phaser.GameObjects.Graphics;
  private cooldownText!: Phaser.GameObjects.Text;
  private ultimateText!: Phaser.GameObjects.Text;
  private enemyText!: Phaser.GameObjects.Text;
  private timerText!: Phaser.GameObjects.Text;
  private reticle!: Phaser.GameObjects.Graphics;
  private ultimateBorder!: Phaser.GameObjects.Graphics;
  private damageBorder!: Phaser.GameObjects.Graphics;
  private pausedPanel!: Phaser.GameObjects.Container;
  private readonly tutorialTexts: Phaser.GameObjects.Text[] = [];
  private levelScene!: Phaser.Scene;

  constructor() {
    super("hud");
  }

  create(): void {
    this.levelScene = this.scene.get("level");

    const topPanel = this.add.graphics();
    topPanel.fillStyle(0x1f2a2a, 0.9);
    topPanel.fillRoundedRect(28, 24, 330, 86, 10);
    topPanel.lineStyle(2, 0xd6c28b, 0.5);
    topPanel.strokeRoundedRect(28, 24, 330, 86, 10);

    this.add.text(48, 37, "生命 / FIELD VITALS", {
      fontFamily: FONT_FAMILY,
      fontSize: "13px",
      color: "#d6c28b",
      letterSpacing: 1.2,
    });
    this.healthText = this.add.text(48, 61, "", {
      fontFamily: FONT_FAMILY,
      fontSize: "30px",
      color: "#f4e5bc",
    });

    this.add.text(406, 36, "敌人", {
      fontFamily: FONT_FAMILY,
      fontSize: "13px",
      color: "#59635b",
    });
    this.enemyText = this.add.text(406, 57, "20", {
      fontFamily: FONT_FAMILY,
      fontSize: "28px",
      color: "#2f3b34",
      fontStyle: "bold",
    });
    this.timerText = this.add.text(708, 60, "00:00.0", {
      fontFamily: FONT_FAMILY,
      fontSize: "19px",
      color: "#4c5349",
    });

    this.add.text(GAMEPLAY.viewport.width / 2 - 190, 588, "能量 / ENERGY", {
      fontFamily: FONT_FAMILY,
      fontSize: "13px",
      color: "#4b554c",
    });
    this.energyText = this.add
      .text(GAMEPLAY.viewport.width / 2 + 190, 578, "0 / 50", {
        fontFamily: FONT_FAMILY,
        fontSize: "18px",
        color: "#38443d",
        fontStyle: "bold",
      })
      .setOrigin(1, 0);
    this.energyBar = this.add.graphics();

    this.cooldownText = this.add
      .text(GAMEPLAY.viewport.width - 34, 610, "", {
        fontFamily: FONT_FAMILY,
        fontSize: "17px",
        color: "#f2e4bd",
        align: "right",
        backgroundColor: "#26332dcc",
        padding: { x: 12, y: 9 },
      })
      .setOrigin(1, 1);

    this.ultimateText = this.add
      .text(GAMEPLAY.viewport.width - 34, 94, "", {
        fontFamily: FONT_FAMILY,
        fontSize: "20px",
        color: "#ffe093",
        align: "right",
        fontStyle: "bold",
      })
      .setOrigin(1, 0);

    this.add
      .text(
        32,
        708,
        "WASD 移动   ·   鼠标瞄准 / 左键投掷   ·   Shift 闪避   ·   F 瞬移旋转   ·   Space 终极   ·   Esc 暂停",
        {
          fontFamily: FONT_FAMILY,
          fontSize: "14px",
          color: "#424b43",
          backgroundColor: "#eee4c8b8",
          padding: { x: 10, y: 6 },
        },
      )
      .setOrigin(0, 1);

    this.reticle = this.add.graphics().setDepth(50);
    this.ultimateBorder = this.add.graphics().setDepth(5);
    this.damageBorder = this.add.graphics().setDepth(60).setAlpha(0);
    this.damageBorder.lineStyle(16, 0xc84b31, 0.75);
    this.damageBorder.strokeRect(8, 8, 1264, 704);

    this.createPausedPanel();
    this.bindLevelEvents();
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.unbindLevelEvents, this);
    this.levelScene.events.emit("hud-ready");
  }

  private bindLevelEvents(): void {
    this.levelScene.events.on("hud-update", this.renderState, this);
    this.levelScene.events.on("tutorial-state", this.renderTutorials, this);
    this.levelScene.events.on("player-damaged", this.flashDamage, this);
    this.levelScene.events.on("paused-state", this.setPaused, this);
  }

  private unbindLevelEvents(): void {
    this.levelScene.events.off("hud-update", this.renderState, this);
    this.levelScene.events.off("tutorial-state", this.renderTutorials, this);
    this.levelScene.events.off("player-damaged", this.flashDamage, this);
    this.levelScene.events.off("paused-state", this.setPaused, this);
  }

  private renderState(state: HudState): void {
    const hearts = Array.from(
      { length: state.maxHealth },
      (_, index) => (index < state.health ? "◆" : "◇"),
    ).join(" ");
    this.healthText.setText(hearts);
    this.healthText.setColor(state.health <= 1 ? "#d96a4f" : "#f4e5bc");

    const barX = GAMEPLAY.viewport.width / 2 - 190;
    const barWidth = 380;
    const ratio = state.energy / state.maxEnergy;
    this.energyBar.clear();
    this.energyBar.fillStyle(0x28352f, 0.2);
    this.energyBar.fillRoundedRect(barX, 614, barWidth, 13, 6);
    this.energyBar.fillStyle(
      state.energy >= state.maxEnergy ? 0xd49c2f : 0x2a7f7f,
      0.95,
    );
    this.energyBar.fillRoundedRect(
      barX,
      614,
      Math.max(0, barWidth * ratio),
      13,
      6,
    );
    this.energyBar.lineStyle(2, 0x38443d, 0.7);
    this.energyBar.strokeRoundedRect(barX, 614, barWidth, 13, 6);
    this.energyText.setText(`${state.energy} / ${state.maxEnergy}`);
    this.energyText.setColor(
      state.energy >= state.maxEnergy ? "#a36a10" : "#38443d",
    );

    this.cooldownText.setText(
      [
        `F  ${this.cooldownLabel(state.fCooldownMs)}`,
        `Shift  ${this.cooldownLabel(state.dashCooldownMs)}`,
      ].join("\n"),
    );
    this.enemyText.setText(String(state.enemiesRemaining).padStart(2, "0"));
    this.timerText.setText(this.formatTime(state.elapsedMs));
    this.ultimateText.setText(
      state.ultimateRemainingMs > 0
        ? `终极勘测 ${(state.ultimateRemainingMs / 1000).toFixed(1)}s`
        : state.energy >= state.maxEnergy
          ? "SPACE  终极就绪"
          : "",
    );

    this.ultimateBorder.clear();
    if (state.ultimateRemainingMs > 0) {
      this.ultimateBorder.lineStyle(7, 0xd8a739, 0.7);
      this.ultimateBorder.strokeRect(4, 4, 1272, 712);
    }

    this.drawReticle(state.boomerangReady);
    this.pausedPanel.setVisible(state.paused);
  }

  private renderTutorials(cards: readonly TutorialCard[]): void {
    for (const text of this.tutorialTexts) {
      text.destroy();
    }
    this.tutorialTexts.length = 0;

    const visibleCards = cards.slice(0, 3);
    visibleCards.forEach((card, index) => {
      const text = this.add
        .text(770, 130 + index * 112, `${card.title}\n${card.body}`, {
          fontFamily: FONT_FAMILY,
          fontSize: "15px",
          color: "#f5e8c7",
          backgroundColor: "#26312ce8",
          padding: { x: 16, y: 13 },
          wordWrap: { width: 430, useAdvancedWrap: true },
          lineSpacing: 5,
        })
        .setDepth(20);
      this.tutorialTexts.push(text);
    });

    if (cards.length > visibleCards.length) {
      const remaining = this.add
        .text(
          770,
          130 + visibleCards.length * 112,
          `另有 ${cards.length - visibleCards.length} 条操作提示`,
          {
            fontFamily: FONT_FAMILY,
            fontSize: "13px",
            color: "#5b5f51",
          },
        )
        .setDepth(20);
      this.tutorialTexts.push(remaining);
    }
  }

  private drawReticle(ready: boolean): void {
    const pointer = this.input.activePointer;
    this.reticle.clear();
    if (pointer.x < 0 || pointer.y < 0) {
      return;
    }

    const color = ready ? 0x1f4e79 : 0xc9862b;
    this.reticle.lineStyle(5, 0xf7edcf, 0.65);
    this.reticle.strokeCircle(pointer.x, pointer.y, 12);
    this.reticle.lineStyle(2, color, 1);
    this.reticle.strokeCircle(pointer.x, pointer.y, 10);
    if (ready) {
      this.reticle.lineBetween(pointer.x - 17, pointer.y, pointer.x + 17, pointer.y);
      this.reticle.lineBetween(pointer.x, pointer.y - 17, pointer.x, pointer.y + 17);
    } else {
      this.reticle.strokeRect(pointer.x - 5, pointer.y - 5, 10, 10);
    }
  }

  private flashDamage(): void {
    this.damageBorder.setAlpha(1);
    this.tweens.killTweensOf(this.damageBorder);
    this.tweens.add({
      targets: this.damageBorder,
      alpha: 0,
      duration: 240,
      ease: "Quad.Out",
    });
  }

  private setPaused(paused: boolean): void {
    this.pausedPanel.setVisible(paused);
  }

  private createPausedPanel(): void {
    const shade = this.add.rectangle(0, 0, 1280, 720, 0x17201d, 0.55);
    const panel = this.add.graphics();
    panel.fillStyle(0xeee3c5, 0.96);
    panel.fillRoundedRect(-210, -80, 420, 160, 12);
    panel.lineStyle(3, 0x2a7f7f, 0.85);
    panel.strokeRoundedRect(-210, -80, 420, 160, 12);
    const title = this.add
      .text(0, -35, "勘测暂停", {
        fontFamily: FONT_FAMILY,
        fontSize: "34px",
        color: "#26352e",
        fontStyle: "bold",
      })
      .setOrigin(0.5);
    const hint = this.add
      .text(0, 26, "按 Esc 继续", {
        fontFamily: FONT_FAMILY,
        fontSize: "18px",
        color: "#576158",
      })
      .setOrigin(0.5);
    this.pausedPanel = this.add
      .container(640, 360, [shade, panel, title, hint])
      .setDepth(80)
      .setVisible(false);
  }

  private cooldownLabel(remainingMs: number): string {
    return remainingMs > 0 ? `${(remainingMs / 1000).toFixed(1)}s` : "就绪";
  }

  private formatTime(elapsedMs: number): string {
    const totalTenths = Math.floor(elapsedMs / 100);
    const minutes = Math.floor(totalTenths / 600);
    const seconds = Math.floor((totalTenths % 600) / 10);
    const tenths = totalTenths % 10;
    return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}.${tenths}`;
  }
}
