"use strict";

let route = "",
  dialogKind = "",
  confirmAction = null,
  noticeTimer = 0,
  lastNotice = null,
  heroIndex = 0,
  homeFeed = "added",
  activityFilter = "all",
  catalogueQuery = "",
  collectionLayout = "grid",
  settingsTab = "appearance",
  searchType = "all",
  searchLimit = 24,
  importType = "all",
  recordingKey = "";

const overlay = $("#overlay"),
  page = $("#page"),
  workspace = $("#workspace"),
  shell = $("#shell");
const catalogueViews = new Map();

const navPrimary = [
  ["/", "书房", "home"],
  ["/music", "音乐", "disc"],
  ["/video", "视频", "film"],
  ["/photo", "画册", "image"],
];

const navSecondary = [
  ["/collect", "收藏", "heart"],
  ["/recent", "最近", "history"],
  ["/music/style", "样式工坊", "sliders"],
];

const navLinks = [...navPrimary, ...navSecondary, ["/settings", "偏好设置", "settings"]];

const names = {
  "/": "书房",
  "/music": "音乐唱房",
  "/music/focus": "沉浸播放",
  "/music/style": "样式工坊",
  "/video": "审片放映",
  "/photo": "光桌画册",
  "/photo-capture": "截帧精修",
  "/recent": "阅听足迹",
  "/collect": "收藏书签",
  "/settings": "偏好设置",
  "/slideshow": "幻灯放映",
};

function activeNavPath() {
  if (route === "/photo-capture") return "/video";
  if (route === "/music/style") return "/music/style";
  const parts = route.split("/");
  return `/${parts[1] || ""}`;
}

function navBadge(path) {
  if (path === "/music") {
    if (!audio.paused) return `<span class="nav-eq" aria-label="播放中"><i></i><i></i><i></i></span>`;
    return `<span class="nav-item-count">${ofType("music").length}</span>`;
  }
  if (path === "/video") return `<span class="nav-item-count">${ofType("video").length}</span>`;
  if (path === "/photo") return `<span class="nav-item-count">${ofType("photo").length}</span>`;
  if (path === "/collect" && favs.size) return `<span class="nav-item-count">${favs.size}</span>`;
  return "";
}

function navRow([path, label, glyph], currentPath) {
  return `<a href="#${path}" class="nav-item" data-nav="${path}"${path === currentPath ? ' aria-current="page"' : ""}><span class="nav-item-main">${icon(glyph, 17)}<span>${esc(label)}</span></span>${navBadge(path)}</a>`;
}

function renderNav() {
  const currentPath = activeNavPath();
  $("#navigation").innerHTML = `${navPrimary.map((x) => navRow(x, currentPath)).join("")}<div class="sidebar-divider" role="separator"></div>${navSecondary.map((x) => navRow(x, currentPath)).join("")}`;
  const footer = $("#sidebar-footer");
  if (footer) {
    footer.innerHTML = `<button type="button" class="nav-item" data-do="import"><span class="nav-item-main">${icon("folderPlus", 17)}<span>导入媒体</span></span></button>${navRow(["/settings", "偏好设置", "settings"], currentPath)}`;
  }
}

function updateSidebarPlaying() {
  const musicNav = $('#navigation [data-nav="/music"]');
  if (!musicNav) return;
  const old = $(".nav-eq, .nav-item-count", musicNav);
  const html = navBadge("/music");
  if (old) old.outerHTML = html;
  else musicNav.insertAdjacentHTML("beforeend", html);
}

$$("[data-icon]").forEach((e) => (e.innerHTML = icon(e.dataset.icon)));

function resolvedTheme() {
  return prefs.theme === "system"
    ? matchMedia("(prefers-color-scheme: light)").matches
      ? "light"
      : "dark"
    : prefs.theme;
}

function applyPrefs() {
  const root = document.documentElement;
  const theme = resolvedTheme();
  if (root.dataset.theme !== theme) {
    root.dataset.switchingTheme = "";
    root.dataset.theme = theme;
    requestAnimationFrame(() => requestAnimationFrame(() => delete root.dataset.switchingTheme));
  }
  root.dataset.compact = String(prefs.compact);
  root.dataset.reduce = String(prefs.reduce);
  $("#theme-dark-btn")?.setAttribute("aria-pressed", String(theme === "dark"));
  $("#theme-light-btn")?.setAttribute("aria-pressed", String(theme === "light"));
}

const reduceMotion = () => prefs.reduce || matchMedia("(prefers-reduced-motion: reduce)").matches;
matchMedia("(prefers-color-scheme: light)").addEventListener("change", applyPrefs);
matchMedia("(prefers-reduced-motion: reduce)").addEventListener("change", (e) => {
  if (e.matches && route === "/slideshow") {
    photoUI.playing = false;
    drawPage();
  }
});

workspace.addEventListener(
  "scroll",
  () => {
    shell.dataset.scrolled = String(workspace.scrollTop > 16);
  },
  { passive: true },
);

function say(message) {
  const el = overlay.open ? $("#dialog-notice") : $("#notice");
  clearTimeout(noticeTimer);
  if (lastNotice && lastNotice !== el) {
    lastNotice.classList.remove("visible");
    lastNotice.textContent = "";
  }
  lastNotice = el;
  el.textContent = message;
  el.classList.add("visible");
  noticeTimer = setTimeout(() => {
    el.classList.remove("visible");
    el.textContent = "";
  }, 2400);
}

function showDialog(kind, title, body, wide = false) {
  const initial = !overlay.open;
  dialogKind = kind;
  overlay.classList.toggle("wide", wide);
  const oldFocus = document.activeElement?.closest("[data-do]");
  $("#dialog-content").innerHTML =
    `<div class="dialog-head"><h2 id="dialog-title">${esc(title)}</h2>${ib("dialog-close", "关闭弹窗", "x")}</div><div class="dialog-body">${body}<div id="dialog-notice" role="status" aria-live="polite"></div></div>`;
  if (initial) overlay.showModal();
  if (initial && kind !== "search") $(".dialog-head button", overlay)?.focus({ preventScroll: true });
  if (!initial && oldFocus) {
    const next = $$("[data-do]", overlay).find(
      (b) => b.dataset.do === oldFocus.dataset.do && b.dataset.id === oldFocus.dataset.id,
    );
    (next || $(".dialog-head button", overlay))?.focus({ preventScroll: true });
  }
}

function closeDialog() {
  if (overlay.open) overlay.close();
  dialogKind = "";
  confirmAction = null;
}

function askDialog(title, message, yes, callback) {
  confirmAction = callback;
  showDialog(
    "confirm",
    title,
    `<p>${esc(message)}</p><div class="actions">${btn("dialog-close", "取消")}${btn("confirm", yes, "check", { cls: "btn primary" })}</div>`,
  );
}

overlay.oncancel = () => {
  dialogKind = "";
  confirmAction = null;
};

overlay.addEventListener("click", (ev) => {
  if (ev.target === overlay) {
    const r = overlay.getBoundingClientRect();
    if (ev.clientX < r.left || ev.clientX > r.right || ev.clientY < r.top || ev.clientY > r.bottom)
      closeDialog();
  }
});

