"use strict";

const audio = $("#audio");
const video = document.createElement("video");
video.preload = "metadata";
video.playsInline = true;

const music = {
  id: "m1",
  effect: "deck",
  useSavedInFocus: false,
  order: "顺序播放",
  started: false,
  expanded: false,
  collapseTimer: 0,
  query: "",
  lyrics: {},
  volume: 0.65,
  queueOpen: null,
};

const film = {
  id: "v1",
  captures: [],
  book: getStored("marks", {
    v1: [
      { at: 14.2, title: "雨巷霓虹初亮" },
      { at: 41.6, title: "屋檐落雨特写" },
    ],
  }),
  loop: {},
  pending: false,
  split: 50,
  reference: null,
  selected: null,
  sheet: "",
  sampling: 0,
  queueOpen: null,
  fillFrame: false,
};

const smallRoom = matchMedia("(max-width: 760px)");

function queueIsOpen(kind) {
  const isMusic = kind === "music";
  return (isMusic ? music : film).queueOpen ?? (isMusic ? !smallRoom.matches : smallRoom.matches);
}

function queueButton(kind) {
  const label = kind === "music" ? "播放目录" : "放映目录";
  return `<button type="button" class="btn queue-trigger" data-do="room-queue" data-id="${kind}" aria-label="${label}" title="${label}" aria-controls="${kind}-queue" aria-expanded="${queueIsOpen(kind)}">${icon("list", 15)}<span>${label}</span></button>`;
}

function syncQueue(kind) {
  const aside = document.getElementById(`${kind}-queue`);
  if (!aside) return;
  const open = queueIsOpen(kind);
  aside.hidden = !open;
  aside.closest(".player-columns").dataset.queue = open ? "open" : "closed";
  const trigger = $(`[data-do="room-queue"][data-id="${kind}"]`);
  if (trigger) trigger.setAttribute("aria-expanded", String(open));
}

smallRoom.addEventListener("change", () => {
  if (route === "/music" || route === "/video") syncQueue(route.slice(1));
});

const mediaEl = (kind) => (kind === "music" ? audio : video);
const current = (kind) => byId(kind === "music" ? music.id : film.id);
const mediaDuration = (kind, el = mediaEl(kind)) =>
  Number.isFinite(el.duration) ? el.duration : current(kind).duration || 0;
const playIcon = (el) => (el.paused ? "play" : "pause");

audio.volume = music.volume;
video.volume = 0.65;

function loadMedium(kind, item, resume = true) {
  const el = mediaEl(kind);
  if (el.dataset.id === item.id) return;
  if (el.dataset.id) {
    positions[el.dataset.id] = el.currentTime;
    el.pause();
  }
  if (kind === "music") music.id = item.id;
  else film.id = item.id;
  el.dataset.id = item.id;
  el.src = item.src;
  if (kind === "video") el.poster = item.session ? "" : picture(item);
  el.currentTime = resume ? Math.max(0, positions[item.id] || 0) : 0;
  el.playbackRate = 1;
}

function startMedium(kind) {
  const el = mediaEl(kind);
  loadMedium(kind, current(kind), kind === "music" || prefs.resume);
  if (kind === "video") audio.pause();
  else video.pause();
  el.play().catch((error) => {
    syncTransport(kind);
    if (error.name !== "AbortError") say("当前浏览器环境无法直接播放所选媒体。");
  });
}

function toggleMedium(kind) {
  const el = mediaEl(kind);
  if (el.paused) startMedium(kind);
  else el.pause();
  syncTransport(kind);
}

function refreshMusic() {
  const landscape = $(".window-landscape");
  const currentId = $(".listening-window, .listening-focus, .music-columns")?.dataset.track;
  const sameTrack = currentId === music.id;
  const queue = $("#queue-rows");
  const queueOffset = queue?.scrollTop ?? 0;
  if (["/", "/music", "/music/focus"].includes(route)) drawPage();
  else drawMini();
  if (queue) {
    $("#queue-rows").scrollTop = queueOffset;
    if (!sameTrack) $("#queue-rows .current")?.scrollIntoView({ block: "nearest" });
  }
  if (!sameTrack && !reduceMotion()) {
    if (landscape) {
      // Leave the previous artwork in place until the next frame has decoded.
      const windowArt = $(".window-landscape");
      const image = $("img", windowArt);
      windowArt.after(landscape);
      image.decode().catch(() => {}).then(() => {
        if (!landscape.isConnected) return;
        const fade = landscape.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 340, easing: "ease-out" });
        fade.finished.finally(() => landscape.remove());
      });
    }
    $(".focus-cover")?.animate([{ opacity: .35 }, { opacity: 1 }], { duration: 240 });
  }
  updateSidebarPlaying();
}

function changeSong(delta, ended = false) {
  const songs = ofType("music");
  const i = songs.findIndex((item) => item.id === music.id);
  let next = (i + delta + songs.length) % songs.length;
  if (music.order === "随机播放" && songs.length > 1)
    next = (i + 1 + Math.floor(Math.random() * (songs.length - 1))) % songs.length;
  if (ended && music.order === "单曲循环") next = i;
  const song = songs[next];
  loadMedium("music", song, false);
  audio.currentTime = 0;
  startMedium("music");
  refreshMusic();
}

function jump(kind, seconds) {
  const el = mediaEl(kind);
  loadMedium(kind, current(kind), kind === "music" || prefs.resume);
  el.currentTime = clamp(seconds, 0, mediaDuration(kind));
  positions[el.dataset.id] = el.currentTime;
  syncTransport(kind);
}

function filmCues(duration) {
  if (!duration) return "";
  const marks = [...(film.book[film.id] || [])];
  const loop = film.loop[film.id];
  let spanHtml = "";
  if (loop && loop.a !== null && loop.b !== null && loop.b > loop.a) {
    const left = clamp((loop.a / duration) * 100, 0, 100);
    const width = clamp(((loop.b - loop.a) / duration) * 100, 0.5, 100 - left);
    spanHtml = `<span class="loop-span" style="left:${left}%;width:${width}%" aria-hidden="true"></span>`;
  }
  if (loop) {
    if (loop.a !== null) marks.push({ at: loop.a, title: "循环起点 A" });
    if (loop.b !== null) marks.push({ at: loop.b, title: "循环终点 B" });
  }
  const atTimeMap = new Map();
  for (const { at, title } of marks) {
    if (!Number.isFinite(at) || at < 0 || at > duration) continue;
    atTimeMap.set(at, [...(atTimeMap.get(at) || []), title]);
  }
  const flags = [...atTimeMap]
    .sort(([a], [b]) => a - b)
    .map(([at, names]) => {
      const label = esc(`定位至 ${time(at)} · ${names.join("、")}`);
      return `<button type="button" class="cue-button" data-do="cue-go" data-id="${at}" style="--cue-at:${(at / duration) * 100}%" aria-label="${label}" title="${label}"><i></i></button>`;
    })
    .join("");
  return spanHtml + flags;
}

function updateFilmCues() {
  const strip = $(".cue-points");
  if (strip) strip.innerHTML = filmCues(mediaDuration("video"));
}

const filmSpeeds = [0.5, 0.75, 1, 1.25, 1.5, 2];
function filmSpeedOptions() {
  return filmSpeeds
    .map((v) => `<option value="${v}" ${v === video.playbackRate ? "selected" : ""}>${v}x</option>`)
    .join("");
}

