"use strict";

const $ = (selector, parent = document) => parent.querySelector(selector);
const $$ = (selector, parent = document) => [...parent.querySelectorAll(selector)];
const esc = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (char) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[char],
  );
const clamp = (value, min, max) => Math.min(max, Math.max(min, Number(value) || 0));
const time = (value) => {
  const seconds = Math.max(0, Math.floor(Number(value) || 0));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
};
const two = (n) => String(n).padStart(2, "0");
const typeLabel = { music: "音乐", video: "视频", photo: "图片" };

const icons = {
  moon: "M20.9 13a9 9 0 1 1-9.8-9.9A7.5 7.5 0 0 0 20.9 13Z",
  sun: "M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 1v2m0 18v2M1 12h2m18 0h2M4 4l1.5 1.5m13 13L20 20M20 4l-1.5 1.5m-13 13L4 20",
  pulse: "M3 10v4m4-8v12m5-15v18m5-15v12m4-8v4",
  home: "M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5.5v-6.5h-5V21H4a1 1 0 0 1-1-1z",
  note: "M9 18V5l11-2v13M9 8.5l11-2 M9 18c0 1.7-1.6 3-3.6 3S2 19.9 2 18.3s1.4-2.8 3.5-2.8c1.6 0 3.5.7 3.5 2.5z M20 16c0 1.6-1.5 2.8-3.5 2.8S13 17.8 13 16.2s1.6-2.7 3.6-2.7S20 14.4 20 16z",
  framePrev: "M3.5 5h17v14h-17z M9 9v6m6-6-4 3 4 3z",
  frameNext: "M3.5 5h17v14h-17z M15 9v6M9 9l4 3-4 3z",
  film: "M3 5h18v14H3z M3 9.5h18 M7 5l2.5 4.5M13 5l2.5 4.5",
  image: "M3 4h18v16H3z M3 16l5-5 4 4 3-3 6 6 M15.5 8.5h.01",
  history: "M3 12a9 9 0 1 0 2.6-6.4L3 8 M3 3.5V8h4.5 M12 7v5l3.5 2",
  heart:
    "M20.8 5.8a5.1 5.1 0 0 0-7.3 0L12 7.4l-1.6-1.6a5.1 5.1 0 0 0-7.3 7.2l8.9 8.1 8.8-8.1a5.1 5.1 0 0 0 0-7.2z",
  settings:
    "m10 3-.6 2-2 .9-2-.6-2 3.4 1.5 1.6v2.8L3.4 15l2 3.5 2-.5 2 1 .6 2h4l.6-2 2-1 2 .5 2-3.5-1.5-1.9v-2.7l1.5-1.7-2-3.4-2 .6-2-.9L14 3z M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0z",
  folderPlus: "M3 7V5h6l2 2h10v12H3z M12 10v6m-3-3h6",
  search: "M16.5 10.5a6 6 0 1 1-12 0 6 6 0 0 1 12 0z M15 15l5.5 5.5",
  play: "M7 4.5 20 12 7 19.5z",
  pause: "M6 4h4v16H6z M14 4h4v16h-4z",
  next: "M5 5l10 7-10 7z M18 5v14",
  prev: "M19 5 9 12l10 7z M6 5v14",
  left: "m14.5 5-7 7 7 7",
  right: "m9.5 5 7 7-7 7",
  arrow: "M4 12h15m-6-6 6 6-6 6",
  back: "M20 12H5m6-6-6 6 6 6",
  down: "m6 9 6 6 6-6",
  disc: "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z M14.2 12a2.2 2.2 0 1 1-4.4 0 2.2 2.2 0 0 1 4.4 0z M6.2 10.8a6 6 0 0 1 4.8-4.6",
  clock: "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z M12 6.5V12l3.8 2",
  feather: "M3 21 14.5 9.5 M6.5 17C4.5 9.5 13 3 21 3c-1 8-5 15.5-14.5 14z",
  split: "M3 4h18v16H3z M12 4v16 M15 9h3.5M15 12h3.5M15 15h2.5",
  list: "M9 6h12M9 12h12M9 18h12 M3.5 6h1M3.5 12h1M3.5 18h1",
  grid: "M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z",
  check: "m4 12 5 5L20 6",
  x: "M5 5l14 14M19 5 5 19",
  plus: "M12 4v16M4 12h16",
  vol: "M3 9h4l5-5v16l-5-5H3z M16 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14",
  mute: "M3 9h4l5-5v16l-5-5H3z M16 9l6 6m0-6-6 6",
  repeat: "M4 10V8q0-3 3-3h11l-2-2m2 2-2 3 M20 14v2q0 3-3 3H6l2-3m-2 3 2 2",
  shuffle: "M3 5h3c5 0 6 14 11 14h4m-3-3 3 3-3 3 M3 19h3c2 0 4-3 5-5m2-5c2-3 3-4 5-4h3m-3-3 3 3-3 3",
  focus: "M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6",
  lyrics: "M4 4h16v13h-8l-4.5 3.5V17H4z M8 8.5h8M8 12.5h5.5",
  sliders: "M3 6h5m4 0h9M3 12h10m4 0h4M3 18h3m4 0h11 M8 3v6m5 0v6m-7 0v6",
  camera: "M3 7h4l2-3h6l2 3h4v13H3z M16 13a4 4 0 1 1-8 0 4 4 0 0 1 8 0z",
  bookmark: "M6 3h12v18l-6-4.2L6 21z",
  edit: "M4 16 16 4l4 4L8 20l-5 1z M14 6l4 4",
  crop: "M6 2v16h16 M2 6h16v16",
  rotate: "M4 10a8 8 0 1 1 .5 7 M4 4v6h6",
  flip: "M12 2v20 M3 18l5-12v12z M21 18 16 6v12z",
  text: "M3 5h18M12 5v15m-5 0h10",
  brush: "M8 15 18 3l3 3-12 11z M8 15c-5-2-3 4-6 6 5 1 9-1 7-5",
  undo: "M8 4 3 9l5 5 M4 9h9a6 6 0 0 1 0 12",
  redo: "m16 4 5 5-5 5 M20 9h-9a6 6 0 0 0 0 12",
  compare: "M3 4h18v16H3z M12 2v20",
  save: "M3 3h15l3 3v15H3z M7 3v6h10V3 M7 21v-8h10v8",
  download: "M12 3v12m-5-5 5 5 5-5 M4 16v5h16v-5",
  upload: "M12 17V4m-5 5 5-5 5 5 M4 16v5h16v-5",
  expand: "M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5",
  info: "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z M12 11v6m0-9.5v.2",
  link: "m10 14 4-4m-5 1L7 13a3.5 3.5 0 0 0 5 5l3-3m0-2 2-2a3.5 3.5 0 0 0-5-5l-3 3",
  eye: "M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0z",
  layers: "m12 3 10 6-10 6L2 9z M3 13l9 5 9-5 M3 17l9 5 9-5",
  trash: "M3 6h18 M9 6V3h6v3 M6 6l1 15h10l1-15",
  folder: "M3 6h6l2 2h10v12H3z",
  keyboard: "M2 5h20v14H2z M5 9h1m3 0h1m3 0h1m3 0h1 M7 14h10",
  panel: "M3 4h18v16H3z M9 4v16",
  slide: "M3 3h18v13H3z M12 16v5m-4 0 4-3 4 3",
  zoom: "M16 10a6 6 0 1 1-12 0 6 6 0 0 1 12 0z M15 15l6 6 M7 10h6m-3-3v6",
  lock: "M5 10h14v11H5z M8 10V7a4 4 0 0 1 8 0v3",
  stack: "M4 3h5v18H4z M12 6l4-1 4 15-4 1z",
  pin: "M9 4h6l-1 6 3 3v2H7v-2l3-3z M12 15v6",
  minimize: "M5 12h14",
  maximize: "M5 5h14v14H5z",
  restore: "M7 9h10v10H7z M9 9V6h9v9h-3",
};

