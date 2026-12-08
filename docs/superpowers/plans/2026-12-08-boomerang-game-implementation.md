# 回旋勘测第一版 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use
> `executing-plans` to implement this plan task-by-task. Steps use checkbox
> (`- [ ]`) syntax for tracking. Subagents are not authorized for this session.

**Goal:** Build the complete first-playable 2D top-down boomerang browser game
defined by the approved specification.

**Architecture:** Keep combat timing, boomerang motion, abilities, energy and
enemy decisions in framework-independent TypeScript models. Phaser 4 scenes and
entities adapt those models to rendering, input and Arcade Physics. A typed
event boundary keeps HUD and tutorial UI independent from gameplay state.

**Tech Stack:** TypeScript 7.0.2, Vite 8.4.1, Phaser 4.2.1, Vitest 5.1.2,
Playwright 1.65.2, pnpm 11.19.0.

> **Execution status:** Complete on 2026-12-08. The task checkboxes below are
> retained as the original execution plan; final verification evidence is
> recorded in the project README and managed task state.

## Global Constraints

- All files stay under `E:\GPTWorkPlace\boomerang-game`.
- Do not write generated project files to C:.
- Design baseline is the approved `2026-12-08-boomerang-game-design.md`.
- Player HP is 3 and every accepted enemy source deals exactly 1.
- Player hit invulnerability is 0.8 seconds.
- Dash lasts 0.1 seconds, travels 160 px, is fully invulnerable and has a
  1-second cooldown.
- Boomerang range is 360 px, outbound speed 520 px/s, return speed 620 px/s,
  damage 1 and per-enemy hit cooldown 0.3 seconds.
- Boomerang returns to the player's current position.
- F is available only while the boomerang is outbound or returning; it lasts
  0.5 seconds, grants invulnerability, damages each enemy once for 2 and has a
  normal 10-second cooldown.
- Ultimate uses all 50 energy, lasts 10 seconds and doubles both boomerang
  speeds. During it F cooldown is 1 second; after it ends F continues its
  remaining cooldown.
- Every 1 actual enemy HP removed grants 1 energy.
- The first level contains 20 enemies: 1 practice target, 16 enemies before the
  finale and 3 final enemies.
- Target evergreen Chrome and Edge at a 1280x720 reference viewport.
- No backend, account, cloud save or payment code.

---

## File Structure

| Path | Responsibility |
|---|---|
| `package.json` | Scripts and pinned dependencies |
| `index.html` | Browser entry and canvas host |
| `src/main.ts` | Phaser game bootstrap |
| `src/styles.css` | Page layout and focus presentation |
| `src/game/config/gameplay.ts` | All gameplay constants |
| `src/game/core/Cooldown.ts` | Reusable cooldown state |
| `src/game/core/EnergyMeter.ts` | 0-50 actual-damage energy |
| `src/game/core/BoomerangModel.ts` | Boomerang state and path |
| `src/game/core/AbilityModel.ts` | F, ultimate and dash timing |
| `src/game/core/PlayerHealth.ts` | HP, invulnerability and accepted damage |
| `src/game/core/EnemyBrain.ts` | Framework-independent enemy decisions |
| `src/game/scenes/BootScene.ts` | Global setup |
| `src/game/scenes/PreloadScene.ts` | Loading and generated texture setup |
| `src/game/scenes/LevelScene.ts` | Gameplay scene composition |
| `src/game/scenes/HudScene.ts` | HUD, tutorial cards and overlays |
| `src/game/scenes/ResultScene.ts` | Victory/defeat presentation |
| `src/game/entities/PlayerEntity.ts` | Player rendering and movement adapter |
| `src/game/entities/BoomerangEntity.ts` | Boomerang rendering and collision |
| `src/game/entities/EnemyEntity.ts` | Shared enemy presentation and health |
| `src/game/entities/Projectile.ts` | Ranged enemy projectile |
| `src/game/systems/InputController.ts` | Named keyboard/mouse actions |
| `src/game/systems/EncounterDirector.ts` | Enemy placement and level completion |
| `src/game/systems/TutorialDirector.ts` | Teaching prompts |
| `src/game/systems/AudioController.ts` | Procedural Web Audio SFX |
| `src/game/ui/hud-state.ts` | Serializable HUD snapshot |
| `src/game/types.ts` | Shared event and snapshot types |
| `tests/core/*.test.ts` | Pure model tests |
| `tests/e2e/game.spec.ts` | Browser playthrough smoke test |

---

### Task 1: Project Foundation and Approved Constants

**Files:**
- Create: `package.json`
- Create: `tsconfig.json`
- Create: `vite.config.ts`
- Create: `index.html`
- Create: `src/styles.css`
- Create: `src/main.ts`
- Create: `src/game/config/gameplay.ts`
- Create: `tests/core/gameplay-config.test.ts`

