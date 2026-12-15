# 资源与发行核对表
Inventory for private testing. Recheck notices, platform terms and third-party components before commercial distribution.

| 项目 | 来源与处理 |
|---|---|
| 标题底图 | 项目此前使用 OpenAI 图像工具生成和修订的 dawn041.png，已留存旧版。发布时按渠道要求记录 AI 辅助内容 |
| 角色、场景、竞技地图、图标 | 项目原创 Canvas 路径、渐变与 SVG，四刃参考用户手绘。0.5 沿用单机素材并编排新场景 |
| 音乐与音效 | 项目原创合成及 [Swishes Sound Pack](https://opengameart.org/content/swishes-sound-pack) 的 CC0 片段，详见 [来源记录](../src/game/systems/sounds/CREDITS.md) |
| 字体 | 系统字体回退，不分发系统字体文件 |
| Phaser 4.2.1 | MIT，保留 PHASER-LICENSE.md |
| ws 8.23.2 | MIT，保留 node_modules/ws/LICENSE |
| Node.js 24.14.0 | 本地 Windows x64 运行时，保留[完整许可与第三方声明](https://github.com/nodejs/node/blob/v24.14.0/LICENSE) |
| cloudflared 2026.12.0 | [官方发行页](https://github.com/cloudflare/cloudflared/releases/tag/2026.12.0)，保留 [Apache 2.0 许可](https://github.com/cloudflare/cloudflared/blob/2026.12.0/LICENSE)，未修改二进制 |

Windows 便携包构建校验值（SHA-256）
- node.exe 为 63c259c81e5d472b5f11c8d506070130cb04a1ecf84b80377a34ed6ec9048088，与本地已安装运行时一致。
- cloudflared.exe 为 d0e5ea55d46d0d28e5b55029f5a960b08751594634eb75e43652aeeb0082bcba，与官方发行资产的摘要一致。

本次仅做依赖版本、随附许可、素材来源和哈希检查。未完成完整商业法律审查、平台审核或所有传递依赖的逐项清查。旧图集仅为工程历史记录，不纳入房主发布清单。

## GitHub 公开展示前复核 · 0.5.2

- 现用封面为 src/game/dawn041.png。dawn.png 和 dawn04.png 是不同的旧稿，保留开发记录。三张合计约 8.54 MiB，仅当前封面进入游戏。旧图集由 Pillow 脚本生成，publicDir 已关闭。未发现另行分发的字体文件。
- 音效来源页的索引标注 artisticdude、CC0。商业发行前应保存原始压缩包、许可页面及下载记录，并核对混音与原始片段的对应关系。程序合成人声没有引用真人录音。
- AI 标题图须补齐生成记录、生成时适用的工具条款及发行平台披露材料。现有文档不能证明独占性。对外宣传前应排查相似作品与商标冲突。
- Phaser、ws 的随包许可已核对。独立 HTML 末尾包含 Phaser 和音源声明。含 Node、隧道工具的 Windows 包需另行复核全部第三方清单、再分发声明、版本和签名。工具自身许可不等于托管或隧道服务的商业使用许可。
- 仓库未新增项目级许可证。[GitHub 许可说明](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/licensing-a-repository)列明公开仓库可被查看和派生。公开后无法确保第三方副本收回。以上是工程记录，商业上线前仍需权利核验。
