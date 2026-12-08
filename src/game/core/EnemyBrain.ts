import { GAMEPLAY } from "../config/gameplay";
import type { EnemyKind } from "../types";

export type EnemyDecision = "wander" | "chase" | "attack";

export class EnemyBrain {
  constructor(readonly kind: EnemyKind) {}

  nextDecision(distanceToPlayer: number): EnemyDecision {
    if (this.kind === "practice") {
      return "wander";
    }

    const tuning =
      this.kind === "melee" ? GAMEPLAY.meleeEnemy : GAMEPLAY.rangedEnemy;
    const safeDistance = Math.max(0, distanceToPlayer);

    if (safeDistance <= tuning.attackRange) {
      return "attack";
    }

    if (safeDistance <= tuning.detectRadius) {
      return "chase";
    }

    return "wander";
  }
}