**Interfaces:**
- Consumes: approved numeric design.
- Produces: `GAMEPLAY` constant object used by every later task.

- [ ] **Step 1: Write the failing configuration test**

```ts
import { describe, expect, it } from "vitest";
import { GAMEPLAY } from "../../src/game/config/gameplay";

describe("approved gameplay constants", () => {
  it("keeps the accepted combat baseline", () => {
    expect(GAMEPLAY.player.maxHealth).toBe(3);
    expect(GAMEPLAY.player.moveSpeed).toBe(220);
    expect(GAMEPLAY.boomerang.range).toBe(360);
    expect(GAMEPLAY.boomerang.outboundSpeed).toBe(520);
    expect(GAMEPLAY.boomerang.returnSpeed).toBe(620);
    expect(GAMEPLAY.boomerang.hitCooldownMs).toBe(300);
    expect(GAMEPLAY.ultimate.maxEnergy).toBe(50);
    expect(GAMEPLAY.ultimate.durationMs).toBe(10_000);
  });
});
```

- [ ] **Step 2: Run the test and verify the module is missing**

Run: `pnpm vitest run tests/core/gameplay-config.test.ts`

Expected: FAIL because `src/game/config/gameplay.ts` does not exist.

- [ ] **Step 3: Create the pinned project configuration**

`package.json`:

```json
{
  "name": "survey-bounce",
  "private": true,
  "version": "0.1.0",
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "tsc --noEmit && vite build",
    "preview": "vite preview",
    "test": "vitest run",
    "test:watch": "vitest",
    "e2e": "playwright test",
    "verify": "tsc --noEmit && vitest run && vite build"
  },
  "dependencies": {
    "phaser": "4.2.1"
  },
  "devDependencies": {
    "@playwright/test": "1.65.2",
    "@types/node": "24.10.1",
    "typescript": "7.0.2",
    "vite": "8.4.1",
    "vitest": "5.1.2"
  },
  "packageManager": "pnpm@11.19.0"
}
```

`tsconfig.json`:

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "Bundler",
    "lib": ["ES2022", "DOM", "DOM.Iterable"],
    "strict": true,
    "noEmit": true,
    "skipLibCheck": true,
    "types": ["node", "vitest/globals"],
    "noUncheckedIndexedAccess": true
  },
  "include": ["src", "tests", "vite.config.ts", "playwright.config.ts"]
}
```

- [ ] **Step 4: Create the exact accepted gameplay constants**

```ts
export const GAMEPLAY = {
  viewport: { width: 1280, height: 720 },
  world: { width: 4200, height: 960 },
  player: {
    maxHealth: 3,
    collisionRadius: 18,
    moveSpeed: 220,
    hitInvulnerabilityMs: 800,
  },
  dash: {
    durationMs: 100,
    distance: 160,
    cooldownMs: 1000,
  },
  boomerang: {
    range: 360,
    outboundSpeed: 520,
    returnSpeed: 620,
    catchRadius: 28,
    collisionRadius: 14,
    damage: 1,
    hitCooldownMs: 300,
  },
  spin: {
    durationMs: 500,
    radius: 120,
    damage: 2,
    normalCooldownMs: 10_000,
  },
  ultimate: {
    maxEnergy: 50,
    durationMs: 10_000,
    boomerangSpeedMultiplier: 2,
    spinCooldownMs: 1000,
  },
  meleeEnemy: {
    maxHealth: 3,
    collisionRadius: 18,
    wanderRadius: 120,
    wanderSpeed: 70,
    detectRadius: 320,
    loseRadius: 520,
    chaseSpeed: 150,
    attackRange: 56,
    windupMs: 350,
    attackCooldownMs: 1400,
    damage: 1,
  },
  rangedEnemy: {
    maxHealth: 3,
    collisionRadius: 16,
    wanderRadius: 100,
    wanderSpeed: 60,
    detectRadius: 380,
    loseRadius: 560,
    chaseSpeed: 120,
    attackRange: 340,
    windupMs: 450,
    attackCooldownMs: 2200,
    projectileSpeed: 320,
    projectileRange: 480,
    projectileRadius: 7,
    damage: 1,
  },
} as const;
```

- [ ] **Step 5: Install and run the focused test**

Run: `pnpm install`

Run: `pnpm vitest run tests/core/gameplay-config.test.ts`

Expected: 1 test file and 1 test pass.

- [ ] **Step 6: Commit**

```powershell
git add package.json pnpm-lock.yaml tsconfig.json vite.config.ts index.html src tests
git commit -m "build: scaffold Phaser game and approved constants"
```

---

### Task 2: Cooldown and Energy Core

**Files:**
- Create: `src/game/core/Cooldown.ts`
- Create: `src/game/core/EnergyMeter.ts`
- Create: `tests/core/cooldown.test.ts`
- Create: `tests/core/energy-meter.test.ts`

**Interfaces:**
- Produces: `Cooldown.ready`, `Cooldown.start(ms)`, `Cooldown.update(dtMs)`,
  `Cooldown.remainingMs`.
- Produces: `EnergyMeter.value`, `EnergyMeter.addActualDamage(amount)`,
  `EnergyMeter.consumeAll()`, `EnergyMeter.isReady`.

- [ ] **Step 1: Write failing cooldown and energy tests**

```ts
import { describe, expect, it } from "vitest";
import { Cooldown } from "../../src/game/core/Cooldown";

