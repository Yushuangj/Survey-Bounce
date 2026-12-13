# 回旋勘测 · 风途纪行 0.4.1

一款单人俯视角动作冒险游戏。沿着金色路标，穿过晨曦营地、赤岩峡谷、遗迹矿谷与幽光水境，前往熔火神殿挑战裂脊岩兽。

## 开始冒险

用桌面 Chrome 或 Edge 打开 [0.4.1 单文件游戏](output/Survey-Bounce.html)，点击“开始勘测”或按 Enter。插画、音效和音乐均已嵌入，无需联网。工作区同时保留了 [0.3 对照版](output/Survey-Bounce-0.3.html)和 [0.2 对照版](output/Survey-Bounce-0.2.html)。如果刚从源码检出，按下方说明构建新版。

| 操作 | 用途 |
|---|---|
| WASD | 八向移动。横移可改变回程路线，清场后可以一直按住方向键 |
| 鼠标左键 | 蓄势 70 毫秒，按脱手时的准星投出四刃。蓄势时可移动和调整方向。接镖前 150 毫秒内点击可接续下一投 |
| Shift | 沿移动方向闪避。站定时朝准星方向闪避。蓄势时成功闪避会取消本次投掷 |
| F | 飞行中向白圈瞬移并施放旋风斩。可越过石头、墙和水面，落点自动修正到已解锁的安全地面。蓄势时提前按 F 会在飞刃脱手时立即施放 |
| 空格 | 消耗 25 能量，立即刷新 F 的冷却，恢复 1 颗心并开启 10 秒爆发。满血可开启，生命最多 3 颗 |
| Esc | 暂停或继续。分别调节音效、音乐、环境声，开关镜头震动和闪光 |
| R | 失败后从当前区域入口重试，胜利后重新开始 |

### 战斗技巧

- 四刃旋转直径 80，整个圆面都能命中。可以用刃尖擦过一排敌人，再横移控制回程。
- 受击时身体后仰并向远离敌人的方向滑开最多 20 个世界单位。1 秒保护期间可以移动、投掷和使用技能，受到其他攻击不会刷新保护。

- 普攻飞行 360 个世界单位后折返。普通去程和回程速度分别为 680 和 850，爆发时均为 1.35 倍。每个敌人每程只受击一次，去程已命中的敌人在回程受到额外伤害。
- F 的基础伤害为 3，攻击半径 120，旋转和无敌持续 200 毫秒。旋风残影可以继续消散至 450 毫秒。普通冷却 5 秒，爆发中缩至 1 秒。
- 爆发期间不能继续积攒能量。普通状态按实际扣除的敌方生命充能。受伤或超过 2.3 秒未继续命中会中断连击。
- 关键战开打前，红圈预告敌人的生成位置。波次间约有 0.9 秒可以调整站位，飞镖也会继续飞行。沿途小队可以绕开。关键战清完后，沿金色箭头走到下一区，途中可以折返。
- 同一区域每完成两波关键战回 1 颗心。首次进入下一区恢复满血并记录能量。重试恢复入口状态，保留本局统计。关闭页面或重新开始会清除本局进度。
- 岩兽的条形红区预告冲锋，圆形红区预告震波。横向闪避冲锋，利用 Shift 穿过震波。等它硬直后正面反击，或让飞镖从背后的熔岩红晶核折返。半血后留意连续出招。

## 构建与检查

开发环境为 Node.js 24、pnpm 11 和 Playwright Chromium。Windows 工作区使用 E 盘上的依赖和浏览器缓存。

```powershell
pnpm install --frozen-lockfile
pnpm dev
pnpm verify
pnpm e2e
```

- `pnpm verify` 运行 TypeScript、Vitest、Vite 生产构建及离线打包。只构建可用 `pnpm build`。静态部署使用 dist，离线版位于 output/Survey-Bounce.html。单文件包含全部媒体，构建时会有包体积提示。
- `pnpm e2e` 使用本地开发服务器。全流程测试从标题开始，读取开发模式的世界坐标和状态，通过键鼠投掷、移动和战斗。默认使用 Playwright 虚拟时钟，截图写入 output/04-area-0.png 至 output/04-area-4.png。设置环境变量 REALTIME=1 可按实时时钟运行。生产版不包含调试入口。
- 调整规则时先运行 `pnpm test`。重点检查 adventure、flow、checkpoints 和 technique 的定位、过渡、输入、回血与命中测试。实测记录见 [0.4 测试说明](docs/verification-0.4.md)。

## 项目结构

| 模块 | 职责 |
|---|---|
| src/game/world.ts 与 systems/EncounterDirector.ts | 连续路线、可通行范围、低矮岩石、编队与检查点 |
| core/Run.ts、control.ts、Encounter.ts、RockBeast.ts | 5 毫秒固定步长、移动技能、敌人和首领状态 |
| camera.ts 与 scenes/LevelScene.ts | 镜头跟随、坐标换算、输入和暂停 |
| terrain.ts、actors.ts、field.ts、whirlwind.ts | 地形分块缓存、动态透明角色图帧、场景与技能绘制 |
| interface.ts 与 src/styles.css | 标题、战斗界面、暂停、结算 |
| systems/AudioController.ts | 立体声飞行、混音、声音数量控制、音乐和环境声 |

场景基准为 1280×720。高分屏启动时最高为 1920×1080 内部渲染，持续帧耗时偏高时可降回基准，界面始终按窗口尺寸绘制。采用平滑插值，未启用像素化缩放。

## 素材来源

标题插画由 OpenAI 图像工具为本项目生成，新版插画位于 src/game/dawn041.png，保留旧版 dawn.png 供对照。角色、动作、地貌、技能和 UI 在项目中以原创 Canvas 路径、渐变、动效和 CSS 组成。探索及首领音乐为原创。挥动声使用 artisticdude 的 [Swishes Sound Pack](https://opengameart.org/content/swishes-sound-pack)，采用 [CC0](https://creativecommons.org/publicdomain/zero/1.0/) 许可。详见 [音频来源](src/game/systems/sounds/CREDITS.md)。

public/assets 和旧版图集工具仅作历史对照，不参与新版构建。


