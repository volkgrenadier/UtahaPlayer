import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { MAXVOLUME } from '../../config/reactConfig'
import { useMusicPlayer } from '../../context/MusicPlayerContext'
import { useRoomQueue, useRoomQueueBounds } from '../../ui/atelier/useRoomQueueBounds'
import { useUI } from '../../ui/UIContext'
import { FramePicker, Art, Button, Empty, Favorite, KeyButton, Range } from '../../ui/atelier/Controls'
import { durationOf, mediaKey, mediaTime, mediaTitle, positionOf } from '../../ui/atelier/media'
import { findRequestedMedia } from '../../utils/mediaSelection'
import { toFileUrl } from '../../utils/mediaUrl'
import { formatVideoTime } from '../../ui/videoCapture'

const modes = [
  ['sequential', '顺序播放'],
  ['repeat', '列表循环'],
  ['repeat-one', '单片循环'],
  ['shuffle', '随机播放']
]
const speeds = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2]
const bounded = (value, max) => Math.max(0, Math.min(max, Number(value) || 0))

function CuePoints({ review, duration, seek }) {
  if (!duration) return null
  const { a, b, marks } = review
  const cues = new Map()
  for (const { time, name } of [...marks, { time: a, name: '循环起点 A' }, { time: b, name: '循环终点 B' }]) {
    if (typeof time !== 'number' || time < 0 || time > duration) continue
    cues.set(time, [...(cues.get(time) || []), name])
  }
  return (
    <span className="cue-points">
      {a !== null && b > a && (
        <span
          className="loop-span"
          style={{ left: `${(a / duration) * 100}%`, width: `${((b - a) / duration) * 100}%` }}
        />
      )}
      {Array.from(cues, ([at, names]) => (
        <button
          type="button"
          key={at}
          className="cue-button"
          style={{ '--cue-at': `${(at / duration) * 100}%` }}
          aria-label={`定位至 ${mediaTime(at)} · ${names.join('、')}`}
          title={names.join('、')}
          onClick={() => seek(at)}
        >
          <i />
        </button>
      ))}
    </span>
  )
}

