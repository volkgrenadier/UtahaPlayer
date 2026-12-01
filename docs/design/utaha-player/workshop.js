"use strict";

const gallerySizes = [6, 12, 24, 48];
const savedPageSize = getStored("photoPageSize", 6);
const photoUI = {
  layout: "grid",
  filter: "all",
  page: 1,
  pageSize: gallerySizes.includes(savedPageSize) ? savedPageSize : 6,
  galleryScope: null,
  pendingEntry: null,
  viewMode: "contain",
  info: false,
  toolsHidden: false,
  slides: 1,
  seconds: 5,
  slideIndex: 0,
  playing: true,
  slideTimer: null,
  returnPath: "/photo",
};

const photoItems = () => ofType("photo");
const printSizes = new WeakMap();

function printSize(item) {
  const size = printSizes.get(item);
  if (size && size.source === picture(item)) return size;
}

function printStyle(ratio) {
  return `--print-ratio:${ratio};--print-weight:${clamp(ratio, 0.55, 3.2)}`;
}

function openingStyle(ratios) {
  const [lead, ...facing] = ratios.map((r) => clamp(r, 0.55, 3.2));
  const side = facing.length ? 1 / facing.reduce((height, ratio) => height + 1 / ratio, 0) : 0;
  return `--lead-track:${lead}fr;--side-track:${side}fr;--spread-ratio:${lead + side}`;
}

function sizePrint(image, item) {
  const width = image.naturalWidth,
    height = image.naturalHeight;
  if (!width || !height) return;
  const size = { source: picture(item), width, height, ratio: width / height };
  printSizes.set(item, size);
  return size;
}

document.addEventListener(
  "load",
  (event) => {
    const image = event.target;
    if (!(image instanceof HTMLImageElement)) return;
    const print = image.closest("[data-print]");
    if (!print) return;
    const item = byId(print.dataset.print),
      size = item && sizePrint(image, item);
    if (!size) return;
    print.style.cssText = printStyle(size.ratio);
    const dimensions = print.querySelector(".print-dimensions");
    if (dimensions) dimensions.textContent = `${size.width} x ${size.height}`;
    const spread = print.closest(".archive-opening");
    if (spread) {
      const ratios = [...spread.querySelectorAll("[data-print]")].map(
        (card) => printSize(byId(card.dataset.print))?.ratio || 1.5,
      );
      spread.style.cssText = openingStyle(ratios);
    }
  },
  true,
);

function photoCard(item, kind) {
  const size = printSize(item);
  const id = esc(item.id),
    title = esc(item.title),
    artist = esc(item.artist || typeLabel.photo);
  const dimensions = `<span class="print-dimensions">${size ? `${size.width} x ${size.height}` : ""}</span>`;
  const attrs = `data-print="${id}" style="${printStyle(size?.ratio || 1.5)}"`;
  if (kind === "list")
    return `<div class="media-row print-row" ${attrs}><button type="button" class="row-main" data-do="open" data-id="${id}" title="${title}">${cover(item, "small-cover")}<span class="row-text"><strong>${title}</strong><small>${artist}</small></span>${dimensions}</button>${favButton(item)}</div>`;
  const detail = `<small class="print-detail"><span>${artist}</span>${dimensions}</small>`;
  return `<article class="gallery-card archive-print print-${kind}" ${attrs}><button type="button" class="gallery-open" data-do="open" data-id="${id}" aria-label="检视 ${title}" title="${title}">
    ${cover(item)}<span class="print-caption"><strong>${title}</strong>${detail}</span></button>${favButton(item)}</article>`;
}

function photoSpread(visible) {
  const first = visible.slice(0, 3),
    rest = visible.slice(first.length);
  const facing = first
    .slice(1)
    .map((item) => photoCard(item, "facing"))
    .join("");
  const widths = openingStyle(first.map((item) => printSize(item)?.ratio || 1.5));
  return `<div class="gallery archive-gallery"><div class="archive-opening" data-count="${first.length}" style="${widths}">
    ${photoCard(first[0], "lead")}${facing ? `<div class="archive-facing">${facing}</div>` : ""}</div>
    ${rest.length ? `<div class="archive-continuation">${rest.map((item) => photoCard(item, "small")).join("")}</div>` : ""}</div>`;
}

function galleryItems(scope = photoUI.filter) {
  return photoItems().filter((item) => scope === "all" || favs.has(item.id));
}

function galleryPager(total, count) {
  const pageNo = photoUI.page,
    size = photoUI.pageSize;
  const first = (pageNo - 1) * size + 1,
    last = Math.min(total, first + size - 1);
  const nearby =
    count <= 5
      ? Array.from({ length: count }, (_, i) => i + 1)
      : [...new Set([1, pageNo - 1, pageNo, pageNo + 1, count].filter((n) => n >= 1 && n <= count))].sort(
          (a, b) => a - b,
        );
  const pages = nearby
    .map((n, i) => {
      const gap = i && n - nearby[i - 1] > 1 ? '<span class="page-gap" aria-hidden="true">…</span>' : "";
      return `${gap}<button type="button" class="folio-number" data-do="gallery-page" data-id="${n}" aria-label="第 ${n} 页"${n === pageNo ? ' aria-current="page"' : ""}>${n}</button>`;
    })
    .join("");
  const jump =
    count > 7
      ? `<form class="page-jump" id="gallery-jump"><label>跳至 <input type="number" name="page" required min="1" max="${count}" step="1" aria-label="跳转页码" placeholder="${pageNo}"></label><button class="btn" type="submit">跳转</button></form>`
      : "";
  return `<nav class="gallery-pager${jump ? " has-jump" : ""}" aria-label="画册分页"><div class="page-range"><span role="status">第 ${first} 至 ${last} 幅，共 ${total} 幅</span>
    <select id="gallery-size" aria-label="每页张数">${gallerySizes.map((n) => `<option value="${n}" ${n === size ? "selected" : ""}>每页 ${n} 幅</option>`).join("")}</select></div>
    <div class="page-buttons">${ib("gallery-page", "上一页", "left", pageNo - 1, { disabled: pageNo === 1 })}${pages}${ib("gallery-page", "下一页", "right", pageNo + 1, { disabled: pageNo === count })}</div>${jump}</nav>`;
}