describe("Cooldown", () => {
  it("counts down in game time and clamps at zero", () => {
    const cooldown = new Cooldown();
    expect(cooldown.ready).toBe(true);
    cooldown.start(1000);
    cooldown.update(400);
    expect(cooldown.remainingMs).toBe(600);
    expect(cooldown.ready).toBe(false);
    cooldown.update(700);
    expect(cooldown.remainingMs).toBe(0);
    expect(cooldown.ready).toBe(true);
  });
});
```

```ts
import { describe, expect, it } from "vitest";
import { EnergyMeter } from "../../src/game/core/EnergyMeter";

describe("EnergyMeter", () => {
  it("adds actual damage, caps at 50 and consumes all", () => {
    const energy = new EnergyMeter(50);
    energy.addActualDamage(32);
    energy.addActualDamage(30);
    expect(energy.value).toBe(50);
    expect(energy.isReady).toBe(true);
    energy.consumeAll();
    expect(energy.value).toBe(0);
  });
});
```

- [ ] **Step 2: Run tests and verify imports fail**

Run: `pnpm vitest run tests/core/cooldown.test.ts tests/core/energy-meter.test.ts`

Expected: FAIL because both source modules are missing.

- [ ] **Step 3: Implement the two small state objects**

```ts
export class Cooldown {
  private remaining = 0;

  get remainingMs(): number {
    return this.remaining;
  }

  get ready(): boolean {
    return this.remaining <= 0;
  }

  start(durationMs: number): void {
    this.remaining = Math.max(0, durationMs);
  }

  setRemaining(durationMs: number): void {
    this.remaining = Math.max(0, durationMs);
  }

  update(deltaMs: number): void {
    this.remaining = Math.max(0, this.remaining - Math.max(0, deltaMs));
  }
}
```

```ts
export class EnergyMeter {
  private current = 0;

  constructor(readonly maximum: number) {}

  get value(): number {
    return this.current;
  }

  get isReady(): boolean {
    return this.current >= this.maximum;
  }

  addActualDamage(amount: number): void {
    this.current = Math.min(this.maximum, this.current + Math.max(0, amount));
  }

  consumeAll(): void {
    this.current = 0;
  }
}
```

- [ ] **Step 4: Run focused tests**

Run: `pnpm vitest run tests/core/cooldown.test.ts tests/core/energy-meter.test.ts`

Expected: 2 files and 2 tests pass.

- [ ] **Step 5: Commit**

```powershell
git add src/game/core/Cooldown.ts src/game/core/EnergyMeter.ts tests/core
git commit -m "feat: add cooldown and energy primitives"
```

---

### Task 3: Boomerang Model and Damage Lock

**Files:**
- Create: `src/game/core/BoomerangModel.ts`
- Create: `src/game/types.ts`
- Create: `tests/core/boomerang-model.test.ts`

**Interfaces:**
- Produces `Vec2 = { x: number; y: number }`.
- Produces `BoomerangPhase = "ready" | "outbound" | "returning" | "spinning"`.
- Produces `BoomerangModel.throwAt(origin, direction, now)`, `update(dtMs,
  playerPosition)`, `activateSpin(playerPosition)`, `finishSpin()`,
  `canDamage(enemyId, now)`, `markDamaged(enemyId, now)`.

- [ ] **Step 1: Write the failing behavior test**

```ts
import { describe, expect, it } from "vitest";
import { BoomerangModel } from "../../src/game/core/BoomerangModel";

