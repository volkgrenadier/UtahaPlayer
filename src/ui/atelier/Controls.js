import React, { useEffect, useLayoutEffect, useRef, useState } from 'react'
import Icon from './Icon'
import { artwork, durationOf, mediaIcons, mediaKey, mediaNames, mediaTime, mediaTitle, sleeve } from './media'
import { useUI } from '../UIContext'

export function Button({ icon, children, label, kind = 'btn', ...props }) {
  return (
    <button type="button" className={kind} aria-label={label} title={label} {...props}>
      {icon && <Icon name={icon} />} {children && <span>{children}</span>}
    </button>
  )
}
export function KeyButton({ icon, label, ...props }) {
  return <Button kind="icon-btn" icon={icon} label={label} {...props} />
}
export function Art({ item, type, alt = '', ...props }) {
  const url = artwork(item, type)
  return (
    <img
      src={url}
      data-art={url === sleeve ? 'dusk-bay' : undefined}
      alt={alt}
      draggable="false"
      onError={(e) => {
        const img = e.currentTarget
        if (img.getAttribute('src') !== sleeve) {
          img.dataset.art = 'dusk-bay'
          img.src = sleeve
        }
      }}
      {...props}
    />
  )
}
export function MediaCard({ item, onOpen, onFavorite }) {
  const duration = durationOf(item)
  return (
    <>
      <article className="media-card">
        <button type="button" className="card-button" aria-label={'打开 ' + mediaTitle(item)} onClick={onOpen}>
          <span className="art-frame">
            <Art item={item} />
            {duration > 0 && <time>{mediaTime(duration)}</time>}
            <span className="card-open"><Icon name={item.type === 'photo' ? 'expand' : 'play'} size={18} /></span>
          </span>
          <strong className="card-name">{mediaTitle(item)}</strong>
          <small className="card-detail">
            <Icon name={mediaIcons[item.type]} size={14} />
            <span>{item.artist || item.subtitle || mediaNames[item.type]}</span>
          </small>
        </button>
      </article>
      <Favorite item={item} onChange={onFavorite} />
    </>
  )
}

export function Favorite({ item, type = item?.type, onChange }) {
  return <FavoriteButton key={mediaKey(item)} item={item} type={type} onChange={onChange} />
}

function FavoriteButton({item, type, onChange}) {
  const [value, setValue] = useState(Boolean(item?.favorite)),
    [working, setWorking] = useState(false)
  const { notify } = useUI()
  const mounted = useRef(false)
  useLayoutEffect(() => {mounted.current = true; return () => {mounted.current = false}}, [])
  useEffect(() => setValue(Boolean(item?.favorite)), [item?.id, item?.favorite])
  const toggle = async () => {
    if (!item || working) return
    setWorking(true)
    try {
      const next = !value
      const result = await window.electronFeatures.setFavorite({
        mediaId: mediaKey(item),
        path: item.path,
        type,
        favorite: next
      })
      if (result?.status === 'error') throw new Error(result.message)
      if (!mounted.current) return
      setValue(next)
      onChange?.(next)
    } catch (e) {
      if (mounted.current) notify(e.message)
    } finally {
      if (mounted.current) setWorking(false)
    }
  }
  return (
    <KeyButton
      icon="heart"
      kind="heart-button icon-btn"
      label={`${value ? '取消收藏' : '收藏'} ${item?.title || ''}`}
      aria-pressed={value}
      disabled={!item || working}
      onClick={toggle}
    />
  )
}
export function Range({ label, min = 0, max = 100, value = 0, step = 1, onValue, onCommit, ...props }) {
  const end = Number(max) > min ? Number(max) : min + 1,
    v = Math.max(min, Math.min(end, Number(value) || 0))
  return (
    <input
      type="range"
      aria-label={label}
      min={min}
      max={end}
      step={step}
      value={v}
      style={{ '--fill': `${(100 * (v - min)) / (end - min)}%` }}
      onChange={(e) => onValue(Number(e.target.value))}
      onPointerUp={onCommit ? (e) => onCommit(+e.currentTarget.value) : undefined}
      onKeyUp={onCommit ? (e) => onCommit(+e.currentTarget.value) : undefined}
      {...props}
    />
  )
}
export function Empty({ title, children, action }) {
  return (
    <div className="empty-state">
      <Icon name="library" size={30} />
      <h2>{title}</h2>
      {children && <p>{children}</p>}
      {action}
    </div>
  )
}
export function FramePicker({ photo = false, mode, onChange }) {
  return (
    <label className="frame-picker">
      <Icon name="crop" size={14} />
      <select
        aria-label={photo ? '图片显示比例' : '视频画幅'}
        value={mode}
        onChange={(e) => onChange(e.target.value)}
      >
        <option value="contain">完整画面</option>
        <option value="cover">填满裁切</option>
        {photo && <option value="pixel">原始像素</option>}
      </select>
      <Icon name="down" size={12} />
    </label>
  )
}
