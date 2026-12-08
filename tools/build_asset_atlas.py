#!/usr/bin/env -S uv run
# /// script
# requires-python = ">=3.11"
# dependencies = ["pillow>=10,<14"]
# ///

from __future__ import annotations

import json
from dataclasses import dataclass
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
ASSET_DIR = ROOT / "public" / "assets"
FRAME_DIR = ROOT / "output" / "asset-frames"
SUPERSAMPLE = 4

PAPER = (232, 223, 198, 255)
INK = (31, 42, 42, 255)
BLUE = (31, 78, 121, 255)
BLUE_DARK = (25, 59, 91, 255)
TEAL = (42, 127, 127, 255)
TEAL_DARK = (34, 91, 87, 255)
BRASS = (201, 134, 43, 255)
BRASS_LIGHT = (241, 197, 93, 255)
DANGER = (200, 75, 49, 255)
CREAM = (244, 232, 197, 255)
STONE = (105, 67, 55, 255)
STONE_LIGHT = (168, 107, 78, 255)
STONE_DARK = (63, 44, 38, 255)
PRISM = (85, 124, 112, 255)
PRISM_LIGHT = (143, 191, 172, 255)
PRISM_DARK = (45, 72, 65, 255)
SHADOW = (31, 42, 42, 58)


@dataclass(frozen=True)
class FrameSpec:
    name: str
    width: int
    height: int


FRAMES = [
    FrameSpec("player", 64, 64),
    FrameSpec("shale-crawler", 64, 64),
    FrameSpec("prism-beacon", 64, 64),
    FrameSpec("practice-target", 64, 64),
    FrameSpec("boomerang", 40, 40),
    FrameSpec("enemy-projectile", 24, 24),
    FrameSpec("hit-spark", 32, 32),
    FrameSpec("catch-spark", 32, 32),
    FrameSpec("death-burst", 32, 32),
]


class ArtCanvas:
    def __init__(self, width: int, height: int):
        self.width = width
        self.height = height
        self.image = Image.new(
            "RGBA",
            (width * SUPERSAMPLE, height * SUPERSAMPLE),
            (0, 0, 0, 0),
        )
        self.draw = ImageDraw.Draw(self.image, "RGBA")

    def ellipse(self, box: tuple[float, float, float, float], **kwargs) -> None:
        self.draw.ellipse(self._box(box), **kwargs)

    def rectangle(
        self,
        box: tuple[float, float, float, float],
        radius: float = 0,
        **kwargs,
    ) -> None:
        if radius:
            self.draw.rounded_rectangle(
                self._box(box),
                radius=radius * SUPERSAMPLE,
                **kwargs,
            )
        else:
            self.draw.rectangle(self._box(box), **kwargs)

    def polygon(self, points: list[tuple[float, float]], **kwargs) -> None:
        self.draw.polygon(
            [(round(x * SUPERSAMPLE), round(y * SUPERSAMPLE)) for x, y in points],
            **kwargs,
        )

    def line(
        self,
        points: list[tuple[float, float]],
        width: float,
        **kwargs,
    ) -> None:
        self.draw.line(
            [(round(x * SUPERSAMPLE), round(y * SUPERSAMPLE)) for x, y in points],
            width=round(width * SUPERSAMPLE),
            joint="curve",
            **kwargs,
        )

    def finish(self) -> Image.Image:
        return self.image.resize((self.width, self.height), Image.Resampling.LANCZOS)

    @staticmethod
    def _box(box: tuple[float, float, float, float]) -> tuple[int, ...]:
        return tuple(round(value * SUPERSAMPLE) for value in box)


def draw_player() -> Image.Image:
    art = ArtCanvas(64, 64)
    art.ellipse((17, 47, 47, 57), fill=SHADOW)
    art.ellipse((12, 13, 52, 53), fill=INK)
    art.ellipse((15, 16, 49, 50), fill=BLUE)
    art.ellipse((19, 19, 45, 45), fill=CREAM)
    art.ellipse((21, 21, 43, 43), outline=BLUE_DARK, width=2)
    art.polygon([(32, 10), (38, 23), (26, 23)], fill=BRASS, outline=INK, width=2)
    art.polygon([(32, 21), (38, 34), (26, 34)], fill=BLUE_DARK)
    art.ellipse((28, 28, 36, 36), fill=BRASS_LIGHT, outline=INK, width=2)
    art.line([(32, 29), (32, 35)], 2, fill=INK)
    art.line([(32, 32), (36, 32)], 2, fill=INK)
    art.line([(22, 18), (27, 22)], 2, fill=(255, 244, 213, 210))
    return art.finish()