/* ==========================================================================
   STUDY WORKBENCH (/ : NATIVE DESKTOP MEDIA CLIENT OVERVIEW, ZERO WEB HERO)
   ========================================================================== */

function resumeRow(item) {
  const pos = clamp(positions[item.id], 0, item.duration);
  return `<button type="button" class="resume-row" data-do="resume-media" data-id="${esc(item.id)}" aria-label="从 ${time(pos)} 继续 ${esc(item.title)}">
    ${cover(item)}
    <span class="resume-meta">
      <strong>${esc(item.title)}</strong>
      <span>${esc(item.artist)} / ${typeLabel[item.type]}</span>
      <span class="resume-progress"><i style="--progress:${(pos / item.duration) * 100}%"></i><time>${time(pos)} / ${time(item.duration)}</time></span>
    </span>
    <span class="icon-btn" aria-hidden="true">${icon("play", 15)}</span>
  </button>`;
}

function mediaCard(item) {
  const meta = item.duration ? `${item.artist} / ${time(item.duration)}` : item.artist;
  return `<article class="media-card"><button type="button" class="card-button" data-do="open" data-id="${esc(item.id)}" aria-label="打开 ${esc(item.title)}"><span class="art-frame">${cover(item)}</span><strong class="card-name">${esc(item.title)}</strong><small class="card-detail">${esc(meta)}</small></button></article>`;
}

function deskTurntableStage() {
  const song = current("music");
  const pos = audio.dataset.id === song.id ? audio.currentTime : positions[song.id] || 0;
  const dur = mediaDuration("music");
  const subline = song.album ? `${song.artist} / ${song.album}` : song.artist;

  return `<section class="desk-turntable" aria-label="案头黑胶唱机">
    <div class="desk-turntable-bg" aria-hidden="true"><img src="assets/metronome-nocturne.jpg" alt="" fetchpriority="high"></div>
    <div class="desk-turntable-body">
      <div class="desk-now-main">
        <button type="button" class="desk-platter" data-do="deck-play" aria-label="${audio.paused ? "播放唱片" : "暂停唱片"} ${esc(song.title)}" title="${audio.paused ? "播放唱片" : "暂停唱片"}">
          <span class="record-rotor desk-rotor">
            <span class="desk-disc-label">${cover(song, "", song.title)}</span>
          </span>
          <i class="desk-disc-pin" aria-hidden="true"></i>
          <span class="mini-disc-play-overlay">${icon(playIcon(audio), 20)}</span>
        </button>
        <div class="desk-now-copy">
          <h2>${esc(song.title)}</h2>
          <p>${esc(subline)}</p>
          <a class="text-link desk-room-link" href="#/music"><span>进入唱房</span>${icon("right", 14)}</a>
        </div>
      </div>

      <div class="desk-transport" data-transport="music">
        <div class="desk-transport-keys">
          ${ib("song-prev", "上一曲", "prev")}
          ${ib("music-play", audio.paused ? "播放" : "暂停", playIcon(audio), "", { cls: "play-circle" })}
          ${ib("song-next", "下一曲", "next")}
        </div>
        <div class="desk-scrubber">
          <time data-pos>${time(pos)}</time>
          ${rangeControl("music-seek", "音乐播放进度", pos, dur || 1, 0, 0.01)}
          <time data-dur>${time(dur)}</time>
        </div>
      </div>
    </div>
  </section>`;
}

function homePage() {
  const nowSongId = current("music").id;
  const seen = new Set([nowSongId]);
  const resume = [];
  for (const id of [...activity.map((x) => x.id), ...Object.keys(positions)]) {
    const item = byId(id),
      pos = positions[id];
    if (seen.has(id) || !item?.duration || !pos || pos >= item.duration) continue;
    seen.add(id);
    if (item.type === "video" && (pos / item.duration > 0.9 || item.duration - pos < 15)) continue;
    resume.push(item);
    if (resume.length === 3) break;
  }

  const fresh = (homeFeed === "added" ? additions : activity.map((x) => x.id))
    .filter((id) => id !== nowSongId && !resume.some((r) => r.id === id))
    .slice(0, 4)
    .map(byId)
    .filter(Boolean);

  const beatSec = (60 / (prefs.tempo || 76)).toFixed(2);
  const tempoChoices = [
    [66, "慢板 66"],
    [76, "行板 76"],
    [108, "中板 108"],
  ];

  return `<header class="desk-topbar">
      <div class="desk-heading">
        <h1>书房</h1>
        <p>本地媒体库已就绪，共 ${ofType("music").length} 首曲目、${ofType("video").length} 部短片、${ofType("photo").length} 幅画作</p>
      </div>
      ${btn("import", "导入本地媒体", "folderPlus", { cls: "btn primary" })}
    </header>

    <div class="desk-workbench">
      ${deskTurntableStage()}

      <aside class="metronome-surface" data-ticking="${!!prefs.metronomeIdle}" style="--beat-dur:${beatSec}s" aria-label="夜读节拍器">
        <div class="metronome-copy">
          <h2>夜读节拍器</h2>
          <p>调节摆锤速度基准，陪伴深夜审片、阅读与曲目整理。</p>
        </div>
        <div class="metronome-stage">
          <button type="button" class="metronome-figure" data-do="toggle-metronome" aria-label="${prefs.metronomeIdle ? "暂停摆锤" : "开启摆锤"}" title="${prefs.metronomeIdle ? "点击暂停摆锤" : "点击开启摆锤"}">
            <span class="metronome-pyramid"><i class="metronome-ticks"></i></span>
            <i class="metronome-pendulum"></i>
          </button>
          <div class="seg" role="group" aria-label="节拍速度切换">
            ${tempoChoices.map(([bpm, text]) => `<button type="button" data-do="set-tempo" data-id="${bpm}" aria-pressed="${prefs.tempo === bpm}">${text}</button>`).join("")}
          </div>
        </div>
      </aside>
    </div>

    <div class="desk-library-grid">
      <section class="desk-shelf" aria-label="本地典藏">
        <div class="section-head">
          <h2>本地典藏</h2>
          <div class="seg" role="group" aria-label="典藏排序切换">
            ${btn("home-feed", "最新入藏", "", { id: "added", cls: "", pressed: homeFeed === "added" })}
            ${btn("home-feed", "最近常阅", "", { id: "recent", cls: "", pressed: homeFeed === "recent" })}
          </div>
        </div>
        <div class="feed-works">${fresh.map((item) => `<div class="feed-work" data-medium="${item.type}">${mediaCard(item)}${favButton(item)}</div>`).join("")}</div>
      </section>

      <section class="desk-resume" aria-label="继续播放">
        ${sectionHead("继续播放", `<a class="text-link" href="#/recent"><span>全部记录</span>${icon("right", 14)}</a>`)}
        ${resume.length ? `<div class="resume-list">${resume.map(resumeRow).join("")}</div>` : emptyState("暂无未播完的曲目或短片", "播放任意音乐或视频后会自动记录精确停点。")}
      </section>
    </div>`;
}

/* ==========================================================================
   COLLECTION & RECENT CHRONICLE
   ========================================================================== */

