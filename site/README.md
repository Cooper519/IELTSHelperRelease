# 下载官网

使用 Node.js 24 和 `package.json` 指定的 pnpm。在 `site/` 中执行：

```sh
pnpm install --frozen-lockfile
pnpm test
pnpm check
bash scripts/audio.sh
pnpm build
pnpm verify
pnpm preview
```

打开预览地址下的 `/IELTSHelperRelease/`。默认中文，英文位于 `en/`。更换部署地址时，同时设置 `SITE_URL`（站点源）和 `SITE_BASE`（含开头斜杠的路径）。只上传 `dist/` 的 Pages 制品，不把依赖、制品或任何安装包放入 Git。

## 练习与示例界面

- 首页 `#demo` 使用原创英文材料。答案、原文标记与复盘草稿只存在当前页面；只在点击复制时写入剪贴板，不连接学习服务或笔记仓。
- 制作精听素材需 Bash、curl 和带 venv 的 Python 3。`bash scripts/audio.sh` 在 `.cache/` 内准备独立的 Piper 环境和固定修订的 `en_US-ljspeech-medium` 英语声音（LJ Speech 训练数据为公有领域）。它在本机朗读 `src/data/listening.json`，按实际采样位置生成 `public/harbour.wav` 和 `public/harbour.vtt`，不调用在线语音服务。首次本地预览及修改文稿后运行一次即可；Pages 在构建前自动运行。音频和字幕只通过 Pages 制品提供，不进 Git。
- 使用指南与下载中心的 SVG 是插件初始化向导、更新页局部的矢量快照。使用隔离的空白设备配置和模拟宿主渲染，保留界面位置、字段和中文按钮，颜色适配明暗主题。更新时只导出可见控件，不保留输入值、宿主脚本或实际设备信息。

## 数据和维护

- 构建读取同仓 `../manifest.json`，逐项与正式附件的文件名、长度及可用摘要核对。缺少主附件会停止部署；未提供的辅助附件不生成链接。整合包以自己的引擎、题库和校验清单为准。只在 `src/data/notes.ts` 补充审核过的双语摘要，未整理的版本显示正式说明入口。
- 镜像只读核对正式版、根清单和三个必要附件。两者版本不一致、缺件或镜像领先时建议使用官方 ZIP；请求失败不显示绿色同步标记。页面时间指构建时检查时间。
- 本地公开接口限流时，可设置 `SITE_GH=1` 用已登录的 GitHub CLI 查询；无网络时设置 `SITE_OFFLINE=1` 仅预览聚合清单及离线提示。发布构建不允许离线模式。
- GitHub Pages 的来源选择 GitHub Actions。主分支站点或清单改动、正式发布、每日 UTC 02:23 及手动执行时重建。其他仓库发布不直接触发这里的工作流；镜像回读成功后，按部署授权在 `main` 手动派发 `pages.yml` 即可立即刷新。若定时工作流因长期无活动被停用，请在 Actions 中重新启用。
- `github-pages` 环境只接受 `main`。正式发布事件来自标签，只在独立任务中用同仓 `actions: write` 派发一次 `main` 构建，不检出标签。构建任务仅用 `contents: read` 查询公开发行目录和镜像状态；部署权限限定在部署任务。工作流不写安装包、发布说明或插件镜像。
