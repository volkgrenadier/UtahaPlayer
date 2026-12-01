import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useMusicPlayer } from '../../context/MusicPlayerContext'
import { useUI } from '../../ui/UIContext'
import LayoutPlayer from '../../ui/LayoutPlayer'
import VinylPlayer from './VinylPlayer'
import ImmersiveLyricsView from './ImmersiveLyricsView'
import FocusTrack from './FocusTrack'
import ScrollTitle from './ScrollTitle'
import { useRoomQueueBounds } from '../../ui/atelier/useRoomQueueBounds'
import { activeLyricIndex } from '../../utils/parseLyrics'
import Icon from '../../ui/atelier/Icon'
import { Art, Button, Empty, Favorite, KeyButton, Range } from '../../ui/atelier/Controls'
import { artwork, mediaKey, mediaTime, mediaTitle, durationOf } from '../../ui/atelier/media'
import { findRequestedMedia } from '../../utils/mediaSelection'

const modes = [
  ['sequential play', '顺序播放', 'repeat'],
  ['single loop', '单曲循环', 'repeat'],
  ['shuffle', '随机播放', 'shuffle']
]
const effects = [
  ['VinylPlayer', '唱盘', 'disc'],
  ['Split', '并置夜读', 'split'],
  ['ImmersiveLyrics', '手稿', 'lyrics']
]
function Transport({ p }) {
  const i = Math.max(
      0,
      modes.findIndex(([k]) => k === p.currentMode)
    ),
    mode = modes[i],
    disabled = !p.currentMusic
  return (
    <div className="transport">
      <div className="transport-slider">
        <time>{mediaTime(p.currentTime)}</time>
        <Range
          label="音乐播放进度"
          max={p.totalTime}
          step={0.01}
          value={p.currentTime}
          onValue={p.seekToTime}
          disabled={!p.totalTime}
        />
        <time>{mediaTime(p.totalTime)}</time>
      </div>
      <div className="transport-line">
        <div className="transport-left">
          <KeyButton
            icon={mode[2]}
            label={mode[1]}
            onPointerUp={(e) => {
              if (e.pointerType !== 'touch') e.currentTarget.blur()
            }}
            onClick={() => p.setPlaybackMode(modes[(i + 1) % modes.length][0])}
          />
        </div>
        <div className="transport-main">
          <KeyButton icon="prev" label="上一曲" disabled={disabled} onClick={p.playPrevious} />
          <KeyButton
            kind="play-circle icon-btn"
            icon={p.isPlaying ? 'pause' : 'play'}
            label={p.isPlaying ? '暂停' : '播放'}
            disabled={disabled}
            onClick={p.togglePlay}
          />
          <KeyButton icon="next" label="下一曲" disabled={disabled} onClick={p.playNext} />
        </div>
        <div className="transport-right">
          <KeyButton
            icon={p.isMuted ? 'mute' : 'vol'}
            label={p.isMuted ? '取消静音' : '静音'}
            onClick={p.toggleMute}
          />
          <Range
            label="音乐音量"
            value={p.isMuted ? 0 : p.volumeLevel}
            onValue={(v) => p.applyVolume(v)}
            onCommit={(v) => p.applyVolume(v, { persist: true })}
          />
        </div>
      </div>
    </div>
  )
}
export default function MusicPlayer() {
  const p = useMusicPlayer(),
    ui = useUI(),
    loc = useLocation(),
    focus = loc.pathname === '/music/focus'
  const { musicList, selectMusic } = p
  const song = p.currentMusic,
    title = song ? mediaTitle(song) : '尚未载入唱片',
    artist = [song?.artist, song?.album].filter(Boolean).join(' · ')
  const [effect, setEffect] = useState('VinylPlayer'),
    [saved, setSaved] = useState(true),
    [queueChoice, setQueue] = useState(null),
    [wide, setWide] = useState(() => window.innerWidth >= 960),
    [query, setQuery] = useState(''),
    [manage, setManage] = useState(false)
  const queue = queueChoice ?? wide
  useEffect(() => {
    const media = window.matchMedia?.('(max-width: 959px)')
    const resize = (e) => setWide(!e.matches)
    media?.addEventListener?.('change', resize)
    return () => media?.removeEventListener?.('change', resize)
  }, [])
  const touched = useRef(false),
    manuscriptPosition = useRef(null),
    handled = useRef(''),
    stage = useRef(null)
  const layout = ui.preferences.layouts.find((l) => l.id === ui.preferences.activeLayout),
    custom = focus && layout && saved
  useEffect(() => {
    let live = true
    Promise.resolve(window.electronFeatures?.getUserConfig?.('music'))
      .then((c) => {
        if (live && !touched.current && effects.some(([e]) => e === c?.playerEffect))
          setEffect(c.playerEffect)
      })
      .catch(() => {})
    return () => {
      live = false
    }
  }, [])
  useEffect(() => {
    if (!loc.state?.mediaId && !loc.state?.mediaPath) return
    const requested = findRequestedMedia(musicList, loc.state)
    if (requested && handled.current !== loc.key) {
      handled.current = loc.key
      selectMusic(requested, {
        autoplay: !!(loc.state.autoplay || loc.state.resume),
        positionMs: loc.state.positionMs
      })
    }
  }, [loc.key, loc.state, musicList, selectMusic])
  const { selectLyricsFile } = p
  const { notify, setDialog } = ui
  const attach = useCallback(async () => {
    if (!song) {
      setDialog({ kind: 'import', type: 'music' })
      return
    }
    try {
      await selectLyricsFile()
    } catch (e) {
      notify(e.message)
    }
  }, [song, selectLyricsFile, notify, setDialog])
  const change = (v) => {
    touched.current = true
    setEffect(v)
    setSaved(false)
    window.electronFeatures?.setMusicPlayerEffect?.(v)?.catch?.((e) => ui.notify(e.message))
  }
  const split = !focus && effect === 'Split',
    words = effect === 'ImmersiveLyrics' || (focus && effect === 'Split')
  const seg = (
    <div className="seg" role="group" aria-label={focus ? '沉浸视图切换' : '唱房视图切换'}>
      {effects
        .filter(([v]) => !focus || v !== 'Split')
        .map(([v, n, i]) => (
          <Button
            key={v}
            kind=""
            icon={i}
            aria-pressed={!custom && (v === effect || (focus && words && v === 'ImmersiveLyrics'))}
            onClick={() => change(v)}
          >
            {focus ? (v === 'VinylPlayer' ? '黑胶唱盘' : '歌词手稿') : n}
          </Button>
        ))}
      {focus && layout && (
        <Button kind="" icon="layers" aria-pressed={!!custom} onClick={() => setSaved(true)}>
          自定画布
        </Button>
      )}
    </div>
  )
  // Update only the arm's angle. The disc and the stationary lighting retain their DOM identity.
  useLayoutEffect(() => {
    stage.current?.style.setProperty('--needle-angle', `${-8 + (24 * (p.progress || 0)) / 100}deg`)
  }, [p.progress, focus, words, split, custom])
  useRoomQueueBounds(stage, !focus)
  const deck = (
    <VinylPlayer
      standalone={focus}
      coverImage={song ? artwork(song) : null}
      title={title}
      isPlaying={p.isPlaying}
      onTogglePlay={() => (song ? p.togglePlay() : ui.setDialog({ kind: 'import', type: 'music' }))}
    />
  )
  const cueIndex = activeLyricIndex(p.lyrics, p.currentTime)
  const manuscript = (
    <ImmersiveLyricsView
      lyrics={p.lyrics}
      plainLyrics={p.plainLyrics}
      loading={p.lyricsLoading}
      hasTrack={Boolean(song)}
      trackKey={mediaKey(song)}
      position={manuscriptPosition}
      current={cueIndex}
      onSeek={p.seekToTime}
      onAttach={attach}
    />
  )
  const sheet = <div className="lyric-sheet">{manuscript}</div>
  const arrangement = (
    <div className="room-arrangement">
      <div className="room-jacket" aria-hidden="true">
        <Art item={song} />
      </div>
      {deck}
    </div>
  )
  const cues = (p.lyrics || []).slice(Math.max(0, cueIndex), Math.max(0, cueIndex) + 2)
  if (focus)
    return (
      <section ref={stage} className={'focus-page ' + (custom ? 'custom-focus' : 'listening-focus')}>
        <header className="focus-switchbar">
          <Link to="/music" className="btn focus-exit" aria-label="退出沉浸">
            <Icon name="back" />
            <span className="focus-exit-text">退出沉浸</span>
          </Link>
          {custom && <span className="custom-name">{layout.name}</span>}
          {custom ? (
            <div className="focus-switches">
              {seg}
              <select
                aria-label="自定义画布比例"
                value={ui.preferences.layoutFit}
                onChange={(e) => ui.patch({ layoutFit: e.target.value }).catch(() => {})}
              >
                <option value="adaptive">铺满视口</option>
                <option value="contain">锁定比例</option>
              </select>
              <Link className="text-link" to="/music/style">
                <Icon name="sliders" />
                编辑样式
              </Link>
            </div>
          ) : (
            seg
          )}
        </header>
        {custom ? (
          <>
            <div className={'applied-layout ' + ui.preferences.layoutFit}>
              <LayoutPlayer layout={layout} fit={ui.preferences.layoutFit} />
            </div>
            {!layout.nodes.some((n) => !n.hidden && n.type === 'controls') && (
              <footer className="custom-fallback console-footer">
                <Transport p={p} />
              </footer>
            )}
          </>
        ) : (
          <div className="focus-face">
            <div className={'focus-spread ' + (words ? 'reading' : 'listening')}>
              {words ? manuscript : deck}
              <aside className="focus-sleeve">
                <div className="focus-inlay">
                  <div className="focus-art">
                    <Art item={song} className="focus-cover" alt={title + ' 封套'} />
                  </div>
                  <FocusTrack song={song} title={title} artist={artist} error={p.musicError} />
                </div>
                <div className="focus-controls">
                  <Transport p={p} />
                </div>
              </aside>
            </div>
          </div>
        )}
      </section>
    )
  return (
    <div ref={stage} className="player-columns music-columns" data-queue={queue ? 'open' : 'closed'}>
      <section className="player-main">
        <header className="room-toolbar">
          {seg}
          <div className="actions">
            <Link className="text-link" to="/music/style">
              <Icon name="sliders" />
              样式工坊
            </Link>
            <Button
              kind="btn queue-trigger"
              icon="list"
              aria-expanded={queue}
              onClick={() => setQueue(!queue)}
            >
              播放目录
            </Button>
            <Link className="btn primary room-tool" to="/music/focus">
              <Icon name="focus" />
              沉浸播放
            </Link>
          </div>
        </header>
        <div className={'music-stage ' + (split ? 'with-split' : words ? 'with-lyrics' : '')}>
          {split ? (
            <>
              <div className="split-deck-pane">{arrangement}</div>
              <div className="split-lyric-pane">{sheet}</div>
            </>
          ) : words ? (
            sheet
          ) : (
            arrangement
          )}
        </div>
        <footer className="console-footer">
          <div className="now-line">
            <div className="console-title">
              <Art item={song} className="console-cover" />
              <div className="track-heading">
                <h1><ScrollTitle title={title} copyable={Boolean(song)} /></h1>
                <p>{p.musicError || artist}</p>
              </div>
            </div>
            <Favorite item={song} type="music" />
          </div>
          <Transport p={p} />
        </footer>
      </section>
      <aside className="queue" id="music-queue" hidden={!queue}>
        <div className="section-head">
          <h2>播放目录</h2>
          <small className="unit">共 {p.musicList.length} 首</small>
        </div>
        <label className="search-field">
          <Icon name="search" />
          <input
            type="search"
            aria-label="筛选播放目录"
            placeholder="筛选曲名或创作者…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <div className="queue-items">
          {p.musicList.map((m, i) => {
            if (![m.title, m.artist].join(' ').toLowerCase().includes(query.toLowerCase())) return null
            const active = mediaKey(m) === mediaKey(song)
            return (
              <div key={mediaKey(m)} className={'media-row room-row' + (active ? ' current' : '')}>
                <button
                  className="row-main"
                  aria-current={active || undefined}
                  aria-label={'播放 ' + mediaTitle(m)}
                  onClick={() => p.selectMusic(m)}
                >
                  <span className="row-index">{String(i + 1).padStart(2, '0')}</span>
                  <Art item={m} className="small-cover" />
                  <span className="row-text">
                    <strong>{mediaTitle(m)}</strong>
                    <small>{m.artist || '本地音乐'}</small>
                  </span>
                  <time className="unit">{durationOf(m) ? mediaTime(durationOf(m)) : '—'}</time>
                </button>
                {manage && (
                  <KeyButton
                    icon="x"
                    label={'从目录移除 ' + m.title}
                    onClick={() =>
                      window.electronFeatures.removeMusicFromLibrary(m.id).catch((e) => ui.notify(e.message))
                    }
                  />
                )}
              </div>
            )
          })}
          {!p.musicList.length && <Empty title="暂无本地音乐" />}
        </div>
        <div className="actions">
          <Button
            kind="text-link"
            icon="plus"
            onClick={() => ui.setDialog({ kind: 'import', type: 'music' })}
          >
            导入本地音频
          </Button>
          {p.musicList.length > 0 && (
            <Button kind="text-link queue-manage" aria-pressed={manage} onClick={() => setManage(!manage)}>
              {manage ? '完成' : '管理'}
            </Button>
          )}
        </div>
        {!words && !split && cues.length > 0 && (
          <section className="queue-lyrics">
            <header>
              <h3>同步手稿</h3>
              <Button kind="text-link" onClick={() => change('ImmersiveLyrics')}>
                全部歌词
              </Button>
            </header>
            {cues.map((c, i) => (
              <button
                key={`${c.time}-${i}`}
                className="queue-cue"
                aria-current={cueIndex >= 0 && i === 0}
                onClick={() => p.seekToTime(c.time)}
              >
                <time>{mediaTime(c.time)}</time>
                <span>{c.text}</span>
              </button>
            ))}
          </section>
        )}
      </aside>
    </div>
  )
}