function icon(name, size = 18) {
  const fill = ["play", "pause"].includes(name) ? "currentColor" : "none";
  return `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="${fill}" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[name] || icons.disc}"/></svg>`;
}

function btn(action, label, glyph = "", options = {}) {
  const { id = "", cls = "btn", only = false, pressed, disabled = false } = options;
  return `<button type="button" class="${cls}${only ? " icon-btn" : ""}" data-do="${action}" data-id="${esc(id)}"${only ? ` aria-label="${esc(label)}" title="${esc(label)}"` : ""}${pressed === undefined ? "" : ` aria-pressed="${!!pressed}"`}${disabled ? " disabled" : ""}>${glyph ? icon(glyph) : ""}${only ? "" : `<span>${esc(label)}</span>`}</button>`;
}

const ib = (action, label, glyph, id = "", extra = {}) =>
  btn(action, label, glyph, { only: true, cls: "icon-btn-base", id, ...extra });

function link(path, label, glyph = "", cls = "btn") {
  return `<a href="#${esc(path)}" class="${cls}" aria-label="${esc(label)}">${glyph ? icon(glyph) : ""}<span>${esc(label)}</span></a>`;
}

function art(key) {
  if (key === "dusk-bay") return "assets/dusk-bay.webp";
  if (key === "sleeve" || key === "silk") return "assets/silk-ribbon-sleeve.jpg";
  if (key === "nocturne") return "assets/metronome-nocturne.jpg";
  if (key === "afterhours") return "assets/after-hours.webp";
  if (key === "platform") return "assets/night-platform.webp";
  return ART[key] || ART.desk;
}