describe("BoomerangModel", () => {
  it("flies to range, returns to the live player position and allows a later re-hit", () => {
    const model = new BoomerangModel();
    expect(model.throwAt({ x: 100, y: 100 }, { x: 1, y: 0 }, 0)).toBe(true);
    model.update(700, { x: 100, y: 100 });
    expect(model.phase).toBe("returning");
    model.update(600, { x: 220, y: 100 });
    expect(model.phase).toBe("ready");

    model.throwAt({ x: 100, y: 100 }, { x: 1, y: 0 }, 2000);
    expect(model.canDamage(7, 2000)).toBe(true);
    model.markDamaged(7, 2000);
    expect(model.canDamage(7, 2299)).toBe(false);
    expect(model.canDamage(7, 2300)).toBe(true);
  });

  it("cannot throw while out and can spin only while moving", () => {
    const model = new BoomerangModel();
    expect(model.activateSpin({ x: 0, y: 0 })).toBe(false);
    model.throwAt({ x: 0, y: 0 }, { x: 1, y: 0 }, 0);
    expect(model.throwAt({ x: 0, y: 0 }, { x: 1, y: 0 }, 1)).toBe(false);
    expect(model.activateSpin({ x: 20, y: 0 })).toBe(true);
    expect(model.phase).toBe("spinning");
  });
});
```

- [ ] **Step 2: Run and verify failure**

Run: `pnpm vitest run tests/core/boomerang-model.test.ts`

Expected: FAIL because `BoomerangModel` is missing.

- [ ] **Step 3: Implement a deterministic state model**

Implementation requirements:

- Normalize incoming aim direction; reject a zero vector.
- Store throw origin and travelled outbound distance.
- Advance by speed multiplied by `setSpeedMultiplier`.
- Switch to `returning` when path distance reaches 360.
- In returning state, recompute direction toward the supplied live player point.
- Return to `ready` when within 28 px.
- Reset the enemy hit ledger on each accepted throw.
- `canDamage` is true only when `now - lastHit >= 300` for that enemy.
- `activateSpin` accepts only `outbound` or `returning`, moves the model to the
  supplied player point and records spin start time.
- `finishSpin` moves to `ready`; forced reset always moves to `ready`.

- [ ] **Step 4: Run all core tests**

Run: `pnpm test`

Expected: all tests pass.

- [ ] **Step 5: Commit**

```powershell
git add src/game/types.ts src/game/core/BoomerangModel.ts tests/core/boomerang-model.test.ts
git commit -m "feat: implement boomerang state and hit lock"
```

---

### Task 4: Player Health, Dash, F and Ultimate Rules

**Files:**
- Create: `src/game/core/PlayerHealth.ts`
- Create: `src/game/core/AbilityModel.ts`
- Create: `tests/core/player-health.test.ts`
- Create: `tests/core/ability-model.test.ts`

**Interfaces:**
- Produces `PlayerHealth.current`, `tryDamage(amount, now): boolean`,
  `isInvulnerable(now)`, `reset()`.
- Produces `AbilityModel.energy`, `fCooldown`, `dashCooldown`,
  `ultimateRemainingMs`, `update(dtMs)`, `addActualDamage(n)`,
  `activateUltimate(): boolean`, `canUseF()`, `consumeF()`, `canDash()`,
  `consumeDash()`.

- [ ] **Step 1: Write failing rule tests**

```ts
import { describe, expect, it } from "vitest";
import { PlayerHealth } from "../../src/game/core/PlayerHealth";

describe("PlayerHealth", () => {
  it("accepts one damage per 800 ms window", () => {
    const health = new PlayerHealth();
    expect(health.tryDamage(1, 0)).toBe(true);
    expect(health.current).toBe(2);
    expect(health.tryDamage(1, 100)).toBe(false);
    expect(health.tryDamage(1, 800)).toBe(true);
    expect(health.current).toBe(1);
  });
});
```

```ts
import { describe, expect, it } from "vitest";
import { AbilityModel } from "../../src/game/core/AbilityModel";