function libraryPhotos() {
  const photos = galleryItems();
  const count = Math.max(1, Math.ceil(photos.length / photoUI.pageSize));
  photoUI.page = clamp(photoUI.page, 1, count);
  const start = (photoUI.page - 1) * photoUI.pageSize;
  const visible = photos.slice(start, start + photoUI.pageSize);
  const list = photoUI.layout === "list";
  const filterSeg = `<div class="seg" role="group" aria-label="筛选画册">
    ${btn("photo-filter", `全部 (${photoItems().length})`, "", { id: "all", cls: "", pressed: photoUI.filter === "all" })}
    ${btn("photo-filter", `已收藏 (${galleryItems("fav").length})`, "", { id: "fav", cls: "", pressed: photoUI.filter === "fav" })}
  </div>`;
  let prints = emptyState("暂无收藏画作", "点击画作旁的爱心，将喜爱的摄影作品收入书签夹。");
  if (visible.length)
    prints = list
      ? `<div class="print-list archive-list">${visible.map((item) => photoCard(item, "list")).join("")}</div>`
      : photoSpread(visible);
  return `<header class="archive-mast"><h1>图片画册</h1>${filterSeg}
  <div class="seg archive-layout" role="group" aria-label="版式切换">${ib("photo-layout", "展陈画版", "grid", "grid", { pressed: !list })}${ib("photo-layout", "目录列表", "list", "list", { pressed: list })}</div>
  <div class="actions archive-commands">${btn("slides", "幻灯放映", "slide", { cls: "text-link" })}${btn("import", "导入图片", "folderPlus", { id: "photo", cls: "btn primary" })}</div></header>
  <div id="gallery-results" data-batch="${photoUI.filter}-${photoUI.layout}-${photoUI.pageSize}-${photoUI.page}" role="region" aria-label="画册展陈区">${prints}</div>
  ${photos.length ? galleryPager(photos.length, count) : ""}`;
}

function previewItems() {
  return galleryItems(photoUI.galleryScope || "all");
}

function preparePhoto(item, enteringFromGallery, keepScope) {
  const scope = enteringFromGallery ? photoUI.filter : keepScope ? photoUI.galleryScope : null;
  photoUI.pendingEntry = { id: item.id, scope };
  if (route === `/photo/${item.id}`) enterPhotoPreview(item, route);
}

function enterPhotoPreview(item, previousRoute) {
  const pending = photoUI.pendingEntry;
  const entry = pending?.id === item.id ? pending : history.state?.photoView;
  photoUI.pendingEntry = null;
  if (!previousRoute.startsWith("/photo/") || previousRoute.startsWith("/photo/edit/"))
    photoUI.toolsHidden = false;
  if (entry?.id === item.id) photoUI.galleryScope = entry.scope;
  else if (previousRoute === "/photo") photoUI.galleryScope = photoUI.filter;
  else if (!previousRoute.startsWith("/photo/") && previousRoute !== "/slideshow")
    photoUI.galleryScope = null;
  if (photoUI.viewMode === "pixel") photoUI.viewMode = "contain";
  if (photoUI.galleryScope) {
    photoUI.filter = photoUI.galleryScope;
    const index = previewItems().findIndex((p) => p.id === item.id);
    if (index < 0) return false;
    photoUI.page = Math.floor(index / photoUI.pageSize) + 1;
  }
  history.replaceState(
    { ...history.state, photoView: { id: item.id, scope: photoUI.galleryScope } },
    "",
    location.href,
  );
  return true;
}

function advanceAfterFavoriteRemoval(formerIndex) {
  const remaining = previewItems();
  const next = remaining[Math.min(formerIndex, remaining.length - 1)];
  const nextRoute = next ? `/photo/${next.id}` : "/photo";
  const entry = next ? { id: next.id, scope: "fav" } : null;
  history.replaceState({ ...history.state, photoView: entry }, "", `#${nextRoute}`);
  applyRoute();
}

function photoPreview(item) {
  const photos = previewItems(),
    index = photos.findIndex((p) => p.id === item.id);
  const stripSize = 7,
    start = clamp(index - Math.floor(stripSize / 2), 0, Math.max(0, photos.length - stripSize));
  const strip = photos
    .slice(start, start + stripSize)
    .map(
      (x) =>
        `<button type="button" aria-label="查看 ${esc(x.title)}" title="${esc(x.title)}" data-do="open" data-id="${esc(x.id)}" aria-pressed="${x.id === item.id}">${cover(x)}<span class="proof-thumb-title">${esc(x.title)}</span></button>`,
    )
    .join("");
  return `<section class="light-table proof-viewer" data-quiet="${photoUI.toolsHidden}" data-orientation="${printSize(item)?.ratio < 1 ? "portrait" : "landscape"}">
    <header class="photo-command" id="proof-toolbar"><div class="photo-title">${link("/photo", "返回画册", "back", "btn")}<h1 title="${esc(item.title)}">${esc(item.title)}</h1><small class="proof-position">第 ${index + 1} 幅，共 ${photos.length} 幅</small></div>
    <div class="actions">${favButton(item)}${btn("slides", "幻灯放映", "slide", { id: item.id, cls: "text-link" })}${link(`/photo/edit/${item.id}`, "编辑图片", "edit", "btn primary")}</div></header>
    <div class="light-body"><div class="photo-view ${photoUI.viewMode === "pixel" ? "zoomed" : photoUI.viewMode === "cover" ? "fill-frame" : ""}">
    <div class="photo-mat" tabindex="0" aria-label="${photoUI.viewMode === "pixel" ? "原始像素画面，可滚动平移查看细节" : "画作检视区，支持左右方向键翻片"}"><div class="photo-space">${cover(item, "view-image", item.title)}</div></div>
    <button type="button" class="btn proof-tools-switch" data-do="photo-tools" aria-controls="proof-toolbar proof-shelf" aria-expanded="${!photoUI.toolsHidden}">${icon(photoUI.toolsHidden ? "panel" : "focus", 14)}<span>${photoUI.toolsHidden ? "显示工具栏" : "纯净检片"}</span></button>
    ${ib("photo-turn", "上一幅", "left", "-1", { cls: "photo-prev", disabled: photos.length < 2 })}${ib("photo-turn", "下一幅", "right", "1", { cls: "photo-next", disabled: photos.length < 2 })}
    ${photoUI.info && !photoUI.toolsHidden ? `<div class="info-line" role="status"><strong>${esc(item.title)}</strong><span><span id="img-dim"></span></span></div>` : ""}</div>
    <div class="photo-shelf" id="proof-shelf"><div class="filmstrip" role="group" aria-label="相邻图片序列">${strip}</div><div class="photo-meta"><span class="proof-neighbors">相邻图片</span>
    ${framePicker("photo", photoUI.viewMode)}${ib("photo-info", "画面尺寸信息", "info", "", { pressed: photoUI.info })}</div></div></div></section>`;
}

