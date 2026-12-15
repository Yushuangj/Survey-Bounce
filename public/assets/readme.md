# Survey Bounce Asset Record

## Production method

The legacy atlas in this directory is project-original and generated deterministically by
[`tools/build_asset_atlas.py`](../../tools/build_asset_atlas.py) with Python and Pillow.
In this atlas, no external images, third-party sprite packs, model outputs or traced artwork are included.

| Field | Value |
|---|---|
| Generation date | 2026-12-08 |
| Source tool | `tools/build_asset_atlas.py` with Python 3.13 and Pillow 13.0.0 |
| Source assets | None |
| AI image model | Not used |
| Attribution | None required |
| Third-party license restrictions | None in the generated files |
| Commercial-use note | Project-original output; final distribution license remains the project owner's choice |

## Art direction

- Orthographic top-down view with a consistent upper-left light direction.
- Field-notebook parchment, ink outlines and geological survey marks.
- Blue identifies the player; rust identifies enemy danger; teal identifies
  projectiles and return feedback; brass identifies impact and high-value energy.
- Silhouettes remain distinct at native gameplay scale: round player, angular
  shale crawler, vertical prism beacon and concentric practice target.
- Text, HUD labels and map markings are code-native and are not baked into image assets.

## Shipped atlas

| Property | Value |
|---|---|
| File | `game-atlas.png` |
| Data | `game-atlas.json` |
| Size | 272 x 108 px |
| Format | RGBA PNG |
| Transparency | Present; 18,890 fully transparent pixels |
| Filtering | Nearest / pixel art |
| Runtime key | `game-assets` |

Included frames:

| Frame | Size | Purpose |
|---|---:|---|
| `player` | 64 x 64 | Surveyor player avatar |
| `shale-crawler` | 64 x 64 | Melee enemy |
| `prism-beacon` | 64 x 64 | Ranged enemy |
| `practice-target` | 64 x 64 | Training target |
| `boomerang` | 40 x 40 | Player weapon |
| `enemy-projectile` | 24 x 24 | Ranged attack projectile |
| `hit-spark` | 32 x 32 | Impact feedback |
| `catch-spark` | 32 x 32 | Boomerang catch feedback |
| `death-burst` | 32 x 32 | Enemy defeat feedback |

## QA evidence

- `asset_report.py` passed exact-size and real-alpha checks for all nine source
  frames and the packed atlas.
- A labelled nearest-neighbour contact sheet was reviewed at
  `output/asset-preview/asset-contact-sheet.png`.
- Playwright verified the live game reports `assetMode: "atlas"` and produced
  no browser console errors.
- The atlas and entity sprites were reviewed in the running game at the
  1280 x 720 reference viewport over the parchment playfield.
- `PreloadScene` retains procedural fallback textures for load failures.

## Reproduction

Install Pillow 10-13, then run:

```powershell
pnpm assets:build
```

The script rewrites the packed atlas, atlas JSON and individual review frames
under the project directory only.