function picture(item) {
  return item.image || art(item.art);
}

function cover(item, cls = "", alt = "") {
  return `<img class="${cls}" data-art="${esc(item.art || "local")}" src="${esc(picture(item))}" alt="${esc(alt)}" draggable="false">`;
}

function framePicker(kind, mode) {
  const options = [
    ["contain", "完整画面"],
    ["cover", "填满裁切"],
  ];
  if (kind === "photo") options.push(["pixel", "原始像素"]);
  return `<label class="frame-picker">${icon("crop", 14)}<select id="${kind}-frame-mode" aria-label="${kind === "photo" ? "图片显示比例" : "视频画幅"}">${options.map(([value, label]) => `<option value="${value}" ${mode === value ? "selected" : ""}>${label}</option>`).join("")}</select>${icon("down", 12)}</label>`;
}

const sampleMusic = [
  ["m1", "After Hours", "霞诗子", "dusk-bay", 114, "恋爱的节拍器"],
  ["m2", "夜行月台", "月台来信", "platform", 103, "Twilight Line"],
  ["m3", "唱针落下的瞬间", "木曜日", "vinyl", 97, "Analog Study"],
  ["m4", "书桌前的慢板", "霞诗子", "desk", 108, "Manuscript"],
  ["m5", "花间序曲", "弥生", "bloom", 94, "Spring Folio"],
  ["m6", "最后一页的诗羽", "霞诗子", "nocturne", 117, "恋爱的节拍器"],
];

const sampleVideo = [
  ["v1", "雨夜，东京", "城市影像", "rain", 72],
  ["v2", "海街慢行", "沿线风景", "sea", 68],
  ["v3", "黄昏的平交道", "月台来信", "rail", 65],
];

const samplePhotos = [
  ["p0", "丝缎与绯色书签", "silk"],
  ["p5", "深夜原稿与节拍器", "nocturne"],
  ["p3", "樱色山岚", "bloom"],
  ["p4", "海边列车", "sea"],
  ["p2", "雨巷灯色", "rain"],
  ["p6", "夕照道口", "rail"],
  ["p7", "窗外的晚霞", "dusk"],
  ["p1", "夏日的诗羽", "summer"],
];

const items = [
  ...sampleMusic.map(([id, title, artist, artKey, duration, album]) => ({
    id,
    title,
    artist,
    art: artKey,
    duration,
    type: "music",
    src: `assets/${id}.mp3`,
    album,
  })),
  ...sampleVideo.map(([id, title, artist, artKey, duration]) => ({
    id,
    title,
    artist,
    art: artKey,
    duration,
    type: "video",
    sourceFps: 15,
    src: CLIPS[id],
  })),
  ...samplePhotos.map(([id, title, artKey]) => ({
    id,
    title,
    art: artKey,
    type: "photo",
    artist: artKey === "silk" || artKey === "nocturne" ? "书斋典藏" : "本地画册",
    format: artKey === "silk" || artKey === "nocturne" ? "JPG" : "WEBP",
  })),
];

const byId = (id) => items.find((item) => item.id === id);
const ofType = (type) => items.filter((item) => item.type === type);

const STORAGE_NS = "utaha-atelier-3";
const getStored = (name, fallback) => {
  try {
    const val = JSON.parse(localStorage.getItem(`${STORAGE_NS}.${name}`));
    return val ?? fallback;
  } catch {
    return fallback;
  }
};

function persist(name, value) {
  try {
    localStorage.setItem(`${STORAGE_NS}.${name}`, JSON.stringify(value));
  } catch {
    /* local storage optional */
  }
}