function mountPhotoPreview() {
  const image = $(".view-image");
  if (!image) return;
  const mat = image.closest(".photo-mat");
  const sync = () => {
    if (!image.isConnected || !image.naturalWidth) return;
    sizePrint(image, byId(route.split("/").at(-1)));
    const deskEl = image.closest(".light-table");
    deskEl.dataset.orientation = image.naturalHeight > image.naturalWidth ? "portrait" : "landscape";
    deskEl.style.setProperty("--photo-aspect", `${image.naturalWidth} / ${image.naturalHeight}`);
    mat.style.setProperty("--original-w", `${image.naturalWidth}px`);
    mat.style.setProperty("--original-h", `${image.naturalHeight}px`);
    if ($("#img-dim")) $("#img-dim").textContent = `${image.naturalWidth} x ${image.naturalHeight} 像素`;
    if (photoUI.viewMode === "pixel") {
      mat.scrollLeft = (mat.scrollWidth - mat.clientWidth) / 2;
      mat.scrollTop = (mat.scrollHeight - mat.clientHeight) / 2;
    }
  };
  if (image.complete) sync();
  else image.addEventListener("load", sync, { once: true });
}

document.addEventListener(
  "keydown",
  (event) => {
    if (event.key !== "Escape" || !photoUI.toolsHidden || !$(".proof-viewer") || $("dialog[open]")) return;
    event.preventDefault();
    event.stopPropagation();
    workshopActions["photo-tools"]();
  },
  true,
);

function slideWall() {
  const photos = photoItems();
  const count = photoUI.slides;
  const slides = Array.from({ length: count }, (_, i) => photos[(photoUI.slideIndex + i) % photos.length]);
  const columns = count <= 2 ? count : count <= 6 ? 3 : 4;
  return `<div class="slide-screen"><div class="slide-grid n${count}" style="--cols:${count === 4 ? 2 : columns}">${slides.map((x) => cover(x, "", x.title)).join("")}</div>
  <header>${btn("slide-exit", photoUI.returnPath === "/photo" ? "返回画册" : photoUI.returnPath.startsWith("/photo/") ? "返回检片台" : "返回", "back")}<span>沉浸幻灯放映</span></header><footer><div><h1>${esc(slides[0].title)}</h1></div>
  <div class="slide-controls">${ib("slide-turn", "上一幅", "prev", "-1")}${ib("slide-play", photoUI.playing ? "暂停放映" : "继续放映", photoUI.playing ? "pause" : "play")}${ib("slide-turn", "下一幅", "next", "1")}<span class="unit">${two(photoUI.slideIndex + 1)} / ${two(photos.length)}</span>
  <select id="slide-count" aria-label="同屏张数">${[1, 2, 4, 6, 9, 12].map((n) => `<option value="${n}" ${n === photoUI.slides ? "selected" : ""}>${n} 幅同屏</option>`).join("")}</select>
  <select id="slide-seconds" aria-label="轮播间隔">${[3, 5, 8, 12].map((n) => `<option value="${n}" ${n === photoUI.seconds ? "selected" : ""}>${n} 秒</option>`).join("")}</select></div></footer></div>`;
}

function slideTurn(delta) {
  const length = photoItems().length;
  photoUI.slideIndex = (photoUI.slideIndex + length + delta) % length;
  const imgs = $$(".slide-grid img");
  if (!imgs.length) return;
  imgs.forEach((img, i) => {
    const item = photoItems()[(photoUI.slideIndex + i) % length];
    img.src = picture(item);
    img.alt = item.title;
  });
  $(".slide-screen h1").textContent = photoItems()[photoUI.slideIndex].title;
  $(".slide-controls .unit").textContent = `${two(photoUI.slideIndex + 1)} / ${two(length)}`;
  if (!reduceMotion())
    $(".slide-grid").animate([{ opacity: 0.74 }, { opacity: 1 }], { duration: 220, easing: "ease-out" });
  armSlides();
}

function armSlides() {
  clearTimeout(photoUI.slideTimer);
  if (route === "/slideshow" && photoUI.playing && !document.hidden)
    photoUI.slideTimer = setTimeout(() => slideTurn(1), photoUI.seconds * 1000);
}

function decodeImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(Error("无法读取该图像数据。"));
    img.src = src;
  });
}

function downloadUrl(url, name) {
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
}

function downloadCanvas(canvas, name, format = "png") {
  const ext = format === "jpeg" ? "jpg" : "png";
  canvas.toBlob(
    (blob) => {
      if (!blob) {
        say("无法导出图像副本。");
        return;
      }
      const url = URL.createObjectURL(blob);
      downloadUrl(url, `${name}.${ext}`);
      setTimeout(() => URL.revokeObjectURL(url), 30000);
    },
    `image/${ext === "jpg" ? "jpeg" : "png"}`,
    0.92,
  );
}

let editor = null;
const editorTools = [
  ["adjust", "显影调整", "sliders", "显影"],
  ["view", "平移与缩放", "zoom", "视图"],
  ["turn", "旋转与翻转", "rotate", "变换"],
  ["crop", "构图裁剪", "crop", "裁剪"],
  ["draw", "手绘批注", "brush", "手绘"],
  ["text", "题字落款", "text", "题字"],
];

function editFor(item) {
  if (editor?.item === item) return editor;
  editor = {
    item,
    original: null,
    ops: [],
    index: 0,
    saved: "[]",
    tool: "adjust",
    color: "#cf334d",
    size: 8,
    text: "",
    stroke: null,
    rendered: null,
    zoom: 100,
    panX: 0,
    panY: 0,
    crop: { ratio: 1, scale: 1, x: 0.5, y: 0.5 },
  };
  return editor;
}

const editDirty = () => !!editor && JSON.stringify(editor.ops.slice(0, editor.index)) !== editor.saved;