describe("AbilityModel", () => {
  it("clamps F to one second in ultimate and keeps the remainder afterwards", () => {
    const ability = new AbilityModel();
    ability.update(1000);
    ability.consumeF();
    expect(ability.fCooldown.remainingMs).toBe(10_000);
    ability.addActualDamage(50);
    expect(ability.activateUltimate()).toBe(true);
    expect(ability.fCooldown.remainingMs).toBe(1000);
    ability.update(9600);
    expect(ability.ultimateRemainingMs).toBe(400);
    ability.consumeF();
    expect(ability.fCooldown.remainingMs).toBe(1000);
    ability.update(400);
    expect(ability.ultimateRemainingMs).toBe(0);
    expect(ability.fCooldown.remainingMs).toBeGreaterThan(0);
    expect(ability.fCooldown.remainingMs).toBeLessThan(1000);
  });
});
```

- [ ] **Step 2: Run and verify failure**

Run: `pnpm vitest run tests/core/player-health.test.ts tests/core/ability-model.test.ts`

Expected: FAIL because both models are missing.

- [ ] **Step 3: Implement the models**

`PlayerHealth` owns `current = 3`, an invulnerability start timestamp and the
800 ms window. Damage must be accepted only when current is positive and the
timestamp is outside the invulnerability window.

`AbilityModel` owns:

- `EnergyMeter(50)`.
- `fCooldown` and `dashCooldown` instances.
- `ultimateRemainingMs`.
- `isUltimateActive` getter.
- `addActualDamage` delegates to energy.
- `activateUltimate` requires ready energy and no active ultimate; it consumes
  all energy, sets 10,000 ms remaining and clamps F remaining to 1,000 ms.
- `consumeF` sets 1,000 ms while ultimate is active, otherwise 10,000 ms.
- `consumeDash` sets 1,000 ms.
- `update` advances every cooldown and the active ultimate by the same game-time
  delta; ending the ultimate changes no remaining F cooldown.

- [ ] **Step 4: Run all tests**

Run: `pnpm test`

Expected: all tests pass.

- [ ] **Step 5: Commit**

```powershell
git add src/game/core tests/core
git commit -m "feat: enforce health dash and ultimate timing"
```

---

### Task 5: Enemy Decision Model and Encounter Data

**Files:**
- Create: `src/game/core/EnemyBrain.ts`
- Create: `src/game/systems/EncounterDirector.ts`
- Create: `tests/core/enemy-brain.test.ts`
- Create: `tests/core/encounter.test.ts`

**Interfaces:**
- Produces `EnemyKind = "melee" | "ranged" | "practice"`.
- Produces `EnemyBrain.nextDecision(distance): "wander" | "chase" | "attack"`.
- Produces `ENCOUNTERS` with exact zone counts and `countEnemies()`.

- [ ] **Step 1: Write failing enemy and encounter tests**

```ts
import { describe, expect, it } from "vitest";
import { EnemyBrain } from "../../src/game/core/EnemyBrain";

describe("EnemyBrain", () => {
  it("chases at detection range and attacks only in range", () => {
    const brain = new EnemyBrain("melee");
    expect(brain.nextDecision(321)).toBe("wander");
    expect(brain.nextDecision(200)).toBe("chase");
    expect(brain.nextDecision(56)).toBe("attack");
  });
});
```

```ts
import { describe, expect, it } from "vitest";
import { countEnemies } from "../../src/game/systems/EncounterDirector";

describe("encounter composition", () => {
  it("contains 20 enemies and 51 pre-final HP", () => {
    expect(countEnemies()).toEqual({ total: 20, preFinalHp: 51 });
  });
});
```

- [ ] **Step 2: Run tests and verify failure**

Run: `pnpm vitest run tests/core/enemy-brain.test.ts tests/core/encounter.test.ts`

Expected: FAIL because modules are missing.

- [ ] **Step 3: Implement enemy thresholds and all seven zones**

Decision thresholds:

- Practice target always returns `wander`.
- Melee: attack at `<=56`, chase at `<=320`, otherwise wander.
- Ranged: attack at `<=340`, chase at `<=380`, otherwise wander.

Encounter data must encode:

```ts
[
  { id: "training", practice: 1, melee: 0, ranged: 0 },
  { id: "zone-1", practice: 0, melee: 2, ranged: 0 },
  { id: "zone-2", practice: 0, melee: 3, ranged: 0 },
  { id: "zone-3", practice: 0, melee: 2, ranged: 1 },
  { id: "zone-4", practice: 0, melee: 2, ranged: 2 },
  { id: "zone-5", practice: 0, melee: 3, ranged: 1 },
  { id: "final", practice: 0, melee: 2, ranged: 1 }
]
```

- [ ] **Step 4: Run all tests**

Run: `pnpm test`

Expected: all tests pass.

- [ ] **Step 5: Commit**

```powershell
git add src/game/core/EnemyBrain.ts src/game/systems/EncounterDirector.ts tests/core
git commit -m "feat: add enemy decisions and encounter composition"
```

---

### Task 6: Phaser Bootstrap, Procedural Art Base and Input

**Files:**
- Create: `vite.config.ts`
- Create: `playwright.config.ts`
- Create: `src/main.ts`
- Create: `src/game/scenes/BootScene.ts`
- Create: `src/game/scenes/PreloadScene.ts`
- Create: `src/game/scenes/LevelScene.ts`
- Create: `src/game/scenes/HudScene.ts`
- Create: `src/game/scenes/ResultScene.ts`
- Create: `src/game/systems/InputController.ts`
- Create: `src/game/ui/hud-state.ts`
- Create: `src/vite-env.d.ts`

**Interfaces:**
- Produces a running Phaser canvas with BootScene and PreloadScene.
- Produces named input methods: `movementVector()`, `aimPoint(camera)`,
  `consumeThrow()`, `consumeSpin()`, `consumeUltimate()`,
  `consumeDash()`, `isPausePressed()`.

- [ ] **Step 1: Write a failing browser smoke test**

```ts
import { expect, test } from "@playwright/test";

