import Phaser from "phaser";
import { GAMEPLAY } from "../config/gameplay";

export class HudScene extends Phaser.Scene {
  constructor() {
    super("hud");
  }

  create(): void {
    this.add
      .text(GAMEPLAY.viewport.width - 36, 30, "勘测终端", {
        fontFamily: '"Microsoft YaHei", sans-serif',
        fontSize: "20px",
        color: "#f2e4bd",
        backgroundColor: "#27332dcc",
        padding: { x: 16, y: 10 },
      })
      .setOrigin(1, 0);
  }
}
