# 回旋勘测 · Survey Bounce

[![Build and test](https://github.com/Yushuangj/Survey-Bounce/actions/workflows/verify.yml/badge.svg)](https://github.com/Yushuangj/Survey-Bounce/actions/workflows/verify.yml) · **0.6.0** · [风暴群岛](docs/STORM_06.md) · [English](#english) · [工程档案](docs/INDEX.md)

一款用键鼠操作的俯视角动作游戏。投出四刃后横移，让回程再穿过敌群。也可以在飞刃越过岩壁时按 F，瞬移到另一侧，打出旋风斩。

![晨曦营地的旋风斩 · Campaign](docs/media/wind-1280.png)

**单人冒险**从晨曦营地一路走到熔火神殿，击败岩兽后靠近中央传送门按 E，进入风暴群岛挑战雷翼巨隼。两章共九区，单机可随时在四刃与长枪间切换。**双人竞技**在双生遗迹展开五分钟的 1v1vE。玩家可以争夺野怪、升级能力，或在中央首领出现时伏击对手。

![双生遗迹 · Arena](docs/media/arena.jpg)

| 按键 / Input | 功能 / Action |
|---|---|
| WASD · 鼠标 / Mouse | 移动与瞄准 / Move and aim |
| 左键 / Left click | 投刃或枪刺 / Throw or thrust |
| Q | 单机换武 / Swap weapons in adventure |
| F | 瞬移旋击或正面格挡反刺 / Blink slash or frontal parry |
| E / X | 传送门前进入群岛或结束本章 / Enter the islands or finish chapter one |
| Shift | 闪避 / Dodge |
| Space | 爆发、回血并刷新 F / Burst, heal and reset F |
| 1–4 | 竞技强化 / Arena upgrades |
| Esc | 单机暂停，竞技仅打开设置 / Pause solo or open arena settings |

朝跑动方向投掷可以延长射程。普通状态下，站定投掷最远 360，全速同向约 597。离手时锁定，之后可自由转向控制回程。

## 本地运行 / Quick start

使用 Node.js 24 和 pnpm 11。项目的 packageManager 字段声明具体版本。Use Node.js 24 and pnpm 11 from the repository root.

~~~sh
git clone https://github.com/Yushuangj/Survey-Bounce.git
cd Survey-Bounce
pnpm install --frozen-lockfile
pnpm dev
~~~

打开终端显示的网址，按 Enter 开始。Open the printed URL and press Enter.

~~~sh
pnpm verify
pnpm host:build
pnpm host
~~~

- 构建后直接打开 output/06/Survey-Bounce-WebGL.html 或兼容版 Survey-Bounce.html，单机无需联网。构建产物不随 Git 检出。
- 联机访问 http://127.0.0.1:8787/#arena ，创建房间。默认只监听本机。局域网请改用 node output/06/host/server.cjs --lan 启动，同网朋友使用房主的局域网 IP 和六位房间码。停止服务按 Ctrl+C。详见[联机说明](docs/NETWORKING.md)。
- 浏览器回归需先运行 pnpm exec playwright install chromium，再运行 pnpm e2e。双端测试运行 node tools/duel.mjs。

## 工程与路线

Phaser 4 管理场景。TypeScript 战斗核心以 5 ms 固定步长运行。单机在浏览器模拟，竞技由 Node.js 与 ws 运行权威模拟。WebGL 2 分层绘制地形和精灵，Canvas 保留手绘细节和兼容回退。Vite 构建独立 HTML。

[0.5.2 实测](docs/GALE_052.md) · [性能数据](docs/media/comparison.csv) · [架构](docs/ARCHITECTURE.md) · [更新历史](docs/CHANGELOG.md)

后续计划从多武器切换开始，再探索非线性地图与存档、小队竞技、公开试玩及商业发行。详见[路线图](docs/ROADMAP.md)。

项目由个人主导设计、取舍和试玩。AI 辅助编程、标题插画、测试脚本及文档整理。四刃设计来自作者手绘草图。[开发记录](docs/AI_DEVELOPMENT_LOG.md) · [素材与许可](docs/ASSET_LICENSES.md)

## English

Survey Bounce is a top-down action game about controlling the return path of a spinning blade. Run into a throw to extend its reach, then sidestep to hit enemies again. Switch to a spear mid-flight to parry, counter and charge. Explore nine regions across two chapters offline or race a friend for points in a five-minute PvPvE arena.

Use the controls and setup commands above. After pnpm verify, open output/06/Survey-Bounce-WebGL.html offline. For multiplayer, build the host and run node output/06/host/server.cjs --lan on a trusted network. Open the arena URL above and share your LAN address and room code with a friend. The browser client needs no Node installation.

Phaser manages scenes, while TypeScript runs a shared fixed-step simulation in the browser or on an authoritative Node.js WebSocket server. Rendering combines WebGL 2 and Canvas. Vitest covers game rules and Playwright covers browser flows. Planned milestones include more weapons, branching exploration, saves, team modes and a commercial release.

This is a personal project with AI assistance for code, cover art, testing and documentation. The creator directs gameplay, visual choices and playtesting.

## 权利声明 / Rights

项目公开供展示与查阅，未授予项目级开源许可。原创内容保留权利，第三方组件遵循各自许可。

All rights reserved for original project content. No project-wide open-source license is granted. Third-party components remain subject to their respective terms.
