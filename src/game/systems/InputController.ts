import Phaser from "phaser";
import type { Vec2 } from "../types";

type ActionKey = Phaser.Input.Keyboard.Key;

type InputKeys = {
  up: ActionKey;
  down: ActionKey;
  left: ActionKey;
  right: ActionKey;
  spin: ActionKey;
  ultimate: ActionKey;
  dash: ActionKey;
  pause: ActionKey;
};

export class InputController {
  private readonly keys: InputKeys;
  private throwQueued = false;
  private spinQueued = false;
  private ultimateQueued = false;
  private dashQueued = false;
  private pauseQueued = false;
  private spinHeld = false;
  private ultimateHeld = false;
  private dashHeld = false;
  private pauseHeld = false;
  private readonly preventWhenFocused: (event: KeyboardEvent) => void;
  private readonly focusCanvas: () => void;

  constructor(private readonly scene: Phaser.Scene) {
    const keyboard = scene.input.keyboard;
    if (!keyboard) {
      throw new Error("Keyboard input is unavailable");
    }

    scene.game.canvas.tabIndex = 0;

    this.keys = keyboard.addKeys(
      {
        up: Phaser.Input.Keyboard.KeyCodes.W,
        down: Phaser.Input.Keyboard.KeyCodes.S,
        left: Phaser.Input.Keyboard.KeyCodes.A,
        right: Phaser.Input.Keyboard.KeyCodes.D,
        spin: Phaser.Input.Keyboard.KeyCodes.F,
        ultimate: Phaser.Input.Keyboard.KeyCodes.SPACE,
        dash: Phaser.Input.Keyboard.KeyCodes.SHIFT,
        pause: Phaser.Input.Keyboard.KeyCodes.ESC,
      },
      false,
      false,
    ) as InputKeys;

    this.keys.spin.on("down", this.handleSpinDown);
    this.keys.spin.on("up", this.handleSpinUp);
    this.keys.ultimate.on("down", this.handleUltimateDown);
    this.keys.ultimate.on("up", this.handleUltimateUp);
    this.keys.dash.on("down", this.handleDashDown);
    this.keys.dash.on("up", this.handleDashUp);
    this.keys.pause.on("down", this.handlePauseDown);
    this.keys.pause.on("up", this.handlePauseUp);
    scene.input.on(Phaser.Input.Events.POINTER_DOWN, this.handlePointerDown);

    this.preventWhenFocused = (event: KeyboardEvent) => {
      if (document.activeElement !== scene.game.canvas) {
        return;
      }

      const captures = new Set([
        "KeyW",
        "KeyA",
        "KeyS",
        "KeyD",
        "KeyF",
        "Space",
        "ShiftLeft",
        "ShiftRight",
        "Escape",
      ]);
      if (captures.has(event.code)) {
        event.preventDefault();
      }
    };

    this.focusCanvas = () => {
      scene.game.canvas.focus();
    };

    window.addEventListener("keydown", this.preventWhenFocused);
    window.addEventListener("keyup", this.preventWhenFocused);
    scene.game.canvas.addEventListener("pointerdown", this.focusCanvas);

    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, this.destroy, this);
  }

  movementVector(): Vec2 {
    const x =
      (this.keys.right.isDown ? 1 : 0) - (this.keys.left.isDown ? 1 : 0);
    const y =
      (this.keys.down.isDown ? 1 : 0) - (this.keys.up.isDown ? 1 : 0);
    const length = Math.hypot(x, y);

    if (length === 0) {
      return { x: 0, y: 0 };
    }

    return { x: x / length, y: y / length };
  }

  aimPoint(camera: Phaser.Cameras.Scene2D.Camera): Vec2 {
    const pointer = this.scene.input.activePointer;
    const worldPoint = camera.getWorldPoint(pointer.x, pointer.y);
    return { x: worldPoint.x, y: worldPoint.y };
  }

  consumeThrow(): boolean {
    return this.consumeFlag("throwQueued");
  }

  consumeSpin(): boolean {
    return this.consumeFlag("spinQueued");
  }

  consumeUltimate(): boolean {
    return this.consumeFlag("ultimateQueued");
  }

  consumeDash(): boolean {
    return this.consumeFlag("dashQueued");
  }

  isPausePressed(): boolean {
    return this.consumeFlag("pauseQueued");
  }

  clearPendingActions(): void {
    this.throwQueued = false;
    this.spinQueued = false;
    this.ultimateQueued = false;
    this.dashQueued = false;
  }

  private consumeFlag(
    key:
      | "throwQueued"
      | "spinQueued"
      | "ultimateQueued"
      | "dashQueued"
      | "pauseQueued",
  ): boolean {
    const queued = this[key];
    this[key] = false;
    return queued;
  }

  private readonly handlePointerDown = (
    pointer: Phaser.Input.Pointer,
  ): void => {
    if (pointer.button === 0) {
      this.throwQueued = true;
    }
  };

  private readonly handleSpinDown = (): void => {
    if (!this.spinHeld) {
      this.spinQueued = true;
      this.spinHeld = true;
    }
  };

  private readonly handleSpinUp = (): void => {
    this.spinHeld = false;
  };

  private readonly handleUltimateDown = (): void => {
    if (!this.ultimateHeld) {
      this.ultimateQueued = true;
      this.ultimateHeld = true;
    }
  };

  private readonly handleUltimateUp = (): void => {
    this.ultimateHeld = false;
  };

  private readonly handleDashDown = (): void => {
    if (!this.dashHeld) {
      this.dashQueued = true;
      this.dashHeld = true;
    }
  };

  private readonly handleDashUp = (): void => {
    this.dashHeld = false;
  };

  private readonly handlePauseDown = (): void => {
    if (!this.pauseHeld) {
      this.pauseQueued = true;
      this.pauseHeld = true;
    }
  };

  private readonly handlePauseUp = (): void => {
    this.pauseHeld = false;
  };

  private destroy(): void {
    this.keys.spin.off("down", this.handleSpinDown);
    this.keys.spin.off("up", this.handleSpinUp);
    this.keys.ultimate.off("down", this.handleUltimateDown);
    this.keys.ultimate.off("up", this.handleUltimateUp);
    this.keys.dash.off("down", this.handleDashDown);
    this.keys.dash.off("up", this.handleDashUp);
    this.keys.pause.off("down", this.handlePauseDown);
    this.keys.pause.off("up", this.handlePauseUp);
    this.scene.input.off(Phaser.Input.Events.POINTER_DOWN, this.handlePointerDown);
    window.removeEventListener("keydown", this.preventWhenFocused);
    window.removeEventListener("keyup", this.preventWhenFocused);
    this.scene.game.canvas.removeEventListener("pointerdown", this.focusCanvas);
  }
}
