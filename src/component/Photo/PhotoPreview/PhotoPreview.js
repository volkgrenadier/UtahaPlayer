import React, { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useUI } from '../../../ui/UIContext'
import { FramePicker, Button, Favorite, KeyButton, Art } from '../../../ui/atelier/Controls'
import { mediaTitle, mediaKey, mediaPath } from '../../../ui/atelier/media'
import { toFileUrl } from '../../../utils/mediaUrl'

export default function PhotoPreview({ image, list, onSelect, onExit, onEdit, onSlides, onFavorite }) {
  const { notify } = useUI(),
    [mode, setMode] = useState('contain'),
    [quiet, setQuiet] = useState(false),
    [info, setInfo] = useState(false),
    [size, setSize] = useState(null)
  const mat = useRef(null),
    shelf = useRef(null),
    touch = useRef(null),
    index = list.findIndex((i) => mediaKey(i) === mediaKey(image)),
    id = mediaKey(image)
  const w = size?.id === id ? size.w : image.width || 0,
    h = size?.id === id ? size.h : image.height || 0
  const step = (dir) => {
    if (list.length > 1) onSelect(list[(Math.max(0, index) + dir + list.length) % list.length])
  }
  useLayoutEffect(() => {
    const bar = shelf.current, shell = bar?.closest('#shell')
    if (!shell) return
    const measure = () => shell.style.setProperty('--proof-shelf-height', `${bar.offsetHeight}px`)
    measure()
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure)
    observer?.observe(bar)
    return () => {observer?.disconnect(); shell.style.removeProperty('--proof-shelf-height')}
  }, [])
  useEffect(() => {
    document.body.classList.toggle('proof-quiet', quiet)
    return () => document.body.classList.remove('proof-quiet')
  }, [quiet])
  useEffect(() => {
    const key = (e) => {
      if (
        document.querySelector('dialog[open]') ||
        e.target.closest?.('input,textarea,select,[contenteditable=true]')
      )
        return
      if (e.key === 'Escape') {
        e.preventDefault()
        if (quiet) setQuiet(false)
        else onExit()
      } else if (
        (e.key === 'ArrowLeft' || e.key === 'ArrowRight') &&
        !(mode === 'pixel' && e.target === mat.current)
      ) {
        e.preventDefault()
        step(e.key === 'ArrowLeft' ? -1 : 1)
      }
    }
    document.addEventListener('keydown', key)
    return () => document.removeEventListener('keydown', key)
  })
  useEffect(() => {
    if (mode === 'pixel' && mat.current) {
      const e = mat.current
      e.scrollLeft = (e.scrollWidth - e.clientWidth) / 2
      e.scrollTop = (e.scrollHeight - e.clientHeight) / 2
    }
  }, [mode, id, w, h])
  const start = Math.max(0, Math.min(index - 3, list.length - 7))
  return (
    <section
      className="light-table proof-viewer"
      data-quiet={quiet}
      data-orientation={h > w ? 'portrait' : 'landscape'}
      style={
        w && h
          ? { '--photo-aspect': `${w} / ${h}`, '--original-w': `${w}px`, '--original-h': `${h}px` }
          : undefined
      }
    >
      <header className="photo-command">
        <div className="photo-title">
          <Button kind="btn room-tool" icon="back" onClick={onExit}>
            返回画册
          </Button>
          <h1 title={mediaTitle(image)}>{mediaTitle(image)}</h1>
          <small className="proof-position">
            {index + 1} / {list.length}
          </small>
        </div>
        <div className="actions">
          <Favorite item={image} type="photo" onChange={onFavorite} />
          <Button kind="btn room-tool" icon="slide" onClick={onSlides}>
            幻灯放映
          </Button>
          <Button kind="btn primary room-tool" icon="edit" onClick={onEdit}>
            编辑图片
          </Button>
        </div>
      </header>
      <div className="light-body">
        <div
          className={'photo-view' + (mode === 'pixel' ? ' zoomed' : mode === 'cover' ? ' fill-frame' : '')}
        >
          {mode === 'contain' && <Art item={image} type="photo" className="mat-light" aria-hidden="true" />}
          <div
            className="photo-mat"
            ref={mat}
            tabIndex={0}
            onPointerDown={(e) => {
              if (mode !== 'pixel' && e.pointerType === 'touch')
                touch.current = { x: e.clientX, y: e.clientY }
            }}
            onPointerUp={(e) => {
              const t = touch.current
              touch.current = null
              if (
                t &&
                Math.abs(e.clientX - t.x) > 44 &&
                Math.abs(e.clientY - t.y) < Math.abs(e.clientX - t.x) * 0.65
              )
                step(e.clientX < t.x ? 1 : -1)
            }}
            onPointerCancel={() => (touch.current = null)}
          >
            <div className="photo-space">
              <img
                className="view-image"
                style={{ viewTransitionName: 'utaha-print' }}
                src={toFileUrl(mediaPath(image))}
                alt={mediaTitle(image)}
                onLoad={(e) => setSize({ id, w: e.target.naturalWidth, h: e.target.naturalHeight })}
                onError={() => notify('此图片暂时无法读取')}
              />
            </div>
          </div>
          <Button
            kind="btn proof-tools-switch"
            icon={quiet ? 'panel' : 'focus'}
            aria-expanded={!quiet}
            onClick={() => setQuiet(!quiet)}
          >
            {quiet ? '显示工具' : '收起工具'}
          </Button>
          <KeyButton
            kind="icon-btn photo-prev"
            label="上一张图片"
            icon="left"
            disabled={list.length < 2}
            onClick={() => step(-1)}
          />
          <KeyButton
            kind="icon-btn photo-next"
            label="下一张图片"
            icon="right"
            disabled={list.length < 2}
            onClick={() => step(1)}
          />
          {info && !quiet && (
            <div className="info-line" role="status">
              {(image.name || mediaPath(image)).split('.').pop()?.toUpperCase()}　{w} × {h} px　
              {image.size ? `${(image.size / 1048576).toFixed(1)} MB` : ''}
            </div>
          )}
        </div>
        <div className="photo-shelf" ref={shelf}>
          <div className="filmstrip" role="group" aria-label="相邻图片序列">
            {list.slice(start, start + 7).map((x) => (
              <button
                key={mediaKey(x)}
                aria-pressed={mediaKey(x) === id}
                aria-label={`检视 ${mediaTitle(x)}`}
                title={mediaTitle(x)}
                onClick={() => onSelect(x)}
              >
                <Art item={x} type="photo" />
                <span className="proof-thumb-title">{mediaTitle(x)}</span>
              </button>
            ))}
          </div>
          <div className="photo-meta">
            <span className="proof-neighbors">相邻图片</span>
            <FramePicker photo mode={mode} onChange={setMode} />
            <KeyButton icon="info" label="画面尺寸信息" aria-pressed={info} onClick={() => setInfo(!info)} />
          </div>
        </div>
      </div>
    </section>
  )
}
