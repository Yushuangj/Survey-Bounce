# 0.5 交付与验证
The single HTML runs offline. The optional Windows x64 host serves the same client plus an in-memory WebSocket room service.

## 分享给朋友
1. 只玩单人冒险时，直接发送 output/05/Survey-Bounce.html，使用桌面浏览器打开。
2. 联机时房主解压 Survey-Bounce-0.5-Host-Win64.zip 全部内容。朋友无需安装服务或下载源码。
3. 同一局域网双击 lan.cmd。房主打开 http://127.0.0.1:8787/#arena ，点击创建房间。朋友用与自己同一网络的 LAN 地址进入，点击多人竞技并输入房间码。多网卡时注意区分虚拟网卡地址。
4. 异地试玩双击 public.cmd，阅读提示后输入大写 YES。窗口显示临时 HTTPS 地址后，私下把这个地址和房间码给朋友。房主仍用本机地址进入。临时链接和局域网是两种启动方式，一次只用一个。
5. 用 stop.cmd 或启动窗口 Ctrl+C 结束服务。先结束本轮再切换模式。端口 8787 被占用时请先关闭已有的游戏服务。强制关闭窗口后，核实临时隧道也已退出。
6. 使用 [Quick Tunnels](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/do-more-with-tunnels/trycloudflare/) 需要能访问服务商网络，不能保证所有网络可用。房间服务无账号体系，不建议作为长期公开服务。

## 源码构建
使用 Node.js 24、pnpm 11。仓库 .npmrc 针对原工作区设置 E 盘路径。在不同环境中先检查缓存路径。Windows 工作区优先使用已有 E 盘 Playwright 浏览器。

```powershell
pnpm install --frozen-lockfile
pnpm verify
pnpm host:build
pnpm e2e
node tools/check-portable.cjs
node tools/check-audio.mjs
node tools/duel.mjs --full
node tools/network.mjs
```

- 开发服务器用 pnpm dev，联机在 pnpm host:build 后用 pnpm host 启动，默认回环 8787。Vite 开发页没有房间服务。
- dist/05 为静态页面，output/05 为独立交付目录。静态托管只提供冒险和菜单，竞技依赖同源 /arena。
- host:build 在 Windows 复制当前 Node、ws、HTML、服务及启动脚本。自行重建便携包时须另放已校验的 cloudflared.exe、其许可及对应 Node 许可。发布脚本会核验当前固定版本，升级后需重新审查。
- 单机截图与测试写到 output/05。旧版本 output/Survey-Bounce.html 保持 0.4.1。不要混淆。
- 恢复基准时把 frozen041.zip 展开到独立目录，或使用随包的 baseline041.html。比较工具从 output/05/base 读取旧版源码，首次运行先在该目录展开基准归档。
- 使用 node tools/replay.mjs、node tools/compare.mjs 比较确定性和画面。按次执行 node benchmarks/profile.mjs base、current、gl、soak（末尾是四个独立参数选项），再运行 node benchmarks/cpu.mjs、node benchmarks/paired.mjs 和 node benchmarks/report.mjs。性能验证与人工试玩避免并发。
- GitHub Actions 文件已提供，本地未触发远程流水线。未上传仓库或开启公网服务。
