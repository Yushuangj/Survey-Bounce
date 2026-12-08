import Phaser from "phaser";
import type { RunResult } from "../types";

const FONT_FAMILY = '"Microsoft YaHei", "Segoe UI", sans-serif';

export class ResultScene extends Phaser.Scene {
  private result?: RunResult;

  constructor() {
    super("result");
  }

  init(data: RunResult): void {
    this.result = data;
  }

  create(): void {
    const result = this.result;
    if (!result) {
      throw new Error("ResultScene requires a run result");
    }

    this.setGameStatus(result.outcome);
    const victory = result.outcome === "victory";
    this.cameras.main.setBackgroundColor(victory ? "#ddd2b4" : "#31231f");

    const paper = this.add.graphics();
    paper.fillStyle(victory ? 0xeee3c6 : 0xe4d2bc, 0.98);
    paper.fillRoundedRect(314, 116, 652, 488, 16);
    paper.lineStyle(5, victory ? 0x2a7f7f : 0x9f4d3c, 0.9);
    paper.strokeRoundedRect(314, 116, 652, 488, 16);
    paper.lineStyle(1, 0x53605a, 0.35);
    for (let y = 178; y < 566; y += 54) {
      paper.lineBetween(352, y, 928, y);
    }

    this.add
      .text(640, 166, victory ? "勘测完成" : "记录中断", {
        fontFamily: FONT_FAMILY,
        fontSize: "56px",
        color: victory ? "#214d4b" : "#7f382e",
        fontStyle: "bold",
      })
      .setOrigin(0.5);
    this.add
      .text(
        640,
        238,
        victory
          ? "SURVEY COMPLETE · 样带 01 已清理"
          : "FIELD NOTE · 测绘员失去行动能力",
        {
          fontFamily: FONT_FAMILY,
          fontSize: "18px",
          color: "#4f5a53",
        },
      )
      .setOrigin(0.5);

    const stats = [
      `用时          ${this.formatTime(result.elapsedMs)}`,
      `承受伤害      ${result.damageTaken}`,
      `终极使用      ${result.ultimateUses}`,
      `清除敌人      ${result.defeatedEnemies} / ${result.totalEnemies}`,
    ];
    this.add.text(430, 304, stats.join("\n\n"), {
      fontFamily: FONT_FAMILY,
      fontSize: "22px",
      color: "#2f3b34",
      lineSpacing: 5,
    });

    this.add
      .text(640, 548, "按 R 重新开始", {
        fontFamily: FONT_FAMILY,
        fontSize: "22px",
        color: "#f7ecd1",
        backgroundColor: victory ? "#2a6865" : "#883f32",
        padding: { x: 22, y: 12 },
      })
      .setOrigin(0.5);

    this.input.keyboard?.once("keydown-R", () => {
      this.scene.start("level");
    });
  }

  private formatTime(elapsedMs: number): string {
    const totalSeconds = Math.floor(elapsedMs / 1000);
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
  }

  private setGameStatus(text: string): void {
    const status = document.querySelector<HTMLElement>("#game-status");
    if (status) {
      status.textContent = text;
    }
  }
}
