import React from 'react'
import PlayArrowIcon from '@mui/icons-material/PlayArrow'
import PauseIcon from '@mui/icons-material/Pause'
import SkipNextIcon from '@mui/icons-material/SkipNext'
import SkipPreviousIcon from '@mui/icons-material/SkipPrevious'
import VolumeUpIcon from '@mui/icons-material/VolumeUp'
import { Art } from './atelier/Controls'
import { useRecordRotor } from './atelier/recordMotion'
import { matchPreset } from './layouts'
import { useMusicPlayer } from '../context/MusicPlayerContext'
import { toFileUrl } from '../utils/mediaUrl'
import { activeLyricIndex } from '../utils/parseLyrics'
import VinylPlayer from '../component/MusicPlayer/VinylPlayer'
import ScrollTitle from '../component/MusicPlayer/ScrollTitle'
import './PlayerStudio.scss'
const time = (n) =>
  Number.isFinite(n) && n >= 0
    ? `${Math.floor(n / 60)}:${String(Math.floor(n % 60)).padStart(2, '0')}`
    : '0:00'
function Disc({ player: p }) {
  const rotor = useRecordRotor()
  return (
    <button
      className="studio-disc"
      disabled={!p.currentMusic}
      onClick={p.togglePlay}
      aria-label={p.isPlaying ? '暂停唱片播放' : '开始唱片播放'}
    >
      <span className="studio-label" ref={rotor}>
        <Art item={p.currentMusic} />
      </span>
    </button>
  )
}
function NodeContent({ node: n, player: p, editing }) {
  const cover = toFileUrl(p.currentMusic?.coverUrl || p.currentMusic?.thumbnailUrl || '')
  switch (n.type) {
    case 'deck':
      return (
        <VinylPlayer
          standalone
          isPlaying={p.isPlaying}
          coverImage={cover}
          onTogglePlay={p.currentMusic ? p.togglePlay : null}
        />
      )
    case 'cover':
      return <Art item={p.currentMusic} />
    case 'vinyl':
      return <Disc player={p} />
    case 'title':
      return <ScrollTitle title={p.currentMusic?.title || '未选择音乐'} copyable={Boolean(p.currentMusic) && !editing} disabled={editing} />
    case 'artist':
      return <span>{p.currentMusic?.artist || '—'}</span>
    case 'text':
      return <span>{n.text || '文字'}</span>
    case 'block':
      return <div className="Layout_block" style={{ background: n.background }} />
    case 'controls':
      return (
        <div className="Layout_transport">
          <button type="button" disabled={!p.currentMusic} aria-label="上一首" onClick={p.playPrevious}>
            <SkipPreviousIcon />
          </button>
          <button
            type="button"
            disabled={!p.currentMusic}
            aria-label={p.isPlaying ? '暂停' : '播放'}
            onClick={p.togglePlay}
          >
            {p.isPlaying ? <PauseIcon /> : <PlayArrowIcon />}
          </button>
          <button type="button" disabled={!p.currentMusic} aria-label="下一首" onClick={p.playNext}>
            <SkipNextIcon />
          </button>
        </div>
      )
    case 'progress':
      return editing ? (
        <div className="mock-line">
          <i />
        </div>
      ) : (
        <input
          type="range"
          min="0"
          max="100"
          step="0.1"
          value={Number.isFinite(p.progress) ? Math.min(100, Math.max(0, p.progress)) : 0}
          disabled={!p.currentMusic || !p.totalTime}
          style={{ '--fill': (Number(p.progress) || 0) + '%' }}
          aria-label="样式播放进度"
          onChange={(e) => p.seekToProgress(e.target.value)}
        />
      )
    case 'volume':
      return editing ? (
        <div className="mock-line">
          <i />
        </div>
      ) : (
        <div className="Layout_volume">
          <VolumeUpIcon />
          <input
            type="range"
            min="0"
            max="100"
            value={p.volumeLevel}
            style={{ '--fill': p.volumeLevel + '%' }}
            aria-label="样式音量"
            onChange={(e) => p.applyVolume(e.target.value)}
            onPointerUp={(e) => p.applyVolume(e.currentTarget.value, { persist: true })}
            onKeyUp={(e) => p.applyVolume(e.currentTarget.value, { persist: true })}
          />
        </div>
      )
    case 'time':
      return (
        <span className="Layout_time">
          {time(p.currentTime)} / {time(p.totalTime)}
        </span>
      )
    case 'lyrics': {
      const lines = p.lyrics || []
      const index = activeLyricIndex(lines, p.currentTime)
      return (
        <div className="Layout_lyrics">
          {lines.length ? (
            lines.slice(Math.max(0, index - 2), index + 3).map((line, i) => (
              <button
                type="button"
                className={line === lines[index] ? 'active' : ''}
                key={`${line.time}-${i}`}
                onClick={() => p.seekToTime(line.time)}
              >
                {line.text}
              </button>
            ))
          ) : p.plainLyrics?.length ? (
            <div className="layout-plain-lyrics" tabIndex={0}>{p.plainLyrics.map((line, i) => <p key={i}>{line}</p>)}</div>
          ) : (
            <span>暂无歌词</span>
          )}
        </div>
      )
    }
    default:
      return null
  }
}
export default function LayoutPlayer({
  layout,
  fit = 'adaptive',
  editing = false,
  boardRef,
  children,
  grid = false
}) {
  const player = useMusicPlayer(),
    stock = matchPreset(layout)
  const portrait = stock
    ? { 'builtin-deck': 'record', 'builtin-lyrics': 'lyrics', 'builtin-minimal': 'cover' }[stock.id]
    : undefined
  return (
    <div
      ref={boardRef}
      className={'layout-canvas' + (editing ? ' editing' : '') + (grid && editing ? ' grid-on' : '')}
      data-portrait={!editing && fit === 'adaptive' ? portrait : undefined}
      style={{
        '--canvas-bg': layout.background,
        '--layout-ratio': layout.ratio === '4:3' ? 4 / 3 : 16 / 9,
        aspectRatio: 'var(--layout-ratio)'
      }}
    >
      {layout.nodes
        .filter((n) => !n.hidden)
        .map((n) => (
          <div
            inert={editing}
            key={n.id}
            className={'layout-node node-' + (n.type === 'vinyl' ? 'disc' : n.type)}
            style={{
              '--node-x': `${n.x}%`,
              '--node-y': `${n.y}%`,
              '--node-w': `${n.w}%`,
              '--node-h': `${n.h}%`,
              '--scale': n.fontSize / ({ title: 42, artist: 18 }[n.type] || 28),
              color: n.color,
              opacity: n.opacity,
              ...(n.type === 'block' ? { background: n.background } : {})
            }}
          >
            <NodeContent node={n} player={player} editing={editing} />
          </div>
        ))}
      {children}
    </div>
  )
}
