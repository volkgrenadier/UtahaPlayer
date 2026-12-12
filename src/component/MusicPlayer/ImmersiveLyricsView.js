import React, { memo, useLayoutEffect, useRef, useState } from 'react'
import { Button } from '../../ui/atelier/Controls'
import { mediaTime } from '../../ui/atelier/media'

const noLines = []
export default memo(function ImmersiveLyricsView({
  lyrics = noLines,
  plainLyrics = noLines,
  current = -1,
  hasTrack,
  loading,
  trackKey,
  position,
  onSeek,
  onAttach
}) {
  const list = useRef(null)
  const ownedPosition = useRef(null)
  const bookmark = position || ownedPosition
  const followTarget = useRef(null)
  const initial = useRef(true)
  const [browsing, setBrowsing] = useState(false)
  const timed = lyrics.length > 0
  const empty = !timed && !plainLyrics.length

  useLayoutEffect(() => {
    const root = list.current
    const lines = timed ? lyrics : plainLyrics
    if (!bookmark.current || bookmark.current.track !== trackKey || bookmark.current.lines !== lines) {
      bookmark.current = { track: trackKey, lines, top: 0, manual: false }
    }
    const entry = bookmark.current
    setBrowsing(entry.manual)
    initial.current = true
    followTarget.current = null
    root.scrollTop = entry.top
    return () => {
      entry.top = root.scrollTop
    }
  }, [bookmark, trackKey, timed, lyrics, plainLyrics])

  useLayoutEffect(() => {
    if (bookmark.current?.manual || !timed) return
    const root = list.current
    const row = root.querySelector('[aria-current="true"]') || root.querySelector('.focus-line')
    if (!row) return
    const centered = Boolean(root.closest('.listening-focus'))
    const align = instant => {
      if (bookmark.current.manual) return
      const box = root.getBoundingClientRect()
      const line = row.getBoundingClientRect()
      if (!centered && line.top >= box.top && line.bottom <= box.bottom) return
      const anchor = Math.max(0, box.height * (centered ? 0.42 : 0.5) - line.height / 2)
      const top = Math.max(0, Math.min(root.scrollHeight - root.clientHeight, root.scrollTop + line.top - box.top - anchor))
      const reduce = document.documentElement.dataset.reduce === 'true' ||
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
      followTarget.current = top
      if (root.scrollTo) root.scrollTo({ top, behavior: instant || reduce ? 'instant' : 'smooth' })
      else root.scrollTop = top
    }
    align(initial.current)
    initial.current = false
    if (typeof ResizeObserver === 'undefined') return
    let width = root.clientWidth, height = root.clientHeight
    const observer = new ResizeObserver(() => {
      if (width === root.clientWidth && height === root.clientHeight) return
      width = root.clientWidth
      height = root.clientHeight
      align(true)
    })
    observer.observe(root)
    return () => observer.disconnect()
  }, [bookmark, current, browsing, lyrics, timed])

  const browse = () => {
    const root = list.current
    if (!root || root.scrollHeight <= root.clientHeight + 1) return
    if (followTarget.current !== null) root.scrollTo?.({ top: root.scrollTop, behavior: 'instant' })
    followTarget.current = null
    if (timed) {
      bookmark.current.manual = true
      setBrowsing(true)
    }
  }
  const rememberScroll = () => {
    const top = list.current.scrollTop
    if (followTarget.current !== null) {
      if (Math.abs(top - followTarget.current) < 1) followTarget.current = null
    } else if (timed && Math.abs(top - bookmark.current.top) > 1) {
      bookmark.current.manual = true
      setBrowsing(true)
    }
    bookmark.current.top = top
  }
  const resumeFollow = (focusCurrent = false) => {
    bookmark.current.manual = false
    setBrowsing(false)
    if (focusCurrent)
      (list.current.querySelector('[aria-current="true"]') || list.current.querySelector('button'))?.focus({
        preventScroll: true
      })
  }

  const moveFocus = (event, index) => {
    if (!['ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) return
    event.preventDefault()
    browse()
    const rows = list.current.querySelectorAll('.focus-line')
    const next =
      event.key === 'Home'
        ? 0
        : event.key === 'End'
          ? rows.length - 1
          : Math.max(0, Math.min(rows.length - 1, index + (event.key === 'ArrowDown' ? 1 : -1)))
    rows[next]?.focus()
  }
  const status = loading
    ? '正在读取'
    : timed
      ? `${String(Math.max(0, current + 1)).padStart(2, '0')} / ${String(lyrics.length).padStart(2, '0')}`
      : plainLyrics.length
        ? '纯文本'
        : hasTrack
          ? '未关联歌词'
          : '尚无曲目'

  return (
    <section className="focus-script" aria-label="歌词手稿" aria-busy={Boolean(loading)}>
      <header className="script-heading">
        <h2>歌词手稿</h2>
        <span>{status}</span>
      </header>
      <div
        className="focus-lines"
        ref={list}
        onWheel={browse}
        onTouchMove={browse}
        onScroll={rememberScroll}
        onPointerDown={(e) => {
          if (e.target === e.currentTarget) browse()
        }}
        tabIndex={plainLyrics.length && !timed ? 0 : undefined}
      >
        {empty ? (
          <div className="manuscript-empty">
            <p>
              {loading
                ? '正在读取歌词…'
                : hasTrack
                  ? '这首曲目尚未关联歌词手稿。'
                  : '选择一首音乐即可阅读歌词。'}
            </p>
            {!loading && (
              <Button kind="btn primary" icon={hasTrack ? 'link' : 'folderPlus'} onClick={onAttach}>
                {hasTrack ? '导入歌词文件' : '导入音乐'}
              </Button>
            )}
          </div>
        ) : (
          <div className="focus-stanzas">
            {timed
              ? lyrics.map((cue, i) => (
                  <button
                    key={`${i}-${cue.time}`}
                    className={'focus-line' + (current === i ? ' active' : '')}
                    aria-current={current === i ? 'true' : undefined}
                    tabIndex={i === Math.max(0, current) ? 0 : -1}
                    onKeyDown={(e) => moveFocus(e, i)}
                    onClick={() => {
                      resumeFollow()
                      onSeek(cue.time)
                    }}
                  >
                    <time>{mediaTime(cue.time)}</time>
                    <span>{cue.text}</span>
                  </button>
                ))
              : plainLyrics.map((line, i) => (
                  <p className="manuscript-verse" key={i}>
                    {line}
                  </p>
                ))}
          </div>
        )}
      </div>
      {!empty && (
        <div className="focus-lyric-tools">
          {browsing && (
            <Button kind="text-link" onClick={() => resumeFollow(true)}>
              回到当前句
            </Button>
          )}
          <Button kind="text-link" icon="link" onClick={onAttach}>
            关联歌词
          </Button>
        </div>
      )}
    </section>
  )
})
