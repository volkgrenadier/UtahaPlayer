import React, { memo, useId, useLayoutEffect, useRef } from 'react'
import { useUI } from '../../ui/UIContext'
import { copyTrackTitle } from '../../utils/toolsFunction'
import './ScrollTitle.scss'

const pixelsPerSecond = 1000 / 35
const restMs = 1500

export default memo(function ScrollTitle({ title, copyable = true, disabled = false, display = false }) {
  const viewport = useRef(null)
  const text = useRef(null)
  const hint = useId()
  const { preferences, notify } = useUI()

  useLayoutEffect(() => {
    const box = viewport.current
    const line = text.current
    const systemMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)')
    let animation
    let previousDistance = null
    let alive = true

    const measure = () => {
      if (!alive) return
      const reduced = preferences.reduceMotion || systemMotion?.matches
      box.dataset.reduced = String(Boolean(reduced))
      const width = box.getBoundingClientRect().width
      const distance =
        reduced || disabled || width <= 0 ? 0 : Math.max(0, line.getBoundingClientRect().width - width)
      if (previousDistance !== null && Math.abs(distance - previousDistance) < 0.5) return
      previousDistance = distance
      const oldDuration = animation?.effect.getTiming().duration
      const phase = oldDuration ? (animation.currentTime / oldDuration) % 2 : 0
      animation?.cancel()
      animation = undefined
      box.dataset.overflow = String(distance > 0.5)
      if (distance <= 0.5 || !line.animate) return

      const travelMs = (1000 * distance) / pixelsPerSecond
      const duration = travelMs + 2 * restMs
      const shift = `translateX(-${distance}px)`
      const rtl = getComputedStyle(line).direction === 'rtl'
      const start = rtl ? shift : 'translateX(0)'
      const end = rtl ? 'translateX(0)' : shift
      animation = line.animate(
        [
          { transform: start, offset: 0 },
          { transform: start, offset: restMs / duration },
          { transform: end, offset: (restMs + travelMs) / duration },
          { transform: end, offset: 1 }
        ],
        { duration, direction: 'alternate', iterations: Infinity, easing: 'linear' }
      )
      animation.currentTime = phase * duration
    }

    measure()
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null
    observer?.observe(box)
    observer?.observe(line)
    document.fonts?.ready.then(measure)
    systemMotion?.addEventListener?.('change', measure)
    return () => {
      alive = false
      observer?.disconnect()
      systemMotion?.removeEventListener?.('change', measure)
      animation?.cancel()
    }
  }, [title, copyable, disabled, preferences.reduceMotion])

  const accent = display && /^([A-Za-z]+ )(\S+)$/.exec(title)
  const line = (
    <span className="ScrollTitle_content" ref={text} dir="auto">
      {accent ? <>{accent[1]}<em>{accent[2]}</em></> : title}
    </span>
  )
  if (!copyable)
    return (
      <span className="ScrollTitle_container" ref={viewport}>
        {line}
      </span>
    )
  const copy = async () => {
    try {
      await copyTrackTitle(title)
      notify('歌名已复制')
    } catch {
      notify('未能复制歌名，请重试')
    }
  }
  return (
    <>
      <button
        type="button"
        className="ScrollTitle_container"
        ref={viewport}
        disabled={disabled}
        title={`${title}\n双击复制歌名`}
        aria-describedby={hint}
        onDoubleClick={copy}
        onClick={(event) => {
          if (event.detail === 0) copy()
        }}
      >
        {line}
      </button>
      <span hidden id={hint}>
        双击复制歌名，键盘可按 Enter 或空格复制
      </span>
    </>
  )
})