// RMS amplitude of the bundled recordings, in 120 equal time bins.
const envelopes = {
  m1: "dllvmltllmzkkylmumlmtlnylkvnmntmkvlmxnjnvlmvmktlmpvkkyllumlqplmzlkwmmqplkvlmynkqslmvmjulmstkkzllumlsmmmzkjxmmsmllvllyi93",
  m2: "dnnymivmovpkpunlymiwlkvnktroovmjwlnwmkuqnspmjwllwliwqovnmprloxljxolwnlsnknwkjyomxnlunmtqkkznlxmjvmltpkovnnymiwmovoksqha7",
  m3: "djkkwkihvklntulkfzkjmwkjhvllnrvlkfzkjlwjjhullnrwkkgzkinwjkhullmqwkkgylilwjkiullnqxkkgylimwjkhumkmoykkgyljlwilhtmknoyjd75",
  m4: "cloyklwoosrmkxmnylmuppoxnjxmoxmmpunoxnixnnvnmkznoxnkwnmrumkyonxnltomoyljyoqwnmoulpylkxoouomlxloylmvoppvnjxmoxmmrrooxndf4",
  m5: "blnzmkupmroljwmozmltpnqqljwmmynlsplmulivmoyolrpmnvlivmnxpkprllvlhvmowqknulovlhunnurkkxlmvliunntslkxlovlitonrulkxllvlih93",
  m6: "dkltuljxmlkxlkmukmuslkxmllxlkprklwrlkxmmixlksokmwqjkxlniymjtmklyqilylnlvmjulknyphkykoptmivjkmypijzknrqmivkjnzojizlntoi95",
};

function musicSeek(pos, duration) {
  const range = rangeControl("music-seek", "音乐播放进度", pos, duration || 1, 0, .01);
  const peaks = envelopes[music.id];
  if (!peaks) return range;
  const bars = Array.from(peaks, (code) => {
    const strength = parseInt(code, 36) / 35;
    return `<i style="height:${Math.max(8, Math.round(strength ** 2.5 * 100))}%"></i>`;
  });
  return `<span class="waveform" style="--played:${pos / duration * 100}%">
    <span class="wave-bars" aria-hidden="true">${bars.join("")}</span>
    <span class="wave-bars played-bars" aria-hidden="true">${bars.join("")}</span>
    ${range}
  </span>`;
}

document.addEventListener("pointermove", event => {
  if (!event.target.matches(".waveform input")) return;
  const bar = event.target;
  const rect = bar.getBoundingClientRect();
  const ratio = clamp((event.clientX - rect.left) / rect.width, 0, 1);
  bar.parentElement.style.setProperty("--head", `${ratio * 100}%`);
  bar.parentElement.dataset.hint = time(Number(bar.max) * ratio);
});

function trackTitle(item, display = false) {
  const text = display && item.id === "m1" ? "After <em>Hours</em>" : esc(item.title);
  return `<button class="track-title" type="button" title="${esc(item.title)} · 双击复制歌名">
    <span dir="auto">${text}</span>
  </button>`;
}

const titleObserver = new ResizeObserver(() => {
  for (const title of $$(".track-title")) {
    const line = $("span", title);
    const overflow = Math.max(0, line.offsetWidth - title.clientWidth);
    const distance = reduceMotion() ? 0 : overflow;
    if (Number(title.dataset.distance) === distance) continue;
    title.dataset.distance = distance;
    line.getAnimations().forEach(animation => animation.cancel());
    if (!distance) continue;
    const duration = 3000 + distance * 35;
    const end = `translateX(-${distance}px)`;
    line.animate([
      { transform: "none", offset: 0 },
      { transform: "none", offset: 1500 / duration },
      { transform: end, offset: 1 - 1500 / duration },
      { transform: end, offset: 1 },
    ], { direction: "alternate", duration, iterations: Infinity });
  }
});

function mountTrackTitles() {
  titleObserver.disconnect();
  for (const title of $$(".track-title")) {
    titleObserver.observe(title);
    titleObserver.observe($("span", title));
    title.onclick = async event => {
      if (event.detail !== 2 && event.detail !== 0) return;
      try {
        await navigator.clipboard.writeText(title.textContent.trim());
        say("歌名已复制");
      } catch {
        say("无法访问剪贴板，请检查浏览器权限。");
      }
    };
  }
}
matchMedia("(prefers-reduced-motion: reduce)").addEventListener("change", mountTrackTitles);

function frameTime(seconds) {
  const ms = Math.max(0, Math.round(seconds * 1000));
  return `${time(ms / 1000)}.${String(ms % 1000).padStart(3, "0")}`;
}

function transport(kind) {
  const el = mediaEl(kind),
    item = current(kind),
    isMusic = kind === "music";
  const pos = el.dataset.id === item.id ? el.currentTime : positions[item.id] || 0;
  const dur = mediaDuration(kind);
  const label = el.paused ? "播放" : "暂停";
  const skip = (delta) => {
    const text = `${delta < 0 ? "快退" : "快进"} ${Math.abs(delta)} 秒`;
    return `<button type="button" class="interval-control" data-do="video-jump" data-id="${delta}" aria-label="${text}" title="${text}">${delta < 0 ? "-" : "+"}${Math.abs(delta)}s</button>`;
  };
  const mode = isMusic
    ? ib("order", music.order, music.order === "随机播放" ? "shuffle" : "repeat")
    : `<select class="rate-control" aria-label="播放倍速" title="播放倍速">${filmSpeedOptions()}</select>`;
  const seek = isMusic
    ? musicSeek(pos, dur)
    : rangeControl("video-seek", "视频播放进度", pos, dur || 1, 0, .01);
  return `<div class="transport" data-transport="${kind}">
    <div class="transport-slider"><time data-pos>${time(pos)}</time>${isMusic ? seek : `<span class="video-seek">${seek}<span class="cue-points">${filmCues(dur)}</span></span>`}<time data-dur>${time(dur)}</time></div>
    <div class="transport-line"><div class="transport-left">${mode}</div>
    <div class="transport-main">${isMusic ? ib("song-prev", "上一曲", "prev") : skip(-prefs.seek)}
    ${ib(`${kind}-play`, label, playIcon(el), "", { cls: "play-circle" })}
    ${isMusic ? ib("song-next", "下一曲", "next") : skip(prefs.seek)}</div>
    <div class="transport-right">${ib(`${kind}-mute`, el.muted ? "取消静音" : "静音", el.muted ? "mute" : "vol")}${rangeControl(`${kind}-volume`, isMusic ? "音乐音量" : "视频音量", el.muted ? 0 : Math.round(el.volume * 100))}</div></div></div>`;
}

function syncTransport(kind) {
  const el = mediaEl(kind);
  if (!el.dataset.id) return;
  const dur = mediaDuration(kind),
    pos = el.currentTime;
  $$(`[data-transport="${kind}"]`).forEach((group) => {
    const bar = $(`[data-range="${kind}-seek"]`, group);
    if (bar) {
      const wave = bar.closest(".waveform");
      if (wave) wave.style.setProperty("--played", `${dur ? (pos / dur) * 100 : 0}%`);
      bar.max = dur || 1;
      bar.value = pos;
      bar.style.setProperty("--fill", `${dur ? (pos / dur) * 100 : 0}%`);
      bar.setAttribute("aria-valuetext", `${time(pos)} / ${time(dur)}`);
    }
    const elapsed = $("[data-pos]", group);
    if (elapsed) elapsed.textContent = kind === "video" && el.paused ? frameTime(pos) : time(pos);
    if ($("[data-dur]", group)) $("[data-dur]", group).textContent = time(dur);
  });
  $$(`[data-do="${kind}-play"]`).forEach((button) => {
    const label = el.paused ? "播放" : "暂停";
    button.setAttribute("aria-label", label);
    button.title = label;
    if (button.dataset.iconState !== label) {
      button.innerHTML = icon(playIcon(el));
      button.dataset.iconState = label;
    }
  });
  if (kind === "music") {
    document.body.classList.toggle("music-spins", !el.paused);
    const status = $(".window-now span");
    const label = el.paused ? "当前曲目" : "正在播放";
    if (status && status.textContent !== label) status.textContent = label;
    const deckEl = $(".deck-assembly");
    if (deckEl && dur) deckEl.style.setProperty("--needle-angle", `${-8 + 24 * clamp(pos / dur, 0, 1)}deg`);
    $$('[data-do="deck-play"]').forEach((platter) => {
      if (platter.dataset.paused === String(el.paused)) return;
      platter.dataset.paused = String(el.paused);
      platter.title = platter.ariaLabel = el.paused ? "播放唱片" : "暂停唱片";
      const aff = $(".disc-affordance", platter) || $(".mini-disc-play-overlay", platter);
      if (aff) aff.innerHTML = icon(playIcon(el), aff.classList.contains("mini-disc-play-overlay") ? 18 : 22);
    });
    syncLyrics(current("music"), pos);
    if (typeof updateSidebarPlaying === "function") updateSidebarPlaying();
  } else {
    const host = $("#video-host");
    if (host) host.dataset.playing = String(!el.paused);
  }
}