export default function VideoPlayer({ review, commands }) {
  const api = window.electronFeatures,
    ui = useUI(),
    music = useMusicPlayer(),
    location = useLocation()
  const { notify } = ui
  const stage = useRef(null)
  const positions = useRef(new Map()),
    engaged = useRef(false),
    restoring = useRef(false)
  const el = useRef(null),
    current = useRef(null),
    pending = useRef(null),
    progress = useRef(null),
    lastWrite = useRef(0),
    handled = useRef(null)
  const [list, setList] = useState([]),
    [key, setKey] = useState(null),
    [playing, setPlaying] = useState(false),
    [pos, setPos] = useState(0),
    [duration, setDuration] = useState(0)
  const [queue, setQueue, queueChosen] = useRoomQueue(false),
    [manage, setManage] = useState(false),
    [fill, setFill] = useState(false),
    [speed, setSpeed] = useState(1)
  const [volume, setVolume] = useState(25),
    [mode, setMode] = useState('sequential'),
    [error, setError] = useState(''),
    [size, setSize] = useState('')
  useRoomQueueBounds(stage, queueChosen, queue)
  const lastVolume = useRef(25),
    changedVolume = useRef(false),
    ready = useRef(false)
  const item = list.find((v) => mediaKey(v) === key) || null
  const src = item ? toFileUrl(item.path) : undefined
  const flush = useCallback(() => {
    const point = progress.current
    if (!point) return
    positions.current.set(point.mediaId, point.positionMs / 1000)
    progress.current = null
    Promise.resolve(api.updatePlaybackProgress?.(point)).catch((e) => notify(e.message))
  }, [api, notify])
  const snapshot = useCallback(() => {
    const v = el.current,
      record = current.current
    if (!ready.current || !record || !v || !Number.isFinite(v.duration)) return
    setPos(v.currentTime)
    if (!engaged.current) return
    progress.current = {
      type: 'video',
      mediaId: mediaKey(record),
      positionMs: Math.round(v.currentTime * 1000),
      durationMs: Math.round(v.duration * 1000)
    }
  }, [])
  useEffect(() => {
    const save = () => {
      snapshot()
      flush()
    }
    window.addEventListener('pagehide', save)
    window.addEventListener('beforeunload', save)
    return () => {
      window.removeEventListener('pagehide', save)
      window.removeEventListener('beforeunload', save)
    }
  }, [snapshot, flush])
  const play = () =>
    el.current?.play()?.catch((e) => {
      if (e.name !== 'AbortError') setError(e.message)
    })
  const choose = useCallback(
    (next, autoplay = false, start) => {
      if (!next) return
      if (current.current && mediaKey(next) === mediaKey(current.current)) {
        if (ready.current) {
          if (Number.isFinite(start)) el.current.currentTime = bounded(start, el.current.duration)
          if (autoplay) play()
        } else pending.current = { autoplay, start: start ?? pending.current?.start }
        return
      }
      flush()
      ready.current = false
      engaged.current = false
      restoring.current = false
      current.current = next
      pending.current = { autoplay, start }
      setError('')
      setPos(0)
      setDuration(durationOf(next))
      setSize('')
      setPlaying(false)
      setKey(mediaKey(next))
    },
    [flush]
  )
  useEffect(() => {
    let live = true,
      version = 0
    const reload = async () => {
      const turn = ++version
      try {
        const rows = await api.getVideoList()
        if (live && turn === version) setList(Array.isArray(rows) ? rows : [])
      } catch (e) {
        if (live) setError(e.message)
      }
    }
    reload()
    const off = [
      api.onMessage?.('video-list-updated', reload),
      api.onMessage?.('library-updated', (event) => {
        if (!event?.type || event.type === 'video') reload()
      }),
      api.onMessage?.('video-transcode-progress', (v) =>
        notify(`视频转码 ${Math.round(v.percent || v.progress || 0)}%`)
      ),
      api.onMessage?.('video-transcode-error', (v) => notify(v.error || '视频转码失败'))
    ]
    Promise.resolve(api.getUserConfig?.('video'))
      .then((c) => {
        if (live && c) {
          if (!changedVolume.current) setVolume(bounded(c.volume ?? 25, 100))
          if (modes.some(([m]) => m === c.playMode)) setMode(c.playMode)
        }
      })
      .catch(() => {})
    return () => {
      live = false
      off.forEach((fn) => fn?.())
      flush()
    }
  }, [api, flush, notify])
  useLayoutEffect(() => {
    if (!list.length) {
      if (current.current) {
        flush()
        current.current = null
        ready.current = false
        setKey(null)
        setPos(0)
        setDuration(0)
        setPlaying(false)
      }
      return
    }
    if (handled.current !== location.key) {
      const requested = findRequestedMedia(list, location.state || {})
      if (requested) {
        handled.current = location.key
        const s = location.state
        choose(
          requested,
          !!(s.autoplay ?? s.resume),
          Number.isFinite(s.positionMs) ? s.positionMs / 1000 : s.resume ? positionOf(requested) : undefined
        )
        return
      }
    }
    if (!list.some((v) => mediaKey(v) === mediaKey(current.current))) choose(list[0])
  }, [list, location.key, location.state, choose, flush])
  useEffect(() => {
    if (el.current) el.current.volume = (volume * MAXVOLUME) / 10000
  }, [volume])
  const updateVolume = (v, persist = true) => {
    changedVolume.current = true
    const n = bounded(v, 100)
    setVolume(n)
    if (n > 0) lastVolume.current = n
    if (persist) Promise.resolve(api.setVideoVolume?.(n)).catch((e) => notify(e.message))
  }
  const next = (dir = 1, ended = false) => {
    if (!list.length) return
    const index = Math.max(
      0,
      list.findIndex((v) => mediaKey(v) === key)
    )
    if (ended && mode === 'sequential' && index === list.length - 1) return
    let target = (index + dir + list.length) % list.length
    if (ended && mode === 'repeat-one') target = index
    if (ended && mode === 'shuffle' && list.length > 1)
      target = (index + 1 + Math.floor(Math.random() * (list.length - 1))) % list.length
    snapshot()
    choose(list[target], true, 0)
  }
  const seek = (t) => {
    if (ready.current && Number.isFinite(el.current.duration)) {
      restoring.current = false
      engaged.current = true
      el.current.currentTime = bounded(t, el.current.duration)
      snapshot()
    }
  }
  const mute = () => updateVolume(volume ? 0 : lastVolume.current || 25)
  commands.current = {
    next: () => next(1),
    previous: () => next(-1),
    volumeUp: () => updateVolume(volume + 5),
    volumeDown: () => updateVolume(volume - 5),
    mute,
    queue: () => setQueue(!queue)
  }
  const onMetadata = (e) => {
    const v = e.currentTarget
    if (!item || !Number.isFinite(v.duration) || v.currentSrc !== v.src) return
    ready.current = true
    setError('')
    setDuration(v.duration)
    setSize(`${v.videoWidth} × ${v.videoHeight}`)
    v.playbackRate = speed
    const request = pending.current || {}
    pending.current = null
    const start =
      request.start ??
      (ui.preferences.rememberVideo ? (positions.current.get(mediaKey(item)) ?? positionOf(item)) : 0)
    const target = start >= v.duration - 0.15 ? 0 : bounded(start, v.duration)
    if (target > 0) {
      restoring.current = true
      v.currentTime = target
    }
    setPos(v.currentTime)
    if (request.autoplay) play()
  }
  const onTime = () => {
    if (!ready.current) return
    snapshot()
    if (playing && Date.now() - lastWrite.current > 5000) {
      lastWrite.current = Date.now()
      flush()
    }
  }
  const reportPlay = () => {
    engaged.current = true
    music.pause()
    setPlaying(true)
    api
      .recordMediaActivity?.({ type: 'video', mediaId: mediaKey(item), path: item?.path })
      ?.catch((e) => notify(e.message))
  }
  const dis = !item
  return (
    <div
      ref={stage}
      className="player-columns video-columns VideoPlayer_container"
      tabIndex={-1}
      data-queue={queue ? 'open' : 'closed'}
    >
      <section className="player-main">
        <div id="video-host" data-playing={playing} className={'video-host' + (fill ? ' fill-frame' : '')}>
          <video
            ref={el}
            src={src}
            data-fps={item?.sourceFps || ''}
            preload="metadata"
            playsInline
            onRateChange={(e) => {
              if (ready.current) {
                const v = e.currentTarget
                setSpeed(v.playbackRate)
                if (v.defaultPlaybackRate !== v.playbackRate) v.defaultPlaybackRate = v.playbackRate
              }
            }}
            onLoadedMetadata={onMetadata}
            onPlaying={reportPlay}
            onPause={() => {
              setPlaying(false)
              snapshot()
              flush()
            }}
            onSeeked={() => {
              if (restoring.current) {
                restoring.current = false
                return
              }
              engaged.current = true
              snapshot()
              if (el.current.paused) flush()
            }}
            onTimeUpdate={onTime}
            onEnded={() => {
              snapshot()
              flush()
              next(1, true)
            }}
            onClick={() => {
              if (item) {
                if (el.current.paused) play()
                else el.current.pause()
              }
            }}
            onError={() => {
              if (item) setError('视频无法解码或文件已移动')
            }}
          />
          {(!item || error) && (
            <div className="film-empty">
              <Empty
                title={error || '放映室尚无短片'}
                action={
                  <Button
                    kind="btn primary"
                    icon="plus"
                    onClick={() => ui.setDialog({ kind: 'import', type: 'video' })}
                  >
                    导入本地视频
                  </Button>
                }
              />
            </div>
          )}
          <div className="frame-actions">
            <FramePicker mode={fill ? 'cover' : 'contain'} onChange={(mode) => setFill(mode === 'cover')} />
            <KeyButton icon="focus" label="全屏放映" onClick={() => review.run(review.fullscreen)} />
          </div>
        </div>
        <footer className="console-footer">
          <div className="now-line">
            <div className="track-heading">
              <h1 className="VideoPlayer_info_title_container">{item ? mediaTitle(item) : '未选择视频'}</h1>
              <p>
                {item?.codec || '本地视频'}
                <span className="frame-spec">
                  {size}
                  {item?.sourceFps ? ` · ${item.sourceFps.toFixed(2)} fps` : ''}
                </span>
              </p>
            </div>
            <div className="actions video-tools">
              <div className="seg" role="group" aria-label="逐帧与区间工具">
                {[
                  [-1, '上一帧'],
                  [1, '下一帧']
                ].map(([d, label]) => (
                  <KeyButton key={d} label={label} icon={d < 0 ? 'framePrev' : 'frameNext'}
                    disabled={dis} onClick={() => review.run(() => review.step(d))} />
                ))}
                <KeyButton
                  icon="repeat"
                  label={review.loop ? '关闭区间循环' : '区间循环'}
                  disabled={dis}
                  aria-pressed={review.loop}
                  onClick={() =>
                    review.a === null || review.b === null ? review.open() : review.run(review.toggleLoop)
                  }
                />
                <Button kind="" icon="sliders" onClick={review.open}>审片面板</Button>
              </div>
              <Favorite item={item} type="video" />
              <KeyButton
                icon="list"
                kind="icon-btn queue-trigger"
                label="放映目录"
                aria-controls="video-queue"
                aria-expanded={queue}
                onClick={() => setQueue(!queue)}
              />
              <KeyButton
                icon="camera"
                label="截取当前帧"
                kind="btn frame-capture icon-btn"
                disabled={dis}
                onClick={() => review.run(() => review.capture())}
              />
            </div>
          </div>
          <div className="transport">
            <div className="transport-slider">
              <time data-pos="">{playing ? mediaTime(pos) : formatVideoTime(pos).replace(/^00:0?/, '')}</time>
              <span className="video-seek">
                <Range
                  label="视频播放进度"
                  max={duration}
                  value={pos}
                  step={0.01}
                  onValue={seek}
                  disabled={dis}
                />
                <CuePoints review={review} duration={duration} seek={seek} />
              </span>
              <time>{mediaTime(duration)}</time>
            </div>
            <div className="transport-line">
              <div className="transport-left">
                <select
                  className="rate-control"
                  aria-label="播放速度"
                  value={speed}
                  onChange={(e) => {
                    const v = Number(e.target.value)
                    setSpeed(v)
                    el.current.playbackRate = v
                  }}
                >
                  {speeds.map((v) => (
                    <option key={v} value={v}>
                      {v}×
                    </option>
                  ))}
                </select>
              </div>
              <div className="transport-main">
                <Button
                  kind="interval-control"
                  disabled={dis}
                  label="快退"
                  onClick={() => seek(pos - ui.preferences.seekSeconds)}
                >
                  −{ui.preferences.seekSeconds}s
                </Button>
                <KeyButton
                  kind="icon-btn play-circle"
                  icon={playing ? 'pause' : 'play'}
                  label={playing ? '暂停' : '播放'}
                  disabled={dis}
                  onClick={() => (playing ? el.current.pause() : play())}
                />
                <Button
                  kind="interval-control"
                  disabled={dis}
                  label="快进"
                  onClick={() => seek(pos + ui.preferences.seekSeconds)}
                >
                  +{ui.preferences.seekSeconds}s
                </Button>
              </div>
              <div className="transport-right">
                <KeyButton
                  label={volume ? '静音' : '取消静音'}
                  icon={volume ? 'vol' : 'mute'}
                  onClick={mute}
                />
                <Range
                  label="视频音量"
                  value={volume}
                  onValue={(v) => updateVolume(v, false)}
                  onCommit={updateVolume}
                />
              </div>
            </div>
          </div>
        </footer>
      </section>
      <aside className="queue" id="video-queue" hidden={!queue} aria-label="视频放映目录">
        <div className="section-head">
          <h2>放映目录</h2>
          <span className="unit">共 {list.length} 部</span>
        </div>
        <div className="queue-items">
          {list.map((v, i) => (
            <div key={mediaKey(v)} className={'media-row room-row' + (mediaKey(v) === key ? ' current' : '')}>
              <button
                type="button"
                className="row-main"
                onClick={() => {
                  snapshot()
                  choose(v, true)
                }}
                aria-label={'播放 ' + mediaTitle(v)}
              >
                <span className="row-index">{String(i + 1).padStart(2, '0')}</span>
                <Art item={v} type="video" className="small-cover" />
                <span className="row-text">
                  <strong>{mediaTitle(v)}</strong>
                  <small>{v.codec || '本地视频'}</small>
                </span>
                <time className="unit">{mediaTime(durationOf(v))}</time>
              </button>
              {manage && (
                <KeyButton
                  icon="x"
                  label={'从目录移除 ' + mediaTitle(v)}
                  onClick={() => api.removeVideoFromLibrary(v.id).catch((e) => notify(e.message))}
                />
              )}
            </div>
          ))}
        </div>
        <div className="actions">
          <Button
            kind="text-link"
            icon="plus"
            onClick={() => ui.setDialog({ kind: 'import', type: 'video' })}
          >
            导入本地视频
          </Button>
          {list.length > 0 && (
            <Button kind="text-link" onClick={() => setManage(!manage)}>
              {manage ? '完成' : '管理'}
            </Button>
          )}
        </div>
        {manage && (
          <select
            aria-label="视频播放模式"
            value={mode}
            onChange={(e) => {
              setMode(e.target.value)
              api.setVideoPlaybackMode(e.target.value)
            }}
          >
            {modes.map(([v, n]) => (
              <option value={v} key={v}>
                {n}
              </option>
            ))}
          </select>
        )}
      </aside>
    </div>
  )
}
