import Phaser from "phaser";

export type EntityTexture = {
  key: string;
  frame?: string;
};

export function resolveEntityTexture(
  scene: Phaser.Scene,
  frame: string,
  fallbackKey: string,
): EntityTexture {
  const atlas = scene.textures.get("game-assets");
  if (atlas && atlas.has(frame)) {
    return { key: "game-assets", frame };
  }

  return { key: fallbackKey };
}