def draw_shale_crawler() -> Image.Image:
    art = ArtCanvas(64, 64)
    art.ellipse((13, 48, 51, 60), fill=SHADOW)
    art.polygon(
        [(31, 7), (48, 18), (55, 35), (43, 52), (22, 54), (9, 37), (13, 18)],
        fill=STONE_DARK,
    )
    art.polygon(
        [(31, 11), (45, 21), (49, 35), (40, 47), (24, 48), (15, 35), (18, 21)],
        fill=STONE,
    )
    art.polygon([(31, 13), (40, 24), (34, 37), (22, 38), (17, 25)], fill=STONE_LIGHT)
    art.polygon([(22, 38), (32, 33), (41, 42), (36, 51), (23, 49)], fill=(80, 52, 43, 255))
    art.line([(14, 43), (6, 51)], 4, fill=STONE_DARK)
    art.line([(49, 43), (58, 51)], 4, fill=STONE_DARK)
    art.line([(18, 26), (11, 20)], 3, fill=STONE_DARK)
    art.line([(45, 25), (53, 18)], 3, fill=STONE_DARK)
    art.ellipse((24, 23, 30, 29), fill=BRASS_LIGHT, outline=INK, width=1)
    art.ellipse((35, 22, 41, 28), fill=BRASS_LIGHT, outline=INK, width=1)
    art.line([(27, 25), (28, 25)], 2, fill=DANGER)
    art.line([(38, 24), (39, 24)], 2, fill=DANGER)
    return art.finish()


def draw_prism_beacon() -> Image.Image:
    art = ArtCanvas(64, 64)
    art.ellipse((16, 50, 50, 60), fill=SHADOW)
    art.polygon(
        [(32, 5), (46, 20), (50, 40), (32, 55), (14, 40), (18, 20)],
        fill=INK,
    )
    art.polygon(
        [(32, 9), (42, 22), (46, 39), (32, 50), (18, 39), (22, 22)],
        fill=PRISM_DARK,
    )
    art.polygon([(32, 10), (31, 35), (19, 38), (22, 22)], fill=PRISM_LIGHT)
    art.polygon([(32, 10), (42, 22), (45, 38), (32, 35)], fill=PRISM)
    art.polygon([(19, 38), (31, 35), (32, 49)], fill=(53, 91, 83, 255))
    art.polygon([(45, 38), (32, 35), (32, 49)], fill=TEAL_DARK)
    art.line([(19, 28), (45, 28)], 3, fill=BRASS)
    art.line([(18, 39), (46, 39)], 2, fill=BRASS_LIGHT)
    art.polygon([(30, 14), (35, 24), (32, 34), (28, 25)], fill=BRASS_LIGHT)
    art.line([(30, 17), (33, 27), (31, 32)], 1, fill=CREAM)
    art.ellipse((29, 20, 35, 26), fill=DANGER, outline=CREAM, width=1)
    return art.finish()


def draw_practice_target() -> Image.Image:
    art = ArtCanvas(64, 64)
    art.ellipse((14, 50, 50, 60), fill=SHADOW)
    art.rectangle((25, 36, 39, 55), radius=4, fill=STONE_DARK)
    art.line([(22, 35), (42, 35)], 4, fill=INK)
    art.rectangle((18, 45, 46, 48), radius=2, fill=STONE_LIGHT)
    art.rectangle((20, 49, 44, 52), radius=2, fill=BRASS)
    art.ellipse((9, 6, 55, 52), fill=INK)
    art.ellipse((12, 9, 52, 49), fill=CREAM)
    art.ellipse((17, 14, 47, 44), fill=DANGER)
    art.ellipse((22, 19, 42, 39), fill=CREAM)
    art.ellipse((27, 24, 37, 34), fill=TEAL_DARK)
    art.ellipse((29, 26, 35, 32), fill=BRASS_LIGHT)
    art.line([(32, 10), (32, 16)], 2, fill=INK)
    art.line([(32, 42), (32, 48)], 2, fill=INK)
    return art.finish()


def draw_boomerang() -> Image.Image:
    art = ArtCanvas(40, 40)
    art.ellipse((8, 29, 32, 37), fill=SHADOW)
    art.polygon(
        [(20, 3), (25, 15), (37, 20), (25, 25), (20, 37), (15, 25), (3, 20), (15, 15)],
        fill=INK,
    )
    art.polygon(
        [(20, 6), (23, 17), (34, 20), (23, 23), (20, 34), (17, 23), (6, 20), (17, 17)],
        fill=BRASS,
    )
    art.polygon([(20, 9), (22, 18), (20, 20), (18, 18)], fill=BRASS_LIGHT)
    art.polygon([(31, 20), (22, 22), (20, 20), (22, 18)], fill=BLUE)
    art.polygon([(20, 31), (18, 22), (20, 20), (22, 22)], fill=BRASS_LIGHT)
    art.polygon([(9, 20), (18, 18), (20, 20), (18, 22)], fill=BLUE)
    art.ellipse((17, 17, 23, 23), fill=INK)
    art.ellipse((18, 18, 22, 22), fill=CREAM)
    return art.finish()