function toolOptions(e) {
  const heading = editorTools.find((x) => x[0] === e.tool)[1];
  let options = "";
  if (e.tool === "adjust")
    options = `<label>明度曝光 <output id="bright-out">100%</output>${rangeControl("bright", "亮度", 100, 160, 40)}</label><label>反差层次 <output id="contrast-out">100%</output>${rangeControl("contrast", "对比度", 100, 160, 40)}</label>${btn("adjust-apply", "应用显影调整", "check", { cls: "btn primary" })}`;
  if (e.tool === "view")
    options = `<label>检视倍率 <output id="zoom-out">${e.zoom}%</output>${rangeControl("edit-zoom", "视图缩放", e.zoom, 250, 50)}</label>${btn("edit-fit", "居中适配画幅", "expand")}<p>拖动画布可平移检视暗部细节。</p>`;
  if (e.tool === "turn")
    options = `<div class="tool-grid">${btn("edit-transform", "左旋 90°", "rotate", { id: "ccw" })}${btn("edit-transform", "右旋 90°", "rotate", { id: "cw" })}${btn("edit-transform", "水平镜像", "flip", { id: "x" })}${btn("edit-transform", "垂直翻转", "flip", { id: "y" })}</div>`;
  if (e.tool === "crop")
    options = `<label>画幅比例<select id="crop-ratio">${[
      [1, "1 : 1 方画幅"],
      [16 / 9, "16 : 9 宽银幕"],
      [0.75, "3 : 4 文库竖版"],
    ]
      .map(([v, l]) => `<option value="${v}" ${e.crop.ratio === v ? "selected" : ""}>${l}</option>`)
      .join("")}</select></label><label>取景范围${rangeControl("crop-size", "裁剪选区大小", e.crop.scale * 100, 100, 25)}</label><p>在画布拖动九宫格取景框，或使用方向键微调。</p>${btn("edit-crop", "执行构图裁剪", "crop", { cls: "btn primary" })}`;
  if (e.tool === "draw" || e.tool === "text")
    options = `<label>色彩选取<input type="color" id="edit-color" value="${e.color}"></label>${e.tool === "draw" ? `<label>笔锋粗细${rangeControl("brush-size", "笔刷宽度", e.size, 45, 2)}</label><p>在画布拖动即可手绘批注。</p>` : `<label>题字内容<input id="edit-text" type="text" value="${esc(e.text)}" maxlength="120" placeholder="输入衬线题字或场记…"></label><p>输入文字后点击画布任意位置落款。</p>`}`;
  return `<h2>${heading}</h2><div class="tool-fields">${options}</div>`;
}

function editorPage(item, captured = false) {
  if (!item) {
    const vid = current("video");
    const still = vid.session
      ? `<video muted playsinline preload="metadata" src="${esc(vid.src)}"></video>`
      : cover(vid);
    return `<div class="bench-page capture-idle">${pageHeading("截帧精修", "从视频审片室截取的画面可在此进行无损裁剪与批注导出")}<section class="unloaded-proof"><figure class="capture-source">${still}<figcaption>${icon("film", 15)}${esc(vid.title)}</figcaption></figure><div><h2>尚未载入截帧画面</h2><p>前往审片室在任意时刻点击「截取当前帧」，即可将画面送入此处精细裁切并导出独立副本。</p>${link("/video", "前往审片放映", "film", "btn primary")}</div></section></div>`;
  }
  const e = editFor(item);
  const tools = editorTools
    .map(
      ([id, label, glyph, short]) =>
        `<button type="button" class="bench-tool" data-do="edit-tool" data-id="${id}" aria-label="${label}" title="${label}" aria-pressed="${e.tool === id}">${icon(glyph, 18)}<span>${short}</span></button>`,
    )
    .join("");
  const back = link(captured ? "/video" : `/photo/${item.id}`, captured ? "返回审片室" : "返回检片台", "back", "text-link");
  return `<div class="bench-page print-editor">${pageHeading(item.title, captured ? "无损编辑视频截帧并导出独立图像副本" : "非破坏性显影调整、构图裁剪与批注", back + btn("edit-save", "导出图像副本", "save", { cls: "btn primary" }))}
  <div class="editor-shell"><div class="editor-tools" role="group" aria-label="暗房工具箱">${tools}</div>
  <section class="edit-proof" aria-label="暗房画布预览"><div class="canvas-mat"><canvas id="edit-canvas" tabindex="0" data-tool="${e.tool}" aria-label="图像精修画布"></canvas></div>
  <div class="proof-readout"><span id="edit-dim"></span><span>${editDirty() ? "存在未导出的修改" : "已与原片同步"}</span><div class="actions edit-history">
  ${ib("edit-undo", "撤销一步", "undo", "", { disabled: e.index === 0 })}${ib("edit-redo", "重做一步", "redo", "", { disabled: e.index === e.ops.length })}${ib("edit-compare", "按住对比原片", "compare")}</div></div></section>
  <aside class="edit-inspector" aria-label="参数检查器">${toolOptions(e)}${captured ? "" : `<div class="inspector-bottom">${btn("edit-replace", "更新本次馆藏预览", "save", { cls: "text-link" })}</div>`}</aside></div></div>`;
}

function cropBox(w, h, op) {
  const cw = Math.max(1, Math.round(Math.min(w, h * op.ratio) * op.scale)),
    ch = Math.max(1, Math.round(Math.min(h, w / op.ratio) * op.scale));
  return {
    w: cw,
    h: ch,
    x: Math.round(clamp(w * op.x - cw / 2, 0, w - cw)),
    y: Math.round(clamp(h * op.y - ch / 2, 0, h - ch)),
  };
}

function painted(e, originalOnly = false) {
  let canvas = newCanvas(e.original.naturalWidth, e.original.naturalHeight);
  canvas.getContext("2d").drawImage(e.original, 0, 0);
  for (const op of originalOnly ? [] : e.ops.slice(0, e.index)) {
    const w = canvas.width,
      h = canvas.height;
    if (op.type === "draw" || op.type === "text") {
      const ctx = canvas.getContext("2d");
      if (op.type === "draw") drawStroke(ctx, op);
      else {
        ctx.font = `${Math.max(22, Math.round(w * 0.048))}px "Noto Serif SC", Georgia, serif`;
        ctx.fillStyle = op.color;
        ctx.fillText(op.text, op.x, op.y);
      }
      continue;
    }
    let cw = w,
      ch = h;
    if (op.type === "cw" || op.type === "ccw") {
      cw = h;
      ch = w;
    }
    const crop = op.type === "crop" ? cropBox(w, h, op) : null;
    if (crop) {
      cw = crop.w;
      ch = crop.h;
    }
    const next = newCanvas(Math.max(1, cw), Math.max(1, ch)),
      ctx = next.getContext("2d");
    if (op.type === "adjust") ctx.filter = `brightness(${op.bright}%) contrast(${op.contrast}%)`;
    if (op.type === "cw") {
      ctx.translate(cw, 0);
      ctx.rotate(Math.PI / 2);
    }
    if (op.type === "ccw") {
      ctx.translate(0, ch);
      ctx.rotate(-Math.PI / 2);
    }
    if (op.type === "x") {
      ctx.translate(w, 0);
      ctx.scale(-1, 1);
    }
    if (op.type === "y") {
      ctx.translate(0, h);
      ctx.scale(1, -1);
    }
    ctx.drawImage(canvas, crop ? -crop.x : 0, crop ? -crop.y : 0);
    canvas = next;
  }
  return canvas;
}

