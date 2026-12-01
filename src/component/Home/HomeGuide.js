import React, { useState } from 'react'
import { Link } from 'react-router-dom'
import { useMusicPlayer } from '../../context/MusicPlayerContext'
import { useUI } from '../../ui/UIContext'
import { useLibrary } from '../../ui/atelier/Library'
import { Art, Button, KeyButton, Favorite, Range, Empty } from '../../ui/atelier/Controls'
import {
  nocturne,
  mediaTitle,
  mediaKey,
  mediaTime,
  durationOf,
  positionOf,
  destination,
  mediaNames
} from '../../ui/atelier/media'
import { useRecordRotor } from '../../ui/atelier/recordMotion'
import Icon from '../../ui/atelier/Icon'
import ScrollTitle from '../MusicPlayer/ScrollTitle'

function DeskTurntable() {
  const p = useMusicPlayer(),
    song = p.currentMusic,
    rotor = useRecordRotor(),
    { setDialog } = useUI()
  const play = () => (song ? p.togglePlay() : setDialog({ kind: 'import', type: 'music' }))
  return (
    <section className="desk-turntable" aria-label="案头黑胶唱机">
      <div className="desk-turntable-bg" aria-hidden="true">
        <img src={nocturne} alt="" />
      </div>
      <div className="desk-turntable-body">
        <div className="desk-now-main">
          <button
            type="button"
            className="desk-platter"
            onClick={play}
            aria-label={song ? (p.isPlaying ? '暂停唱片' : '播放唱片') : '导入本地音乐'}
          >
            <span className="record-rotor desk-rotor" ref={rotor}>
              <span className="desk-disc-label">
                <Art item={song} />
              </span>
            </span>
            <i className="desk-disc-pin" />
            <span className="mini-disc-play-overlay">
              <Icon name={p.isPlaying ? 'pause' : 'play'} size={20} />
            </span>
          </button>
          <div className="desk-now-copy">
            <h2><ScrollTitle title={song ? mediaTitle(song) : '案头黑胶唱机'} copyable={Boolean(song)} /></h2>
            <p>{song ? [song.artist, song.album].filter(Boolean).join(' / ') : '导入音乐，开始播放'}</p>
            <Link className="text-link desk-room-link" to="/music">
              进入唱房 <Icon name="right" size={14} />
            </Link>
          </div>
        </div>
        <div className="desk-transport">
          <div className="desk-transport-keys">
            <KeyButton icon="prev" label="上一曲" disabled={!song} onClick={p.playPrevious} />
            <KeyButton
              kind="play-circle icon-btn"
              icon={p.isPlaying ? 'pause' : 'play'}
              label={p.isPlaying ? '暂停' : '播放'}
              onClick={play}
            />
            <KeyButton icon="next" label="下一曲" disabled={!song} onClick={p.playNext} />
          </div>
          <div className="desk-scrubber">
            <time>{mediaTime(p.currentTime)}</time>
            <Range
              label="音乐播放进度"
              step={0.01}
              max={p.totalTime}
              value={p.currentTime}
              disabled={!p.totalTime}
              onValue={p.seekToTime}
            />
            <time>{mediaTime(p.totalTime)}</time>
          </div>
        </div>
      </div>
    </section>
  )
}
export default function HomeGuide() {
  const { summary, loading, error, refresh } = useLibrary(),
    { setDialog, preferences, patch } = useUI(),
    p = useMusicPlayer(),
    [feed, setFeed] = useState('added')
  const { counts } = summary,
    hasCount = Object.values(counts).some(Boolean)
  const resume = [
    ...new Map(
      [summary.nowPlaying, ...summary.continueItems]
        .filter(Boolean)
        .filter(
          (x) =>
            mediaKey(x) !== mediaKey(p.currentMusic) &&
            x.type !== 'photo' &&
            positionOf(x) > 0 &&
            !x.playback?.completed
        )
        .map((x) => [mediaKey(x), x])
    ).values()
  ].slice(0, 3)
  const alreadyShown = new Set([mediaKey(p.currentMusic), ...resume.map(mediaKey)])
  const fresh = (feed === 'added' ? summary.recentAdded : summary.recentItems)
    .filter((item) => !alreadyShown.has(mediaKey(item)))
    .slice(0, 4)
  return (
    <>
      <header className="desk-topbar">
        <div className="desk-heading">
          <h1>书房</h1>
          <p>
            {loading
              ? '正在读取媒体库'
              : `本地媒体库已就绪，共 ${counts.music} 首曲目、${counts.video} 部短片、${counts.photo} 幅画作`}
          </p>
        </div>
        <Button
          kind="btn primary"
          icon="folderPlus"
          onClick={() => setDialog({ kind: 'import', type: 'all' })}
        >
          导入本地媒体
        </Button>
      </header>
      {error && (
        <p role="status">
          {error} <button onClick={refresh}>重试</button>
        </p>
      )}
      <div className="desk-workbench">
        <DeskTurntable />
        <aside
          className="metronome-surface"
          data-ticking={preferences.metronomeIdle}
          style={{ '--beat-dur': `${60 / preferences.tempo}s` }}
        >
          <div className="metronome-copy">
            <h2>夜读节拍器</h2>
            <p>调节摆锤速度基准，陪伴深夜审片、阅读与曲目整理。</p>
          </div>
          <div className="metronome-stage">
            <button
              className="metronome-figure"
              aria-label={preferences.metronomeIdle ? '暂停摆锤' : '开启摆锤'}
              onClick={() => patch({ metronomeIdle: !preferences.metronomeIdle }).catch(() => {})}
            >
              <span className="metronome-pyramid">
                <i className="metronome-ticks" />
              </span>
              <i className="metronome-pendulum" />
            </button>
            <div className="seg" role="group" aria-label="节拍速度切换">
              {[
                [66, '慢板 66'],
                [76, '行板 76'],
                [108, '中板 108']
              ].map(([b, n]) => (
                <button
                  key={b}
                  aria-pressed={b === preferences.tempo}
                  onClick={() => patch({ tempo: b }).catch(() => {})}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>
        </aside>
      </div>
      <div className="desk-library-grid">
        <section className="desk-shelf">
          <div className="section-head">
            <h2>本地典藏</h2>
            <div className="seg">
              {[
                ['added', '最新入藏'],
                ['recent', '最近常阅']
              ].map(([k, n]) => (
                <button key={k} aria-pressed={feed === k} onClick={() => setFeed(k)}>
                  {n}
                </button>
              ))}
            </div>
          </div>
          {fresh.length ? (
            <div className="feed-works">
              {fresh.map((x) => (
                <div className="feed-work" key={mediaKey(x)} data-medium={x.type}>
                  <article className="media-card">
                    <Link className="card-button" {...destination(x)}>
                      <span className="art-frame">
                        <Art item={x} />
                      </span>
                      <strong className="card-name">{mediaTitle(x)}</strong>
                      <small className="card-detail">
                        {[x.artist || mediaNames[x.type], durationOf(x) > 0 ? mediaTime(durationOf(x)) : null]
                          .filter(Boolean)
                          .join(' / ')}
                      </small>
                    </Link>
                  </article>
                  <Favorite item={x} />
                </div>
              ))}
            </div>
          ) : (
            <Empty
              title={hasCount ? '暂无最近记录' : '从你的本地媒体开始'}
              action={
                <div className="actions">
                  {Object.entries(mediaNames).map(([t, n]) => (
                    <Button key={t} onClick={() => setDialog({ kind: 'import', type: t })}>
                      添加{n}
                    </Button>
                  ))}
                </div>
              }
            />
          )}
        </section>
        <section className="desk-resume">
          <div className="section-head">
            <h2>继续播放</h2>
            <Link className="text-link" to="/recent">
              全部记录 <Icon name="right" size={14} />
            </Link>
          </div>
          {resume.length ? (
            <div className="resume-list">
              {resume.map((x) => (
                <Link key={mediaKey(x)} className="resume-row" {...destination(x, true)}>
                  <Art item={x} />
                  <span className="resume-meta">
                    <strong>{mediaTitle(x)}</strong>
                    <span>{x.artist || mediaNames[x.type]}</span>
                    <span className="resume-progress">
                      <i
                        style={{
                          '--progress': `${Math.min(100, (100 * positionOf(x)) / (durationOf(x) || 1))}%`
                        }}
                      />
                      {mediaTime(positionOf(x))} / {mediaTime(durationOf(x))}
                    </span>
                  </span>
                  <span className="icon-btn">
                    <Icon name="play" size={15} />
                  </span>
                </Link>
              ))}
            </div>
          ) : (
            <Empty title="暂无未播完的曲目或短片">播放任意音乐或视频后会自动记录精确停点。</Empty>
          )}
        </section>
      </div>
    </>
  )
}