for (const kind of ["music", "video"]) {
  const el = mediaEl(kind);
  let lastSaved = 0;
  el.addEventListener("play", () => {
    if (kind === "music") {
      music.started = true;
      video.pause();
      drawMini();
    } else audio.pause();
    recordOpen(el.dataset.id);
    syncTransport(kind);
  });
  el.addEventListener("pause", () => {
    if (el.dataset.id) positions[el.dataset.id] = el.currentTime;
    persist("position", positions);
    syncTransport(kind);
  });
  el.addEventListener("loadedmetadata", () => {
    const item = byId(el.dataset.id);
    if (item && Number.isFinite(el.duration)) item.duration = el.duration;
    if (kind === "video") {
      syncVideoAspect();
      updateFilmCues();
    }
    syncTransport(kind);
  });
  el.addEventListener("timeupdate", () => {
    if (el.dataset.id) positions[el.dataset.id] = el.currentTime;
    if (!el.paused && performance.now() - lastSaved >= 5000) {
      persist("position", positions);
      lastSaved = performance.now();
    }
    if (kind === "video") {
      const loop = film.loop[film.id];
      if (loop?.on && loop.b !== null && el.currentTime >= loop.b && !el.paused) el.currentTime = loop.a || 0;
    }
    syncTransport(kind);
  });
}

audio.addEventListener("ended", () => changeSong(1, true));
window.addEventListener("pagehide", () => persist("position", positions));

const recordMotor = { elapsed: 0, startedAt: null };
function syncRecordRotation() {
  for (const rotor of $$(".record-rotor, .mini-disc-rotor")) {
    const turn = rotor.getAnimations().find((a) => ["vinyl-turn", "mini-spin"].includes(a.animationName));
    if (!turn) continue;
    if (recordMotor.startedAt === null) {
      turn.pause();
      turn.currentTime = recordMotor.elapsed;
    } else {
      turn.startTime = recordMotor.startedAt - recordMotor.elapsed;
    }
  }
}

function setRecordRunning(running) {
  if (running === (recordMotor.startedAt !== null)) return;
  const now = document.timeline.currentTime ?? performance.now();
  if (running) recordMotor.startedAt = now;
  else {
    recordMotor.elapsed += now - recordMotor.startedAt;
    recordMotor.startedAt = null;
  }
  syncRecordRotation();
}

audio.addEventListener("playing", () => setRecordRunning(!audio.paused));
for (const event of ["pause", "waiting", "ended", "emptied"])
  audio.addEventListener(event, () => setRecordRunning(false));
matchMedia("(prefers-reduced-motion: reduce)").addEventListener("change", syncRecordRotation);

const vinylCuts = (() => {
  const rings = [[], [], []],
    modulation = [[], []];
  const arc = (r, angle, span) => {
    const point = (a) => `${(500 + r * Math.cos(a)).toFixed(1)} ${(500 + r * Math.sin(a)).toFixed(1)}`;
    return `M${point(angle)}a${r} ${r} 0 0 1 ${(r * (Math.cos(angle + span) - Math.cos(angle))).toFixed(1)} ${(r * (Math.sin(angle + span) - Math.sin(angle))).toFixed(1)}`;
  };
  for (let radius = 178, n = 0; radius < 492; n++) {
    radius += 2.8 + (1 + Math.sin(n * 2.37)) * 1.25;
    if ([267, 347, 419, 471].some((boundary) => Math.abs(radius - boundary) < 2.6)) continue;
    const r = +radius.toFixed(1),
      extent = (2 * r).toFixed(1);
    rings[n % 3].push(`M${(500 - r).toFixed(1)} 500a${r} ${r} 0 1 0 ${extent} 0a${r} ${r} 0 1 0 -${extent} 0`);
    const azimuth = -2.25 + (r - 178) * 0.013 + Math.sin(n * 0.19) * 0.28;
    modulation[0].push(arc(r, azimuth, 0.82 + Math.sin(n * 0.8) * 0.31));
    modulation[1].push(arc(r, azimuth + 2.95, 0.48 + Math.sin(n * 1.72) * 0.21));
  }
  return `<svg class="vinyl-cuts" viewBox="0 0 1000 1000" fill="none" aria-hidden="true">${rings
    .map(
      (path, i) =>
        `<path d="${path.join("")}" stroke="currentColor" stroke-width="${[0.9, 1.35, 0.7][i]}" opacity="${[0.24, 0.16, 0.28][i]}"/>`,
    )
    .join("")}
    <path d="${modulation[0].join("")}" stroke="currentColor" stroke-width="2" opacity=".36"/>
    <path d="${modulation[1].join("")}" stroke="currentColor" stroke-width="1.5" opacity=".28"/></svg>`;
})();

function recordFace(label) {
  return `<span class="record" aria-hidden="true"><span class="record-rotor"><span class="record-pressing">${vinylCuts}</span>${label}</span><i class="record-pin"></i></span>`;
}

function pickup() {
  return `<svg viewBox="0 0 130 200" aria-hidden="true" class="arm-bearing">
    <defs>
      <linearGradient id="utaha-machined" x1="0" y1="0" x2="1" y2=".85">
        <stop stop-color="#f6f2f8"/><stop offset=".3" stop-color="#cbc4d4"/><stop offset=".6" stop-color="#6e667c"/><stop offset="1" stop-color="#b4acc0"/>
      </linearGradient>
      <radialGradient id="utaha-bearing" cx=".34" cy=".21" r=".84">
        <stop stop-color="#9e96aa"/><stop offset=".5" stop-color="#433c50"/><stop offset="1" stop-color="#15111d"/>
      </radialGradient>
      <linearGradient id="utaha-weight">
        <stop stop-color="#1d1828"/><stop offset=".3" stop-color="#b6aec4"/><stop offset=".55" stop-color="#efeaf5"/><stop offset="1" stop-color="#282236"/>
      </linearGradient>
    </defs>
    <circle cx="94" cy="28.7" r="22" fill="#0d0b14"/>
    <circle cx="94" cy="28" r="21.4" fill="url(#utaha-machined)" stroke="#4c445a" stroke-width=".5"/>
    <circle cx="94" cy="28" r="18.6" fill="url(#utaha-bearing)" stroke="#c4bcd0" stroke-width=".5"/>
    <circle cx="94" cy="28" r="12.6" fill="#14101d" stroke="#b0a8be" stroke-width=".45"/>
    <g transform="translate(120.2 108)">
      <ellipse cy="1" rx="4.4" ry="5.6" fill="#2b2436"/><rect x="-2.9" y="-7.8" width="5.8" height="12" rx="2" fill="url(#utaha-weight)"/>
    </g></svg>
    <svg viewBox="0 0 130 200" aria-hidden="true" class="tonearm">
      <rect x="92" y=".4" width="4.1" height="30" rx="1.7" fill="url(#utaha-machined)"/>
      <rect x="86.8" y="2.4" width="14.5" height="12.7" rx="2.1" fill="url(#utaha-weight)" stroke="#5c536a" stroke-width=".55"/>
      <circle cx="94" cy="28" r="9.3" fill="url(#utaha-weight)" stroke="#1e1928" stroke-width=".85"/>
      <circle cx="94" cy="28" r="6.8" fill="url(#utaha-machined)"/>
      <g fill="none" stroke-linecap="round" stroke-linejoin="round">
        <path d="M94 30.6c-.5 18.7-4.4 41.8-2.8 65.2.7 9.9 4 15.8 1.3 23.4-1.9 5.3-6.5 8.9-14.4 14.1l-28.9 19.4" stroke="#473f56" stroke-width="4.8"/>
        <path d="M93.7 30.6c-.5 18.7-4.4 41.8-2.8 65.2.7 9.9 4 15.8 1.3 23.4-1.9 5.3-6.5 8.9-14.4 14.1l-28.9 19.4" stroke="#dcd6e6" stroke-width="3.4"/>
        <path d="M92.8 31.2c-.5 18.4-4.4 41.3-2.8 64.8.7 9.9 4 15.6 1.4 23-1.9 5-6.4 8.5-14.1 13.7l-28.3 19.2" stroke="#ffffff" stroke-width="1"/>
      </g>
      <g transform="translate(49 151) rotate(34)">
        <path d="M-3.3-6.5h6.6v8.4h-6.6z" fill="url(#utaha-machined)" stroke="#564e64" stroke-width=".55"/>
        <path d="M-2.8 20.3h5.2l-.1 4.5-2.8 2.2-2.6-1.7z" fill="#cf334d" stroke="#f8f5fa" stroke-width=".55"/>
        <path d="M-.9 24.7l.5 3.2 1-3.2" fill="#f8f5fa"/>
        <path d="M-4.6-.3l4.3-1.1 4.6 1 1.7 5-.8 16.9-1.7 1.2-8.1-.6-1.7-1.9.2-15.5z" fill="#9e1f37" stroke="#f8f5fa" stroke-width=".55"/>
      </g></svg>`;
}

