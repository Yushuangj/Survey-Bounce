# 回旋勘测 0.4 验收记录

2026-12-12，Windows，Playwright Chromium。离线游戏位于 output/Survey-Bounce.html，双击打开，按 Enter 开始。0.3 备份为 output/Survey-Bounce-0.3.html。

## 规则与构建

- npm run verify 通过 TypeScript、13 个文件共 41 项 Vitest 测试、生产构建与单文件打包。Vite 提示单包较大，源于将引擎和媒体嵌进离线文件。
- 测试覆盖半径 40 刚好相切与差 0.01 的判定、双程去重、爆发飞行、70 毫秒蓄势与改向、提前按 F、闪避取消、暂停清空、100 组连续操作、1 秒保护与墙边击退、跨石瞬移、落点在石内及锁区边界。
- 开发场景近战受击后，角色横坐标由 300 退至 280，生命从 3 降至 2。受击后约 96 毫秒的截帧见 [受击](../output/04-impact.jpg)。

## 浏览器和离线版

- npm run e2e 共 17 项全部通过。虚拟时钟下用键盘和鼠标走完五区，开发快照仅供读取。最终一次用时 245.87 秒，投掷 253 次，回程命中 235 次，受伤 15 次，在幽光水境重试 1 次，最终击败裂脊岩兽并重新开始。自动操作的用时不能代表首次游玩的难度。
- node tools/check-portable.cjs 通过。以 file URL 在断网模式打开单文件，两个窗口尺寸皆无 HTTP 请求和脚本异常。分别检查开始、移动、投掷、旋风斩、暂停、设置与恢复。
- 1280×720 和 1920×1080 窗口各采样约 405 帧，均约 60 FPS，帧间隔 P95 为 16.7 毫秒。两组结束时画布内部宽度均为 1280。大窗口触发自适应降分辨率，结果不能视为原生 1080p 稳定 60 FPS。
- node tools/check-audio.mjs 通过，覆盖音频解码、声像与飞行音高。音色喜好和动作主观手感仍需真人试玩。

## 画面

[标题](../output/04-cover.jpg) · [蓄势](../output/04-draw.jpg) · [飞刃](../output/04-blade.jpg) · [旋风斩](../output/04-spin.jpg) · [熔岩红晶](../output/04-area-4.png) · [图标](../public/blade-128.png)

日志位于 output 下的 04-verify.log、04-final.log、04-offline-final.log 和 04-audio.log。
