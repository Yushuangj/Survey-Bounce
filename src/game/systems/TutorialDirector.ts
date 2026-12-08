export type TutorialId =
  | "move"
  | "aim"
  | "dash"
  | "spin"
  | "ranged"
  | "ultimate";

export type TutorialCard = {
  readonly id: TutorialId;
  readonly title: string;
  readonly body: string;
};

const TUTORIALS: Record<TutorialId, TutorialCard> = {
  move: {
    id: "move",
    title: "01 · 样带移动",
    body: "WASD 移动。沿测绘样带向右推进。",
  },
  aim: {
    id: "aim",
    title: "02 · 回旋镖",
    body: "鼠标瞄准，左键投掷；回旋镖接回后才能再次投掷。",
  },
  dash: {
    id: "dash",
    title: "03 · Shift 闪避",
    body: "按方向键朝该方向闪避；未按方向时朝鼠标方向。持续 0.1 秒，冷却 1 秒。",
  },
  spin: {
    id: "spin",
    title: "04 · F 瞬移旋转",
    body: "回旋镖飞行中按 F，瞬移到镖的位置并旋转攻击。",
  },
  ranged: {
    id: "ranged",
    title: "05 · 观察前摇",
    body: "棱镜信标先充能再沿直线发射。看清方向后用 Shift 闪避。",
  },
  ultimate: {
    id: "ultimate",
    title: "06 · Space 终极勘测",
    body: "能量已满。按 Space 消耗 50 能量，10 秒内强化回旋镖速度与 F 冷却。",
  },
};

export class TutorialDirector {
  private readonly activeIds: TutorialId[] = [];
  private readonly completedIds = new Set<TutorialId>();

  constructor(
    private readonly onChange: (cards: readonly TutorialCard[]) => void,
  ) {}

  request(id: TutorialId): void {
    if (
      this.completedIds.has(id) ||
      this.activeIds.includes(id)
    ) {
      return;
    }

    this.activeIds.push(id);
    this.emit();
  }

  complete(id: TutorialId): void {
    if (this.completedIds.has(id)) {
      return;
    }

    this.completedIds.add(id);
    const index = this.activeIds.indexOf(id);
    if (index >= 0) {
      this.activeIds.splice(index, 1);
    }
    this.emit();
  }

  completeAll(): void {
    for (const card of Object.values(TUTORIALS)) {
      this.completedIds.add(card.id);
    }
    this.activeIds.length = 0;
    this.emit();
  }

  get cards(): readonly TutorialCard[] {
    return this.activeIds.map((id) => TUTORIALS[id]);
  }

  private emit(): void {
    this.onChange(this.cards);
  }
}