function deck(item, focus = false) {
  const label = audio.paused ? "播放唱片" : "暂停唱片";
  return `<div class="turntable${focus ? " focus-deck" : ""}" role="group" aria-label="${esc(item.title)} 黑胶唱盘">
    <div class="deck-assembly${focus ? " focus-mechanics" : ""}"><button type="button" class="platter" data-do="deck-play" aria-label="${label}" title="${label}">
      ${recordFace(`<span class="record-label">${cover(item, "", item.title)}</span>`)}
      <span class="disc-affordance">${icon(playIcon(audio), 22)}</span></button>${pickup()}</div></div>`;
}

const verses = [
  [
    "夜色停在原稿纸的第七行",
    "海的那端，灯一盏一盏亮",
    "电车把余晖载过小巷",
    "窗边还放着你借我的书",
    "书签停在我们上次读到的地方",
    "雨落在屋檐，像一阵掌声",
    "笔尖停了又停",
    "我把你的名字写进了下一行",
  ],
  [
    "铁轨收拢最后一道绯红晚霞",
    "信号灯在雨雾里眨着微光",
    "我们在末班电车合上门之前",
    "听见风翻动文库本的扉页",
  ],
  [
    "唱针落下时的细微沙沙声",
    "像深夜书房里未曾熄灭的台灯",
    "黑胶一圈又一圈地回旋",
    "把沉默酿成温柔的旁白",
  ],
  [
    "台灯照亮翻开的空白纸页",
    "墨水在纤维间安静晕开",
    "每一次停顿都是下一章的呼吸",
    "等黎明轻轻叩响窗沿",
  ],
  [
    "春樱落在旧木窗台与琴键之间",
    "第一小节总带着微甜的犹豫",
    "不必急着写下故事的结局",
    "序曲本身就是最好的重逢",
  ],
  [
    "当最后一页终于写上句点",
    "丝缎般的夜色正缓缓褪向黎明",
    "合上书卷，节拍器静静停驻",
    "而余音仍在耳畔久久回响",
  ],
];

function lyricLines(item) {
  if (music.lyrics[item.id]) return music.lyrics[item.id];
  if (item.session) return [];
  const idx = Math.max(0, sampleMusic.findIndex((x) => x[0] === item.id));
  const lines = verses[idx % verses.length];
  return lines.map((text, i) => ({ text, at: i * (item.duration / lines.length) }));
}

function lyricIndex(lines, position) {
  return lines.findLastIndex((line) => line.at <= position);
}

function lineAt(item, position = audio.dataset.id === item.id ? audio.currentTime : positions[item.id] || 0) {
  const lines = lyricLines(item);
  return lines[Math.max(0, lyricIndex(lines, position))];
}

function nearbyLyrics(lines, active) {
  const first = clamp(active, 0, Math.max(0, lines.length - 2));
  return lines.slice(first, first + 2).map((line, offset) => ({ ...line, current: first + offset === active }));
}

function queueLyricPreview(item) {
  if (music.effect !== "deck") return "";
  const lines = lyricLines(item);
  if (!lines.length) return "";
  const position = audio.dataset.id === item.id ? audio.currentTime : positions[item.id] || 0;
  const active = Math.max(0, lyricIndex(lines, position));
  const rows = nearbyLyrics(lines, active)
    .map(
      (cue) =>
        `<button type="button" class="queue-cue" data-do="line" data-id="${cue.at}"${cue.current ? ' aria-current="true"' : ""}><time>${time(cue.at)}</time><span>${esc(cue.text)}</span></button>`,
    )
    .join("");
  return `<section class="queue-lyrics" aria-label="同步歌词摘录"><header><h3>同步歌词</h3>${btn("open-queue-lyrics", "展开手稿", "right", { cls: "text-link" })}</header><div id="queue-lyric-cues" data-current="${active}">${rows}</div></section>`;
}

function syncLyrics(item, position) {
  const list = $(".focus-lines");
  const preview = $("#queue-lyric-cues");
  const bound = $$("[data-live-lyric]");
  if (!list && !preview && !bound.length) return;
  const lines = lyricLines(item),
    index = Math.max(0, lyricIndex(lines, position));
  bound.forEach((node) => {
    const value = lines[index]?.text || (lines.length ? "…" : "尚未关联歌词手稿");
    if (node.textContent !== value) node.textContent = value;
  });
  if (preview && preview.dataset.current !== String(index)) {
    const cues = nearbyLyrics(lines, index);
    $$(".queue-cue", preview).forEach((button, offset) => {
      const cue = cues[offset];
      if (!cue) return;
      button.dataset.id = cue.at;
      if (cue.current) button.setAttribute("aria-current", "true");
      else button.removeAttribute("aria-current");
      $("time", button).textContent = time(cue.at);
      $("span", button).textContent = cue.text;
    });
    preview.dataset.current = String(index);
  }
  if (!list || list.dataset.current === String(index)) return;
  const previous = $(".active[data-line]", list),
    row = $(`[data-line="${index}"]`, list);
  previous?.classList.remove("active");
  previous?.removeAttribute("aria-current");
  row?.classList.add("active");
  row?.setAttribute("aria-current", "true");
  list.dataset.current = String(index);
  const counter = $("[data-line-number]", list.parentElement);
  if (counter) counter.textContent = two(index + 1);
  if (list.classList.contains("focus-lines") && !list.dataset.browsing) followFocusLine(list);
}

function focusLyrics(lines, position, brief = false) {
  const active = Math.max(0, lyricIndex(lines, position));
  return `<section class="focus-script${brief ? " brief-script" : ""}" aria-label="同步歌词手稿">
    ${brief ? "" : `<header class="script-heading"><h2>歌词手稿</h2><span aria-label="当前行与总行数"><b data-line-number>${two(active + 1)}</b> / ${two(lines.length)}</span></header>`}
    <div class="focus-lines" tabindex="-1" role="group" aria-label="歌词列表，上下方向键选句，回车跳转" data-current="${active}"><div class="focus-stanzas">${lines
      .map(
        (line, i) => `
      <button type="button" class="focus-line${i === active ? " active" : ""}" data-line="${i}" data-do="line" tabindex="${i === active ? 0 : -1}" data-id="${line.at}" ${i === active ? 'aria-current="true"' : ""}>
      <time>${time(line.at)}</time><span>${esc(line.text)}</span></button>`,
      )
      .join("")}</div></div>
    <div class="focus-lyric-tools"><button type="button" class="text-link" data-do="follow-line" hidden>回到当前句</button>${btn("lyrics-file", "关联本地歌词", "link", { cls: "text-link" })}</div></section>`;
}

function setLyricTabStop(list, row) {
  const previous = $('.focus-line[tabindex="0"]', list);
  if (previous !== row) {
    if (previous) previous.tabIndex = -1;
    row.tabIndex = 0;
  }
}

