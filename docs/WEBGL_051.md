# 0.5.1  双后端与独显验收

Both modes can run a layered WebGL 2 renderer. Canvas draws the original vector artwork into small reusable sprite cells, and handles auxiliary layers. Hardware measurements use Chromium ANGLE D3D11 on the NVIDIA GeForce RTX 5060 Laptop GPU.

## 切换和恢复

- 直接打开 Survey-Bounce-WebGL.html 即可离线体验。标准版和房主包默认 Canvas，所有版本使用相同游戏代码。
- 主菜单打开游戏设置，点击当前渲染模式按钮，页面重载后开局。竞技大厅也可切换，请在进房前完成。网址参数 ?render=gl 选 WebGL 2，?render=canvas 选 Canvas。联机参数写在 #arena 前。
- 输入、模拟、音效和服务端协议沿用 0.5。WebGL 2 不可用、纹理空间不足或上下文丢失时，撤销附加层并继续使用原主画布。本局不反复尝试创建上下文。可回到菜单刷新重试。
- 原有 0.5 独立保存在 output/051/base，冻结提交 a086142。修改前的源文件归档为 source.zip。恢复时请解压到新目录，避免覆盖现有工程。

## 分层与资源

| 由后向前 | 主要工作 |
|---|---|
| 地面 GL | TileBatch 一次提交可见带边地块。单机 32 层 388×388 RGBA8 数组，竞技复用一张 3200×2000 地图 |
| 透明矢量层 | 保留环境、标记和部分预警的原始曲线 |
| 精灵 GL | WorldRenderer 管理 4096² RGBA8 图集。176、384、768 三档，按绘制顺序合批，覆盖已引用的槽位前先提交。复用镜像朝向与血条，合并同排小纹理上传。保留首领、玩家、飞刃、旋风前后层和受击表现 |
| 主画布与界面 | 前景树冠、单机投射物、部分文字特效、准星及界面。单机按需启用 Phaser 透明主画布。附加层不参与鼠标命中 |

动态矢量帧仍由原画笔在局部画布上生成，不逐帧上传完整游戏画面。快速变化的技能仍有纹理上传开销。仅精灵图集固定分配 64 MiB，不代表进程实测显存。两套 GL 上下文、合成层和缓存另有开销。没有引入外部美术或新运行依赖。

## 硬件验证

Chromium 159.0.8154.6，NVIDIA 581.80，ANGLE D3D11。默认无头 Chromium 的预检识别为 SwiftShader，排除在下列数据之外。有窗口和 channel=chromium 两条路径分别测量。每轮检查 CDP 设备名、WebGL 状态以及上下文的实际 renderer。Canvas 组使用同一浏览器的 2D 加速状态和独立 GPU 探针。浏览器报告 2d_canvas enabled 并不能证明每个 2D 操作都在 GPU 执行。本轮没有直接测量显存和 GPU 指令耗时。延期矩阵的脚本保留两组异步时间查询 sampledGpuMs，按地面、精灵的顺序分列。仅在有扩展时采样，不累加两个上下文耗时。这部分尚未执行。submit 是 CPU 发出绘制指令的耗时。

### 有窗口主验收 · 1280×720

每组用相同场景、相机轨迹和 15 ms 模拟增量，底层为 5 ms 固定步长。预热 5 秒、采样 30 秒、交替顺序各三轮，列出中位数。下表仅反映该设备上的合成场景。竞技使用双人快照和连续旋风，不包含网络延迟。FPS 为浏览器帧回调速率。

| 场景 | 0.5 FPS | GL FPS | 0.5 P95 ms | GL P95 ms | 变化 |
|---|---:|---:|---:|---:|---:|
| 晨曦营地 | 179.96 | 180.00 | 5.7 | 5.7 | 持平 |
| 100 名敌人 | 85.40 | 157.56 | 27.6 | 11.1 | 降低 59.78% |
| 双人旋风 | 180.00 | 180.00 | 5.7 | 5.7 | 持平 |

