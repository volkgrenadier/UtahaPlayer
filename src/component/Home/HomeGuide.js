import React, { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useMusicPlayer } from '../../context/MusicPlayerContext'
import { useUI } from '../../ui/UIContext'
import { useLibrary } from '../../ui/atelier/Library'
import { Art, Button, KeyButton, Favorite, MediaCard, Empty } from '../../ui/atelier/Controls'
import {
  mediaTitle,
  mediaKey,
  mediaTime,
  durationOf,
  positionOf,
  destination,
  mediaNames
} from '../../ui/atelier/media'
import MusicSeek from '../MusicPlayer/MusicSeek'
import Icon from '../../ui/atelier/Icon'
import ScrollTitle from '../MusicPlayer/ScrollTitle'

function ListeningWindow({ loading }) {
  const player = useMusicPlayer()
  const song = player.currentMusic
  const { setDialog } = useUI()
  const openImport = () => setDialog({ kind: 'import', type: 'all' })
  return (
    <section className="listening-window" aria-label="案头唱机">
      <div className="window-landscape" aria-hidden="true">
        <Art item={song} className="window-art" key={mediaKey(song)} />
      </div>
      <div className="window-score">
        {song && window.electronFeatures?.getMusicWaveform ? (
          <button className="window-now" aria-pressed={player.showWaveform}
            aria-busy={player.showWaveform && !player.waveform}
            title={player.showWaveform ? (player.waveform ? '切换为普通进度条' : '正在读取波形，点击取消') : '显示音频波形'}
            onClick={() => player.setShowWaveform(!player.showWaveform)}>
            <Icon name="pulse" size={19} />
            <span>{player.isPlaying ? '正在播放' : '当前曲目'}</span>
          </button>
        ) : <div className="window-now"><Icon name="pulse" size={19} />{song ? (player.isPlaying ? '正在播放' : '当前曲目') : loading ? '正在读取媒体库' : '书房'}</div>}
        <h1><ScrollTitle title={song ? mediaTitle(song) : 'Utaha Player'} copyable={!!song} display /></h1>
        <p className="window-credit">
          {song ? song.artist || '本地音乐' : '从一首歌、一段短片或几张照片开始'}
          {song?.album && <span>{song.album}</span>}
        </p>
        <div className="window-keys">
          {song ? (
            <>
              <KeyButton icon="prev" label="上一曲" onClick={player.playPrevious} />
              <KeyButton kind="icon-btn play-circle" icon={player.isPlaying ? 'pause' : 'play'}
                label={player.isPlaying ? '暂停' : '播放'} onClick={player.togglePlay} />
              <KeyButton icon="next" label="下一曲" onClick={player.playNext} />
              <Favorite item={song} type="music" />
              <Link className="desk-room-link" to="/music" aria-label="进入唱房">
                <Icon name="list" size={18} /><span>进入唱房</span>
              </Link>
            </>
          ) : <Button kind="btn primary" icon="folderPlus" onClick={openImport}>导入本地媒体</Button>}
        </div>
        {song && <div className="window-seek">
          <time>{mediaTime(player.currentTime)}</time>
          <MusicSeek player={player} />
          <time>{mediaTime(player.totalTime)}</time>
        </div>}
      </div>
      {song && <Link className="window-focus" to="/music/focus"><Icon name="focus" />沉浸播放</Link>}
    </section>
  )
}

export default function HomeGuide() {
  const { summary, loading, error, refresh } = useLibrary(),
    { setDialog } = useUI(),
    navigate = useNavigate(),
    p = useMusicPlayer(),
    [feed, setFeed] = useState('added')
  const { counts } = summary,
    hasCount = Object.values(counts).some(Boolean)
  const resume = [
    ...new Map(
      [...summary.continueItems, summary.nowPlaying]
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
      <ListeningWindow loading={loading} />
      {error && (
        <p role="status">
          {error} <button onClick={refresh}>重试</button>
        </p>
      )}
      <div className="desk-library-grid">
        <section className="desk-shelf">
          <div className="section-head">
            <h2>本地典藏</h2>
            <div className="shelf-tabs" role="group" aria-label="典藏排序切换">
              {[
                ['added', '最近加入'],
                ['recent', '最近打开']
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
                  <MediaCard item={x} onOpen={() => {
                    const target = destination(x)
                    navigate(target.to, { state: target.state })
                  }} />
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
                    <span className="resume-progress"
                      style={{ '--progress': `${Math.min(100, (100 * positionOf(x)) / (durationOf(x) || 1))}%` }} />
                  </span>
                  <time>{mediaTime(positionOf(x))} / {mediaTime(durationOf(x))}</time>
                  <span className="resume-play">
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