test("loads the game canvas", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("canvas")).toBeVisible();
  await expect(page.locator("#game-status")).toContainText("loading");
});
```

- [ ] **Step 2: Run and verify failure**

Run: `pnpm exec playwright install chromium`

Run: `pnpm e2e tests/e2e/game.spec.ts`

Expected: FAIL because the web app does not exist yet.

- [ ] **Step 3: Implement page shell and Phaser startup**

`index.html` contains a responsive `#game-shell`, a `canvas-host` and an
accessible `#game-status` region. `src/main.ts` creates:

```ts
new Phaser.Game({
  type: Phaser.AUTO,
  parent: "canvas-host",
  width: 1280,
  height: 720,
  backgroundColor: "#e8dfc6",
  physics: { default: "arcade", arcade: { debug: false } },
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH
  },
  scene: [BootScene, PreloadScene, LevelScene, HudScene, ResultScene]
});
```

PreloadScene generates fallback textures for parchment, player, melee, ranged,
practice target, boomerang and projectile using Phaser Graphics. This guarantees
that gameplay is testable before final raster assets are added.

LevelScene, HudScene and ResultScene are minimal compilable scene shells in this
task. They render the required loading/status text and are expanded in Tasks 7-9.

- [ ] **Step 4: Implement one-shot input edges**

Use private booleans for throw, spin, ultimate and dash. Bind key down handlers,
return `true` once from the corresponding `consume*` method, and reset on keyup.
Movement returns a normalized vector. Space and navigation keys call
`preventDefault` only while the canvas has focus.

- [ ] **Step 5: Run the smoke test and TypeScript**

Run: `pnpm e2e tests/e2e/game.spec.ts`

Run: `pnpm exec tsc --noEmit`

Expected: both commands exit 0.

- [ ] **Step 6: Commit**

```powershell
git add index.html src vite.config.ts playwright.config.ts tests/e2e
git commit -m "feat: bootstrap Phaser shell and input"
```

---

### Task 7: Player, Boomerang and Core Combat Integration

**Files:**
- Create: `src/game/entities/PlayerEntity.ts`
- Create: `src/game/entities/BoomerangEntity.ts`
- Create: `src/game/scenes/LevelScene.ts`
- Create: `src/game/scenes/HudScene.ts`
- Modify: `src/game/config/gameplay.ts`
- Create: `tests/e2e/core-combat.spec.ts`

**Interfaces:**
- Consumes `BoomerangModel`, `AbilityModel`, `PlayerHealth`.
- Produces hooks used by enemies:
  `damagePlayer(amount: number, sourceX: number, sourceY: number): boolean`,
  `isPlayerInvulnerable(): boolean`, `onEnergyChanged(value: number): void`.

- [ ] **Step 1: Add failing browser assertions**

```ts
test("supports movement throw catch and dash", async ({ page }) => {
  await page.goto("/");
  await page.locator("canvas").click({ position: { x: 640, y: 360 } });
  const initial = await page.evaluate(() => window.__GAME_DEBUG__.snapshot());
  await page.keyboard.down("KeyD");
  await page.waitForTimeout(250);
  await page.keyboard.up("KeyD");
  const moved = await page.evaluate(() => window.__GAME_DEBUG__.snapshot());
  expect(moved.playerX).toBeGreaterThan(initial.playerX);
  await page.mouse.click(900, 360);
  await page.waitForTimeout(100);
  expect((await page.evaluate(() => window.__GAME_DEBUG__.snapshot())).boomerangPhase)
    .not.toBe("ready");
  await page.keyboard.press("ShiftLeft");
  await page.waitForTimeout(150);
  expect((await page.evaluate(() => window.__GAME_DEBUG__.snapshot())).dashCooldownMs)
    .toBeGreaterThan(0);
});
```

- [ ] **Step 2: Run and verify it fails**

Run: `pnpm e2e tests/e2e/core-combat.spec.ts`

Expected: FAIL because debug snapshot and combat integration are missing.

- [ ] **Step 3: Implement player movement and dash**

- Set a circular Arcade body with radius 18.
- Movement uses `GAMEPLAY.player.moveSpeed`.
- Dash captures the direction on input and moves for exactly 100 ms.
- During dash, movement input cannot change direction.
- Add HUD-visible cooldown state.
- World bounds keep the player inside 4200x960.

- [ ] **Step 4: Implement boomerang rendering and motion**

- Boomerang follows the player in READY.
- Throw starts from player center in mouse aim direction.
- Render a rotating 28 px boomerang.
- Update the pure model with scene delta.
- Draw a faint 120 px aim guide while READY.
- On F activation, set player position to boomerang point, show spin radius and
  after 500 ms return to READY.

- [ ] **Step 5: Expose a read-only test snapshot**

