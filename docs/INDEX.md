# 工程档案 · Project index

当前版本 0.6.0。历史报告保留当时的构建路径、数值和测试条件。output 下的本地文件不随仓库上传。

| 主题 | 入口 |
|---|---|
| 当前玩法与版本演进 | [0.6 风暴群岛](STORM_06.md) · [0.5.2](GALE_052.md) · [基础规则](GAME_DESIGN.md) · [更新记录](CHANGELOG.md) · [路线](ROADMAP.md) |
| 技术设计 | [架构](ARCHITECTURE.md) · [网络](NETWORKING.md) · [技术债](TECHNICAL_DEBT.md) |
| 回归与性能 | [双版本实测表](media/comparison.csv) · [WebGL 0.5.1](WEBGL_051.md) · [性能基线](PERFORMANCE_REPORT.md) · [测试基线](TEST_REPORT.md) · [0.4](verification-0.4.md) · [0.3](verification-0.3.md) |
| 个人作品集 | [作品说明](PORTFOLIO.md) · [开发日志](DEV_LOG.md) · [AI 协作记录](AI_DEVELOPMENT_LOG.md) |
| 发行 | [仓库与发布方案](GITHUB.md) · [资源审查](ASSET_LICENSES.md) · [历史便携包说明](RELEASE_GUIDE.md) · [跟踪文件](TRACKED.txt) |

## 目录职责

- src/game 包含单机场景、战斗核心、渲染及音频，src/arena 包含竞技模拟、地图与客户端。
- server 是权威房间服务，host 是 Windows 启停脚本模板。host/localhost.run.keys 保存公开 SSH 主机指纹。
- public 保留图标和旧图集。tools 包含离线构建、打包与验证脚本。
- tests 包含 Vitest 和 Playwright 用例，benchmarks 包含硬件对照与分析脚本。
- .github/workflows 负责持续集成。docs 保存开发证据，docs/media 仅收录代表性实机画面和汇总数据。
