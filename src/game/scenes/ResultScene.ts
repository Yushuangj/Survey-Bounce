import Phaser from "phaser";

export class ResultScene extends Phaser.Scene {
  constructor() {
    super("result");
  }

  create(): void {
    this.add.text(640, 360, "调查记录", {
      fontFamily: '"Microsoft YaHei", sans-serif',
      fontSize: "48px",
      color: "#f2e4bd",
    });
  }
}