100 敌人场景 1% Low 从 26.71 到 59.41 FPS。绑定纹理的上传次数约为每帧 9.67 次。未优化原型中普通敌人每个朝向重复栅格化，单个对象单独上传。合并上传和镜像复用后重新跑有窗口验收。旧原型测试仅作排查线索。

## 画面与逻辑

- 50 项规则、21 项浏览器测试通过。两种模式的单机键鼠路线均走完五区。三组输入共 4,755 步的状态摘要和冻结版一致。双端回环测试完成 300 秒对局、断开重连、结算和重赛。另测竞技模式上下文丢失，原 WebSocket 保持连接。最终便携页面用双分辨率、禁网和屏幕内容检查。没有启动公网。
- 首轮函数对照未发现主画布不透明造成的黑色遮挡。实机截图发现后，改为在创建 Phaser 画布时设置透明选项，并增加透明属性和浏览器最终截图检查。对应输出在 output/051 下的 gl-area、scene、wind、arena.jpg。
- 720p 与 1080p 对照覆盖五区及竞技场，共 12 组。以 RGB 通道最大绝对差大于 12 为标记，标记比例最高约 0.723%。局部重采样、抗锯齿和透明合成会产生像素差，固定帧对照无法证明所有动画逐帧完全相同。

## 复现

在项目根目录，使用 Node 24、pnpm 11、已安装的完整 Playwright Chromium、Python 和 Pillow。将冻结源码解压到 output/051/base/src05，确认其中直接包含 src。使用独立输出目录保存之前的数据后运行。

```powershell
pnpm verify
pnpm host:build
pnpm e2e
$env:GL_RUN='1'
pnpm exec playwright test full-level
node tools/replay.mjs
node tools/duel.mjs --full
node tools/check-portable.cjs
$env:RES='720,1080'
node benchmarks/run.mjs visual
python benchmarks/pixels.py
./benchmarks/suite.ps1
python benchmarks/summary.py
```

只补测已延期的 306 轮时，使用 `./benchmarks/suite.ps1 -MatrixOnly`，完成后运行 `python benchmarks/summary.py`。每个场景分别测 720p、1080p、自动分辨率，每种后端三轮。suite.ps1 跳过已有结果。要独立复测请用干净的 measure 子目录。不要同时运行其他图形负载。accept 是有窗口复测，matrix 是完整 Chromium 无头回归。每帧数据列依次为帧间距、模拟及准备时间、绘制提交时间、累计精灵批次数、累计 GL 上传次数、内部宽度。1% Low 以最慢 1% 帧的平均间距取倒数。CSV 中的绘制调用包含每帧一次地面提交，不统计 Canvas 内部调用。auto 记录实际内部尺寸，原生组若发生缩放将中断。长测每十秒将样本写入 NDJSON，余下尾段保存在同名 JSON。

## 长测与发布判断

2026-12-14，完整无头 Chromium 的两个 GL 上下文都返回 RTX 5060 Laptop D3D11。720p 连续五区循环与旋风场景运行 30 分钟，采样 318,976 帧，平均 177.21 FPS，1% Low 68.83 FPS，P95 和 P99 均为 5.7 ms。每十秒读数中 JS 堆范围 17.1–20.5 MB，起始 20.5 MB，最后 17.1 MB。精灵纹理键最多 241 个，地形缓存最多 32 块。未观察到持续增长或上下文丢失。JS 堆读数有分桶，不能排除 GPU 驱动或长时联机泄漏。这个合成负载没有模拟真实玩家完整操作或网络流量。

0.5.1 提供 WebGL 直启版。标准单机版与房主包沿用 Canvas 默认，可切换 WebGL。单机的 100 敌人压力场景已达标，普通营地无回退。竞技双人样本接近刷新上限，未证实达到压力收益标准。用户决定在长测后交付，306 轮扩展矩阵尚未运行，暂不对全部场景和分辨率推广结论。两种分辨率的禁网直启与画面合成检查均已通过。分组数据在 output/051/measure/comparison.csv，逐轮数据在 runs.csv，固定帧差异为 pixels.json。
