# 0.5.2 · 顺风投刃与动态光影

Solo and PvPvE share a procedural character rig and the same release-time range rule. The GPU tests below are short local samples. They do not measure network latency or long-term stability.

## 试玩

打开 [离线直启版](../output/052/Survey-Bounce-WebGL.html)。按住 D 朝右投出，等飞刃离手，立即松开 D 或按 W。试试在去程后段按 F，再对比站定、横移和后退投掷。鼠标保持朝右，分别按 D、W、A 加 Shift，观察前倾、侧身和滑退。Esc 可调光照、粒子、残影、扭曲、泛光、环境与人声音量。人声设为 0 可单独静音，音效总音量也影响人声。

[带声音实机录像](../output/052/Gale.webm) · [旋风斩](../output/052/wind-1280.png) · [竞技](../output/052/arena.jpg) · [设置](../output/052/options.jpg)

## 实现范围

- BladeWeapon 在 70 ms 蓄势结束时检查普通步行能否产生位移。取移动单位向量与投掷单位向量的点积，负值按 0 处理。飞刃速度为 V，去程距离为 360 × V ÷ (V − 270 × 点积)。同向普通约 597.07，爆发 510。之后转向、碰墙、闪避或切换爆发都不重算射程。飞行速度仍按当前爆发状态变化。
- Ranger 用矢量路径绘制服装、肢体、表情和四刃，围巾按世界坐标分段跟随。竞技快照增加各自动作、朝向和射程字段。使用新版房主包内的 Friend.zip，避免旧版服务器缺少字段。
- TileBatch 在 WebGL 2 地形采样中加入局部光、暗角与旋击扰动，保留地块边缘采样余量。Canvas 用渐变实现光晕，无折射。环境层用分区色调、漂浮物和脚下反馈表现气流。设置按浏览器本地存储保存。
- 复用原有音乐与素材授权。脚步、布料、金属短音和非语言发声由本地 Web Audio 合成，发声采用谐波、共振峰和气息噪声。竞技远处声音按相对位置衰减和左右声像混合。录像是浏览器画面与游戏音轨合并，25 FPS，不能用于测帧。

## 2026-12-15 验证

- pnpm verify 通过类型检查、66 项规则测试和离线构建。GL_RUN=1 的 pnpm e2e 通过 22 项，包括五区键鼠通关、失败重试、后端回退和设置持久化。
- 0.5.1 与本版的无顺向加成输入比较 1800 个 5 ms 步，剔除新增调试字段后快照摘要相同。115、133、150 ms 三种决策间隔分别在本版录制和重放，均逐帧一致并通关。旧脚本在首领战可能重复同一条失败路线，重试时增加停步投掷或绕行策略。没有修改首领数值。
- 本机双浏览器用 8799 端口验证房间、对战、重连、选项和 WebGL 上下文丢失后的连接保持。未开放公网，未重跑五分钟整局、异地延迟、30 分钟长测或 306 轮矩阵。
- 离线 WebGL 两档原生分辨率均通过，浏览器未请求 HTTP 资源。约 6.7 秒的操作片段分别为 174.7 和 179.8 FPS，P95 均为 5.7 ms，720p 有 2 帧超过 34 ms。见 portable.log。

## 独显短测

有窗口 Chromium，ANGLE Direct3D 11，RTX 5060 Laptop。0.5.1 与 0.5.2 均强制 WebGL 2，五区、竞技和双旋风，1280×720 与 1920×1080，每个组合预热 0.5 秒后采 2 秒，单次。共 28 组。当前版本 14 组平均帧率均约 180 FPS，P95 为 5.6–5.7 ms。旧版晨曦营地有首轮长帧，其余多接近刷新率上限。短样本不能证明整体提速。采样后细调了侧闪、后撤姿态，这些固定场景不触发闪避，最终构建另有离线操作抽测。

第一版爆发绘制让角色各部件继承外层阴影，产生大量重复模糊。将阴影限制在光环并简化环境混合后重测。保留 [初测](../output/052/measure/initial/quick.log) 与 [最终对照表](../output/052/measure/comparison.csv)。原始 JSON 中 old 表示 0.5.1，gl 表示 0.5.2。

## 复现

从源码压缩包解出工程，按 README 安装依赖。基准源码包含在 output/052/base/source.zip。已有 src05 时可跳过解压。硬件测试会拒绝其他 GPU。

```powershell
Expand-Archive output/052/base/source.zip output/052/base/src05
pnpm verify
pnpm host:build
$env:GL_RUN='1'
pnpm e2e
node tools/replay.mjs
node tools/duel.mjs
node tools/check-portable.cjs
$env:WINDOWED='1'
$env:RES='720,1080'
node benchmarks/run.mjs quick zone0 zone1 zone2 zone3 zone4 arena spin2
python benchmarks/gale.py
```

录像脚本 node tools/gale-demo.mjs 需要本机 FFmpeg。发布房主包还需已审查的 Windows Node、cloudflared 和许可文件，tools/release.py 会核对二进制摘要。
