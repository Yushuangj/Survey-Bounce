# 仓库管理和发布方案 · 0.5.2

## 安全与历史

本地 21 条提交和 GitHub 初始提交通过合并保留。原始 0.5.2 为 7e7d315，0.5.1 为 2d9cf7e。历史中的通用 Windows 工程目录曾出现在包管理配置与早期规划里，当前检出已移除机器路径。旧提交仍可读取。请勿把令牌、隧道链接、私钥、运行时、打包目录和抓包文件提交至 Git。

推送前检查 git status --short、git diff --cached 和 git ls-files。版本更新时用 git -c core.quotePath=false ls-files 重新生成 docs/TRACKED.txt，采用 UTF-8。合并前运行 pnpm verify 和 pnpm e2e。主分支和拉取请求执行只读验证工作流，短期保留 HTML 及截图。CI 的软件渲染结果不能替代独显报告。

## 在线试玩提案（未启用）

经单独确认后，在 [Pages](https://docs.github.com/en/pages) 选择 GitHub Actions。采用手动触发和受保护的 github-pages 环境，仅允许已审查的 main 提交。先运行测试，再将单文件 HTML 复制到空目录并命名为 index.html。仅上传这个目录。部署步骤单独授予 pages:write 和 id-token:write。预期路径为 https://yushuangj.github.io/Survey-Bounce/ 。

Pages 只用于单机体验。正式演示前需在演示构建中标明联机不可用或另配经过审核的 WSS 后端。不要将房主工具、密钥或源映射部署到站点。浏览器中的客户端代码可被读取。商业发行时应重新核查托管条款与分发权限。

## Releases 提案（未发布）

1. 选择通过 CI 与离线验收的提交，创建带说明的 v0.5.2 标签并核对 SHA。先生成 [Release 草稿](https://docs.github.com/en/repositories/releasing-projects-on-github/managing-releases-in-a-repository)。
2. 单独附加标准版及 WebGL 版 HTML，文件名含版本号。附 SHA256SUMS、操作说明、已知问题和第三方声明。GitHub 自动生成的源码压缩包不能直接替代游戏文件。
3. 后续 Windows 安装包按系统和架构命名，校验签名、依赖许可和干净机器上的安装卸载。联机包另列服务器和协议兼容范围。
4. 人工核对后再发布。发现问题时保留旧标签，用新修订版发布修复，不移动已有标签。
