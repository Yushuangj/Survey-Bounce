import { options } from "./look";
export type View = {
  settings?: boolean;
  mode: "title" | "play" | "pause" | "victory" | "defeat";
  spear: boolean;
  other: number;
  chapterMs: number;
  attempts: number[];
  rushing: boolean;
  stage: number;
  name: string;
  hp: number;
  maxHp: number;
  energy: number;
  ultimate: number;
  dash: number;
  spin: number;
  elapsed: number;
  combo: number;
  best: number;
  returns: number;
  taken: number;
  boss: number;
  bossMax: number;
  tip: string;
  shake: boolean;
  flash: boolean;
  volume: number;
  music: number;
  ambience: number;
  left: number;
};

const controls = `<div class="controls">
  <span><kbd>WASD</kbd>移动</span><span><kbd>左键</kbd>攻击</span><span><kbd>Q</kbd>换武</span>
  <span><kbd>F</kbd>武技</span><span><kbd>Shift</kbd>闪避</span>
  <span><kbd>Space</kbd>爆发</span>
</div>`;

const title = `<section class="title">
  <h1 aria-label="回旋勘测"><small>✦　风 途 纪 行　✦</small>回旋勘测<span>SURVEY BOUNCE</span></h1>
  <div class="choices"><button class="primary" data-action="start">单人冒险 <kbd>Enter</kbd></button>
  <button data-action="arena">多人竞技</button><button data-action="settings">游戏设置</button></div>
  ${controls}
</section>`;

const hud = `<section class="hud">
  <div class="top">
    <div class="panel vitals">
      <div class="life">生命<div id="hearts"></div></div>
      <div class="charge">能量<div class="bar"><i id="energy"></i></div><b id="energy-count"></b></div>
    </div>
    <div class="panel zone"><div><b id="stage"></b> <span id="name"></span></div>
      <small id="remaining"></small><div id="enemy" class="bar"><i id="boss"></i></div></div>
    <div class="right"><div id="combo"></div><div class="clock panel"><time id="elapsed"></time>
      <button data-action="pause" aria-label="暂停 Esc" title="暂停 (Esc)">Ⅱ</button></div>
    </div>
  </div>
  <div class="bottom">
    <div class="panel skills"><span><kbd>Q</kbd><b id="weapon"></b></span>
      <span><kbd>F</kbd><b id="spin"></b></span>
      <span><kbd>Shift</kbd><b id="dash"></b></span>
      <span><kbd>Space</kbd><b id="ultimate"></b></span>
    </div>
    <div class="panel" id="tip"></div>
  </div>
</section>`;

const two = (value: number) => String(value).padStart(2, "0");
const clock = (ms: number) =>
  two(Math.floor(ms / 60000)) + ":" + two(Math.floor(ms / 1000) % 60);
const delay = (ms: number) => (Math.ceil(ms / 100) / 10).toFixed(1) + "s";

function modal(s: View) {
  const paused = s.mode === "pause";
  const won = s.mode === "victory";
  const stats = [
    ["勘测用时", clock(s.elapsed)],
    ["最高连击", s.best],
    ["回程命中", s.returns],
    ["受伤次数", s.taken],
    ...(won && s.stage === 8
      ? [
          [
            "两章用时",
            clock(s.chapterMs) + " / " + clock(s.elapsed - s.chapterMs),
          ],
          ["首领挑战", s.attempts.map((n) => n + 1).join(" / ")],
        ]
      : []),
  ];
  return `<section class="overlay">
    <div class="dialog panel">
      <div class="eyebrow">${s.settings ? "OPTIONS" : paused ? "PAUSED" : won ? "SURVEY COMPLETE" : "SURVEY FAILED"}</div>
      <h2>${s.settings ? "游戏设置" : paused ? "勘测暂停" : won ? (s.stage === 4 ? "第一章完成" : "勘测完成") : "勘测失败"}</h2>
      <div class="location">区域 ${two(s.stage + 1)}　<span id="location-name"></span></div>
      ${
        paused
          ? `${options()}<div class="options">
        <div><span>音效</span><button data-action="volume-" aria-label="降低音量">−</button>
          <b id="volume"></b><button data-action="volume+" aria-label="提高音量">+</button></div>
        <div><span>音乐</span><button data-action="music-" aria-label="降低音乐">−</button><b id="music"></b><button data-action="music+" aria-label="提高音乐">+</button></div>
        <div><span>环境声</span><button data-action="ambience-" aria-label="降低环境声">−</button><b id="ambience"></b><button data-action="ambience+" aria-label="提高环境声">+</button></div>
        <div><span>画面震动</span><button id="shake" aria-label="画面震动" data-action="shake"></button></div>
        ${s.settings ? `<div><span>渲染模式 · 切换后重载</span><button data-action="renderer">${document.querySelector("canvas[data-backend]")?.getAttribute("data-backend") === "webgl2" ? "WebGL 2" : "Canvas"}</button></div>` : ""}
        <div><span>闪光效果</span><button id="flash" aria-label="闪光效果" data-action="flash"></button></div>
      </div>`
          : `<dl>${stats
              .map(
                ([label, value]) =>
                  `<div><dt>${label}</dt><dd>${value}</dd></div>`,
              )
              .join("")}</dl>`
      }
      <button class="primary" data-action="${paused ? "resume" : won ? "restart" : "retry"}">
        ${s.settings ? "返回主菜单" : paused ? "继续勘测" : won ? "再玩一次" : "从检查点重试"} <kbd>${paused ? "Esc" : "R"}</kbd>
      </button>
      ${won || s.settings ? "" : '<button class="restart" data-action="restart">从头开始</button>'}
    </div>
    ${paused ? controls : ""}
  </section>`;
}