`window.__GAME_DEBUG__` is available only when `import.meta.env.DEV` or
Playwright sets `?test=1`. It returns player and boomerang coordinates, phase,
HP, energy, cooldowns and enemy count. It must not expose mutation methods.

- [ ] **Step 6: Run tests**

Run: `pnpm e2e tests/e2e/core-combat.spec.ts`

Expected: PASS.

- [ ] **Step 7: Commit**

```powershell
git add src tests/e2e
git commit -m "feat: integrate player boomerang and dash"
```

---

### Task 8: Enemies, Projectiles, Damage and F

**Files:**
- Create: `src/game/entities/EnemyEntity.ts`
- Create: `src/game/entities/Projectile.ts`
- Modify: `src/game/scenes/LevelScene.ts`
- Modify: `src/game/systems/EncounterDirector.ts`
- Create: `tests/e2e/enemies-and-abilities.spec.ts`

**Interfaces:**
- Consumes `EnemyBrain`, encounter data and damage hooks from Task 7.
- Produces enemy overlap damage, telegraphed attacks, projectile expiry,
  actual-damage energy and F area damage.

- [ ] **Step 1: Write failing enemy scenario**

```ts
test("damages an enemy once per spin and grants energy", async ({ page }) => {
  await page.goto("/?test=1");
  await page.evaluate(() => window.__GAME_DEBUG__.startScenario("spin-hit"));
  const before = await page.evaluate(() => window.__GAME_DEBUG__.snapshot());
  await page.keyboard.press("KeyF");
  await page.waitForTimeout(700);
  const after = await page.evaluate(() => window.__GAME_DEBUG__.snapshot());
  expect(after.energy - before.energy).toBe(2);
  expect(before.enemyHp - after.enemyHp).toBe(2);
});
```

- [ ] **Step 2: Run and verify failure**

Run: `pnpm e2e tests/e2e/enemies-and-abilities.spec.ts`

Expected: FAIL because enemies and test scenarios are missing.

- [ ] **Step 3: Implement shared enemy presentation**

- Practice target never moves or attacks.
- Melee and ranged enemies use the approved AI thresholds.
- WINDUP changes silhouette and color for at least 300 ms.
- Enemy body overlap calls `damagePlayer(1, enemyX, enemyY)`.
- Enemy death removes collider and AI immediately.
- No enemy hit-stun; attacks only stop by death.

- [ ] **Step 4: Implement ranged projectiles**

- Fire toward the player position captured at attack time.
- Use no homing.
- Destroy on player contact, world boundary or 480 px travelled.
- If player is invulnerable, still destroy the projectile without HP loss.

- [ ] **Step 5: Integrate all damage sources**

- Boomerang overlap uses `canDamage` and `markDamaged`.
- F spin uses a set of enemy IDs for one 2-damage hit each per cast.
- Enemy damage reports actual health removed to `AbilityModel`.
- HUD energy changes immediately.

- [ ] **Step 6: Run all automated checks**

Run: `pnpm test`

Run: `pnpm e2e tests/e2e/enemies-and-abilities.spec.ts`

Expected: PASS.

- [ ] **Step 7: Commit**

```powershell
git add src tests/e2e
git commit -m "feat: implement enemies damage and spin attack"
```

---

### Task 9: Level, Tutorial, HUD, Result and Audio

**Files:**
- Create: `src/game/systems/TutorialDirector.ts`
- Create: `src/game/systems/AudioController.ts`
- Create: `src/game/scenes/ResultScene.ts`
- Modify: `src/game/scenes/LevelScene.ts`
- Modify: `src/game/scenes/HudScene.ts`
- Create: `tests/e2e/full-level.spec.ts`

**Interfaces:**
- Consumes enemy defeat and energy events.
- Produces the complete 20-enemy level, tutorial prompts, victory, defeat,
  restart, pause and procedural SFX.

- [ ] **Step 1: Write the failing full-level test**

```ts
test("defeats all twenty enemies and shows victory", async ({ page }) => {
  await page.goto("/?test=1");
  await page.evaluate(() => window.__GAME_DEBUG__.completeLevelForTest());
  await expect(page.locator("#game-status")).toContainText("victory");
});
```

- [ ] **Step 2: Run and verify failure**

Run: `pnpm e2e tests/e2e/full-level.spec.ts`

Expected: FAIL because level completion and result flow are missing.

- [ ] **Step 3: Implement encounter spawning and level completion**

Place the seven groups at:

- training center x=500
- zone 1 x=1000
- zone 2 x=1550
- zone 3 x=2150
- zone 4 x=2750
- zone 5 x=3300
- final x=3950

Spawn each zone when the player enters 500 px. Victory is accepted only when all
20 tracked enemies are dead.

- [ ] **Step 4: Implement tutorial cards**

