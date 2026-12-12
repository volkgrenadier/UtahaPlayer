# Utaha Player

<img src="docs/design/utaha-player/brand/utaha-player-lockup.svg" alt="Utaha Player" width="280">

## 介绍

Utaha Player



![](README.assets/utaha_min.png)

这是霞ヶ丘詩羽のfans在ロキシー・ミグルディア・グレイラット指导下为传播霞ヶ丘詩羽先輩的名号而开发的桌面多媒体播放器，旨在开发一款基于Electron、React、Material UI和Electron-store的桌面端多媒体播放器应用，提供本地音乐播放、本地视频播放以及本地照片浏览和编辑功能。该应用将为用户提供一站式的多媒体内容管理和欣赏体验。 

## 下载 v2.1.0

**[Windows x64 安装版](https://github.com/volkgrenadier/UtahaPlayer/releases/download/V2.1.0/Utaha.Player-2.1.0-win-x64.Setup.exe)** · [便携版 ZIP](https://github.com/volkgrenadier/UtahaPlayer/releases/download/V2.1.0/Utaha.Player-2.1.0-win-x64.Portable.zip) · [更新说明与校验值](https://github.com/volkgrenadier/UtahaPlayer/releases/tag/V2.1.0) · [上一版 v2.0.0](https://github.com/volkgrenadier/UtahaPlayer/releases/tag/V2.0.0) · [从源码启动](#从源码启动)

想把常听的歌、没看完的短片和舍不得删的照片放在一起？给 Utaha 一个文件夹就行。无需注册，媒体库和播放记录都留在本机。

在 64 位 Windows 上，双击下载的 `Setup.exe` 安装。选了便携版，就先**完整解压**，再打开 `Utaha Player-win32-x64` 里的 `Utaha Player.exe`。

第一次打开，点左下角的 **导入媒体**。可以选整个文件夹，也可以把几首歌、一段视频和几张照片一起拖进弹窗。先别急着整理，点开一首喜欢的歌。

![夜想主题的书房正在播放 After Hours，下面是本地典藏和三条续播记录](README.assets/v2.1.0/study.webp)

*书房里，《After Hours》正放到0:34。右下角还留着上次的进度，点《海街慢行》就能从 0:15 接着看。下文和这张图都来自 Windows 版 v2.1.0，媒体为拍摄示例。*

## 听到喜欢的一句，倒回去

坐在桌前找歌，进 **音乐**，选 **并置夜读**。右边翻播放目录，中间跟着读歌词。把与歌曲同名的 `.lrc` 放在音频文件旁，点一句就能从那里重听。

![并置夜读，左边是唱盘，中间是同步歌词，右边是六首歌的播放目录](README.assets/v2.1.0/split.webp)

*「窗边还放着你借我的书」从 0:42 开始。想看这段录音的起伏，可以在书房点「当前曲目」或「正在播放」旁的波形图标。*

靠回椅背，点 **沉浸播放**。黑胶的纹路和唱标跟着音乐转，光留在原地。按空格暂停，再按一次，唱片就从刚才的角度接着转。

![沉浸播放的黑胶唱盘，封面、曲名和波形控制区位于右侧](README.assets/v2.1.0/vinyl.webp)

*右边是唱片封套，左边是同一张封面做成的唱标。碰上滚了半天还没读完的长歌名，双击标题就能复制全名。*

<details>
<summary>有一句没听清？切到「歌词手稿」</summary>

![歌词手稿高亮 0:42 的一句，右侧仍保留封面和播放控件](README.assets/v2.1.0/lyrics.webp)

*在右上角切换视图，播放键仍在原处。滚轮往回翻，歌词会等你读完。点「回到当前句」，就能重新跟上音乐。*

</details>

## 把列车经过海边的十五秒留下来

从书房接着看《海街慢行》。车头入画时按 `I`，车尾离开时按 `O`，再按 `Shift+L`，来回看这一小段。要是只想挑一帧，先暂停，用 **上一帧** 和 **下一帧** 慢慢找。

![放映室中的海边列车，时间显示到毫秒，进度条标有 A、B 两个循环边界](README.assets/v2.1.0/cinema.webp)

*这次把区间设在约 0:15 到 0:30。点相机图标截取当前帧，打开「已截取画面」，可以直接保存，也可以送去编辑。*

## 一组照片，先铺开再细看

切到 **朝雾** 主题，打开 **画册**。八张照片，每页放六张，还剩两张在第二页。想换个看法，在页脚改每页张数，或者切到目录列表找文件。

![朝雾主题的画册首页，六张照片按不同画幅铺开，页脚可切换到第二页](README.assets/v2.1.0/gallery.webp)

*左下角那张《海边列车》已经点了收藏。右下角的《夕照道口》还拿不准，点开看看。*

点开一张图，检片台会先显示完整画面。沿着底部的胶片带来回挑，找到喜欢的那张再点 **编辑图片**。

![检片台完整显示夕照道口，下方排列相邻照片，右上角可以进入编辑](README.assets/v2.1.0/proof.webp)

*缩略图里没放下的画面，在检片台里都能看到。想安静地看一遍整组照片，也可以从这里开始幻灯放映。*

![暗房正在编辑夕照道口，明度曝光为 107%，反差层次为 115%](README.assets/v2.1.0/darkroom.webp)

*在「显影」里把明度调到 107%、反差调到 115%，应用后按住画布右下角的对比按钮看原片。满意了就选「导出图像副本」，把原片也留下。*

过几天想再看那趟列车，只记得一个「海」字？按 `Ctrl+K` 搜一次，短片和照片会一起出现。

![全局检索输入海，同时找到视频海街慢行和照片海边列车](README.assets/v2.1.0/search.webp)

*搜到两件作品。点视频回到放映室，点照片打开检片台。*

## 软件架构
**React**：用于构建用户界面

**Material UI**：提供现代化的UI组件

**React Router**：处理应用内导航

**Redux/Context API**：管理应用状态

**Electron**：提供桌面应用的运行环境

**Node.js**：处理文件系统操作和后端逻辑

**Electron-store**：存储应用配置和用户数据

**FFmpeg**：处理音视频转码和信息提取

## 从源码启动

下载 [V2.1.0 源码 ZIP](https://github.com/volkgrenadier/UtahaPlayer/archive/refs/tags/V2.1.0.zip) 并解压，进入含有 `package.json` 的目录。以下命令已在 Windows x64、Node.js 22 和 npm 10 下验证。

在第一个终端安装依赖，启动开发服务器。

```sh
npm ci
npm start
```

等 `http://localhost:3000` 就绪，保持第一个终端运行。在同一目录打开第二个终端，启动 Electron 桌面窗口。

```sh
npm run electron
```

要运行测试或构建前端，在项目根目录执行以下命令。

```sh
npm test -- --watchAll=false --runInBand
npm run build
```