function revealLyric(list, row, instant) {
  const frame = list.getBoundingClientRect(),
    currentRect = row.getBoundingClientRect();
  const centered = list.closest(".listening-focus") && !list.dataset.browsing;
  if (!centered && currentRect.top >= frame.top - 1 && currentRect.bottom <= frame.bottom + 1) return;
  const anchor = centered ? .42 : .5;
  list.scrollTo({
    top: list.scrollTop + currentRect.top - frame.top - Math.max(0, frame.height * anchor - currentRect.height / 2),
    behavior: instant || reduceMotion() ? "instant" : "smooth",
  });
}

function followFocusLine(list, instant = false) {
  const row = $(`[data-line="${list.dataset.current}"]`, list) || $(".focus-line", list);
  if (!row) return;
  setLyricTabStop(list, row);
  revealLyric(list, row, instant);
}

function setLyricBrowsing(list, reason = "") {
  if (reason) list.dataset.browsing = reason;
  else delete list.dataset.browsing;
  const followBtn = $('[data-do="follow-line"]', list.parentElement);
  if (followBtn) followBtn.hidden = !reason;
}

const lyricSizeObserver = new ResizeObserver(([entry]) => {
  const list = entry.target;
  if (list.isConnected && !list.dataset.browsing) followFocusLine(list, true);
});

function mountFocusLyrics() {
  lyricSizeObserver.disconnect();
  const list = $(".focus-lines");
  if (!list || list.dataset.ready) return;
  list.dataset.ready = "true";
  lyricSizeObserver.observe(list);
  const manual = () => {
    if (list.scrollHeight > list.clientHeight + 1) setLyricBrowsing(list, "scroll");
  };
  list.addEventListener("wheel", manual, { passive: true });
  list.addEventListener("touchmove", manual, { passive: true });
  list.onkeydown = (e) => {
    const row = e.target.closest(".focus-line");
    if (!row || e.ctrlKey || e.altKey || e.metaKey) return;
    const next = {
      ArrowUp: row.previousElementSibling,
      ArrowDown: row.nextElementSibling,
      Home: row.parentElement.firstElementChild,
      End: row.parentElement.lastElementChild,
    };
    if (!Object.hasOwn(next, e.key)) return;
    e.preventDefault();
    const target = next[e.key] || row;
    setLyricBrowsing(list, "keyboard");
    setLyricTabStop(list, target);
    target.focus({ preventScroll: true });
    revealLyric(list, target, true);
  };
  followFocusLine(list, true);
}

function lyrics(item) {
  const lines = lyricLines(item);
  if (!lines.length)
    return `<div class="lyric-sheet empty-script"><p>这首曲目尚未关联歌词手稿。</p>${btn("lyrics-file", "导入歌词文件", "link", { cls: "btn primary" })}</div>`;
  const position = audio.dataset.id === item.id ? audio.currentTime : positions[item.id] || 0;
  return `<div class="lyric-sheet">${focusLyrics(lines, position)}</div>`;
}

function roomRow(item, index) {
  const isMusic = item.type === "music";
  const currentItem = item.id === (isMusic ? music.id : film.id);
  return `<div class="media-row room-row${currentItem ? " current" : ""}">
    <button class="row-main" type="button" data-do="${isMusic ? "song" : "film"}" data-id="${esc(item.id)}"${currentItem ? ' aria-current="true"' : ""}>
      <span class="row-index">${two(index + 1)}</span>${cover(item, "small-cover")}
      <span class="row-text"><strong>${esc(item.title)}</strong><small>${esc(item.artist)}</small></span>
      <time class="unit">${time(item.duration)}</time>
    </button></div>`;
}

function queueRows() {
  const query = music.query.trim().toLowerCase();
  return (
    ofType("music")
      .map((item, index) =>
        `${item.title} ${item.artist} ${item.album || ""}`.toLowerCase().includes(query) ? roomRow(item, index) : "",
      )
      .join("") || emptyState("未找到匹配曲目", "换个标题或创作者名称试试。")
  );
}

function roomScene(item) {
  if (music.effect === "split") {
    return `<div class="split-deck-pane"><div class="room-arrangement">${deck(item)}</div></div><div class="split-lyric-pane">${lyrics(item)}</div>`;
  }
  return music.effect === "deck"
    ? `<div class="room-arrangement">${deck(item)}</div>`
    : lyrics(item);
}

function musicByline(item, focus) {
  return item.album && (focus ? item.album !== item.title : true)
    ? `${item.artist} · ${item.album}`
    : item.artist;
}

function musicPage(focus = false) {
  const item = current("music");
  const focusMode = music.effect === "split" ? "lyrics" : music.effect;
  const saved = focus && activeLayout && music.useSavedInFocus;

  const effects = focus
    ? `<div class="seg" role="group" aria-label="沉浸视图切换">${btn("effect", "黑胶唱盘", "disc", { id: "deck", cls: "", pressed: !saved && focusMode === "deck" })}${btn("effect", "歌词手稿", "lyrics", { id: "lyrics", cls: "", pressed: !saved && focusMode === "lyrics" })}${activeLayout ? btn("focus-saved", "自定画布", "layers", { cls: "", pressed: !!saved }) : ""}</div>`
    : `<div class="seg" role="group" aria-label="唱房视图切换">${btn("effect", "唱盘", "disc", { id: "deck", cls: "", pressed: music.effect === "deck" })}${btn("effect", "并置夜读", "split", { id: "split", cls: "", pressed: music.effect === "split" })}${btn("effect", "手稿", "lyrics", { id: "lyrics", cls: "", pressed: music.effect === "lyrics" })}</div>`;

  if (saved) {
    const hasControls = activeLayout.nodes.some((n) => n.kind === "controls" && n.visible);
    const fit = prefSelect("fit", "自定义画布比例", [
      ["adaptive", "铺满视口"],
      ["contain", "锁定比例"],
    ]);
    return `<section class="focus-page custom-focus"><header class="focus-switchbar">${link("/music", "退出沉浸", "back", "btn focus-exit")}<span class="custom-name">${esc(activeLayout.name)}</span><div class="focus-switches">${effects}${fit}${link("/music/style", "编辑样式", "sliders", "text-link")}</div></header>
      <div class="applied-layout ${prefs.fit}" style="--layout-ratio:${activeLayout.ratio === "4:3" ? 4 / 3 : 16 / 9}">${layoutCanvas(activeLayout, false)}</div>
      ${hasControls ? "" : `<footer class="console-footer custom-fallback">${transport("music")}</footer>`}</section>`;
  }

  if (focus) {
    const reading = focusMode === "lyrics";
    const sheet = reading ? lyrics(item) : "";
    const byline = musicByline(item, true);
    return `<section class="focus-page listening-focus" data-track="${esc(item.id)}" data-effect="${focusMode}"><header class="focus-switchbar">${link("/music", "退出沉浸", "back", "btn focus-exit")}${effects}</header>
      <div class="focus-atmosphere" aria-hidden="true">${cover(item)}</div>
      <div class="focus-face"><div class="focus-spread ${sheet ? "reading" : "listening"}">
        ${sheet || deck(item, true)}
        <aside class="focus-sleeve" aria-label="当前曲目封套与控制"><div class="focus-inlay"><div class="focus-art">${cover(item, "focus-cover", item.title + " 专辑封套")}</div>
          <div class="focus-track"><div class="focus-track-titles"><h1>${trackTitle(item, true)}</h1><p title="${esc(byline)}">${esc(byline)}</p></div>${favButton(item)}</div></div>
          <div class="focus-controls">${transport("music")}</div></aside>
      </div></div></section>`;
  }

  const stageCls = music.effect === "split" ? "with-split" : music.effect === "lyrics" ? "with-lyrics" : "";
  const stage = `<div class="music-stage ${stageCls}">${roomScene(item)}</div>`;
  const footer = `<footer class="console-footer"><div class="now-line"><div class="console-title">${cover(item, "console-cover")}<div class="track-heading"><h1>${trackTitle(item)}</h1><p>${esc(musicByline(item, false))}</p></div></div>
    <div class="actions">${favButton(item)}</div></div>${transport("music")}</footer>`;
  return `<div class="player-columns music-columns" data-track="${esc(item.id)}" data-effect="${music.effect}" data-queue="${queueIsOpen("music") ? "open" : "closed"}"><section class="player-main"><header class="room-toolbar"><div>${effects}</div><div class="actions">
    ${link("/music/style", "样式工坊", "sliders", "text-link")}${queueButton("music")}${link("/music/focus", "沉浸播放", "focus", "btn primary room-tool")}</div></header>${stage}${footer}</section>
    <aside id="music-queue" class="queue" aria-label="音乐播放目录" ${queueIsOpen("music") ? "" : "hidden"}>${sectionHead("播放目录", `<span class="unit">共 ${ofType("music").length} 首</span>`)}
    <label class="search-field">${icon("search", 15)}<input type="search" id="queue-search" aria-label="筛选播放目录" placeholder="筛选曲名或创作者…" value="${esc(music.query)}"></label>
    <div id="queue-rows" class="queue-items">${queueRows()}</div>${btn("import", "导入本地音频", "plus", { id: "music", cls: "text-link" })}${queueLyricPreview(item)}</aside></div>`;
}

