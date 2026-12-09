import Phaser from "phaser";

type TexturePainter = (graphics: Phaser.GameObjects.Graphics) => void;

export class PreloadScene extends Phaser.Scene {
  constructor() {
    super("preload");
  }

  preload(): void {
    this.load.atlas(
      "game-assets",
      "assets/game-atlas.png",
      "assets/game-atlas.json",
    );
  }

  create(): void {
    this.createFallbackTextures();
    this.scene.start("level");
  }

  private createFallbackTextures(): void {
    this.makeTexture("field-tile", 160, 160, (graphics) => {
      graphics.fillStyle(0xded2af, 1);
      graphics.fillRect(0, 0, 160, 160);
      graphics.lineStyle(1, 0x9e8e68, 0.22);
      for (let offset = -160; offset <= 160; offset += 32) {
        graphics.beginPath();
        graphics.moveTo(offset, 0);
        graphics.lineTo(offset + 160, 160);
        graphics.strokePath();
      }
      graphics.lineStyle(1, 0x7c745e, 0.16);
      graphics.strokeCircle(34, 118, 28);
      graphics.strokeCircle(132, 48, 42);
      graphics.lineBetween(8, 28, 78, 8);
      graphics.lineBetween(96, 146, 152, 126);
    });

    this.makeTexture("player", 48, 48, (graphics) => {
      graphics.fillStyle(0x1e2722, 0.22);
      graphics.fillCircle(25, 27, 19);
      graphics.fillStyle(0xf1dfb0, 1);
      graphics.fillCircle(24, 24, 17);
      graphics.lineStyle(3, 0x33483b, 1);
      graphics.strokeCircle(24, 24, 17);
      graphics.fillStyle(0xbd6c45, 1);
      graphics.fillTriangle(24, 4, 33, 20, 15, 20);
      graphics.fillStyle(0x33483b, 1);
      graphics.fillCircle(24, 24, 5);
    });

    this.makeTexture("boomerang", 32, 32, (graphics) => {
      graphics.fillStyle(0xd8b457, 1);
      graphics.lineStyle(3, 0x50391f, 1);
      graphics.fillTriangle(16, 3, 20, 16, 12, 16);
      graphics.fillTriangle(29, 16, 16, 20, 16, 12);
      graphics.fillTriangle(16, 29, 12, 16, 20, 16);
      graphics.fillTriangle(3, 16, 16, 12, 16, 20);
      graphics.strokeCircle(16, 16, 5);
      graphics.fillStyle(0x50391f, 1);
      graphics.fillCircle(16, 16, 3);
    });

    this.makeTexture("practice-target", 48, 48, (graphics) => {
      graphics.fillStyle(0x9b6b43, 1);
      graphics.fillCircle(24, 24, 20);
      graphics.fillStyle(0xead9b4, 1);
      graphics.fillCircle(24, 24, 15);
      graphics.fillStyle(0xa34f3c, 1);
      graphics.fillCircle(24, 24, 10);
      graphics.fillStyle(0xf4ead4, 1);
      graphics.fillCircle(24, 24, 5);
      graphics.fillStyle(0x503e2e, 1);
      graphics.fillCircle(24, 24, 2);
    });

    this.makeTexture("shale-crawler", 44, 44, (graphics) => {
      graphics.fillStyle(0x2a211c, 0.22);
      graphics.fillEllipse(23, 29, 34, 15);
      graphics.fillStyle(0x704639, 1);
      graphics.fillTriangle(22, 4, 39, 21, 29, 38);
      graphics.fillTriangle(22, 4, 7, 19, 15, 38);
      graphics.fillStyle(0xa76143, 1);
      graphics.fillTriangle(22, 9, 31, 20, 23, 28);
      graphics.fillStyle(0xe3c876, 1);
      graphics.fillCircle(18, 19, 2);
      graphics.fillCircle(26, 19, 2);
      graphics.lineStyle(2, 0x30201b, 0.8);
      graphics.lineBetween(12, 37, 6, 42);
      graphics.lineBetween(32, 37, 38, 42);
    });

    this.makeTexture("prism-beacon", 44, 44, (graphics) => {
      graphics.fillStyle(0x1f3029, 0.2);
      graphics.fillEllipse(22, 34, 30, 12);
      graphics.fillStyle(0x557c70, 1);
      graphics.fillTriangle(22, 3, 40, 27, 22, 41);
      graphics.fillTriangle(22, 3, 4, 27, 22, 41);
      graphics.fillStyle(0x8fbfac, 1);
      graphics.fillTriangle(22, 8, 30, 24, 22, 34);
      graphics.lineStyle(2, 0x253a32, 1);
      graphics.strokeCircle(22, 22, 18);
      graphics.fillStyle(0xf0c764, 1);
      graphics.fillCircle(22, 19, 4);
    });

    this.makeTexture("enemy-projectile", 18, 18, (graphics) => {
      graphics.fillStyle(0x7ab69b, 0.25);
      graphics.fillCircle(9, 9, 8);
      graphics.fillStyle(0xc6f2c4, 1);
      graphics.fillCircle(9, 9, 5);
      graphics.lineStyle(2, 0x31594b, 1);
      graphics.strokeCircle(9, 9, 5);
    });

    this.makeTexture("hit-spark", 32, 32, (graphics) => {
      graphics.fillStyle(0xf1c55d, 0.28);
      graphics.fillCircle(16, 16, 13);
      graphics.lineStyle(2, 0xf1c55d, 1);
      graphics.lineBetween(16, 2, 16, 10);
      graphics.lineBetween(16, 22, 16, 30);
      graphics.lineBetween(2, 16, 10, 16);
      graphics.lineBetween(22, 16, 30, 16);
      graphics.fillStyle(0xc9862b, 1);
      graphics.fillCircle(16, 16, 5);
    });
  }

  private makeTexture(
    key: string,
    width: number,
    height: number,
    paint: TexturePainter,
  ): void {
    if (this.textures.exists(key)) {
      return;
    }

    const graphics = this.make.graphics({ x: 0, y: 0 }, false);
    paint(graphics);
    graphics.generateTexture(key, width, height);
    graphics.destroy();
  }
}
