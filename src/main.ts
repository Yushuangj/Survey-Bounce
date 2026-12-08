import "./styles.css";
import Phaser from "phaser";
import { GAMEPLAY } from "./game/config/gameplay";
import { BootScene } from "./game/scenes/BootScene";
import { HudScene } from "./game/scenes/HudScene";
import { LevelScene } from "./game/scenes/LevelScene";
import { PreloadScene } from "./game/scenes/PreloadScene";
import { ResultScene } from "./game/scenes/ResultScene";

const status = document.querySelector<HTMLElement>("#game-status");

if (status) {
  status.textContent = "loading";
}

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: "canvas-host",
  width: GAMEPLAY.viewport.width,
  height: GAMEPLAY.viewport.height,
  backgroundColor: "#e8dfc6",
  physics: {
    default: "arcade",
    arcade: {
      gravity: { x: 0, y: 0 },
      debug: false,
    },
  },
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  scene: [BootScene, PreloadScene, LevelScene, HudScene, ResultScene],
});

Object.assign(window, { game });
