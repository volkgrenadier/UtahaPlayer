import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { Button } from './atelier/Controls'
import CloseIcon from '@mui/icons-material/Close'
import VideoPlayer from '../component/VideoPlayer/VideoPlayer'
import { useCommands, useUI } from './UIContext'
import { clamp, formatKey } from './schema'
import { captureCanvas, asBlob, imageCanvas, makeContactSheet, formatVideoTime } from './videoCapture'
import { saveImage, saveJSON } from './exports'
import CascadingMenu from './CascadingMenu'
import './VideoSurface.scss'
export default function VideoSurface() {
  const ui = useUI(),
    navigate = useNavigate(),
    host = useRef(null),
    videoRef = useRef(null),
    rootRef = useRef(null),
    sampler = useRef(null),
    alive = useRef(true),
    idleTimer = useRef(null)
  const { notify, captureCache } = ui
  const commands = useRef({}),
    dialogRef = useRef(null)
  const [root, setRoot] = useState(null),
    [menu, setMenu] = useState(null),
    [panel, setPanel] = useState(''),
    [idle, setIdle] = useState(false),
    [media, setMedia] = useState({ source: '', title: '视频', duration: 0, playing: false, rate: 1 }),
    [allCaptures, setCaptures] = useState(() => captureCache.current.slice()),
    [reference, setReference] = useState(''),
    [currentCapture, setCurrentCapture] = useState(''),
    [split, setSplit] = useState(50),
    [marks, setMarks] = useState([]),
    [markName, setMarkName] = useState(''),
    [a, setA] = useState(null),
    [b, setB] = useState(null),
    [loop, setLoop] = useState(false),
    [range, setRange] = useState({ start: 0, end: 10, count: 6 }),
    [sampling, setSampling] = useState(false),
    [sampleProgress, setSampleProgress] = useState(''),
    [sheet, setSheet] = useState(null)
  const loopState = useRef({ a, b, loop })
  loopState.current = { a, b, loop }
  const wake = useCallback(() => {
    setIdle(false)
    window.clearTimeout(idleTimer.current)
    if (videoRef.current && !videoRef.current.paused)
      idleTimer.current = window.setTimeout(() => setIdle(true), 2400)
  }, [])
  const closeMenu = useCallback(() => {
    setMenu(null)
    rootRef.current?.focus({ preventScroll: true })
  }, [])
  const openMenu = useCallback(
    (x, y, keyboard = false) => {
      const r = rootRef.current?.getBoundingClientRect()
      if (!r) return
      setMenu({ x: x - r.left, y: y - r.top, path: [], keyboard })
      wake()
    },
    [wake]
  )
  useEffect(() => {
    alive.current = true
    // Bounded adapter around utaha's existing native video element. It does not
    // create a second playback engine or alter the existing playlist/IPC.
    const player = host.current.querySelector('.VideoPlayer_container'),
      video = player?.querySelector('video')
    if (!video) return undefined
    videoRef.current = video
    rootRef.current = player
    setRoot(player)
    const loaded = () => {
      const source = video.currentSrc || video.src,
        title = player.querySelector('.VideoPlayer_info_title_container')?.textContent || '视频'
      setMedia({
        source,
        title,
        duration: video.duration || 0,
        playing: !video.paused,
        rate: video.playbackRate
      })
      setA(null)
      setB(null)
      setLoop(false)
      setRange({ start: 0, end: Math.min(10, video.duration || 10), count: 6 })
      setSheet(null)
      sampler.current?.abort()

      setMarks([])
      Promise.resolve(window.desktopUI?.getVideoMarks?.(source) || [])
        .then((list) => {
          if (alive.current && (video.currentSrc || video.src) === source) setMarks(list)
        })
        .catch(() => notify('无法读取时间标记'))
    }
    const update = () => {
      setMedia((old) => ({
        ...old,
        playing: !video.paused,
        rate: video.playbackRate,
        duration: video.duration || 0
      }))
      wake()
    }
    const timing = () => {
      const l = loopState.current
      if (l.loop && l.a !== null && l.b > l.a && video.currentTime >= l.b) {
        video.currentTime = l.a
      }
    }
    const context = (e) => {
      if (e.target.closest('input,textarea,select')) return
      e.preventDefault()
      openMenu(e.clientX, e.clientY)
    }
    const outside = (e) => {
      if (!e.target.closest?.('[data-video-tools]')) setMenu(null)
    }
    video.addEventListener('loadedmetadata', loaded)
    ;['play', 'pause', 'ratechange'].forEach((event) => video.addEventListener(event, update))
    video.addEventListener('timeupdate', timing)
    player.addEventListener('contextmenu', context)
    document.addEventListener('pointerdown', outside)
    if (video.readyState >= 1) loaded()
    return () => {
      alive.current = false
      window.clearTimeout(idleTimer.current)
      sampler.current?.abort()
      video.removeEventListener('loadedmetadata', loaded)
      ;['play', 'pause', 'ratechange'].forEach((event) => video.removeEventListener(event, update))
      video.removeEventListener('timeupdate', timing)
      player.removeEventListener('contextmenu', context)
      document.removeEventListener('pointerdown', outside)
      videoRef.current = null
    }
  }, [openMenu, notify, wake])
  const captures = allCaptures.filter((c) => c.source === media.source)
  const video = () => {
    const v = videoRef.current
    if (!v?.src || !Number.isFinite(v.duration) || v.duration <= 0) throw new Error('请先打开可播放的视频')
    return v
  }
  const act = (fn) => {
    try {
      Promise.resolve(fn()).catch((error) => notify(error.message))
    } catch (error) {
      notify(error.message)
    }
  }
  const seek = (seconds) => {
    const v = video()
    v.currentTime = clamp(v.currentTime + seconds, 0, v.duration)
  }
  const toggle = () => {
    const v = video()
    if (v.paused) return v.play()
    v.pause()
  }
  const step = (direction) => {
    const v = video()
    v.pause()
    seek(direction / (Number(v.dataset.fps) || ui.preferences.stepFps))
  }
  const fullscreen = () =>
    document.fullscreenElement ? document.exitFullscreen() : rootRef.current.requestFullscreen()
  const saveCurrent = async () => {
    const v = video(),
      canvas = captureCanvas(v),
      name =
        ui.preferences.filenameMode === 'time'
          ? formatVideoTime(v.currentTime)
          : `${media.title}-${formatVideoTime(v.currentTime)}`
    const r = await saveImage(canvas, ui.preferences.screenshotFormat, name)
    if (!r.canceled) notify('画面已保存')
  }
  const capture = async (open = true) => {
    const v = video(),
      source = v.currentSrc || v.src,
      time = v.currentTime,
      autoplay = !v.paused,
      canvas = captureCanvas(v),
      blob = await asBlob(canvas)
    const cap = {
      id: `${Date.now()}-${Math.random()}`,
      source,
      time,
      autoplay,
      title: media.title,
      url: URL.createObjectURL(blob),
      blob
    }
    if (!alive.current) {
      URL.revokeObjectURL(cap.url)
      return null
    }
    const cache = captureCache.current
    cache.push(cap)
    while (cache.length > 8 || cache.reduce((sum, c) => sum + c.blob.size, 0) > 64 * 1024 * 1024) {
      URL.revokeObjectURL(cache.shift().url)
    }
    setCaptures(cache.slice())
    setCurrentCapture(cap.id)
    if (open) setPanel('captures')
    return cap
  }
  const saveCapture = async (cap) => {
    const canvas = await imageCanvas(cap.url)
    const r = await saveImage(
      canvas,
      ui.preferences.screenshotFormat,
      `${cap.title}-${formatVideoTime(cap.time)}`
    )
    if (!r.canceled) notify('画面已保存')
  }
  const editCapture = async (cap) => {
    const item = cap || (await capture(false))
    if (!item) return
    if (!window.desktopUI?.createCapture) throw new Error('需要桌面截图接口')
    const source = item.source
    let mediaPath = source
    try {
      const u = new URL(source)
      if (u.protocol === 'file:') {
        mediaPath = decodeURIComponent(u.pathname)
        if (/^\/[A-Za-z]:/.test(mediaPath)) mediaPath = mediaPath.slice(1)
        if (u.hostname) mediaPath = `//${u.hostname}${mediaPath}`
      }
    } catch (_) {}
    const image = await window.desktopUI.createCapture(await item.blob.arrayBuffer())
    ui.setCapture({
      ...image,
      title: `${item.title} · ${formatVideoTime(item.time)}`,
      returnTo: { mediaPath, positionMs: Math.round(item.time * 1000), autoplay: item.autoplay }
    })
    navigate('/photo-capture')
  }
  const persistMarks = async (list) => {
    if (!window.desktopUI?.saveVideoMarks) throw new Error('需要桌面标记存储')
    const source = video().currentSrc || video().src
    const result = await window.desktopUI.saveVideoMarks(source, list)
    if (alive.current && (videoRef.current?.currentSrc || videoRef.current?.src) === source) setMarks(result)
  }
  const markIn = () => {
    const time = video().currentTime
    setA(time)
    if (b !== null && b <= time) {
      setB(null)
      setLoop(false)
    }
  }
  const markOut = () => {
    const time = video().currentTime
    if (a === null || time <= a) throw new Error('B 点必须晚于 A 点')
    setB(time)
  }
  const toggleLoop = () => {
    if (a === null || b === null || b <= a) throw new Error('请先设置有效的 A、B 点')
    if (!loop) video().currentTime = a
    setLoop((v) => !v)
  }
  useCommands('video', (id) =>
    act(() => {
      if (id === 'play' || id === 'playK') return toggle()
      if (['previous', 'next'].includes(id)) return commands.current[id]()
      if (['back', 'backJ'].includes(id)) return seek(-ui.preferences.seekSeconds)
      if (['forward', 'forwardL'].includes(id)) return seek(ui.preferences.seekSeconds)
      if (['volumeUp', 'volumeDown', 'mute'].includes(id)) return commands.current[id]()
      if (id === 'fullscreen') return fullscreen()
      if (id === 'frameBack') return step(-1)
      if (id === 'frameNext') return step(1)
      if (id === 'snapshot') return saveCurrent()
      if (id === 'markIn') return markIn()
      if (id === 'markOut') return markOut()
      if (id === 'loop') return toggleLoop()
      if (id === 'bookmark') {
        video()
        setPanel('marks')
      }
    })
  )
  const item = (id, label, fn, hint) => ({ id, label, run: () => act(fn), hint, disabled: !media.source })
  const items = [
    item('play', media.playing ? '暂停' : '播放', toggle, formatKey(ui.preferences.shortcuts.play)),
    {
      id: 'playback',
      label: '播放',
      children: [
        ...[
          [0.25, '0.25×'],
          [0.5, '0.5×'],
          [0.75, '0.75×'],
          [1, '1×'],
          [1.25, '1.25×'],
          [1.5, '1.5×'],
          [2, '2×']
        ].map(([rate, label]) =>
          item(`rate-${rate}`, `${media.rate === rate ? '✓ ' : ''}${label}`, () => {
            video().playbackRate = rate
          })
        ),
        item('back', '快退', () => seek(-ui.preferences.seekSeconds)),
        item('forward', '快进', () => seek(ui.preferences.seekSeconds))
      ]
    },
    {
      id: 'picture',
      label: '画面',
      children: [
        item('prev-frame', '向后时间步进', () => step(-1), formatKey(ui.preferences.shortcuts.frameBack)),
        item('next-frame', '向前时间步进', () => step(1), formatKey(ui.preferences.shortcuts.frameNext)),
        {
          id: 'capture',
          label: '截取画面',
          children: [
            item('save', '保存当前画面', saveCurrent),
            item('inspect', '截取并查看', () => capture()),
            item('edit', '在图片编辑器中打开', () => editCapture())
          ]
        },
        item('captured', '已截取的画面', () => setPanel('captures')),
        item('compare', '画面对照', () => {
          video().pause()
          setPanel('compare')
        }),
        item('sheet', '画面拼图', () => setPanel('sheet'))
      ]
    },
    {
      id: 'loop-marks',
      label: '循环与标记',
      children: [
        item('in', '设为 A 点', markIn),
        item('out', '设为 B 点', markOut),
        item('loop', loop ? '关闭 A–B 循环' : '开启 A–B 循环', toggleLoop),
        item('clear', '清除循环', () => {
          setA(null)
          setB(null)
          setLoop(false)
        }),
        item('marks', '时间标记', () => setPanel('marks'))
      ]
    },
    { id: 'playlist', label: '播放列表', run: () => commands.current.queue() },
    item('fullscreen', '切换全屏', fullscreen)
  ]
  const startSampling = async () => {
    if (sampling) return
    setSampling(true)
    setSheet(null)
    setSampleProgress('正在读取视频…')
    const abort = new AbortController()
    sampler.current = abort
    const source = media.source
    try {
      const result = await makeContactSheet(source, {
        ...range,
        signal: abort.signal,
        onProgress: (done, total) => {
          if (alive.current) setSampleProgress(`${done} / ${total}`)
        }
      })
      if (
        alive.current &&
        !abort.signal.aborted &&
        source === (videoRef.current?.currentSrc || videoRef.current?.src)
      )
        setSheet(result)
    } catch (error) {
      if (error.name !== 'AbortError') notify(error.message)
    } finally {
      if (alive.current) {
        setSampling(false)
        setSampleProgress('')
      }
    }
  }
  const panelOpen = Boolean(panel)
  useLayoutEffect(() => {
    const dlg = dialogRef.current
    if (!panelOpen || !dlg) return
    dlg.showModal()
    return () => dlg.close()
  }, [panelOpen, root])
  const closePanel = () => {
    sampler.current?.abort()
    setPanel('')
    rootRef.current?.focus({ preventScroll: true })
  }
  const cap = captures.find((c) => c.id === currentCapture) || captures[captures.length - 1],
    ref = captures.find((c) => c.id === reference) || captures[0]
  const rect = root?.getBoundingClientRect()
  const overlay =
    root &&
    createPortal(
      <div className="Video_toolsLayer" data-video-tools="true">
        {menu && (
          <CascadingMenu
            menu={menu}
            setMenu={setMenu}
            items={items}
            width={rect?.width || 800}
            height={rect?.height || 500}
            onClose={closeMenu}
          />
        )}
        {panel && (
          <dialog
            ref={dialogRef}
            className="wide review-dialog"
            aria-modal="true"
            onCancel={(e) => {
              e.preventDefault()
              closePanel()
            }}
            aria-label={
              {
                tools: '审片面板',
                captures: '已截取画面',
                compare: '画面对照',
                sheet: '画面拼图',
                marks: '时间标记'
              }[panel]
            }
            data-video-tools="true"
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.preventDefault()
                e.stopPropagation()
                closePanel()
              }
            }}
          >
            <header className="dialog-head">
              <h2>
                {
                  {
                    tools: '审片面板',
                    captures: '已截取画面',
                    compare: '画面对照',
                    sheet: '画面拼图',
                    marks: '时间标记'
                  }[panel]
                }
              </h2>
              <button type="button" className="Ui_iconButton" aria-label="关闭辅助工具" onClick={closePanel}>
                <CloseIcon />
              </button>
            </header>
            <div className="dialog-body Video_utilityBody">
              <div className="seg review-tabs">
                {Object.entries({
                  tools: '逐帧与区间',
                  marks: '时间标记',
                  captures: '已截取画面',
                  compare: '画面对照',
                  sheet: '画面拼图'
                }).map(([id, name]) => (
                  <Button kind="chip" key={id} aria-pressed={panel === id} onClick={() => setPanel(id)}>
                    {name}
                  </Button>
                ))}
              </div>
              {panel === 'tools' && (
                <>
                  <div className="setting-row">
                    <div>
                      <strong>播放速率</strong>
                    </div>
                    <select
                      aria-label="审片播放速率"
                      value={media.rate}
                      onChange={(e) =>
                        act(() => {
                          video().playbackRate = Number(e.target.value)
                        })
                      }
                    >
                      {[0.25, 0.5, 0.75, 1, 1.25, 1.5, 2].map((rate) => (
                        <option key={rate} value={rate}>
                          {rate}×
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="setting-row">
                    <div>
                      <strong>逐帧检视</strong>
                    </div>
                    <div className="actions">
                      <Button onClick={() => act(() => step(-1))}>上一帧</Button>
                      <Button onClick={() => act(() => step(1))}>下一帧</Button>
                    </div>
                  </div>
                  <p className="soft-note">
                    {Number(videoRef.current?.dataset.fps)
                      ? `素材帧率 ${Number(videoRef.current.dataset.fps).toFixed(2)} fps`
                      : `未知帧率，按 ${ui.preferences.stepFps} fps 步进`}
                  </p>
                  <div className="actions">
                    <Button onClick={() => act(markIn)}>设为 A 点</Button>
                    <Button onClick={() => act(markOut)}>设为 B 点</Button>
                    <Button onClick={() => act(toggleLoop)} aria-pressed={loop}>
                      区间循环
                    </Button>
                    <Button
                      onClick={() => {
                        setA(null)
                        setB(null)
                        setLoop(false)
                      }}
                    >
                      清除区间
                    </Button>
                  </div>
                  <p>
                    {a === null ? 'A —' : `A ${formatVideoTime(a)}`}　
                    {b === null ? 'B —' : `B ${formatVideoTime(b)}`}
                  </p>
                  <div className="setting-row">
                    <strong>画面截取</strong>
                    <Button kind="btn primary" icon="camera" onClick={() => act(() => capture())}>
                      截取当前帧
                    </Button>
                  </div>
                </>
              )}
              {(panel === 'captures' || panel === 'compare') && (
                <>
                  <div className="Video_captureList">
                    {captures.map((c) => (
                      <button
                        type="button"
                        key={c.id}
                        aria-pressed={cap?.id === c.id}
                        onClick={() => setCurrentCapture(c.id)}
                      >
                        <img src={c.url} alt={c.title} />
                        <small>{formatVideoTime(c.time)}</small>
                      </button>
                    ))}
                  </div>
                  {!cap ? (
                    <p className="Ui_muted">尚未截取画面。</p>
                  ) : (
                    <>
                      {panel === 'compare' && ref ? (
                        <div className="Video_compare">
                          <img src={cap.url} alt="当前对照画面" />
                          <img
                            className="Video_reference"
                            src={ref.url}
                            alt="参考画面"
                            style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }}
                          />
                          <div className="Video_splitLine" style={{ left: `${split}%` }} />
                        </div>
                      ) : (
                        <img className="Video_capturePreview" src={cap.url} alt="所选截取画面" />
                      )}
                      {panel === 'compare' && (
                        <label className="Video_splitControl">
                          参考画面
                          <input
                            type="range"
                            min="0"
                            max="100"
                            value={split}
                            aria-label="画面对照分界"
                            onChange={(e) => setSplit(Number(e.target.value))}
                          />
                        </label>
                      )}
                      <div className="Video_utilityActions">
                        <button
                          type="button"
                          className="Ui_button"
                          onClick={() => act(() => saveCapture(cap))}
                        >
                          保存
                        </button>
                        <button
                          type="button"
                          className="Ui_button"
                          onClick={() => act(() => editCapture(cap))}
                        >
                          编辑图片
                        </button>
                        <button
                          type="button"
                          className="Ui_button"
                          onClick={() => {
                            setReference(cap.id)
                            setPanel('compare')
                          }}
                        >
                          设为参考
                        </button>
                      </div>
                    </>
                  )}
                  <button type="button" className="Ui_button" onClick={() => act(() => capture())}>
                    截取当前画面
                  </button>
                </>
              )}
              {panel === 'sheet' && (
                <>
                  <div className="Video_rangeFields">
                    <label>
                      起点（秒）
                      <input
                        type="number"
                        min="0"
                        max={media.duration}
                        step=".1"
                        value={range.start}
                        onChange={(e) => setRange({ ...range, start: Number(e.target.value) })}
                      />
                    </label>
                    <label>
                      终点（秒）
                      <input
                        type="number"
                        min="0"
                        max={media.duration}
                        step=".1"
                        value={range.end}
                        onChange={(e) => setRange({ ...range, end: Number(e.target.value) })}
                      />
                    </label>
                    <label>
                      张数
                      <select
                        value={range.count}
                        onChange={(e) => setRange({ ...range, count: Number(e.target.value) })}
                      >
                        {[3, 6, 9, 12].map((n) => (
                          <option key={n}>{n}</option>
                        ))}
                      </select>
                    </label>
                  </div>
                  <p className="Ui_muted">独立采样，不移动正在观看的视频。时间戳不是原始帧号。</p>
                  <div className="Video_utilityActions">
                    <button
                      type="button"
                      className="Ui_button primary"
                      disabled={sampling}
                      onClick={startSampling}
                    >
                      生成拼图
                    </button>
                    {sampling && (
                      <button type="button" className="Ui_button" onClick={() => sampler.current?.abort()}>
                        取消
                      </button>
                    )}
                    {sheet && (
                      <button
                        type="button"
                        className="Ui_button"
                        onClick={() => act(() => saveImage(sheet, 'png', `${media.title}-画面拼图`))}
                      >
                        保存 PNG
                      </button>
                    )}
                    <span role="status">{sampleProgress}</span>
                  </div>
                  {sheet && (
                    <img
                      className="Video_sheetPreview"
                      src={sheet.toDataURL('image/png')}
                      alt="采样画面拼图"
                    />
                  )}
                </>
              )}
              {panel === 'marks' && (
                <>
                  <div className="Video_markInput">
                    <input
                      type="text"
                      aria-label="标记名称"
                      maxLength={160}
                      placeholder="标记名称"
                      value={markName}
                      onChange={(e) => setMarkName(e.target.value)}
                    />
                    <button
                      type="button"
                      className="Ui_button"
                      onClick={() =>
                        act(async () => {
                          await persistMarks(
                            [...marks, { time: video().currentTime, name: markName || '标记' }].sort(
                              (x, y) => x.time - y.time
                            )
                          )
                          setMarkName('')
                        })
                      }
                    >
                      标记当前位置
                    </button>
                  </div>
                  <div className="Video_marks">
                    {marks.map((m, index) => (
                      <div key={`${m.time}-${index}`}>
                        <button
                          type="button"
                          onClick={() =>
                            act(() => {
                              video().currentTime = m.time
                            })
                          }
                        >
                          <small>{formatVideoTime(m.time)}</small>
                          <span>{m.name}</span>
                        </button>
                        <button
                          type="button"
                          aria-label={`删除标记 ${m.name}`}
                          onClick={() => act(() => persistMarks(marks.filter((_, i) => i !== index)))}
                        >
                          ×
                        </button>
                      </div>
                    ))}
                  </div>
                  {!!marks.length && (
                    <button
                      type="button"
                      className="Ui_button"
                      onClick={() => act(() => saveJSON('marks', marks, `${media.title}-标记`))}
                    >
                      导出标记 JSON
                    </button>
                  )}
                </>
              )}
            </div>
          </dialog>
        )}
      </div>,
      root
    )
  return (
    <div
      className={`VideoSurface${idle && !menu && !panel ? ' is-idle' : ''}`}
      ref={host}
      onPointerMove={wake}
      onFocusCapture={wake}
      onKeyDownCapture={(e) => {
        if (e.target.closest('[data-video-tools],input,textarea,select')) return
        if ((e.shiftKey && e.key === 'F10') || e.key === 'ContextMenu') {
          e.preventDefault()
          const r = rootRef.current.getBoundingClientRect()
          openMenu(r.left + 30, r.top + 50, true)
        }
        // The shared configurable dispatcher has already handled shortcuts during
        // document capture; don't also run the legacy hard-coded video map.
        e.stopPropagation()
      }}
    >
      <VideoPlayer
        commands={commands}
        review={{
          run: act,
          step,
          toggleLoop,
          fullscreen,
          capture,
          open: () => setPanel('tools'),
          a,
          b,
          loop,
          marks
        }}
      />
      {overlay}
    </div>
  )
}
