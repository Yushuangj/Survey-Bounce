# 回旋勘测 · Survey Bounce 0.5.2

一款俯视角四刃冒险游戏。投出飞刃后横移，让同一个目标再吃一次回程攻击。也可以按 F 越过障碍，瞬移到飞刃位置发动旋风斩。

A top-down action adventure with a returning blade, a five-region campaign and a two-player PvPvE arena. Offline solo and private WebSocket rooms share combat rules.

## 0.5.2 顺风投刃

朝跑动方向出手，可延长飞刃去程。等飞刃离手后再变向，射程会保留。动作、围巾、光照与音效在单机和竞技共用。设置里的「人声」调至 0 可关闭动作发声。

## 切换渲染后端

[WebGL 2 直启版](output/052/Survey-Bounce-WebGL.html)优先启用 WebGL 2，具体设备由浏览器选择。标准版默认 Canvas。打开主菜单的游戏设置，点击渲染模式旁的按钮后页面重新加载。多人竞技大厅也有切换按钮，请在进房前使用。当前模式在按钮上显示。直接打开带 `?render=gl` 的网址可尝试 WebGL 2，带 `?render=canvas` 可强制兼容模式。点击刷新不会将当前对局保存至磁盘。

[渲染和实测记录](docs/GALE_052.md) · [单机实机截图](output/052/wind-1280.png)

## 开始游戏
- **单人**：用桌面 Chrome 或 Edge 打开 [Survey-Bounce.html](output/052/Survey-Bounce.html)。按 Enter 开始，无需服务器。
- **联机**：房主解压 Windows x64 便携包，双击 lan.cmd，同网朋友用 LAN 网址加入。异地可主动运行 public.cmd 并确认临时公网共享。创建房间后分享网址与六位房间码。结束用 stop.cmd。
- 电脑键鼠操作，暂不支持触屏。WASD 移动，左键投掷，F 旋风，Shift 闪避，Space 爆发，Esc 设置。竞技中 1–4 购买强化。

![双生遗迹](output/052/arena.jpg)

[操作与玩法](docs/GAME_DESIGN.md) · [开服与发布](docs/RELEASE_GUIDE.md) · [联机说明](docs/NETWORKING.md)

## 本地开发
使用 Node 24 与 pnpm 11，先检查项目级 .npmrc 的 E 盘路径。源码包不含 node_modules。

```powershell
pnpm install --frozen-lockfile
pnpm dev
```

生产构建、房间服务和验证分别使用以下命令。pnpm host 会持续运行，请另开终端执行其余检查。

```powershell
pnpm verify
pnpm host:build
pnpm host
pnpm e2e
node tools/duel.mjs --full
```

0.5.2 的构建与测试产物位于 output/052。直接从 Git 检出时需自行构建。历史文件 output/Survey-Bounce.html 仍是旧版。

## 工程档案
[架构](docs/ARCHITECTURE.md) · [性能](docs/PERFORMANCE_REPORT.md) · [测试](docs/TEST_REPORT.md) · [技术债](docs/TECHNICAL_DEBT.md) · [路线](docs/ROADMAP.md) · [变更](docs/CHANGELOG.md)

[开发日志](docs/DEV_LOG.md) · [AI 协作](docs/AI_DEVELOPMENT_LOG.md) · [资源许可](docs/ASSET_LICENSES.md) · [展示建议](docs/PORTFOLIO.md) · [文件清单](docs/FILES.md)
