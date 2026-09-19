# Utaha Player 实施截图与验收索引

更新时间：2026-09-19（Asia/Singapore）。当前工作区版本仍为 0.2.1，未提交、未重新打包或发布。

本目录的 PNG 是当前界面在隔离演示数据上的实际截图，不是 `../previews/` 中的概念设计稿。主页面截图来自真实 Electron preload IPC；悬浮磁贴截图来自 T16r1/T16r2 的稳定几何等待，磁贴图为裁剪图。表中 PNG 尺寸是文件物理尺寸，来源列记录逻辑视口。浏览器 fallback 首页的独立报告见 [`../../../.tmp/redesign-final/browser-home/report.json`](../../../.tmp/redesign-final/browser-home/report.json)。

## 实际截图

| 页面或状态 | 截图 | 来源与逻辑视口 | PNG 尺寸 |
|---|---|---|---|
| 首页 | [home.png](home.png) | Electron preload IPC，1280×800 | 1280×800 |
| 音乐库 | [music.png](music.png) | Electron preload IPC，1280×800 | 1280×800 |
| 专注播放 | [focus.png](focus.png) | Electron preload IPC，1280×800 | 1280×800 |
| 视频库 | [video.png](video.png) | Electron preload IPC，1280×800 | 1280×800 |
| 视频观看 | [watch.png](watch.png) | Electron preload IPC，1280×800 | 1280×800 |
| 图片库 | [photo.png](photo.png) | Electron preload IPC，1280×800 | 1280×800 |
| 图片编辑 | [editor.png](editor.png) | Electron preload IPC，1280×800 | 1280×800 |
| 收藏 | [collection.png](collection.png) | Electron preload IPC，1280×800 | 1280×800 |
| 最近 | [recent.png](recent.png) | Electron preload IPC，1280×800 | 1280×800 |
| 悬浮磁贴悬停 | [mini-hover.png](mini-hover.png) | T16r1 稳态 native renderer，1280×800 | 100×100 |
| 悬浮磁贴展开 | [mini-expanded.png](mini-expanded.png) | T16r1 稳态 native renderer，1280×800 | 544×148 |
| 150% 模拟缩放磁贴 | [scale-150.png](scale-150.png) | T16r2 Electron DPR 1.5，逻辑 1280×800 | 1920×1200 |

![首页实际截图](home.png)

![编辑工作台实际截图](editor.png)

## 已验证范围

- 当前整合版本 `CI=true npm test -- --watch=false --runInBand`：22 suites / 122 tests passed；`npm run build` 通过；`git diff --check` 退出码为 0。
- T14 真实 Electron preload IPC 报告见 [`qa-report.json`](../../../.tmp/redesign-final/native/qa-report.json)：音乐真实播放并跨普通页面导航继续，视频真实播放推进，收藏/最近/图片库/编辑器均完成主路径检查，renderer page errors 为空。
- T16r1 几何报告见 [`layout-report.json`](../../../.tmp/redesign-final/native/layout-report.json)：1024×640、1280×800、1920×1080 无横向溢出，收藏列数为 2/3/4；稳定磁贴坐标为 1280×800 下 record `(160,632,64,64)`、panel `(208,608,420,112)`、toggle `x=636`。
- T16r2 的 [`1.25 报告`](../../../.tmp/redesign-final/native/layout-report-scale-1.25.json) 与 [`1.5 报告`](../../../.tmp/redesign-final/native/layout-report-scale-1.5.json) 均验证真实 Electron renderer DPR、稳定磁贴、无溢出和零错误；逻辑视口为 1280×800，`scale-150.png` 的物理 PNG 为 1920×1200。这是 Electron 启动参数模拟，不等同于 Windows 系统显示设置。
- T15 浏览器 fallback 首页在 1280×800 与 1024×640 通过标题、192/72px 深梅侧栏、唱片停靠和无横向溢出断言；播放后返回首页仍显示全局唱片。

## 未验证与边界

- Electron renderer 的 DPR 1.25/1.5 已通过上述启动参数会话；真实 Windows 系统 100%/125%/150% DPI、跨显示器、Snap、Alt+Tab、窗外松开仍未写作通过。
- 系统保存/覆盖对话框、真实文件权限与磁盘失败、macOS/Linux 启动和导航仍需人工验证。
- 截图使用隔离演示媒体，不代表用户媒体内容；概念设计稿仍只表达方向，不替代实际截图。