def draw_projectile() -> Image.Image:
    art = ArtCanvas(24, 24)
    art.ellipse((2, 2, 22, 22), fill=(143, 191, 172, 42))
    art.ellipse((4, 4, 20, 20), fill=PRISM_LIGHT, outline=PRISM_DARK, width=2)
    art.ellipse((8, 8, 16, 16), fill=CREAM)
    art.line([(12, 6), (12, 10)], 2, fill=BRASS_LIGHT)
    art.line([(12, 14), (12, 18)], 2, fill=BRASS_LIGHT)
    return art.finish()


def draw_spark(color: tuple[int, int, int, int], name: str) -> Image.Image:
    art = ArtCanvas(32, 32)
    center = 16
    art.ellipse((5, 5, 27, 27), fill=(color[0], color[1], color[2], 28))
    for index, length in enumerate((5, 11, 7, 10, 6, 12, 8, 9)):
        angle_points = {
            0: [(16, 4), (16, 2)],
            1: [(24, 8), (27, 5)],
            2: [(28, 16), (30, 16)],
            3: [(24, 24), (27, 27)],
            4: [(16, 28), (16, 30)],
            5: [(8, 24), (5, 27)],
            6: [(4, 16), (2, 16)],
            7: [(8, 8), (5, 5)],
        }[index]
        art.line(angle_points, 2 if index % 2 == 0 else 1, fill=(color[0], color[1], color[2], 220))
        del length
    art.ellipse((12, 12, 20, 20), fill=color, outline=CREAM, width=1)
    if name == "death-burst":
        art.polygon([(16, 3), (18, 13), (29, 16), (18, 19), (16, 29)], fill=color)
    return art.finish()


def build_frames() -> dict[str, Image.Image]:
    return {
        "player": draw_player(),
        "shale-crawler": draw_shale_crawler(),
        "prism-beacon": draw_prism_beacon(),
        "practice-target": draw_practice_target(),
        "boomerang": draw_boomerang(),
        "enemy-projectile": draw_projectile(),
        "hit-spark": draw_spark(BRASS_LIGHT, "hit-spark"),
        "catch-spark": draw_spark(TEAL, "catch-spark"),
        "death-burst": draw_spark(DANGER, "death-burst"),
    }


def pack_atlas(frames: dict[str, Image.Image]) -> tuple[Image.Image, dict]:
    padding = 4
    sheet_width = 272
    placements: dict[str, tuple[int, int]] = {}
    x = 0
    y = 0
    row_height = 0

    for spec in FRAMES:
        frame = frames[spec.name]
        if x + spec.width > sheet_width:
            x = 0
            y += row_height + padding
            row_height = 0
        placements[spec.name] = (x, y)
        x += spec.width + padding
        row_height = max(row_height, spec.height)

    sheet_height = y + row_height
    atlas = Image.new("RGBA", (sheet_width, sheet_height), (0, 0, 0, 0))
    atlas_json = {
        "frames": {},
        "meta": {
            "app": "survey-bounce deterministic procedural atlas",
            "version": "1.0",
            "image": "game-atlas.png",
            "format": "RGBA8888",
            "size": {"w": sheet_width, "h": sheet_height},
            "scale": "1",
        },
    }

    for spec in FRAMES:
        frame = frames[spec.name]
        px, py = placements[spec.name]
        atlas.alpha_composite(frame, (px, py))
        atlas_json["frames"][spec.name] = {
            "frame": {"x": px, "y": py, "w": spec.width, "h": spec.height},
            "rotated": False,
            "trimmed": False,
            "spriteSourceSize": {
                "x": 0,
                "y": 0,
                "w": spec.width,
                "h": spec.height,
            },
            "sourceSize": {"w": spec.width, "h": spec.height},
        }

    return atlas, atlas_json


def main() -> None:
    ASSET_DIR.mkdir(parents=True, exist_ok=True)
    FRAME_DIR.mkdir(parents=True, exist_ok=True)

    frames = build_frames()
    atlas, atlas_json = pack_atlas(frames)
    atlas.save(ASSET_DIR / "game-atlas.png", optimize=True)
    (ASSET_DIR / "game-atlas.json").write_text(
        json.dumps(atlas_json, indent=2) + "\n",
        encoding="utf-8",
    )

    for name, frame in frames.items():
        frame.save(FRAME_DIR / f"{name}.png", optimize=True)

    print(
        f"wrote {ASSET_DIR / 'game-atlas.png'} "
        f"({atlas.width}x{atlas.height}) and {len(frames)} frames"
    )


if __name__ == "__main__":
    main()
