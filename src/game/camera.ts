import { cameraBounds as bounds } from "./world";
import type { Vec2 } from "./types";
export const resolution = Math.min(
  1.5,
  Math.max(
    1,
    Math.max(devicePixelRatio, Math.min(innerWidth / 1280, innerHeight / 720)),
  ),
);
export class Camera {
  x = 0;
  y = 0;
  pointer = { x: 960, y: 360 };
  world(point = this.pointer) {
    return { x: point.x + this.x, y: point.y + this.y };
  }
  follow(p: Vec2, ms: number) {
    const island = p.x > 9000;
    const weight = island !== this.x > 8500 ? 1 : 1 - Math.exp(-ms / 95);
    const dx = (this.pointer.x - 640) * 0.13,
      dy = (this.pointer.y - 360) * 0.15;
    this.x +=
      weight *
      (Math.max(
        bounds.left,
        Math.min(island ? 14350 : bounds.right, p.x - 640 + dx),
      ) -
        this.x);
    this.y +=
      weight *
      (Math.max(
        island ? -3300 : bounds.top,
        Math.min(bounds.bottom, p.y - 360 + dy),
      ) -
        this.y);
  }
}