function drawStroke(ctx, op) {
  ctx.strokeStyle = ctx.fillStyle = op.color;
  ctx.lineWidth = op.size;
  ctx.lineCap = ctx.lineJoin = "round";
  ctx.beginPath();
  if (op.points.length === 1) {
    const [x, y] = op.points[0];
    ctx.arc(x, y, op.size / 2, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  op.points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.stroke();
}

function displayCanvas(compare = false) {
  const el = $("#edit-canvas");
  if (!el || !editor?.original) return;
  const result = compare ? painted(editor, true) : editor.rendered || (editor.rendered = painted(editor));
  el.width = result.width;
  el.height = result.height;
  const ctx = el.getContext("2d");
  ctx.drawImage(result, 0, 0);
  el.parentElement.style.setProperty("--edit-ratio", result.width / result.height);
  el.style.transform = `translate(${editor.panX}px,${editor.panY}px) scale(${editor.zoom / 100})`;
  el.style.filter =
    !compare && editor.tool === "adjust" && $('[data-range="bright"]')
      ? `brightness(${$('[data-range="bright"]').value}%) contrast(${$('[data-range="contrast"]').value}%)`
      : "none";
  if (!compare && editor.stroke) drawStroke(ctx, editor.stroke);
  if (!compare && editor.tool === "crop") {
    const box = cropBox(el.width, el.height, editor.crop);
    ctx.fillStyle = "rgba(10, 8, 15, 0.66)";
    ctx.beginPath();
    ctx.rect(0, 0, el.width, el.height);
    ctx.rect(box.x, box.y, box.w, box.h);
    ctx.fill("evenodd");
    ctx.strokeStyle = "#cf334d";
    ctx.lineWidth = Math.max(2, el.width / 360);
    ctx.strokeRect(box.x, box.y, box.w, box.h);
    ctx.strokeStyle = "rgba(244, 240, 246, 0.45)";
    ctx.lineWidth = Math.max(1, el.width / 720);
    ctx.beginPath();
    for (const t of [1 / 3, 2 / 3]) {
      ctx.moveTo(box.x + box.w * t, box.y);
      ctx.lineTo(box.x + box.w * t, box.y + box.h);
      ctx.moveTo(box.x, box.y + box.h * t);
      ctx.lineTo(box.x + box.w, box.y + box.h * t);
    }
    ctx.stroke();
  }
  const dim = $("#edit-dim");
  if (dim) dim.textContent = `${result.width} x ${result.height} 像素`;
}

function editCommit(op) {
  if (!editor?.original) return;
  editor.ops.splice(editor.index);
  editor.ops.push(op);
  editor.index++;
  editor.rendered = null;
  drawPage();
}

async function mountEditor() {
  const e = editor,
    canvas = $("#edit-canvas");
  if (!canvas || !e) return;
  try {
    if (!e.original) e.original = await decodeImage(picture(e.item));
    if (e !== editor || canvas !== $("#edit-canvas")) return;
    displayCanvas();
    const point = (ev) => {
      const r = canvas.getBoundingClientRect();
      return [
        clamp(((ev.clientX - r.left) * canvas.width) / r.width, 0, canvas.width),
        clamp(((ev.clientY - r.top) * canvas.height) / r.height, 0, canvas.height),
      ];
    };
    let dragging = null;
    const positionCrop = (ev) => {
      const [x, y] = point(ev);
      e.crop.x = x / canvas.width;
      e.crop.y = y / canvas.height;
      displayCanvas();
    };
    canvas.onpointerdown = (ev) => {
      if (e.tool === "crop" || e.tool === "view") {
        dragging = { x: ev.clientX, y: ev.clientY, left: e.panX, top: e.panY };
        canvas.setPointerCapture(ev.pointerId);
        if (e.tool === "crop") positionCrop(ev);
        return;
      }
      if (e.tool === "text") {
        if (!e.text.trim()) {
          say("请先在右侧输入要题写的文字。");
          $("#edit-text")?.focus();
          return;
        }
        const [x, y] = point(ev);
        editCommit({ type: "text", x, y, text: e.text.trim(), color: e.color });
        return;
      }
      if (e.tool !== "draw") return;
      canvas.setPointerCapture(ev.pointerId);
      e.stroke = { type: "draw", points: [point(ev)], size: e.size, color: e.color };
      displayCanvas();
    };
    canvas.onpointermove = (ev) => {
      if (dragging && e.tool === "crop") positionCrop(ev);
      if (dragging && e.tool === "view") {
        e.panX = dragging.left + ev.clientX - dragging.x;
        e.panY = dragging.top + ev.clientY - dragging.y;
        canvas.style.transform = `translate(${e.panX}px,${e.panY}px) scale(${e.zoom / 100})`;
      }
      if (e.stroke) {
        e.stroke.points.push(point(ev));
        displayCanvas();
      }
    };
    canvas.onkeydown = (ev) => {
      const v = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[ev.key];
      if (v && e.tool === "crop") {
        ev.preventDefault();
        e.crop.x = clamp(e.crop.x + v[0] * 0.02, 0, 1);
        e.crop.y = clamp(e.crop.y + v[1] * 0.02, 0, 1);
        displayCanvas();
      }
    };
    canvas.onpointerup = () => {
      dragging = null;
      if (e.stroke) {
        const op = e.stroke;
        e.stroke = null;
        editCommit(op);
      }
    };
    const compare = $('[data-do="edit-compare"]');
    if (compare) {
      compare.onpointerdown = (ev) => {
        ev.preventDefault();
        compare.setPointerCapture(ev.pointerId);
        displayCanvas(true);
      };
      compare.onpointerup = compare.onpointercancel = () => displayCanvas();
    }
  } catch (error) {
    say(error.message);
  }
}

function saveEdit(replace = false) {
  if (!editor?.original) return;
  const e = editor,
    result = painted(e),
    image = result.toDataURL("image/png");
  const title = `${e.item.title}（精修副本）`;
  if (replace) {
    e.item.image = image;
    e.item.format = "PNG";
  } else {
    const item = {
      id: `p-${Date.now()}`,
      title,
      type: "photo",
      format: "PNG",
      artist: "暗房副本",
      image,
      session: true,
    };
    items.push(item);
    additions.unshift(item.id);
    downloadCanvas(result, title);
  }
  e.saved = JSON.stringify(e.ops.slice(0, e.index));
  say(replace ? "馆藏预览已更新" : "副本已加入画册并触发图像下载。");
  drawPage();
}

/* ==========================================================================
   PLAYER STYLE STUDIO (/music/style)
   ========================================================================== */

const layerTypes = {
  disc: "黑胶唱盘",
  cover: "专辑封套",
  title: "曲目题名",
  artist: "创作者署名",
  lyrics: "同步歌词句",
  controls: "播放键组",
  progress: "进度刻度尺",
  text: "自定义文字",
  block: "装饰色块",
  time: "时间码读数",
  volume: "音量推子",
};

const nodeSpec = (kind, x, y, w, h, text = "夜想手记") => ({
  id: kind,
  kind,
  x,
  y,
  w,
  h,
  visible: true,
  locked: false,
  text,
  scale: 1,
});

const presets = [
  {
    name: "夜想丝缎",
    bg: "#15111d",
    ratio: "16:9",
    nodes: [
      nodeSpec("disc", 47, 8, 46, 74),
      nodeSpec("title", 6, 28, 39, 18),
      nodeSpec("artist", 7, 48, 34, 9),
      nodeSpec("controls", 10, 72, 30, 15),
      nodeSpec("progress", 49, 88, 42, 6),
    ],
  },
  {
    name: "霞诗子手稿",
    bg: "#1d1624",
    ratio: "16:9",
    nodes: [
      nodeSpec("cover", 6, 12, 35, 55),
      nodeSpec("title", 6, 71, 36, 13),
      nodeSpec("lyrics", 47, 15, 46, 50),
      nodeSpec("controls", 54, 72, 33, 14),
      nodeSpec("progress", 49, 89, 43, 5),
    ],
  },
  {
    name: "绯色书签",
    bg: "#261420",
    ratio: "4:3",
    nodes: [
      nodeSpec("cover", 31, 7, 38, 47),
      nodeSpec("title", 22, 56, 56, 13),
      nodeSpec("artist", 25, 70, 50, 8),
      nodeSpec("controls", 29, 81, 42, 14),
    ],
  },
];

const clone = (value) => JSON.parse(JSON.stringify(value));
let activeLayout = getStored("layout", null);
let studio = {
  draft: clone(activeLayout || presets[0]),
  selected: (activeLayout || presets[0]).nodes[0]?.id,
  undo: [],
  redo: [],
  snap: true,
  inspector: "canvas",
};

function layerBody(node, edit) {
  const song = current("music");
  if (node.kind === "cover") return cover(song);
  if (node.kind === "disc") {
    if (edit) return `<div class="studio-disc"><span>${cover(song)}</span></div>`;
    const label = audio.paused ? "播放唱片" : "暂停唱片";
    return `<button type="button" class="studio-disc" data-do="deck-play" aria-label="${label}" title="${label}"><span class="studio-label">${cover(song)}</span><i class="disc-affordance">${icon(playIcon(audio), 20)}</i></button>`;
  }
  if (node.kind === "lyrics") {
    const lines = lyricLines(song);
    return `<span class="layout-lyric"${edit ? "" : " data-live-lyric"}>${esc(lineAt(song)?.text || (edit ? "绯色书签将未完的对白轻轻折起" : lines.length ? "…" : "尚未关联歌词"))}</span>`;
  }
  if (node.kind === "progress" || node.kind === "volume")
    return edit
      ? `<div class="mock-line"><i></i></div>`
      : `<div data-transport="music">${rangeControl(node.kind === "progress" ? "music-seek" : "music-volume", node.kind === "progress" ? "音乐播放进度" : "音乐音量", node.kind === "progress" ? audio.currentTime : audio.volume * 100, node.kind === "progress" ? mediaDuration("music") : 100, 0, 0.1)}</div>`;
  if (node.kind === "controls")
    return edit
      ? `<span>${icon("prev", 14)}　${icon("play", 18)}　${icon("next", 14)}</span>`
      : `<div class="actions">${ib("song-prev", "上一首", "prev")}${ib("music-play", audio.paused ? "播放" : "暂停", playIcon(audio))}${ib("song-next", "下一首", "next")}</div>`;
  if (node.kind === "time")
    return `<div data-transport="music"><time data-pos>${time(audio.currentTime)}</time></div>`;
  if (node.kind === "block") return "";
  return `<span>${esc(node.kind === "text" ? node.text : node.kind === "title" ? song.title : song.artist)}</span>`;
}

function matchingPreset(layout) {
  const geometry = ["kind", "x", "y", "w", "h", "visible", "scale"];
  return presets.find(
    (p) =>
      p.ratio === layout.ratio &&
      p.nodes.length === layout.nodes.length &&
      p.nodes.every((node, i) => geometry.every((key) => layout.nodes[i][key] === node[key])),
  );
}

function stockPortrait(layout) {
  const stock = matchingPreset(layout);
  if (!stock) return "";
  if (stock.nodes.some((node) => node.kind === "disc")) return "record";
  return stock.nodes.some((node) => node.kind === "lyrics") ? "lyrics" : "cover";
}

function layoutCanvas(layout, edit) {
  const portrait = edit ? "" : stockPortrait(layout);
  const sleeve = portrait === "record" ? `--sleeve-image:url('${esc(picture(current("music")))}');` : "";
  return `<div class="layout-canvas ${edit ? "editing" : ""} ${studio.snap && edit ? "grid-on" : ""}" ${portrait ? `data-portrait="${portrait}"` : ""} style="${sleeve}--canvas-bg:${esc(layout.bg)};--layout-ratio:${layout.ratio === "4:3" ? 4 / 3 : 16 / 9};aspect-ratio:var(--layout-ratio)">
  ${layout.nodes
    .filter((n) => n.visible)
    .map(
      (n) =>
        `<div class="layout-node node-${esc(n.kind)} ${edit && studio.selected === n.id ? "selected" : ""}" ${edit ? `data-node="${esc(n.id)}" tabindex="0" role="button" aria-pressed="${studio.selected === n.id}" aria-label="选中图层 ${esc(layerTypes[n.kind])}"` : ""} style="--node-x:${n.x}%;--node-y:${n.y}%;--node-w:${n.w}%;--node-h:${n.h}%;--scale:${n.scale}">${layerBody(n, edit)}</div>`,
    )
    .join("")}</div>`;
}

const studioSnapshot = () => ({ draft: clone(studio.draft), selected: studio.selected });
function rememberStudio(stack, state = studioSnapshot()) {
  stack.push(state);
  if (stack.length > 50) stack.shift();
}

function restoreStudio(from, to) {
  if (!from.length) return;
  rememberStudio(to);
  Object.assign(studio, from.pop());
  drawPage();
}

function studioChange(fn) {
  rememberStudio(studio.undo);
  studio.redo = [];
  fn(studio.draft);
  drawPage();
}

function presetProof(preset, index, active) {
  const marks = preset.nodes
    .filter((node) => node.visible)
    .map(
      (node) =>
        `<i class="preset-layer preset-${esc(node.kind)}" style="left:${node.x}%;top:${node.y}%;width:${node.w}%;height:${node.h}%"></i>`,
    )
    .join("");
  return `<button type="button" data-do="studio-preset" data-id="${index}" aria-pressed="${active}">
    <span aria-hidden="true" class="preset-proof" style="--proof-bg:${esc(preset.bg)};--preset-ratio:${preset.ratio === "4:3" ? 4 / 3 : 16 / 9}">${marks}</span>
    <span class="preset-caption"><strong>${esc(preset.name)}</strong><small>画幅 ${esc(preset.ratio)}</small></span></button>`;
}

const layerIcons = {
  disc: "disc",
  cover: "image",
  title: "text",
  artist: "feather",
  lyrics: "lyrics",
  controls: "play",
  progress: "sliders",
  text: "text",
  block: "bookmark",
  time: "clock",
  volume: "vol",
};

function studioCanvasPanel(d) {
  const stock = matchingPreset(d);
  return `<section class="preset-drawer"><h2>构图预设</h2><div class="preset-strip" style="--preset-cover:url('${esc(picture(current("music")))}')">${presets.map((p, i) => presetProof(p, i, p === stock)).join("")}</div></section>
    <section class="canvas-properties"><h2>画布属性</h2><div class="tool-fields"><label>样式命名<input type="text" id="layout-name" maxlength="45" value="${esc(d.name)}"></label><label>画布底色<input type="color" id="layout-bg" value="${esc(d.bg)}"></label></div></section>`;
}

function studioLayersPanel(d) {
  const n = d.nodes.find((node) => node.id === studio.selected);
  const bounds = [
    ["x", "横坐标 (%)"],
    ["y", "纵坐标 (%)"],
    ["w", "宽度 (%)"],
    ["h", "高度 (%)"],
  ];
  const selected = n
    ? `<fieldset ${n.locked ? "disabled" : ""} class="node-props"><legend>${esc(layerTypes[n.kind])}${n.locked ? " · 已锁定" : ""}</legend>${bounds
        .map(
          ([key, label]) =>
            `<label>${label}<input type="number" data-prop="${key}" value="${Math.round(n[key])}" min="${key === "w" || key === "h" ? 5 : 0}" max="100"></label>`,
        )
        .join("")}
    ${n.kind === "text" ? `<label class="wide-field">文字内容<input type="text" id="node-text" value="${esc(n.text)}" maxlength="120"></label>` : ""}${btn("layer-delete", "移除此图层", "trash", { cls: "text-link" })}</fieldset>`
    : "";
  const layers = d.nodes
    .map(
      (layer) => `<div class="${layer.id === studio.selected ? "selected" : ""}">
    ${btn("layer-select", layerTypes[layer.kind], layerIcons[layer.kind], { id: layer.id, cls: "text-link", pressed: layer.id === studio.selected })}${ib("layer-show", `显隐 ${layerTypes[layer.kind]}`, "eye", layer.id, { pressed: layer.visible })}${ib("layer-lock", `锁定 ${layerTypes[layer.kind]}`, "lock", layer.id, { pressed: layer.locked })}</div>`,
    )
    .join("");
  return `${selected}<div class="layer-heading"><h3>全部图层</h3><small class="unit">共 ${d.nodes.length} 层</small></div><div class="layer-list">${layers}</div>
    <div class="inline-form"><select id="new-layer" aria-label="新增组件类型">${Object.entries(layerTypes)
      .map(([key, label]) => `<option value="${key}">${label}</option>`)
      .join("")}</select>${ib("layer-add", "置入新图层", "plus")}</div>`;
}

function studioPage() {
  const d = studio.draft;
  const onCanvas = studio.inspector === "canvas";
  const inspectorTabs = `<div class="seg" role="group" aria-label="检查器面板" style="width:100%;margin-bottom:18px">${btn("studio-inspector", "画布与预设", "", { id: "canvas", cls: "", pressed: onCanvas })}${btn("studio-inspector", "图层与几何", "", { id: "layers", cls: "", pressed: !onCanvas })}</div>`;
  const actionsHtml = link("/music", "返回音乐", "back", "text-link") + btn("studio-apply", "保存并应用于沉浸播放", "check", { cls: "btn primary" });
  return `<div class="bench-page print-studio">${pageHeading("样式工坊", "自由拖拽黑胶、封套与歌词组件，编排专属沉浸播放画布", actionsHtml)}<div class="studio-layout">
    <section class="studio-main" aria-label="画布编排预览"><div class="studio-board">${layoutCanvas(d, true)}</div>
    <div class="studio-bar"><div class="actions"><label style="display:inline-flex;align-items:center;gap:8px;cursor:pointer"><span>网格吸附</span><button type="button" class="switch" role="switch" aria-label="网格吸附" aria-checked="${studio.snap}" data-do="studio-snap"><i></i></button></label><select id="studio-ratio" aria-label="画布长宽比"><option value="16:9" ${d.ratio === "16:9" ? "selected" : ""}>16 : 9 宽屏画布</option><option value="4:3" ${d.ratio === "4:3" ? "selected" : ""}>4 : 3 经典画布</option></select></div>
    <div class="actions">${ib("studio-undo", "撤销编排", "undo", "", { disabled: !studio.undo.length })}${ib("studio-redo", "重做编排", "redo", "", { disabled: !studio.redo.length })}</div></div></section>
    <aside class="studio-inspector" aria-label="属性检查器">${inspectorTabs}${onCanvas ? studioCanvasPanel(d) : studioLayersPanel(d)}</aside></div></div>`;
}

function setNodeProp(k, value) {
  const n = studio.draft.nodes.find((x) => x.id === studio.selected);
  if (!n || n.locked) return;
  studioChange(() => {
    n[k] = k === "text" ? value : clamp(value, k === "w" || k === "h" ? 5 : 0, 100);
    n.x = clamp(n.x, 0, 100 - n.w);
    n.y = clamp(n.y, 0, 100 - n.h);
  });
}

function mountStudio() {
  const can = $(".layout-canvas.editing");
  if (!can) return;
  can.onpointerdown = (ev) => {
    const box = ev.target.closest("[data-node]");
    if (!box) return;
    const n = studio.draft.nodes.find((x) => x.id === box.dataset.node);
    studio.selected = n.id;
    studio.inspector = "layers";
    if (n.locked) {
      drawPage();
      return;
    }
    const start = studioSnapshot(),
      r = can.getBoundingClientRect(),
      px = ev.clientX,
      py = ev.clientY,
      ox = n.x,
      oy = n.y;
    $(".layout-node.selected", can)?.classList.remove("selected");
    box.classList.add("selected");
    box.setPointerCapture(ev.pointerId);
    const snap = (v) => (studio.snap ? Math.round(v / 2) * 2 : v);
    box.onpointermove = (e) => {
      n.x = clamp(snap(ox + ((e.clientX - px) / r.width) * 100), 0, 100 - n.w);
      n.y = clamp(snap(oy + ((e.clientY - py) / r.height) * 100), 0, 100 - n.h);
      box.style.setProperty("--node-x", `${n.x}%`);
      box.style.setProperty("--node-y", `${n.y}%`);
    };
    box.onpointerup = () => {
      if (n.x !== ox || n.y !== oy) {
        rememberStudio(studio.undo, start);
        studio.redo = [];
      }
      drawPage();
    };
  };
  can.onkeydown = (ev) => {
    const box = ev.target.closest("[data-node]");
    if (!box) return;
    studio.selected = box.dataset.node;
    const n = studio.draft.nodes.find((x) => x.id === studio.selected);
    const moves = { ArrowLeft: ["x", -1], ArrowRight: ["x", 1], ArrowUp: ["y", -1], ArrowDown: ["y", 1] };
    if (moves[ev.key] && !n.locked) {
      studio.inspector = "layers";
      ev.preventDefault();
      const [k, v] = moves[ev.key];
      setNodeProp(k, n[k] + v);
      $(`[data-node="${n.id}"]`)?.focus();
    }
  };
}

const workshopActions = {
  "photo-filter": (id) => {
    photoUI.filter = id;
    photoUI.page = 1;
    drawPage();
  },
  "photo-layout": (id) => {
    photoUI.layout = id;
    drawPage();
  },
  "photo-turn": (id) => {
    const all = previewItems(),
      i = all.findIndex((x) => x.id === route.split("/").at(-1));
    openItem(all[(i + all.length + Number(id)) % all.length].id);
  },
  "gallery-page": (id) => {
    const count = Math.ceil(galleryItems().length / photoUI.pageSize);
    photoUI.page = clamp(Number(id), 1, Math.max(1, count));
    drawPage();
    $(".folio-number[aria-current='page']")?.focus({ preventScroll: true });
  },
  "photo-tools": () => {
    photoUI.toolsHidden = !photoUI.toolsHidden;
    drawPage();
    $(".proof-tools-switch")?.focus({ preventScroll: true });
  },
  "photo-info": () => {
    photoUI.info = !photoUI.info;
    drawPage();
  },
  slides: (id) => {
    photoUI.returnPath = route;
    photoUI.slideIndex = Math.max(
      0,
      photoItems().findIndex((i) => i.id === id),
    );
    photoUI.playing = !reduceMotion();
    navigate("/slideshow");
  },
  "slide-turn": (id) => slideTurn(+id),
  "slide-play": () => {
    photoUI.playing = !photoUI.playing;
    drawPage();
  },
  "slide-exit": () => navigate(photoUI.returnPath),
  "edit-tool": (id) => {
    editor.tool = id;
    drawPage();
  },
  "edit-transform": (id) => editCommit({ type: id }),
  "edit-crop": () => editCommit({ type: "crop", ...editor.crop }),
  "edit-fit": () => {
    editor.zoom = 100;
    editor.panX = 0;
    editor.panY = 0;
    drawPage();
  },
  "edit-undo": () => {
    if (editor.index) {
      editor.index--;
      editor.rendered = null;
      drawPage();
    }
  },
  "edit-redo": () => {
    if (editor.index < editor.ops.length) {
      editor.index++;
      editor.rendered = null;
      drawPage();
    }
  },
  "adjust-apply": () =>
    editCommit({
      type: "adjust",
      bright: +$('[data-range="bright"]').value,
      contrast: +$('[data-range="contrast"]').value,
    }),
  "edit-save": () => saveEdit(false),
  "edit-replace": () =>
    askDialog(
      "更新馆藏预览？",
      `将本次会话中的《${editor.item.title}》替换为当前精修结果，原磁盘文件不受影响。`,
      "确认更新",
      () => saveEdit(true),
    ),
  "edit-compare": () => {},
  "studio-inspector": (panel) => {
    studio.inspector = panel;
    drawPage();
  },
  "studio-preset": (id) =>
    studioChange(() => {
      studio.draft = clone(presets[+id]);
      studio.selected = studio.draft.nodes[0].id;
    }),
  "studio-apply": () => {
    activeLayout = clone(studio.draft);
    music.useSavedInFocus = true;
    persist("layout", activeLayout);
    navigate("/music/focus");
    say("自定样式已保存并载入沉浸播放。");
  },
  "studio-snap": () => {
    studio.snap = !studio.snap;
    drawPage();
  },
  "studio-undo": () => restoreStudio(studio.undo, studio.redo),
  "studio-redo": () => restoreStudio(studio.redo, studio.undo),
  "layer-select": (id) => {
    studio.selected = id;
    drawPage();
  },
  "layer-show": (id) =>
    studioChange((d) => {
      const n = d.nodes.find((x) => x.id === id);
      n.visible = !n.visible;
    }),
  "layer-lock": (id) =>
    studioChange((d) => {
      const n = d.nodes.find((x) => x.id === id);
      n.locked = !n.locked;
    }),
  "layer-add": () => {
    if (studio.draft.nodes.length >= 40) {
      say("单幅画布最多容纳 40 个组件图层。");
      return;
    }
    const kind = $("#new-layer").value;
    studioChange((d) => {
      const n = nodeSpec(kind, 12, 16, 33, 20);
      n.id = `n${Date.now()}`;
      d.nodes.push(n);
      studio.selected = n.id;
    });
  },
  "layer-delete": () =>
    studioChange((d) => {
      d.nodes = d.nodes.filter((x) => x.id !== studio.selected);
      studio.selected = d.nodes[0]?.id;
    }),
};
