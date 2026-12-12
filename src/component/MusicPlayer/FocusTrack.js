import React, { memo, useLayoutEffect, useRef, useState } from 'react'
import { Favorite, KeyButton } from '../../ui/atelier/Controls'
import ScrollTitle from './ScrollTitle'

export default memo(function FocusTrack({ song, title, artist, error }) {
  const viewport = useRef(null)
  const copy = useRef(null)
  const details = useRef(null)
  const [overflows, setOverflows] = useState(false)

  useLayoutEffect(() => {
    const box = viewport.current
    const measure = () => setOverflows(box.scrollHeight > box.clientHeight + 1)
    box.scrollTop = 0
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(measure)
    observer.observe(box)
    observer.observe(copy.current)
    return () => observer.disconnect()
  }, [title, artist, error])

  return (
    <div className="focus-track">
      <div
        className="focus-track-titles"
        ref={viewport}
        tabIndex={overflows ? 0 : undefined}
        aria-label={overflows ? '曲目信息，可上下滚动' : undefined}
      >
        <div ref={copy}>
          <h1>
            <ScrollTitle title={title} copyable={Boolean(song)} display />
          </h1>
          {artist && <p>{artist}</p>}
          {error && <p className="track-error">{error}</p>}
        </div>
      </div>
      <div className="focus-track-actions">
        <Favorite item={song} type="music" />
        {overflows && (
          <KeyButton icon="expand" label="查看完整歌名与创作者" onClick={() => details.current.showModal()} />
        )}
      </div>
      <dialog className="track-details" ref={details} aria-label="完整曲目信息">
        <header className="dialog-head">
          <h2>曲目信息</h2>
          <KeyButton icon="x" label="关闭曲目信息" onClick={() => details.current.close()} />
        </header>
        <div className="dialog-body">
          <h3>{title}</h3>
          {artist && <p>{artist}</p>}
        </div>
      </dialog>
    </div>
  )
})