Teach WASD, aim/LMB/catch, Shift, F, ranged dodging and Space at the events
defined by the spec. Cards do not pause gameplay and disappear only after their
specific completion event or zone clear.

- [ ] **Step 5: Implement HUD and result screens**

Display three hearts, 0-50 energy, F and dash cooldowns, ultimate timer, control
legend, reticle state and tutorial cards. Victory displays time, damage taken
and ultimate uses. Defeat displays retry instructions.

- [ ] **Step 6: Add procedural SFX**

Use Web Audio oscillators and short generated envelopes for throw, hit, catch,
dash, spin, ultimate start/end, player damage and victory/defeat. Unlock audio on
the first pointer or keyboard input. Do not require external audio files.

- [ ] **Step 7: Run tests**

Run: `pnpm test`

Run: `pnpm e2e`

Expected: all tests pass and victory status appears.

- [ ] **Step 8: Commit**

```powershell
git add src tests/e2e
git commit -m "feat: complete level tutorial HUD and audio"
```

---

### Task 10: Final Visual Assets and Production Polish

**Files:**
- Create: `public/assets/game-atlas.png`
- Create: `public/assets/game-atlas.json`
- Create: `public/assets/readme.md`
- Modify: `src/game/scenes/PreloadScene.ts`
- Modify: `src/game/entities/PlayerEntity.ts`
- Modify: `src/game/entities/BoomerangEntity.ts`
- Modify: `src/game/entities/EnemyEntity.ts`
- Modify: `src/game/entities/Projectile.ts`
- Modify: `README.md`
- Create: `tests/e2e/visual-smoke.spec.ts`

**Interfaces:**
- Consumes the accepted geological field-notebook direction.
- Produces final raster sprites and code-native map polish while retaining
  procedural fallbacks.

- [ ] **Step 1: Generate and QA a representative hero/target sheet**

Use the `create-game-assets` workflow and `imagegen` to create a coherent raster
sheet for player, practice target, shale crawler and prism beacon. Verify exact
dimensions, transparency and native-scale readability. Record source and editing
provenance in `public/assets/readme.md`.

- [ ] **Step 2: Integrate the atlas**

Load `game-atlas.png` with `game-atlas.json`. Replace procedural entity textures
without changing gameplay geometry. Keep procedural textures as loading and
error fallbacks.

- [ ] **Step 3: Add final map and HUD styling**

Draw parchment contours, strata, survey arrows and world boundaries with Phaser
Graphics or SVG-derived textures. Add hit flashes, floating damage, catch spark,
ultimate trail, reduced-motion screen-shake mode and high-contrast reticle.

- [ ] **Step 4: Write the visual smoke test**

```ts
test("renders final game without console errors", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  await page.goto("/");
  await expect(page.locator("canvas")).toBeVisible();
  await page.waitForTimeout(1500);
  expect(errors).toEqual([]);
});
```

- [ ] **Step 5: Write project README**

Document install, `pnpm dev`, controls, test commands, build output, art
provenance, browser support and the fact that the game is entirely client-side.

- [ ] **Step 6: Run final verification**

Run: `pnpm verify`

Run: `pnpm e2e`

Run: `git status --short`

Expected: verification and E2E exit 0; worktree is clean after the final commit.

- [ ] **Step 7: Commit**

```powershell
git add public src README.md tests/e2e
git commit -m "feat: polish final game art and presentation"
```

---

## Self-Review

### Specification Coverage

| Spec area | Implementing tasks |
|---|---|
| 1280x720 viewport and 4200x960 world | 1, 6, 7 |
| WASD, mouse aim, LMB, F, Space, Shift | 6, 7, 8 |
| Player 3 HP and 0.8 s hit protection | 4, 7, 8 |
| Boomerang path, return and 0.3 s enemy lock | 3, 7, 8 |
| F teleport/spin/invulnerability/cooldown | 4, 7, 8 |
| Ultimate energy, speed and F cooldown | 2, 4, 7, 8 |
| Dash direction/duration/invulnerability | 4, 7 |
| Melee and ranged AI | 5, 8 |
| 20-enemy first level and tutorials | 5, 8, 9 |
| HUD, result and pause | 6, 7, 9 |
| Art, audio, accessibility and polish | 9, 10 |
| Unit, integration and browser tests | 2-10 |
| Static build and README | 1, 10 |

### Placeholder Check

This plan contains no unresolved design placeholder. All exact gameplay values,
file responsibilities, interfaces, commands and expected results are defined.

### Type Consistency

- `Vec2` is used for positions and directions.
- Time values crossing models are milliseconds.
- Speed values are pixels per second.
- `BoomerangPhase` values are `ready`, `outbound`, `returning` and `spinning`.
- `EnemyKind` values are `melee`, `ranged` and `practice`.
- HUD and debug snapshots read values from models; they never own combat truth.
