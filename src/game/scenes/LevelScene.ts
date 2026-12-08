import Phaser from "phaser";
import { GAMEPLAY } from "../config/gameplay";

export class LevelScene extends Phaser.Scene {
  constructor() {
    super("level");
  }

  create(): void {
    this.cameras.main.setBounds(0, 0, GAMEPLAY.world.width, GAMEPLAY.world.height);
    this.add
      .tileSprite(
        GAMEPLAY.viewport.width / 2,
        GAMEPLAY.viewport.height / 2,
        GAMEPLAY.viewport.width,
        GAMEPLAY.viewport.height,
        "field-tile",
      )
      .setScrollFactor(0);
    this.add
      .text(64, 614, "调查区域 01 · 地质样带", {
        fontFamily: '"Microsoft YaHei", sans-serif',
        fontSize: "26px",
        color: "#4b493d",
      })
      .setScrollFactor(0);

    if (!this.scene.isActive("hud")) {
      this.scene.launch("hud");
    }
  }
}