function drawMini() {
  const root = $("#mini");
  if (!root) return;
  if (!music.started || ["/", "/music", "/music/focus", "/music/style", "/video", "/slideshow"].includes(route)) {
    clearTimeout(music.collapseTimer);
    root.innerHTML = "";
    music.expanded = false;
    return;
  }
  const item = current("music");
  const panel = music.expanded
    ? `<section class="pocket-controls" id="pocket-panel" aria-label="悬浮播放器控制栏">
        <div class="pocket-meta">
          ${link("/music", item.title, "", "mini-title")}
          <small>${esc(item.artist)}</small>
        </div>
        <div class="pocket-keys">
          ${ib("song-prev", "上一曲", "prev")}
          ${ib("music-play", audio.paused ? "播放" : "暂停", playIcon(audio))}
          ${ib("song-next", "下一曲", "next")}
        </div>
        <div class="pocket-times" data-transport="music">
          <time data-pos>${time(audio.currentTime)}</time>
          ${rangeControl("music-seek", "悬浮播放进度", audio.currentTime, mediaDuration("music"), 0, 0.01)}
          <time data-dur>${time(mediaDuration("music"))}</time>
        </div>
        <div class="mini-volume">
          ${ib("music-mute", audio.muted ? "取消静音" : "静音", audio.muted ? "mute" : "vol")}
          ${rangeControl("music-volume", "悬浮播放器音量", audio.muted ? 0 : Math.round(audio.volume * 100))}
        </div>
        <a href="#/music/focus" class="icon-btn pocket-focus" aria-label="进入沉浸播放" title="进入沉浸播放">${icon("focus", 16)}</a>
        ${ib("mini-toggle", "收起控制栏", "left")}
      </section>`
    : "";

  root.innerHTML = `<div class="mini-vinyl-dock" data-expanded="${music.expanded}">
    <div class="mini-hover-zone">
      <button type="button" class="mini-disc-btn" data-do="deck-play" aria-label="${audio.paused ? "播放" : "暂停"} ${esc(item.title)}" title="${esc(item.title)}">
        <span class="mini-disc-rotor">
          <span class="mini-disc-art">${cover(item, "", item.title)}</span>
        </span>
        <i class="mini-disc-pin" aria-hidden="true"></i>
        <span class="mini-disc-play-overlay">${icon(playIcon(audio), 18)}</span>
      </button>
      <button type="button" class="mini-expand-ear" data-do="mini-toggle" aria-expanded="${music.expanded}" aria-label="展开播放控制面板" title="展开播放控制">
        ${icon("right", 15)}
      </button>
    </div>
    ${panel}
  </div>`;
  syncRecordRotation();
  armMiniAutoCollapse();
}

function armMiniAutoCollapse() {
  clearTimeout(music.collapseTimer);
  const dock = $("#mini .mini-vinyl-dock");
  if (!dock || !music.expanded) return;
  let pointerInside = false,
    draggingRange = false;
  const reset = () => {
    if (!dock.isConnected) return;
    clearTimeout(music.collapseTimer);
    if (!pointerInside && !draggingRange && !dock.matches(":focus-within")) {
      music.collapseTimer = setTimeout(() => {
        if (music.expanded && dock.isConnected && !dock.matches(":focus-within, :hover")) {
          music.expanded = false;
          drawMini();
        }
      }, 3200);
    }
  };
  dock.onfocusin = () => clearTimeout(music.collapseTimer);
  dock.onfocusout = () => queueMicrotask(reset);
  reset();
  dock.onpointerenter = () => {
    pointerInside = true;
    clearTimeout(music.collapseTimer);
  };
  dock.onpointerleave = () => {
    pointerInside = false;
    reset();
  };
  dock.onpointerdown = (e) => {
    if (e.target.matches('input[type="range"]')) {
      draggingRange = true;
      window.addEventListener(
        "pointerup",
        () => {
          draggingRange = false;
          reset();
        },
        { once: true },
      );
    }
  };
}

function videoPage() {
  const item = current("video");
  const loop = timeline();
  return `<div class="player-columns video-columns" data-queue="${queueIsOpen("video") ? "open" : "closed"}"><section class="player-main">
    <div id="video-host" class="video-host ${film.fillFrame ? "fill-frame" : ""}"><div class="frame-actions">${framePicker("video", film.fillFrame ? "cover" : "contain")}${ib("video-full", "全屏放映", "focus")}</div></div>
    <footer class="console-footer"><div class="now-line"><div class="track-heading"><h1>${esc(item.title)}</h1><p>${esc(item.artist)}<span class="frame-spec" data-frame-spec></span></p></div>
    <div class="actions video-tools">
      <div class="seg" role="group" aria-label="逐帧与区间工具">
        ${ib("video-step", "上一帧", "framePrev", "-1")}
        ${ib("video-step", "下一帧", "frameNext", "1")}
        ${ib("loop", loop.on ? "关闭区间循环" : "区间循环", "repeat", "toggle", { pressed: loop.on })}
        ${btn("video-panel", "审片面板", "sliders", { id: "tools", cls: "" })}
      </div>
      ${favButton(item)}${queueButton("video")}${ib("capture", "截取当前帧", "camera", "", { cls: "btn frame-capture" })}
    </div></div>${transport("video")}</footer></section>
    <aside id="video-queue" class="queue" aria-label="视频放映目录" ${queueIsOpen("video") ? "" : "hidden"}>${sectionHead("放映目录", `<span class="unit">共 ${ofType("video").length} 部</span>`)}<div class="queue-items">${ofType("video").map(roomRow).join("")}</div>${btn("import", "导入本地视频", "plus", { id: "video", cls: "text-link" })}</aside></div>`;
}

function mountVideo() {
  const host = $("#video-host");
  if (!host) return;
  host.prepend(video);
  const rate = $(".rate-control");
  if (rate)
    rate.onchange = (event) => {
      video.playbackRate = Number(event.target.value);
    };
  loadMedium("video", current("video"), prefs.resume);
  syncVideoAspect();
  syncTransport("video");
  if (film.pending) {
    film.pending = false;
    startMedium("video");
  }
}

function syncVideoAspect() {
  const host = $("#video-host");
  if (host && video.videoWidth && video.videoHeight) {
    host.style.setProperty("--video-aspect", `${video.videoWidth} / ${video.videoHeight}`);
    const size = $("[data-frame-spec]");
    const fps = current("video").sourceFps;
    if (size) size.textContent = `${video.videoWidth} x ${video.videoHeight}${fps ? ` · ${fps} 帧` : ""}`;
  }
}

video.addEventListener("resize", syncVideoAspect);
video.addEventListener("ratechange", () => {
  const control = $(".rate-control");
  if (control) control.value = String(video.playbackRate);
});

function newCanvas(width, height) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