const day = 86400000;
const atTime = (offset, hour, minute) => {
  const date = new Date();
  date.setDate(date.getDate() - offset);
  date.setHours(hour, minute, 0, 0);
  return +date;
};

const defaultActivity = [
  ["m2", 0, 0, 18],
  ["v1", 0, 0, 9],
  ["m3", 1, 22, 15],
  ["p0", 1, 21, 10],
  ["v2", 3, 16, 8],
  ["p1", 6, 19, 42],
].map(([id, d, h, m]) => ({ id, at: Math.min(Date.now(), atTime(d, h, m)) }));

const shortcuts = {
  search: "Ctrl+K",
  settings: "Ctrl+,",
  play: "Space",
  previous: "Alt+ArrowLeft",
  next: "Alt+ArrowRight",
  focus: "Ctrl+Shift+F",
  videoBack: "ArrowLeft",
  videoForward: "ArrowRight",
  videoPlay: "K",
  videoJ: "J",
  videoL: "L",
  volumeUp: "ArrowUp",
  volumeDown: "ArrowDown",
  mute: "M",
  fullscreen: "F",
  snap: "Shift+S",
  stepBack: ",",
  stepNext: ".",
  markA: "I",
  markB: "O",
  toggleLoop: "Shift+L",
  mark: "Ctrl+Shift+M",
};

const defaults = {
  theme: "dark",
  compact: false,
  reduce: false,
  closeAction: "close",
  resume: true,
  seek: 10,
  fps: 25,
  format: "png",
  filename: "title",
  fit: "adaptive",
  tempo: 76,
  metronomeIdle: true,
  keys: { ...shortcuts },
};

const prefs = { ...defaults, ...getStored("prefs", {}) };
prefs.keys = { ...shortcuts, ...prefs.keys };

const favs = new Set(getStored("favorites", ["m1", "p0", "v1", "m6", "p1"]).filter((id) => byId(id)));
let activity = getStored("recent", defaultActivity).filter((event) => byId(event.id));
const positions = { ...{ m2: 44, v1: 28, m3: 31 }, ...getStored("position", {}) };

let additions = [
  "v2",
  "m6",
  "p3",
  "p7",
  "m1",
  "p4",
  "m4",
  "v3",
  "p6",
  "m2",
  "p5",
  "m3",
  "v1",
  "p2",
  "m5",
  "p0",
  "p1",
];

function recordOpen(id) {
  activity = [{ id, at: Date.now() }, ...activity.filter((event) => event.id !== id)].slice(0, 80);
  persist(
    "recent",
    activity.filter((event) => !byId(event.id)?.session),
  );
}

function toggleFav(id) {
  if (!byId(id)) return;
  if (favs.has(id)) favs.delete(id);
  else favs.add(id);
  persist(
    "favorites",
    [...favs].filter((key) => !byId(key)?.session),
  );
}

function favButton(item) {
  return ib("fav", `${favs.has(item.id) ? "取消收藏" : "加入收藏"} ${item.title}`, "heart", item.id, {
    pressed: favs.has(item.id),
    cls: "heart-button",
  });
}

function emptyState(title, detail, action = "") {
  return `<div class="empty-state">${icon("bookmark", 28)}<h2>${esc(title)}</h2><p>${esc(detail)}</p>${action}</div>`;
}

function rangeControl(role, label, value, max = 100, min = 0, step = 1) {
  return `<input type="range" data-range="${role}" aria-label="${esc(label)}" min="${min}" max="${max}" step="${step}" value="${value}" style="--fill:${clamp((100 * (value - min)) / (max - min), 0, 100)}%">`;
}

function pageHeading(title, meta = "", actions = "") {
  return `<header class="page-heading"><div><h1>${esc(title)}</h1>${meta ? `<p>${esc(meta)}</p>` : ""}</div>${actions ? `<div class="actions">${actions}</div>` : ""}</header>`;
}

function sectionHead(title, action = "") {
  return `<div class="section-head"><h2>${esc(title)}</h2>${action}</div>`;
}

function thumbRow(item, tail = "", action = "open", selected = false) {
  return `<div class="media-row${selected ? " current" : ""}"><button type="button" class="row-main" data-do="${action}" data-id="${esc(item.id)}">${cover(item, "small-cover")}<span class="row-text"><strong>${esc(item.title)}</strong><small>${esc(item.artist || typeLabel[item.type])}</small></span></button>${tail}</div>`;
}
