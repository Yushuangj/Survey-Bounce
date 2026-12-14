import { resolution } from "./game/camera";
import "./styles.css";
import { enabled } from "./game/WorldRenderer";
import Phaser from "phaser";
import { LevelScene } from "./game/scenes/LevelScene";

import { arenaClient } from "./arena/client";
if (location.hash === "#arena") arenaClient();
else
  new Phaser.Game({
    type: Phaser.CANVAS,
    transparent: enabled(),
    parent: "canvas-host",
    width: Math.round(1280 * resolution),
    height: Math.round(720 * resolution),
    fps: { smoothStep: false },
    pixelArt: false,
    clearBeforeRender: false,
    backgroundColor: "#292232",
    audio: { noAudio: true },
    scale: { mode: Phaser.Scale.NONE, autoCenter: Phaser.Scale.NO_CENTER },
    scene: [LevelScene],
  });