export class Interface {
  private readonly root = document.querySelector<HTMLElement>("#ui")!;
  private mode?: View["mode"];
  private nodes = new Map<string, HTMLElement>();
  private lastHp = "";

  constructor(send: (action: string) => void) {
    this.root.addEventListener("click", (event) => {
      const button = (event.target as Element).closest("button");
      if (button?.dataset.action) {
        button.blur();
        send(button.dataset.action);
      }
    });
  }

  private node(id: string) {
    return this.nodes.get(id)!;
  }

  private label(id: string, value: string) {
    const node = this.node(id);
    if (node.textContent !== value) node.textContent = value;
  }

  update(s: View) {
    if (this.mode !== s.mode) {
      this.mode = s.mode;
      this.lastHp = "";
      this.root.innerHTML =
        s.mode === "play" ? hud : s.mode === "title" ? title : modal(s);
      this.nodes.clear();
      this.root
        .querySelectorAll<HTMLElement>("[id]")
        .forEach((node) => this.nodes.set(node.id, node));
      if (this.nodes.has("location-name")) this.label("location-name", s.name);
    }

    if (s.mode === "pause") {
      this.label("volume", two(s.volume));
      this.label("music", two(s.music));
      this.label("ambience", two(s.ambience));
      for (const key of ["shake", "flash"] as const) {
        this.label(key, s[key] ? "开启" : "关闭");
        const button = this.node(key);
        if (button.getAttribute("aria-pressed") !== String(s[key]))
          button.setAttribute("aria-pressed", String(s[key]));
      }
    }
    if (s.mode !== "play") return;

    const hp = s.hp + "/" + s.maxHp;
    if (this.lastHp !== hp) {
      this.lastHp = hp;
      this.node("hearts").setAttribute("aria-label", "生命 " + hp);
      this.node("hearts").innerHTML = Array.from(
        { length: s.maxHp },
        (_, i) =>
          `<i class="${i + 1 <= s.hp ? "full" : i < s.hp ? "half" : ""}"></i>`,
      ).join("");
    }
    this.label("stage", two(s.stage + 1));
    this.label("name", s.name);
    this.label("elapsed", clock(s.elapsed));
    this.label(
      "remaining",
      s.boss > 0
        ? (s.stage === 8 ? "雷翼巨隼 " : "裂脊岩兽 ") + s.boss + "/" + s.bossMax
        : s.left > 0
          ? "关键战 · " + s.left
          : "区域已清理",
    );
    this.label("combo", s.combo > 1 ? s.combo + " 连击" : "");
    this.label("energy-count", s.energy + "/25");
    this.node("energy").style.width = Math.min(100, s.energy * 4) + "%";
    const enemy = this.node("enemy");
    if (enemy.hidden !== s.boss <= 0) enemy.hidden = s.boss <= 0;
    if (s.boss > 0)
      this.node("boss").style.width = (100 * s.boss) / s.bossMax + "%";
    this.label("dash", s.dash > 0 ? delay(s.dash) : "闪避");
    this.label(
      "weapon",
      (s.spear ? "长枪" : "四刃") + (s.other ? " · " + delay(s.other) : ""),
    );
    this.label(
      "spin",
      s.spin > 0 ? delay(s.spin) : s.spear ? "回锋" : "旋风斩",
    );
    this.label(
      "ultimate",
      s.ultimate > 0
        ? (s.rushing ? "破阵 " : "爆发 ") + delay(s.ultimate)
        : s.spear
          ? "破阵连星"
          : "爆发",
    );
    this.node("ultimate").classList.toggle(
      "ready",
      s.energy >= 25 || s.ultimate > 0,
    );
    this.node("ultimate").classList.toggle(
      "ending",
      s.ultimate > 0 && s.ultimate <= 2000,
    );
    this.label("tip", s.tip);
  }
}