function collectionShelves(list) {
  const shelves = Object.entries(typeLabel)
    .map(([type, label]) => {
      const works = list.filter((item) => item.type === type);
      if (!works.length) return "";
      return `<section class="collection-shelf shelf-${type}"><h2>${label}<small>共 ${works.length} 项</small></h2><div class="collection-grid">${works.map((item) => `<div class="collect-tile">${mediaCard(item)}${favButton(item)}</div>`).join("")}</div></section>`;
    })
    .join("");
  return `<div class="collection-cabinet">${shelves}</div>`;
}

function hasBookmark(item) {
  return positions[item.id] > 0 && positions[item.id] < item.duration;
}

function historyPosition(item) {
  if (!item.duration) return "已检视画幅";
  return hasBookmark(item) ? `停在 ${time(positions[item.id])}` : time(item.duration);
}

function latestWork(item) {
  const bookmark = hasBookmark(item);
  const when = new Date(item.at).toLocaleString("zh-CN", {
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  return `<article class="latest-work" data-medium="${item.type}"><button type="button" data-do="${bookmark ? "resume-media" : "open"}" data-id="${esc(item.id)}" aria-label="打开最近${typeLabel[item.type]} ${esc(item.title)}"><span class="latest-image">${cover(item)}</span><strong>${esc(item.title)}</strong><small>${esc(item.artist)} · ${when} · ${historyPosition(item)}</small></button>${favButton(item)}</article>`;
}

function filters(action, chosen) {
  return `<div class="seg" role="group" aria-label="媒介类型筛选">${Object.entries({ all: "全部", ...typeLabel })
    .map(([key, name]) => btn(action, name, "", { id: key, cls: "", pressed: chosen === key }))
    .join("")}</div>`;
}

function catalogueItems(favorites) {
  return favorites
    ? [...favs].map(byId).filter(Boolean)
    : activity.map((a) => ({ ...byId(a.id), at: a.at }));
}

function activityResults(favorites, from) {
  const q = catalogueQuery.trim().toLowerCase();
  const list = from.filter(
    (item) =>
      (activityFilter === "all" || item.type === activityFilter) &&
      `${item.title} ${item.artist || ""}`.toLowerCase().includes(q),
  );
  if (!list.length && q)
    return emptyState("没有匹配的馆藏作品", "可尝试搜索其他标题或创作者关键字。", btn("clear-catalogue", "清除检索词", "x", { cls: "btn primary" }));
  if (!list.length)
    return emptyState(
      favorites ? "收藏书签夹暂空" : "尚无阅听足迹",
      favorites ? "点击任意曲目、短片或画作旁的爱心，即可将喜爱的作品收入此处。" : "聆听唱片、审看短片或翻阅画册后，这里会记录完整时间线。",
      link("/", "返回首页", "home", "btn primary"),
    );
  if (favorites)
    return collectionLayout === "grid"
      ? collectionShelves(list)
      : `<div>${list.map((item) => thumbRow(item, favButton(item))).join("")}</div>`;

  const midnight = new Date();
  midnight.setHours(0, 0, 0, 0);
  const groups = new Map();
  for (const item of list.slice(1)) {
    const days = Math.ceil((midnight - item.at) / day);
    const label = days <= 0 ? "今天" : days === 1 ? "昨天" : days < 7 ? "最近七天" : "更早记录";
    if (!groups.has(label)) groups.set(label, []);
    groups.get(label).push(item);
  }
  return `<div class="history-layout">${latestWork(list[0])}<div class="timeline">${[...groups.entries()].map(([name, values]) => `<section><h2>${name}</h2><div>${values.map((item) => `<div class="timeline-entry"><time>${new Date(item.at).toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit", hour12: false })}</time>${thumbRow(item, `<span class="history-position">${historyPosition(item)}</span>${favButton(item)}`, hasBookmark(item) ? "resume-media" : "open")}</div>`).join("")}</div></section>`).join("")}</div></div>`;
}

function activityPage(favorites) {
  const from = catalogueItems(favorites);
  const title = favorites ? "收藏书签" : "阅听足迹";
  const subtitle = favorites ? "集中管理已加星标的本地音乐、视频与画册" : "随时回到上次聆听或审看的精确停点";
  const toggle = favorites
    ? `<div class="seg" role="group" aria-label="视图切换">${ib("collection-layout", "封面视图", "grid", "grid", { pressed: collectionLayout === "grid" })}${ib("collection-layout", "列表视图", "list", "list", { pressed: collectionLayout === "list" })}</div>`
    : "";
  return `<div class="catalogue-head">${pageHeading(title, subtitle)}<label class="catalogue-search">${icon("search", 15)}<input id="catalogue-query" type="search" aria-label="在${title}中检索" placeholder="检索标题或创作者…" value="${esc(catalogueQuery)}"></label></div>
    <div class="toolbar catalogue-tools">${filters("activity-filter", activityFilter)}${toggle}</div><div id="catalogue-results">${activityResults(favorites, from)}</div>`;
}

/* ==========================================================================
   SEARCH, MOBILE MENU & IMPORT DIALOGS
   ========================================================================== */

function searchResults() {
  const q = ($("#global-search")?.value || "").trim().toLowerCase();
  const recentOnly = !q && searchType === "all";
  const source = recentOnly
    ? [...new Set([...activity.map((a) => a.id), ...additions])].slice(0, 8).map(byId).filter(Boolean)
    : items;
  const results = source.filter(
    (item) =>
      (searchType === "all" || item.type === searchType) &&
      `${item.title} ${item.artist} ${item.album || ""} ${typeLabel[item.type]}`.toLowerCase().includes(q),
  );
  const visible = results.slice(0, searchLimit);
  $("#search-summary").textContent = recentOnly ? "近期常阅与新加入" : `共 ${results.length} 项匹配结果`;
  $("#search-results").innerHTML = visible.length
    ? visible
        .map((item) =>
          thumbRow(
            item,
            `<small class="unit">${typeLabel[item.type]}${item.duration ? ` · ${time(item.duration)}` : ""}</small>`,
          ),
        )
        .join("") +
      (results.length > visible.length
        ? btn("more-search", `继续显示 ${Math.min(24, results.length - visible.length)} 项`, "down", {
            cls: "text-link",
          })
        : "")
    : emptyState("未检索到匹配作品", "试试搜索其他曲名、创作者或切换媒介分类。");
}

function searchDialog() {
  searchType = "all";
  searchLimit = 24;
  showDialog(
    "search",
    "搜索本地媒体",
    `<label class="search-field">${icon("search", 18)}<input type="search" id="global-search" placeholder="输入曲名、短片、画册或创作者…" aria-label="全局搜索"></label>
    <div class="finder-toolbar"><div id="search-types">${filters("search-type", searchType)}</div><span id="search-summary" role="status"></span></div>
    <div class="result-list" id="search-results"></div>`,
    true,
  );
  searchResults();
  $("#global-search")?.focus();
}

function mobileMenuDialog() {
  const currentPath = activeNavPath();
  showDialog(
    "mobile-nav",
    "页面导航",
    `<nav class="mobile-drawer-links" aria-label="移动端主导航">${navLinks
      .map(
        ([path, label]) =>
          `<a href="#${path}" data-do="dialog-close"${path === currentPath ? ' aria-current="page"' : ""}><span>${esc(label)}</span>${icon("right", 15)}</a>`,
      )
      .join("")}</nav>`,
  );
}

function importDialog(type = "all") {
  importType = type || "all";
  showDialog(
    "import",
    "导入本地媒体",
    `${filters("import-type", importType)}<button type="button" class="file-drop" data-do="import-files">${icon("upload", 28)}<strong>选择本地文件，或拖放至此区域</strong><span>支持常见无损与有损音频、视频及图片格式，全部在本地直接读取</span></button><div class="actions">${btn("import-folder", "选择整个文件夹", "folderPlus", { cls: "btn primary" })}</div>`,
  );
}

function mediaKind(file) {
  const ext = file.name.split(".").pop().toLowerCase();
  if (file.type.startsWith("audio/") || ["mp3", "flac", "wav", "m4a", "ogg"].includes(ext)) return "music";
  if (file.type.startsWith("video/") || ["mp4", "webm", "mov", "m4v"].includes(ext)) return "video";
  if (file.type.startsWith("image/") || ["jpg", "jpeg", "gif", "png", "avif", "webp"].includes(ext))
    return "photo";
  return "";
}

async function importFiles(input) {
  if (!input.files.length) return;
  const files = [...input.files],
    added = [];
  const knownFiles = new Set(items.map((i) => i.fileKey).filter(Boolean));
  for (const file of files) {
    const type = mediaKind(file),
      key = [file.webkitRelativePath || file.name, file.size, file.lastModified].join("|");
    if (!type || (importType !== "all" && type !== importType) || knownFiles.has(key)) continue;
    knownFiles.add(key);
    const url = URL.createObjectURL(file);
    const item = {
      id: `user-${crypto.randomUUID()}`,
      title: file.name.replace(/\.[^.]+$/, ""),
      artist: "本地导入媒体",
      type,
      art: type === "music" ? "sleeve" : "rain",
      src: url,
      fileKey: key,
      session: true,
      format: file.name.split(".").at(-1).toUpperCase(),
    };
    if (type === "photo") item.image = url;
    items.push(item);
    added.push(item);
    if (type !== "photo") {
      const el = document.createElement(type === "music" ? "audio" : "video");
      el.preload = "metadata";
      el.onloadedmetadata = () => {
        if (Number.isFinite(el.duration)) item.duration = el.duration;
        el.removeAttribute("src");
        el.load();
      };
      el.src = url;
    }
  }
  if (added.length)
    additions = added
      .map((item) => item.id)
      .reverse()
      .concat(additions);
  if (input instanceof HTMLInputElement) input.value = "";
  closeDialog();
  drawPage();
  say(added.length ? `已导入 ${added.length} 项本地媒体。` : "未发现可新增的受支持文件。");
}

function openItem(id, bookmark = false) {
  const item = byId(id);
  if (!item) return;
  const fromGallery = route === "/photo" && !overlay.open;
  const keepPhotoScope = workspace.classList.contains("photo-previewing") && !overlay.open;
  const action = () => {
    closeDialog();
    if (item.type === "music") {
      loadMedium("music", item);
      if (bookmark) audio.currentTime = positions[id] || 0;
      startMedium("music");
      if (route === "/music") refreshMusic();
      else navigate("/music");
    }
    if (item.type === "video") {
      if (id !== film.id) {
        film.selected = null;
        film.reference = null;
        film.sheet = "";
      }
      const startAt = bookmark || prefs.resume ? positions[id] || 0 : 0;
      loadMedium("video", item, false);
      video.currentTime = startAt;
      film.pending = true;
      if (route === "/video") drawPage();
      else navigate("/video");
    }
    if (item.type === "photo") {
      preparePhoto(item, fromGallery, keepPhotoScope);
      navigate(`/photo/${item.id}`);
    }
  };
  if (isEditor(route) && editDirty()) {
    askDialog("放弃未导出的精修？", "当前画作存在未保存的修改步骤。", "放弃并切换", () => {
      editor = null;
      action();
    });
  } else action();
}

/* ==========================================================================
   SETTINGS (/settings)
   ========================================================================== */

const settingTabs = [
  ["appearance", "视觉与界面"],
  ["playback", "播放与画布"],
  ["keys", "应用内快捷键"],
  ["files", "导出与备份"],
];

const keyLabels = {
  search: "全局搜索媒体",
  settings: "打开偏好设置",
  play: "播放与暂停",
  previous: "上一曲或后退",
  next: "下一曲或前进",
  focus: "切换沉浸播放",
  videoBack: "视频快退",
  videoForward: "视频快进",
  videoPlay: "视频播放与暂停 (K)",
  videoJ: "视频快退 (J)",
  videoL: "视频快进 (L)",
  volumeUp: "增大音量",
  volumeDown: "减小音量",
  mute: "切换静音",
  fullscreen: "视频全屏放映",
  snap: "截取视频画面",
  stepBack: "向后步进一帧 (,)",
  stepNext: "向前步进一帧 (.)",
  markA: "设置循环起点 A",
  markB: "设置循环终点 B",
  toggleLoop: "开关区间循环",
  mark: "添加时间书签",
};

function settingRow(title, info, control) {
  return `<div class="setting-row"><div><strong>${esc(title)}</strong>${info ? `<p>${esc(info)}</p>` : ""}</div><div>${control}</div></div>`;
}

function switchControl(key, label) {
  return `<button type="button" class="switch" role="switch" aria-label="${label}" aria-checked="${!!prefs[key]}" data-do="switch" data-id="${key}"><i></i></button>`;
}

function prefSelect(key, label, options) {
  return `<select data-pref="${key}" aria-label="${label}">${options.map(([value, text]) => `<option value="${value}" ${String(prefs[key]) === String(value) ? "selected" : ""}>${text}</option>`).join("")}</select>`;
}

function settingsPage() {
  let content = "";
  if (settingsTab === "appearance")
    content = `${settingRow(
      "界面色彩主题",
      "在深邃的夜想丝缎与清透的朝雾瓷白之间自由切换。",
      `<div class="seg" role="group" aria-label="色彩主题">${[
        ["dark", "夜想丝缎"],
        ["light", "朝雾瓷白"],
        ["system", "跟随系统"],
      ]
        .map(([id, text]) => `<button type="button" data-do="theme" data-id="${id}" aria-pressed="${prefs.theme === id}">${text}</button>`)
        .join("")}</div>`,
    )}
    ${settingRow("紧凑书目行距", "缩小列表与目录的垂直留白，在单屏浏览更多条目。", switchControl("compact", "紧凑布局"))}
    ${settingRow("减少动态效果", "停用黑胶旋转、节拍器摆锤与页面切换动画。", switchControl("reduce", "减少动态效果"))}
    ${settingRow("关闭窗口行为", "设置桌面端点击窗口关闭按钮时的默认响应。", prefSelect("closeAction", "关闭按钮行为", [["close", "直接退出应用"], ["minimize", "最小化驻留后台"]]))}`;

  if (settingsTab === "playback")
    content = `${settingRow("视频断点续播", "重新打开短片时自动回到上次停留的时间码。", switchControl("resume", "视频断点续播"))}
    ${settingRow("快进与快退跨度", "方向键与快进按钮单次跳跃的秒数。", prefSelect("seek", "快进跨度", [5, 10, 15, 30, 60].map((n) => [n, `${n} 秒`])))}
    ${settingRow("未知帧率步进基准", "已知帧率短片按真实帧寻位；未知素材按此基准步进。", prefSelect("fps", "时间步进基准", [15, 24, 25, 30, 50, 60].map((n) => [n, `${n} 帧每秒`])))}
    ${settingRow("沉浸画布缩放方式", "控制样式工坊自定布局在沉浸播放下的适配规则。", prefSelect("fit", "专注画布适配", [["adaptive", "自适应铺满窗口"], ["contain", "锁定原始画幅比例"]]))}
    ${settingRow("自定播放器样式", activeLayout ? `当前启用：${activeLayout.name}` : "当前使用默认黑胶与歌词双视图", link("/music/style", "打开样式工坊", "sliders", "text-link"))}
    ${activeLayout ? `<div class="actions" style="margin-top:12px">${btn("layout-reset", "恢复内置默认视图", "undo")}</div>` : ""}`;

  if (settingsTab === "keys")
    content = `<p class="soft-note">点击任意键位录入新组合键；按 Esc 取消录入，按 Backspace 清除绑定。</p>${Object.entries(keyLabels)
      .map(([id, name]) =>
        settingRow(
          name,
          "",
          btn("record-key", recordingKey === id ? "请按组合键…" : prefs.keys[id] || "未绑定", "", {
            id,
            cls: "key-button",
          }),
        ),
      )
      .join("")}<div class="actions" style="margin-top:16px">${btn("keys-reset", "恢复默认快捷键", "undo")}</div>`;

  if (settingsTab === "files")
    content = `${settingRow("视频截帧导出格式", "所有导出均保存为独立副本，不会覆盖源媒体。", prefSelect("format", "截图格式", [["png", "PNG 无损格式"], ["jpeg", "JPEG 高质量"]]))}
    ${settingRow("截帧默认命名规则", "", prefSelect("filename", "截图文件名", [["title", "作品标题加时间码"], ["time", "仅时间码"]]))}
    ${settingRow("偏好配置备份", "导出或恢复主题、播放参数与快捷键设置。", `<div class="actions">${btn("prefs-import", "导入配置", "upload", { cls: "text-link" })}${btn("prefs-export", "导出配置", "download", { cls: "btn primary" })}</div>`)}`;

  const name = settingTabs.find(([id]) => id === settingsTab)[1];
  const facts = {
    appearance: `${{ dark: "夜想丝缎", light: "朝雾瓷白", system: "跟随系统" }[prefs.theme]} / ${prefs.compact ? "紧凑" : "标准"}行距`,
    playback: `快进 ${prefs.seek} 秒 / 步进基准 ${prefs.fps} 帧每秒`,
    keys: `共启用 ${Object.values(prefs.keys).filter(Boolean).length} 项应用内快捷键`,
    files: `导出格式 ${prefs.format.toUpperCase()} / 独立副本保护`,
  };
  return `${pageHeading("偏好设置", "定制窗口行为、界面色彩、播放控制跨度与全局快捷键")}<div class="settings-layout preferences"><nav class="settings-nav" aria-label="设置分类">${settingTabs.map(([id, label]) => `<button type="button" class="settings-rail-btn" data-do="settings-tab" data-id="${id}" aria-pressed="${settingsTab === id}"><span>${label}</span>${icon("right", 14)}</button>`).join("")}</nav><section class="settings-pane"><header class="pref-overview"><h2>${name}</h2><p>${esc(facts[settingsTab])}</p></header><div class="pref-fields">${content}</div></section></div>`;
}

function savePref(k, v) {
  prefs[k] = v;
  persist("prefs", prefs);
  applyPrefs();
}

function keyName(e) {
  const key = e.key === " " ? "Space" : e.key.length === 1 ? e.key.toUpperCase() : e.key;
  if (["Control", "Shift", "Alt", "Meta"].includes(key)) return "";
  return [
    e.ctrlKey ? "Ctrl" : "",
    e.metaKey ? "Meta" : "",
    e.altKey ? "Alt" : "",
    e.shiftKey ? "Shift" : "",
    key,
  ]
    .filter(Boolean)
    .join("+");
}

function validatePrefs(data) {
  if (
    data.version !== 1 ||
    !["dark", "light", "system"].includes(data.theme) ||
    !["png", "jpeg"].includes(data.format) ||
    !["title", "time"].includes(data.filename) ||
    !["adaptive", "contain"].includes(data.fit)
  )
    throw Error("配置文件版本或字段不匹配。");
  const next = { ...prefs };
  for (const k of ["theme", "format", "filename", "fit"]) next[k] = data[k];
  for (const k of ["compact", "reduce", "resume"]) {
    if (typeof data[k] === "boolean") next[k] = data[k];
  }
  if (data.keys && typeof data.keys === "object") next.keys = { ...shortcuts, ...data.keys };
  return next;
}

/* ==========================================================================
   ROUTER & PAGE RENDERING
   ========================================================================== */

const isEditor = (path) => path === "/photo-capture" || path.startsWith("/photo/edit/");

function drawPage(enter = false) {
  const oldGallery = $("#gallery-results");
  const oldGalleryScroll = oldGallery?.scrollTop;
  const parts = route.split("/"),
    detail = parts[2],
    photo = byId(detail);
  const immersive = ["/slideshow", "/music/focus"].includes(route);
  const previewing = parts[1] === "photo" && photo?.type === "photo";
  workspace.classList.toggle("photo-previewing", Boolean(previewing));
  page.classList.toggle("media-page", route === "/music" || route === "/video" || Boolean(previewing));
  page.classList.toggle("gallery-page", route === "/photo");
  page.classList.toggle("home-page", route === "/");
  document.body.classList.toggle("immersive", immersive);
  document.body.dataset.route = route;
  shell.dataset.scrolled = String(workspace.scrollTop > 16);

  renderNav();
  const title = names[route] || (detail === "edit" ? "编辑图片" : "图片检视");
  document.title = `${title} - Utaha Player`;

  let html = "";
  if (route === "/") html = homePage();
  else if (["/music", "/music/focus"].includes(route)) html = musicPage(immersive);
  else if (route === "/music/style") html = studioPage();
  else if (route === "/video") html = videoPage();
  else if (route === "/photo") html = libraryPhotos();
  else if (route === "/slideshow") html = slideWall();
  else if (route === "/photo-capture") html = editorPage(selectedShot(), true);
  else if (parts[1] === "photo" && detail === "edit") html = editorPage(byId(parts[3]));
  else if (parts[1] === "photo" && photo?.type === "photo") html = photoPreview(photo);
  else if (route === "/collect" || route === "/recent") html = activityPage(route === "/collect");
  else if (route === "/settings") html = settingsPage();
  page.innerHTML = html;

  const gallery = $("#gallery-results");
  if (!enter && oldGallery && gallery?.dataset.batch === oldGallery.dataset.batch)
    gallery.scrollTop = oldGalleryScroll;
  if (route === "/video") mountVideo();
  if (route === "/music/style") mountStudio();
  if (isEditor(route)) mountEditor();
  if (previewing) mountPhotoPreview();
  if (route === "/" || route === "/music" || route === "/music/focus") syncTransport("music");
  if (route === "/music" || route === "/music/focus") mountFocusLyrics();
  if (route === "/") syncRecordRotation();
  drawMini();
  armSlides();
}

function parseRoute() {
  let path = location.hash.slice(1) || "/";
  if (path === "/resently") path = "/recent";
  if (!names[path] && !/^\/photo\/(edit\/)?[a-zA-Z0-9-]+$/.test(path)) path = "/";
  if (path.startsWith("/photo/") && byId(path.split("/").at(-1))?.type !== "photo") path = "/photo";
  return path;
}

function navigate(path) {
  if (route === path) drawPage();
  else location.hash = path;
}

function applyRoute() {
  let next = parseRoute();
  if (isEditor(route) && next !== route && editDirty()) {
    history.replaceState(null, "", `#${route}`);
    askDialog("放弃未导出的修改？", "当前图片仍有未保存的编辑步骤。", "放弃并离开", () => {
      editor = null;
      navigate(next);
    });
    return;
  }
  if (next === route) {
    if (location.hash && location.hash !== `#${next}`) history.replaceState(null, "", `#${next}`);
    return;
  }
  if (route === "/video" && next !== route) {
    video.pause();
    film.pending = false;
  }
  if (isEditor(route) && next !== route) editor = null;
  if (overlay.open) closeDialog();
  recordingKey = "";
  if (["/collect", "/recent"].includes(route))
    catalogueViews.set(route, { filter: activityFilter, query: catalogueQuery });
  activityFilter = catalogueViews.get(next)?.filter || "all";
  catalogueQuery = catalogueViews.get(next)?.query || "";
  clearTimeout(photoUI.slideTimer);
  const previousRoute = route;
  if (next.startsWith("/photo/") && !isEditor(next)) {
    const item = byId(next.split("/").at(-1));
    if (enterPhotoPreview(item, previousRoute)) recordOpen(item.id);
    else next = "/photo";
  }
  const hadRoute = !!route;
  route = next;
  if (next === "/video" && !film.pending && !prefs.resume && video.dataset.id === film.id)
    video.currentTime = 0;
  if (next === "/slideshow" && reduceMotion()) photoUI.playing = false;
  if (location.hash && location.hash !== `#${route}`) history.replaceState(null, "", `#${route}`);
  workspace.scrollTop = 0;
  shell.dataset.scrolled = "false";
  drawPage(true);
  if (hadRoute) workspace.focus({ preventScroll: true });
  if (route === "/photo" && previousRoute.startsWith("/photo/") && photoUI.galleryScope) {
    const prior = $(
      `#gallery-results [data-do="open"][data-id="${CSS.escape(previousRoute.split("/").at(-1))}"]`,
    );
    if (prior) {
      prior.scrollIntoView({ block: "nearest", inline: "nearest" });
      prior.focus({ preventScroll: true });
    }
  }
}

/* ==========================================================================
   ACTION DISPATCHER & GLOBAL LISTENERS
   ========================================================================== */

const actions = {
  ...playerActions,
  ...workshopActions,
  open: (id) => openItem(id),
  "resume-media": (id) => openItem(id, true),
  search: searchDialog,
  "mobile-menu": mobileMenuDialog,
  import: importDialog,
  "nav-back": () => history.back(),
  "nav-forward": () => history.forward(),
  "win-pin": () => {
    const next = shell.dataset.pinned !== "true";
    shell.dataset.pinned = String(next);
    $("#win-pin-btn")?.setAttribute("aria-pressed", String(next));
    say(next ? "已开启窗口置顶" : "已取消窗口置顶");
  },
  "win-min": () => say("窗口最小化指令已发送"),
  "win-max": () => {
    const next = shell.dataset.maximized !== "true";
    shell.dataset.maximized = String(next);
    const maxBtn = $("#win-max-btn");
    if (maxBtn) {
      maxBtn.innerHTML = icon(next ? "restore" : "maximize");
      maxBtn.title = maxBtn.ariaLabel = next ? "还原窗口" : "最大化窗口";
    }
  },
  "win-close": () => {
    if (prefs.closeAction === "minimize") say("已按偏好最小化驻留后台");
    else askDialog("退出 Utaha Player？", "正在浏览的进度与书签均已自动保存在本地。", "退出应用", () => say("应用关闭指令已确认"));
  },
  "set-tempo": (bpm) => {
    savePref("tempo", Number(bpm));
    drawPage();
    say(`节拍器已调至每分钟 ${bpm} 拍`);
  },
  "toggle-metronome": () => {
    savePref("metronomeIdle", !prefs.metronomeIdle);
    drawPage();
  },
  "clear-catalogue": () => {
    catalogueQuery = "";
    const input = $("#catalogue-query");
    if (input) {
      input.value = "";
      $("#catalogue-results").innerHTML = activityResults(
        route === "/collect",
        catalogueItems(route === "/collect"),
      );
      input.focus();
    }
  },
  "home-feed": (id) => {
    homeFeed = id;
    drawPage();
  },
  fav: (id) => {
    const browsingFavorites = route === `/photo/${id}` && photoUI.galleryScope === "fav" && favs.has(id);
    const formerIndex = browsingFavorites ? previewItems().findIndex((item) => item.id === id) : -1;
    toggleFav(id);
    if (formerIndex >= 0) advanceAfterFavoriteRemoval(formerIndex);
    else if (["/", "/collect", "/photo"].includes(route)) {
      drawPage();
    } else {
      $$(`[data-do="fav"][data-id="${CSS.escape(id)}"]`).forEach((el) => {
        el.setAttribute("aria-pressed", String(favs.has(id)));
      });
    }
    say(favs.has(id) ? "已加入收藏书签。" : "已从收藏书签移除。");
  },
  "dialog-close": closeDialog,
  confirm: () => {
    const fn = confirmAction;
    closeDialog();
    fn?.();
  },
  "search-type": (id) => {
    searchType = id;
    searchLimit = 24;
    $("#search-types").innerHTML = filters("search-type", id);
    searchResults();
    $("#global-search")?.focus();
  },
  "more-search": () => {
    const start = searchLimit;
    searchLimit += 24;
    searchResults();
    $$("#search-results .row-main")[start]?.focus();
  },
  "import-type": importDialog,
  "import-files": () => {
    const input = $("#media-files");
    input.accept =
      importType === "all"
        ? "audio/*,video/*,image/*"
        : { music: "audio/*", video: "video/*", photo: "image/*" }[importType];
    input.click();
  },
  "import-folder": () => $("#media-folder").click(),
  "activity-filter": (id) => {
    activityFilter = id;
    drawPage();
  },
  "collection-layout": (id) => {
    collectionLayout = id;
    drawPage();
  },
  "settings-tab": (id) => {
    recordingKey = "";
    settingsTab = id;
    drawPage();
  },
  theme: (id) => {
    savePref("theme", id);
    if (route === "/settings") drawPage();
    say(id === "light" ? "已切换至朝雾瓷白主题" : id === "dark" ? "已切换至夜想丝缎主题" : "已切换为跟随系统主题");
  },
  switch: (id) => {
    savePref(id, !prefs[id]);
    drawPage();
  },
  "layout-reset": () => {
    activeLayout = null;
    music.useSavedInFocus = false;
    persist("layout", null);
    drawPage();
    say("已恢复默认视图。");
  },
  "record-key": (id) => {
    recordingKey = id;
    drawPage();
    $(`[data-do="record-key"][data-id="${id}"]`)?.focus();
  },
  "keys-reset": () => {
    savePref("keys", { ...shortcuts });
    recordingKey = "";
    drawPage();
    say("快捷键已恢复默认。");
  },
  "prefs-export": () => {
    const url = URL.createObjectURL(
      new Blob([JSON.stringify({ version: 1, ...prefs }, null, 2)], { type: "application/json" }),
    );
    downloadUrl(url, "Utaha-Player-设置.json");
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  },
  "prefs-import": () => $("#json-file").click(),
};

document.addEventListener("click", (e) => {
  if (music.expanded && !e.target.closest("#mini")) {
    music.expanded = false;
    drawMini();
  }
  const control = e.target.closest("[data-do]");
  if (!control || control.disabled) return;
  const action = actions[control.dataset.do];
  if (action) action(control.dataset.id || "", control);
});

overlay.addEventListener("dragover", (event) => {
  if (dialogKind !== "import" || !event.dataTransfer.types.includes("Files")) return;
  event.preventDefault();
  const zone = $(".file-drop", overlay);
  zone.classList.toggle("drag-active", zone.contains(event.target));
});

overlay.addEventListener("drop", (event) => {
  if (dialogKind !== "import") return;
  event.preventDefault();
  const zone = $(".file-drop", overlay);
  zone.classList.remove("drag-active");
  if (zone.contains(event.target)) importFiles(event.dataTransfer);
});

document.addEventListener("input", (e) => {
  const t = e.target,
    role = t.dataset.range;
  if (role) {
    t.style.setProperty("--fill", `${((t.value - t.min) / (t.max - t.min)) * 100}%`);
    if (role.endsWith("-seek")) jump(role.split("-")[0], Number(t.value));
    if (role.endsWith("-volume")) {
      const el = mediaEl(role.split("-")[0]);
      el.muted = false;
      el.volume = t.value / 100;
      const b = $(`[data-do="${role.split("-")[0]}-mute"]`);
      if (b) b.innerHTML = icon("vol");
    }
    if (role === "bright" || role === "contrast") {
      const b = $('[data-range="bright"]').value,
        c = $('[data-range="contrast"]').value;
      $("#edit-canvas").style.filter = `brightness(${b}%) contrast(${c}%)`;
      $("#bright-out").textContent = `${b}%`;
      $("#contrast-out").textContent = `${c}%`;
    }
    if (role === "brush-size") editor.size = +t.value;
    if (role === "crop-size") {
      editor.crop.scale = +t.value / 100;
      displayCanvas();
    }
    if (role === "edit-zoom") {
      editor.zoom = +t.value;
      $("#zoom-out").textContent = `${editor.zoom}%`;
      displayCanvas();
    }
    if (role === "compare-split") {
      film.split = +t.value;
      $(".ref-frame").style.clipPath = `inset(0 ${100 - film.split}% 0 0)`;
      $(".split-line").style.left = `${film.split}%`;
    }
  }
  if (t.id === "global-search") {
    searchLimit = 24;
    searchResults();
  }
  if (t.id === "catalogue-query") {
    catalogueQuery = t.value;
    const favorites = route === "/collect";
    $("#catalogue-results").innerHTML = activityResults(favorites, catalogueItems(favorites));
  }
  if (t.id === "queue-search") {
    music.query = t.value;
    $("#queue-rows").innerHTML = queueRows();
  }
  if (t.id === "edit-text") editor.text = t.value;
});

document.addEventListener("submit", (e) => {
  if (e.target.id !== "gallery-jump") return;
  e.preventDefault();
  const number = e.target.elements.namedItem("page").valueAsNumber;
  if (Number.isInteger(number)) workshopActions["gallery-page"](number);
});

document.addEventListener("change", async (e) => {
  const t = e.target,
    id = t.id;
  if (["media-files", "media-folder"].includes(id)) await importFiles(t);
  if (t.dataset.pref) {
    savePref(t.dataset.pref, ["seek", "fps"].includes(t.dataset.pref) ? +t.value : t.value);
    if (route === "/settings") {
      drawPage();
      $(`[data-pref="${t.dataset.pref}"]`)?.focus({ preventScroll: true });
    }
    const canvas = t.dataset.pref === "fit" && $(".applied-layout");
    if (canvas) {
      canvas.classList.toggle("contain", t.value === "contain");
      canvas.classList.toggle("adaptive", t.value === "adaptive");
    }
  }
  if (id === "slide-count") {
    photoUI.slides = +t.value;
    drawPage();
  }
  if (id === "slide-seconds") {
    photoUI.seconds = +t.value;
    armSlides();
  }
  if (id === "gallery-size" && gallerySizes.includes(+t.value)) {
    const anchor = (photoUI.page - 1) * photoUI.pageSize;
    photoUI.pageSize = +t.value;
    photoUI.page = Math.floor(anchor / photoUI.pageSize) + 1;
    persist("photoPageSize", photoUI.pageSize);
    drawPage();
    $("#gallery-size")?.focus({ preventScroll: true });
  }
  if (id === "film-speed") video.playbackRate = +t.value;
  if (id === "photo-frame-mode") {
    photoUI.viewMode = t.value;
    drawPage();
    $("#photo-frame-mode")?.focus({ preventScroll: true });
  }
  if (id === "video-frame-mode") {
    film.fillFrame = t.value === "cover";
    $("#video-host").classList.toggle("fill-frame", film.fillFrame);
  }
  if (id === "edit-color") editor.color = t.value;
  if (id === "crop-ratio") {
    editor.crop.ratio = +t.value;
    displayCanvas();
  }
  if (id === "studio-ratio")
    studioChange((d) => {
      d.ratio = t.value;
    });
  if (id === "layout-name")
    studioChange((d) => {
      d.name = t.value.trim() || "未命名样式";
    });
  if (id === "layout-bg")
    studioChange((d) => {
      d.bg = t.value;
    });
  if (id === "node-text") setNodeProp("text", t.value);
  if (t.dataset.prop) setNodeProp(t.dataset.prop, +t.value);
  if (id === "json-file" && t.files[0]) {
    try {
      Object.assign(prefs, validatePrefs(JSON.parse(await t.files[0].text())));
      persist("prefs", prefs);
      applyPrefs();
      drawPage();
      say("偏好配置已导入生效。");
    } catch (error) {
      say(error.message);
    }
    t.value = "";
  }
  if (id === "lyrics-file" && t.files[0]) {
    const file = t.files[0],
      song = current("music"),
      lines = (await file.text())
        .split(/\r?\n/)
        .map((x) => x.trim())
        .filter(Boolean);
    const parsed = lines.flatMap((line) => {
      const m = /^\[(\d+):(\d+(?:\.\d+)?)\](.+)$/.exec(line);
      return m ? [{ at: +m[1] * 60 + +m[2], text: m[3] }] : [];
    });
    if (!lines.length) {
      say("所选歌词文件为空。");
      return;
    }
    music.lyrics[song.id] = parsed.length
      ? parsed.sort((a, b) => a.at - b.at)
      : lines.map((text, i) => ({ text, at: (i * mediaDuration("music")) / lines.length }));
    music.effect = "lyrics";
    drawPage();
    t.value = "";
    say("歌词文件已成功关联。");
  }
});

$("#titlebar")?.addEventListener("dblclick", (e) => {
  if (!e.target.closest("button,a,.seg")) actions["win-max"]();
});

document.addEventListener("keydown", (e) => {
  if (e.isComposing) return;
  if (recordingKey) {
    e.preventDefault();
    const id = recordingKey,
      key = keyName(e);
    if (!key) return;
    if (key !== "Escape") {
      const value = key === "Backspace" ? "" : key;
      if (value && Object.entries(prefs.keys).some(([k, v]) => k !== id && v === value)) {
        say("该组合键已分配给其他操作。");
        return;
      }
      savePref("keys", { ...prefs.keys, [id]: value });
    }
    recordingKey = "";
    drawPage();
    $(`[data-do="record-key"][data-id="${id}"]`)?.focus();
    return;
  }
  if (overlay.open) {
    if (e.key === "Escape") {
      e.preventDefault();
      closeDialog();
      return;
    }
    if (dialogKind === "search" && e.key === "Enter" && e.target.id === "global-search") {
      $("#search-results [data-do='open']")?.click();
      e.preventDefault();
    }
    if (
      dialogKind === "search" &&
      ["ArrowDown", "ArrowUp"].includes(e.key) &&
      (e.target.id === "global-search" || e.target.closest("#search-results .row-main"))
    ) {
      const rows = $$("#search-results .row-main");
      const index = rows.indexOf(e.target.closest(".row-main"));
      const next = e.key === "ArrowDown" ? Math.min(index + 1, rows.length - 1) : index - 1;
      (rows[next] || $("#global-search")).focus();
      e.preventDefault();
    }
    return;
  }
  if (e.key === "Escape") {
    if (route === "/music/focus") navigate("/music");
    else if (route === "/slideshow") actions["slide-exit"]();
    else if (music.expanded) {
      music.expanded = false;
      drawMini();
      $("#mini .mini-expand-ear")?.focus();
    }
    return;
  }
  if (e.target.closest("input,textarea,select,[contenteditable=true]")) return;
  if (
    workspace.classList.contains("photo-previewing") &&
    !e.ctrlKey &&
    !e.altKey &&
    !e.metaKey &&
    !e.shiftKey &&
    ["ArrowLeft", "ArrowRight"].includes(e.key) &&
    !(photoUI.viewMode === "pixel" && e.target.closest(".photo-mat"))
  ) {
    e.preventDefault();
    workshopActions["photo-turn"](e.key === "ArrowLeft" ? "-1" : "1");
    return;
  }
  if (isEditor(route) && e.ctrlKey && ["z", "y"].includes(e.key.toLowerCase())) {
    e.preventDefault();
    actions[e.key.toLowerCase() === "z" && !e.shiftKey ? "edit-undo" : "edit-redo"]();
    return;
  }
  if (route === "/slideshow" && [" ", "ArrowLeft", "ArrowRight"].includes(e.key) && !e.target.closest("button")) {
    e.preventDefault();
    if (e.key === " ") actions["slide-play"]();
    else slideTurn(e.key === "ArrowLeft" ? -1 : 1);
    return;
  }
  const id = Object.keys(prefs.keys).find((k) => prefs.keys[k] === keyName(e));
  if (!id) return;
  if (id === "play" && e.target.closest("button,a")) return;
  const isVideo = route === "/video",
    isMusic = route === "/music" || route === "/music/focus";
  const keys = {
    search: searchDialog,
    settings: () => navigate("/settings"),
    play: () => toggleMedium(isVideo ? "video" : "music"),
    previous: () => (isVideo ? jump("video", video.currentTime - prefs.seek) : changeSong(-1)),
    next: () => (isVideo ? jump("video", video.currentTime + prefs.seek) : changeSong(1)),
  };
  if (isMusic) keys.focus = () => navigate(route === "/music" ? "/music/focus" : "/music");
  if (isVideo) {
    const back = () => jump("video", video.currentTime - prefs.seek),
      forward = () => jump("video", video.currentTime + prefs.seek);
    const volume = (delta) => {
      const slider = $('[data-range="video-volume"]');
      if (!slider) return;
      slider.value = clamp((video.muted ? 0 : video.volume * 100) + delta, 0, 100);
      slider.dispatchEvent(new Event("input", { bubbles: true }));
    };
    Object.assign(keys, {
      videoBack: back,
      videoJ: back,
      videoForward: forward,
      videoL: forward,
      videoPlay: () => toggleMedium("video"),
      volumeUp: () => volume(5),
      volumeDown: () => volume(-5),
      mute: actions["video-mute"],
      fullscreen: actions["video-full"],
      snap: takeCapture,
      stepBack: () => actions["video-step"]("-1"),
      stepNext: () => actions["video-step"]("1"),
      markA: () => setLoop("a"),
      markB: () => setLoop("b"),
      toggleLoop: () => setLoop("toggle"),
      mark: addMark,
    });
  }
  if (keys[id]) {
    e.preventDefault();
    keys[id]();
  }
});

video.addEventListener("click", () => toggleMedium("video"));
video.addEventListener("contextmenu", (e) => {
  e.preventDefault();
  videoPanel("tools");
});

$("#skip").onclick = (e) => {
  e.preventDefault();
  workspace.focus();
};

document.addEventListener("visibilitychange", armSlides);
window.addEventListener("beforeunload", (e) => {
  if (isEditor(route) && editDirty()) {
    e.preventDefault();
    e.returnValue = "";
  }
});

let photoTransition;
window.addEventListener("hashchange", () => {
  if (photoTransition) {
    photoTransition.effect.skipTransition();
    photoTransition.clear();
  }
  const destination = parseRoute();
  const opening = route === "/photo" && /^\/photo\/[\w-]+$/.test(destination);
  const returning = destination === "/photo" && /^\/photo\/[\w-]+$/.test(route);
  if (!(opening || returning) || !document.startViewTransition || reduceMotion() || overlay.open) {
    applyRoute();
    return;
  }
  const id = CSS.escape((opening ? destination : route).split("/").at(-1));
  const print = `#gallery-results [data-print="${id}"] [data-do="open"] > img`;
  const viewer = ".proof-viewer .photo-mat .view-image";
  const source = $(opening ? print : viewer);
  if (!source?.naturalWidth) {
    applyRoute();
    return;
  }
  let target;
  source.style.viewTransitionName = "utaha-print";
  document.documentElement.classList.add("moving-photo");
  const effect = document.startViewTransition(() => {
    if (parseRoute() !== destination) return;
    applyRoute();
    target = $(opening ? viewer : print);
    if (target) target.style.viewTransitionName = "utaha-print";
  });
  function clear() {
    if (photoTransition?.effect !== effect) return;
    source.style.viewTransitionName = "";
    if (target) target.style.viewTransitionName = "";
    document.documentElement.classList.remove("moving-photo");
    photoTransition = null;
  }
  photoTransition = { effect, clear };
  effect.ready.catch(() => {});
  effect.finished.then(clear, clear);
});

applyPrefs();
applyRoute();