function grabFrame(el) {
  if (el.readyState < 2 || !el.videoWidth) throw Error("视频画面尚未就绪，请稍候再截帧。");
  const factor = Math.min(1, 1600 / el.videoWidth);
  const canvas = newCanvas(el.videoWidth * factor, el.videoHeight * factor);
  canvas.getContext("2d").drawImage(el, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/png");
}

function takeCapture() {
  try {
    const item = current("video"),
      at = video.currentTime;
    const shot = {
      id: `cap-${Date.now()}`,
      title: `${item.title} · ${frameTime(at)}`,
      at,
      image: grabFrame(video),
      source: item.id,
      type: "photo",
      artist: "审片截帧",
      session: true,
    };
    film.captures.unshift(shot);
    film.selected = shot.id;
    videoPanel("captures");
  } catch (error) {
    say(error.message);
  }
}

const selectedShot = () => film.captures.find((c) => c.id === film.selected);
const shotName = (shot) =>
  `${prefs.filename === "title" ? byId(shot.source).title + "-" : ""}${frameTime(shot.at).replace(":", "-")}`;

function timeline() {
  return (film.loop[film.id] ||= { a: null, b: null, on: false });
}

function setLoop(which) {
  const loop = timeline(),
    pos = video.currentTime;
  if (which === "a") {
    loop.a = pos;
    if (loop.b !== null && loop.b <= pos) loop.b = null;
    loop.on = false;
  }
  if (which === "b") {
    if (loop.a === null || pos <= loop.a) {
      say("请先设置起点 A，再在更靠后的位置设置终点 B。");
      return;
    }
    loop.b = pos;
  }
  if (which === "toggle") {
    if (loop.a === null || loop.b === null) {
      videoPanel("tools");
      say("请先在面板设定循环起点 A 与终点 B。");
      return;
    }
    loop.on = !loop.on;
    if (loop.on) jump("video", loop.a);
  }
  if (which === "clear") film.loop[film.id] = { a: null, b: null, on: false };
  updateFilmCues();
  const toggle = $(".video-tools [data-do=loop]");
  if (toggle) {
    const active = timeline().on;
    toggle.setAttribute("aria-pressed", String(active));
    toggle.title = toggle.ariaLabel = active ? "关闭区间循环" : "区间循环";
  }
  if (dialogKind === "tools") videoPanel("tools");
  else {
    say(which === "a" ? `已标记起点 A (${time(pos)})` : which === "b" ? `已标记终点 B (${time(pos)})` : loop.on ? "区间循环已开启" : "区间循环已更新");
  }
}

function addMark() {
  const list = (film.book[film.id] ||= []);
  list.push({ at: video.currentTime, title: $("#mark-name")?.value.trim() || `书签 ${list.length + 1}` });
  list.sort((a, b) => a.at - b.at);
  persist("marks", film.book);
  updateFilmCues();
  videoPanel("marks");
}

function videoPanel(tab) {
  const tabLabels = {
    tools: "步进与循环",
    marks: "时间书签",
    captures: "已截帧库",
    compare: "分屏比对",
    sheet: "胶片拼图",
  };
  const tabs = `<div class="seg" role="group" aria-label="审片功能切换" style="margin-bottom:18px;flex-wrap:wrap">${Object.entries(tabLabels)
    .map(([id, name]) => btn("video-panel", name, "", { id, cls: "", pressed: id === tab }))
    .join("")}</div>`;
  let body = "";
  const shot = selectedShot(),
    loop = timeline();
  if (tab === "tools") {
    const fps = current("video").sourceFps;
    body = `<div class="setting-row"><div><strong>播放倍速</strong></div><select id="film-speed" aria-label="播放倍速">${filmSpeedOptions()}</select></div>
    <div class="setting-row"><div><strong>${fps ? "逐帧步进" : "时间步进"}</strong><p>${fps ? `原生帧率 ${fps} 帧每秒` : `单步 ${(1 / prefs.fps).toFixed(3)} 秒`}</p></div><div class="actions">${ib("video-step", "上一帧", "framePrev", "-1")}<span class="unit" id="tool-time">${video.currentTime.toFixed(3)} 秒</span>${ib("video-step", "下一帧", "frameNext", "1")}</div></div>
    <div class="setting-row"><div><strong>区间循环边界</strong><p>在时间轴标出往复审看的起止时刻</p></div><div class="seg">${btn("loop", `起点 A ${loop.a === null ? "未设" : time(loop.a)}`, "", { id: "a", cls: "" })}${btn("loop", `终点 B ${loop.b === null ? "未设" : time(loop.b)}`, "", { id: "b", cls: "" })}${btn("loop", "清除", "", { id: "clear", cls: "" })}</div></div>
    <div class="actions">${btn("loop", loop.on ? "停止区间循环" : "启动区间循环", "repeat", { id: "toggle", cls: "btn primary", pressed: loop.on })}</div>`;
  } else if (tab === "marks") {
    const list = film.book[film.id] || [];
    body = `<div class="inline-form" style="margin-bottom:12px"><input id="mark-name" aria-label="书签备注" placeholder="输入此刻的场景批注…"><button class="btn primary" data-do="mark-add">${icon("bookmark", 15)}添加时间书签</button></div>${list.map((m, i) => `<div class="setting-row">${btn("mark-go", `${time(m.at)} · ${m.title}`, "bookmark", { id: i, cls: "text-link" })}${ib("mark-delete", `移除 ${m.title}`, "trash", i)}</div>`).join("") || `<p class="soft-note">添加的时间书签会以绯色旗标显示在进度条上。</p>`}`;
  } else if (tab === "captures" || tab === "compare") {
    const shots = film.captures.filter((c) => c.source === film.id);
    const ref = shots.find((c) => c.id === film.reference);
    const chosen = shots.find((c) => c.id === shot?.id);
    body = `<div class="shot-strip">${shots.map((c) => `<button data-do="pick-shot" data-id="${c.id}" aria-pressed="${c.id === shot?.id}">${cover(c)}<small>${frameTime(c.at)}</small></button>`).join("")}</div>`;
    if (chosen) {
      body += `<div class="shot-view"><img src="${chosen.image}" alt="所选截帧">${tab === "compare" && ref ? `<img class="ref-frame" style="clip-path:inset(0 ${100 - film.split}% 0 0)" src="${ref.image}" alt="参考帧"><i class="split-line" style="left:${film.split}%"></i>` : ""}</div>`;
      if (tab === "compare" && ref) body += rangeControl("compare-split", "比对分界滑块", film.split);
      body += `<div class="actions">${btn("edit-shot", "送入暗房精修", "edit", { cls: "btn primary" })}${btn("save-shot", "下载副本", "download", { cls: "text-link" })}${btn("reference", "设为比对基准", "compare", { cls: "text-link" })}</div>`;
    } else body += emptyState("尚无截帧画面", "在心仪的镜头瞬间点击截取，即可送入暗房裁剪或分屏比对。", btn("capture", "截取当前帧", "camera", { cls: "btn primary" }));
  } else {
    body = `<div class="inline-form"><label>起始秒<input id="sheet-from" type="number" value="0" min="0"></label><label>结束秒<input id="sheet-to" type="number" min="1" value="${Math.floor(mediaDuration("video"))}"></label><label>采样格数<select id="sheet-count"><option>3</option><option selected>6</option><option>9</option></select></label></div><div class="actions">${btn("sample-sheet", "生成胶片索引页", "grid", { cls: "btn primary" })}${film.sheet ? btn("save-sheet", "下载图像", "download", { cls: "text-link" }) : ""}</div><div id="sheet-preview" role="status" style="margin-top:14px">${film.sheet ? `<img src="${film.sheet}" alt="胶片采样拼图">` : ""}</div>`;
  }
  showDialog(tab, tabLabels[tab], tabs + body, true);
}

async function sampleSheet() {
  const token = ++film.sampling,
    el = document.createElement("video");
  const count = Number($("#sheet-count").value),
    end = clamp($("#sheet-to").value, 0, mediaDuration("video") - 0.1),
    start = clamp($("#sheet-from").value, 0, end);
  if (start >= end) {
    say("结束时间需要晚于起始时间。");
    return;
  }
  const waitEvent = (event, action) =>
    new Promise((resolve, reject) => {
      const done = (e) => {
        clearTimeout(timer);
        el.removeEventListener(event, done);
        el.removeEventListener("error", done);
        e?.type === event ? resolve() : reject(Error("无法读取采样画面。"));
      };
      const timer = setTimeout(done, 5000);
      el.addEventListener(event, done);
      el.addEventListener("error", done);
      action();
    });
  try {
    $("#sheet-preview").textContent = "正在采样生成胶片索引页…";
    await waitEvent("loadeddata", () => {
      el.muted = true;
      el.src = video.currentSrc;
      el.load();
    });
    const width = 280,
      height = Math.round((width * el.videoHeight) / el.videoWidth),
      canvas = newCanvas(width * 3, (height + 24) * Math.ceil(count / 3)),
      ctx = canvas.getContext("2d");
    ctx.fillStyle = "#120f18";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    for (let i = 0; i < count; i++) {
      if (token !== film.sampling || dialogKind !== "sheet") return;
      const t = start + ((end - start) * i) / (count - 1);
      if (Math.abs(el.currentTime - t) > 0.001)
        await waitEvent("seeked", () => {
          el.currentTime = t;
        });
      const x = (i % 3) * width,
        y = Math.floor(i / 3) * (height + 24);
      ctx.drawImage(el, x + 3, y + 3, width - 6, height - 4);
      ctx.fillStyle = "#f4f0f6";
      ctx.font = '13px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(time(t), x + 8, y + height + 15);
    }
    if (token === film.sampling && dialogKind === "sheet") {
      film.sheet = canvas.toDataURL("image/png");
      videoPanel("sheet");
    }
  } catch (error) {
    if (dialogKind === "sheet") {
      say(error.message);
      $("#sheet-preview").textContent = "采样未完成。";
    }
  } finally {
    el.removeAttribute("src");
    el.load();
  }
}

const playerActions = {
  "room-queue": (kind) => {
    const state = kind === "music" ? music : film;
    state.queueOpen = !queueIsOpen(kind);
    syncQueue(kind);
    const trigger = $(`[data-do="room-queue"][data-id="${kind}"]`);
    if (smallRoom.matches) {
      const aside = document.getElementById(`${kind}-queue`);
      const target = state.queueOpen ? aside : trigger;
      target.scrollIntoView({ block: "start", behavior: reduceMotion() ? "instant" : "smooth" });
      (state.queueOpen ? $("input, .row-main", aside) : trigger)?.focus({ preventScroll: true });
    }
  },
  "deck-play": () => toggleMedium("music"),
  "open-queue-lyrics": () => {
    music.effect = "split";
    drawPage();
    ($(".focus-line.active") || $(".focus-line"))?.focus({ preventScroll: true });
  },
  "music-play": () => toggleMedium("music"),
  "video-play": () => toggleMedium("video"),
  "song-prev": () => changeSong(-1),
  "song-next": () => changeSong(1),
  song: (id) => {
    loadMedium("music", byId(id));
    startMedium("music");
    refreshMusic();
  },
  film: (id) => {
    const item = byId(id);
    if (id !== film.id) {
      film.selected = null;
      film.reference = null;
      film.sheet = "";
    }
    loadMedium("video", item, prefs.resume);
    film.pending = true;
    drawPage();
  },
  effect: (id) => {
    const focus = route === "/music/focus";
    music.effect = id;
    if (focus) music.useSavedInFocus = false;
    const room = $(".listening-focus, .music-columns");
    if (!room) {
      drawPage();
      return;
    }
    if (room.dataset.effect === id) return;
    room.dataset.effect = id;
    for (const tab of $$('[data-do="effect"]', room))
      tab.setAttribute("aria-pressed", String(tab.dataset.id === id));

    // Keep playback controls, keyboard focus and jacket in place across modes.
    const item = current("music");
    const stage = focus ? $(".focus-spread") : $(".music-stage");
    if (focus) {
      stage.className = "focus-spread " + (id === "lyrics" ? "reading" : "listening");
      stage.firstElementChild.outerHTML = id === "lyrics" ? lyrics(item) : deck(item, true);
    } else {
      stage.className = "music-stage" + (id === "deck" ? "" : " with-" + id);
      stage.innerHTML = roomScene(item);
      $(".queue-lyrics")?.remove();
      $("#music-queue").insertAdjacentHTML("beforeend", queueLyricPreview(item));
    }
    mountFocusLyrics();
    syncTransport("music");
    syncRecordRotation();
    if (!reduceMotion()) (focus ? stage.firstElementChild : stage).animate(
      [{ opacity: .35 }, { opacity: 1 }], { duration: 210, easing: "ease-out" }
    );
  },
  "focus-saved": () => {
    music.useSavedInFocus = true;
    drawPage();
  },
  order: () => {
    const modes = ["顺序播放", "单曲循环", "随机播放"];
    music.order = modes[(modes.indexOf(music.order) + 1) % 3];
    refreshMusic();
    say(`播放次序：${music.order}`);
  },
  line: (pos, control) => {
    const list = control?.closest(".focus-lines");
    if (list) {
      setLyricBrowsing(list);
      list.focus({ preventScroll: true });
    }
    jump("music", +pos);
    if (list) followFocusLine(list, true);
  },
  "follow-line": (_id, control) => {
    const list = $(".focus-lines", control.closest(".focus-script"));
    list.focus({ preventScroll: true });
    setLyricBrowsing(list);
    followFocusLine(list, true);
  },
  "lyrics-file": () => $("#lyrics-file").click(),
  "mini-toggle": () => {
    const keyboard = document.activeElement?.matches(":focus-visible");
    music.expanded = !music.expanded;
    drawMini();
    if (keyboard) $('#mini [data-do="mini-toggle"]')?.focus({ preventScroll: true });
  },
  "video-jump": (id) => jump("video", video.currentTime + Number(id)),
  "cue-go": (id) => jump("video", Number(id)),
  "video-step": (id) => {
    video.pause();
    const fps = current("video").sourceFps;
    if (fps) {
      const last = Math.max(0, Math.ceil(mediaDuration("video") * fps) - 1);
      const frame = clamp(Math.floor(video.currentTime * fps) + Number(id), 0, last);
      jump("video", (frame + 0.5) / fps);
    } else {
      jump("video", video.currentTime + Number(id) / prefs.fps);
    }
    if ($("#tool-time")) $("#tool-time").textContent = `${video.currentTime.toFixed(3)} 秒`;
  },
  "video-full": () => {
    if (document.fullscreenElement) document.exitFullscreen();
    else
      $(".video-columns .player-main")
        .requestFullscreen()
        .catch(() => say("当前窗口不支持全屏 API。"));
  },
  capture: takeCapture,
  "video-panel": videoPanel,
  loop: setLoop,
  "mark-add": addMark,
  "mark-go": (id) => {
    jump("video", film.book[film.id][id].at);
    closeDialog();
  },
  "mark-delete": (id) => {
    film.book[film.id].splice(+id, 1);
    persist("marks", film.book);
    updateFilmCues();
    videoPanel("marks");
  },
  "pick-shot": (id) => {
    film.selected = id;
    videoPanel(dialogKind);
  },
  reference: () => {
    film.reference = film.selected;
    videoPanel("compare");
  },
  "edit-shot": () => {
    closeDialog();
    navigate("/photo-capture");
  },
  "save-shot": async () => {
    const shot = selectedShot();
    if (!shot) return;
    const img = await decodeImage(shot.image);
    const canvas = newCanvas(img.width, img.height);
    canvas.getContext("2d").drawImage(img, 0, 0);
    downloadCanvas(canvas, shotName(shot), prefs.format);
  },
  "sample-sheet": sampleSheet,
  "save-sheet": () => downloadUrl(film.sheet, `${current("video").title}-胶片拼图.png`),
};

for (const kind of ["music", "video"])
  playerActions[`${kind}-mute`] = () => {
    const el = mediaEl(kind);
    el.muted = !el.muted;
    $$(`[data-do="${kind}-mute"]`).forEach((b) => {
      b.innerHTML = icon(el.muted ? "mute" : "vol");
      b.title = b.ariaLabel = el.muted ? "取消静音" : "静音";
    });
    $$(`[data-range="${kind}-volume"]`).forEach((b) => {
      b.value = el.muted ? 0 : Math.round(el.volume * 100);
      b.style.setProperty("--fill", `${b.value}%`);
    });
  };
