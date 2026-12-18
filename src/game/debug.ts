import type { Camera } from "./camera";
import { Enemy } from "./core/Encounter";
import type { Run } from "./core/Run";
import { GAMEPLAY } from "./config/gameplay";
type Scenario =
  | "spin-hit"
  | "throw-hit"
  | "ranged-shot"
  | "enemy-hit-slow"
  | "melee-attack"
  | "ranged-attack";
export function debugApi(
  current: () => Run,
  mode: () => string,
  restart: () => void,
  camera: Camera,
) {
  return {
    snapshot() {
      const r = current(),
        e = r.enemies[0],
        s = r.shots[0],
        speed = GAMEPLAY.rangedEnemy.projectileSpeed;
      return {
        assetMode: "painted",
        cameraX: camera.x,
        cameraY: camera.y,
        weapon: r.spear.held ? "spear" : "blade",
        spear: { ...r.spear },
        gate: r.gate,
        goal: r.direction,
        cleared: r.cleared,
        progress: r.progress,
        fighting: r.fighting,
        preview: r.preview,
        heals: r.heals,
        spinHits: r.spinHits,
        mode: mode(),
        stage: r.stage,
        wave: r.wave,
        elapsed: r.elapsed,
        transition: r.transition,
        playerX: r.p.x,
        playerY: r.p.y,
        lockedRange: r.disc.lockedRange,
        throwOrigin: { ...r.disc.origin },
        boomerangX: r.disc.position.x,
        boomerangY: r.disc.position.y,
        boomerangPhase: r.disc.phase,
        health: r.health.current,
        maxHealth: r.health.maximum,
        energy: r.skill.energy.value,
        maxEnergy: GAMEPLAY.ultimate.maxEnergy,
        fCooldownMs: r.skill.fCooldown.remainingMs,
        dashCooldownMs: r.skill.dashCooldown.remainingMs,
        spinRemainingMs: r.spin,
        ultimateRemainingMs: r.skill.ultimateRemainingMs,
        enemyCount: r.enemies.length,
        enemyHp: e?.hp ?? 0,
        firstEnemySpeed: e?.speed ?? 0,
        firstEnemySlowRemainingMs: e?.slow ?? 0,
        firstEnemyFlashRemainingMs: e?.flash ?? 0,
        firstEnemyAttackMotionRemainingMs: e?.attack ?? 0,
        firstEnemyAlpha: e?.alpha ?? 1,
        firstEnemyScaleX: e?.scale ?? 1,
        hitEffectCount: r.effects.filter(
          (f) => f.type === "hit" || f.type === "double",
        ).length,
        enemyAttackEffectCount: r.effects.filter(
          (f) => f.type === "slash" || f.type === "shot",
        ).length,
        projectileCount: r.shots.length,
        projectileX: s?.x ?? 0,
        projectileY: s?.y ?? 0,
        projectileVelocityX: s ? Math.cos(s.angle) * speed : 0,
        projectileVelocityY: s ? Math.sin(s.angle) * speed : 0,
        paused: mode() === "pause",
        returns: r.returns,
        throws: r.throws,
        windup: r.windup,
        hurtTime: r.hurtTime,
        blinkTarget: r.blinkTarget(),
        wait: r.wait,
        taken: r.taken,
        targets: r.enemies.map(
          ({ x, y, kind, hp, windup, home, boss, role, ai, falcon }) => ({
            x,
            y,
            kind,
            hp,
            windup,
            role,
            tracking: ai.mode,
            memory: ai.memory,
            waypoint: ai.waypoint,
            marks: falcon?.marks ?? (ai.mark ? [ai.mark] : []),
            optional: !!home,
            state: boss?.state,
          }),
        ),
        shots: r.shots.map((s) => ({ ...s })),
      };
    },
    training(stage: number) {
      restart();
      const r = current();
      r.stage = stage;
      r.retry();
      r.skill.addActualDamage(25);
      camera.follow(r.p, 1500);
    },
    defeatForTest() {
      current().health.tryDamage(3, current().clock);
      current().status = "defeat";
    },
    startScenario(name: Scenario) {
      restart();
      const r = current();
      const enemy = new Enemy(
        100,
        name.startsWith("ranged")
          ? "ranged"
          : name === "enemy-hit-slow" || name === "melee-attack"
            ? "melee"
            : "practice",
        550,
        360,
        3,
      );
      r.enemies = [enemy];
      if (name === "spin-hit") {
        enemy.x = 372;
        r.disc.throwAt(r.p, { x: 0, y: -1 }, 0);
        r.disc.update(100, r.p);
      }
      if (name === "enemy-hit-slow") r.hit(enemy, "outbound", r.p);
      if (name === "melee-attack" || name === "ranged-attack") {
        if (name === "melee-attack") enemy.x = 350;
        enemy.fire(r);
      }
      if (name === "ranged-shot") {
        enemy.x = 700;
        enemy.fire(r);
        r.enemies = [new Enemy(101, "practice", 900, 360, 3)];
      }
    },
  };
}
declare global {
  interface Window {
    __GAME_DEBUG__?: ReturnType<typeof debugApi>;
  }
}
