# Utaha Player HandOff

更新时间：2026-09-19（Asia/Singapore），版本：0.2.1（工作区未发布）

## Current Status

Utaha Player 已完成“本地优先的专业桌面媒体中心”重构。当前工作区已落地纸白内容区、深梅侧栏、公共 64px 工具栏和简洁页头；音乐、视频、图片共用版本化媒体记录、活动时间、收藏和首页摘要。整体 UI 仍处于 0.2.1 工作区状态，尚未提交、打包或重新发布。

## Implemented

- Windows 使用 Electron 原生隐藏标题栏、`titleBarOverlay` 和 CSS drag region；窗口默认为 1280×800，最小 1024×640，并启用可用时的 Mica。
- 首页展示继续播放、最近使用、最近加入、媒体库入口、全局搜索与三类文件夹导入。
- 当前 UI 重设计覆盖首页继续播放与封面卡片、音乐列表/播放卡/专注播放、视频网格/观看页、图片画布/72px 胶片条，以及收藏网格和最近时间线。
- 工具栏、Escape 返回、视频完成阈值、后台自动续播和大小写不敏感快捷键逻辑已接入当前界面；原有媒体记录和跨页播放器接口保持不变。
- 主进程维护统一媒体库，迁移旧配置并保留未知的 `importedAt`；首页和搜索只返回有界摘要，缩略图写入 `userData/thumbnails`。
- 音乐播放器由应用级 Provider 保持跨页播放；悬浮唱片停靠侧栏交界处，首次播放后在音乐页外显示、暂停保留，展开控制磁贴离开 3 秒后自动收起（2026-09-09 更新）。
- 视频每 5 秒及暂停、切页、退出时保存进度，离开页面立即暂停；完成阈值为超过 90% 或剩余不足 30 秒。
- 图片编辑使用原图像素坐标，覆盖旋转、翻转、裁剪、滤镜、文字、涂鸦和完整撤销/重做。
- 图片默认保存副本；覆盖原图需二次确认并使用临时文件、解码验证和可回滚替换。GIF 只能保存为静态 PNG 副本。
- 收藏与最近页接入统一媒体记录；旧 `/resently` 自动重定向到 `/recent`。
- 建立统一 MUI Theme/CSS tokens、专业深色界面、响应式侧栏、reduced-motion 和可见焦点样式。

## Validation

- 当前整合版本在 `CI=true` 下运行 `npm test -- --watch=false --runInBand`：22 suites / 122 tests passed。
- `npm run build`：production build passed。
- `git diff --check`：exit 0，无 trailing-whitespace 错误。
- T14 的真实 Electron preload IPC 主页面 QA 通过，报告为 `.tmp/redesign-final/native/qa-report.json`；无 renderer page errors，并生成了 [首页截图](docs/design/implementation/home.png)、[音乐截图](docs/design/implementation/music.png)、[专注播放截图](docs/design/implementation/focus.png)、[视频截图](docs/design/implementation/video.png)、[观看截图](docs/design/implementation/watch.png)、[图片截图](docs/design/implementation/photo.png)、[编辑截图](docs/design/implementation/editor.png)、[收藏截图](docs/design/implementation/collection.png) 和 [最近截图](docs/design/implementation/recent.png)。这些主页面 PNG 均为 1280×800，1024×640 是独立布局检查而非 `editor.png` 的截图尺寸。
- T15 的独立浏览器 fallback 首页 QA 通过，报告为 `.tmp/redesign-final/browser-home/report.json`；1280×800 与 1024×640 均验证首页标题、192/72px 深梅侧栏、唱片停靠位置和无横向溢出，播放后返回首页保持全局唱片可见。
- T16r2 的 Electron 启动参数会话（报告为 `.tmp/redesign-final/native/layout-report-scale-1.25.json` 与 `.tmp/redesign-final/native/layout-report-scale-1.5.json`）在 renderer DPR 1.25 与 1.5 下均通过 1280×800 逻辑视口的稳定磁贴、无溢出和零错误检查；[scale-150.png](docs/design/implementation/scale-150.png) 物理尺寸为 1920×1200。这是 Electron 模拟 DPR，不等同于真实 Windows 系统缩放。
- 2026-09-09 的 18 suites / 91 tests、旧 eslint 结果及旧浏览器逐页结论是本轮前历史基线，不替代当前整合验证。

## Windows Packaging

- `package.json` 与锁文件版本同步为 0.2.1；先运行 `npm run build`，再运行 `npm run make -- --platform=win32 --arch=x64` 生成 Squirrel 安装包。
- `forge.config.js` 使用 `asar.unpack` 解包 FFmpeg/FFprobe，并排除临时预览、开发缓存和测试文件。
- `src/main/binaryPaths.js` 优先返回物理解包路径，保留 FFprobe 的平台/架构子目录；安装器生命周期由 `electron-squirrel-startup` 处理。

## Manual Acceptance Still Required

以下项目依赖真实鼠标、显示器和用户媒体，不能由当前自动化完整代替：

- 真实 Windows 100%/125%/150% DPI、跨显示器拖动、Snap Layout、Alt+Tab 与窗外松开仍需人工验收；Electron 模拟 DPR 1.25/1.5 的 renderer 检查不替代系统级验证。
- 拖动时 CPU、动画帧间隔和真实视频丢帧率，与旧实现的基线对照。
- 系统保存/覆盖对话框、文件权限失败与真实 JPEG/PNG/GIF 的端到端人工确认。
- macOS/Linux 的启动、拖动、导航和保存冒烟。
- `src/main.js` 中歌词关联仍有范围外静态风险：写入字段为 `lyricPath`，读取处使用 `lyricsPath`，且返回值形状与 Context 期望的 `{ lyricData }` 不一致；本轮未复现、未修改，需独立验证。

## Commands

```powershell
npm start
npm run electron
npm test -- --watchAll=false --runInBand
npx eslint src --ext .js --max-warnings=0
npm run build
```

## Key Files

- `src/main.js`：主窗口、媒体导入、媒体 IPC、视频转码与安全图片保存。
- `src/main/mediaLibrary.js`：版本化媒体模型、迁移、搜索、活动、收藏与首页摘要。
- `src/main/imageSaveHelpers.js`：原子写入、验证、备份与回滚。
- `src/config/preload.js`：固定用途、窄权限渲染 API。
- `src/context/MusicPlayerContext.js`：全局音乐会话。
- `src/component/Home/HomeGuide.js`：内容首页。
- `src/component/Photo/PhotoEditor/`：源像素编辑文档与编辑器。
- `src/theme.js`、`src/style/public.scss`：设计系统。
