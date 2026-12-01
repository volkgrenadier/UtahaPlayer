import React, { useCallback, useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { toFileUrl } from '../../../utils/mediaUrl'
import { Button, Empty, KeyButton } from '../../../ui/atelier/Controls'
import { mediaKey, mediaTitle, mediaPath } from '../../../ui/atelier/media'
import { useUI } from '../../../ui/UIContext'

export default function PhotoSlideShow() {
  const loc = useLocation(),
    go = useNavigate(),
    { notify, preferences, ready } = useUI()
  const [list, setList] = useState([]),
    [index, setIndex] = useState(0),
    [count, setCount] = useState(1),
    [seconds, setSeconds] = useState(5),
    [playing, setPlaying] = useState(false)
  const manual = useRef(false)
  useEffect(() => {
    if (!ready) return
    const q = window.matchMedia?.('(prefers-reduced-motion: reduce)')
    const apply = () => {
      if (preferences.reduceMotion || q?.matches) setPlaying(false)
      else if (!manual.current) setPlaying(true)
    }
    apply()
    q?.addEventListener?.('change', apply)
    return () => q?.removeEventListener?.('change', apply)
  }, [ready, preferences.reduceMotion])
  const exit = useCallback(() => {
    if (window.electronFeatures.runtime === 'browser') go(loc.state?.returnTo || '/photo', { replace: true })
    else window.electronFeatures.closeSlideShow()
  }, [go, loc.state])
  useEffect(() => {
    let live = true
    window.electronFeatures
      .getImageListShowConfig()
      .then((config) => {
        if (!live) return
        const images = (config?.slideImagesCache || []).map((x) =>
          typeof x === 'string' ? { id: x, path: x } : x
        )
        setList(images)
        setCount(Math.max(1, Math.min(12, Number(config?.photoPlayCount) || 1)))
        setIndex(
          Math.max(
            0,
            images.findIndex((x) => mediaKey(x) === (loc.state?.first || config?.firstImage))
          )
        )
      })
      .catch((e) => notify(e.message))
    return () => {
      live = false
    }
  }, [loc.state, notify])
  const turn = useCallback(
    (delta) => {
      if (list.length) setIndex((v) => (v + (delta % list.length) + list.length) % list.length)
    },
    [list.length]
  )
  useEffect(() => {
    if (!playing || list.length <= 1) return
    const timer = setInterval(() => turn(count), seconds * 1000)
    return () => clearInterval(timer)
  }, [playing, list.length, count, seconds, turn])
  useEffect(() => {
    const key = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        exit()
        return
      }
      if (e.target.closest('button,select,input')) return
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault()
        turn(e.key === 'ArrowLeft' ? -1 : 1)
      }
      if (e.key === ' ') {
        e.preventDefault()
        manual.current = true
        setPlaying((v) => !v)
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [exit, turn])
  const slots = Math.min(list.length, count),
    cols = slots === 4 ? 2 : slots <= 2 ? slots : slots <= 6 ? 3 : 4
  return (
    <div className="slide-screen">
      {slots ? (
        <div className={'slide-grid n' + slots} style={{ '--cols': cols }}>
          {Array.from({ length: slots }, (_, i) => {
            const item = list[(index + i) % list.length]
            return <img key={i} src={toFileUrl(mediaPath(item))} alt={mediaTitle(item)} draggable={false} />
          })}
        </div>
      ) : (
        <Empty title="画册暂无图片" />
      )}
      <header>
        <Button icon="back" onClick={exit}>
          {loc.state?.first ? '返回检片台' : '返回画册'}
        </Button>
        <span>沉浸幻灯放映</span>
      </header>
      <footer>
        <div>
          <h1>{list[index] && mediaTitle(list[index])}</h1>
        </div>
        <div className="slide-controls">
          <KeyButton icon="prev" label="上一幅" onClick={() => turn(-1)} />
          <KeyButton
            icon={playing ? 'pause' : 'play'}
            label={playing ? '暂停放映' : '继续放映'}
            onClick={() => {
              manual.current = true
              setPlaying(!playing)
            }}
          />
          <KeyButton icon="next" label="下一幅" onClick={() => turn(1)} />
          <span className="unit">
            {slots ? index + 1 : 0} / {list.length}
          </span>
          <select
            value={count}
            aria-label="同屏张数"
            onChange={(e) => {
              const n = Number(e.target.value)
              setCount(n)
              window.electronFeatures.updateSlideShowConfig(undefined, n).catch((err) => notify(err.message))
            }}
          >
            {Array.from(new Set([1, 2, 4, 6, 9, 12, count]))
              .sort((a, b) => a - b)
              .map((n) => (
                <option key={n} value={n}>
                  {n} 幅同屏
                </option>
              ))}
          </select>
          <select value={seconds} aria-label="轮播间隔" onChange={(e) => setSeconds(Number(e.target.value))}>
            {[3, 5, 8, 12].map((n) => (
              <option key={n} value={n}>
                {n} 秒
              </option>
            ))}
          </select>
        </div>
      </footer>
    </div>
  )
}
