import React, { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useUI } from '../UIContext'
import { useLibrary } from './Library'
import { Art, Button, KeyButton, Empty } from './Controls'
import Icon from './Icon'
import {
  importLocal,
  mediaNames,
  mediaIcons,
  mediaTime,
  mediaTitle,
  mediaKey,
  durationOf,
  destination
} from './media'

export default function ShellDialogs() {
  const { dialog, setDialog, notify } = useUI(),
    { summary, refresh } = useLibrary(),
    nav = useNavigate()
  const location = useLocation()
  const el = useRef(null),
    field = useRef(null),
    busyRef = useRef(false)
  const [term, setTerm] = useState(''),
    [type, setType] = useState(dialog.type || 'all'),
    [matches, setMatches] = useState(null),
    [limit, setLimit] = useState(24),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('')
  const kind = dialog.kind
  const pending = matches?.term !== term || matches?.type !== type
  const results = pending ? [] : matches.rows
  useEffect(() => {
    const modal = el.current
    modal.showModal()
    if (kind === 'search') field.current?.focus()
    return () => modal.close()
  }, [kind])
  useEffect(() => {
    if (kind !== 'search') return
    let live = true
    setError('')
    setLimit(24)
    const setResults = rows => setMatches({ rows, term, type })
    const q = term.trim()
    if (!q && type === 'all') {
      setResults(
        [
          ...new Map([...summary.recentItems, ...summary.recentAdded].map((x) => [mediaKey(x), x])).values()
        ].slice(0, 8)
      )
      return
    }
    const timer = setTimeout(async () => {
      try {
        const a = await window.electronFeatures.searchLibrary({
          query: q,
          types: type === 'all' ? Object.keys(mediaNames) : [type],
          limit: 100
        })
        if (live) setResults(a)
      } catch (e) {
        if (live) {
          setError(e.message)
          setResults([])
        }
      }
    }, 120)
    return () => {
      live = false
      clearTimeout(timer)
    }
  }, [term, type, summary, kind])
  const close = () => {
    if (!busyRef.current) setDialog(null)
  }
  const open = (item) => {
    close()
    const d = destination(item)
    nav(d.to, { state: d.state })
  }
  const add = async (folder, files) => {
    if (busyRef.current) return
    busyRef.current = true
    setBusy(true)
    setError('')
    try {
      const r = files
        ? await window.electronFeatures.importDroppedFiles(type, files)
        : await importLocal(type, folder)
      if (r?.status === 'error') throw new Error(r.message)
      if (r?.status === 'canceled' || (Array.isArray(r) && !r.length)) return
      if (r?.count === 0 && r.skipped) throw new Error(`所选的 ${r.skipped} 项媒体均无法读取`)
      await refresh()
      setDialog(null)
      notify(r?.count === 0 ? '未发现可新增的受支持文件。' :
        `已导入 ${r?.count ?? r.length} 项本地媒体${r?.skipped ? `，跳过 ${r.skipped} 项无法读取的文件` : ''}。`)
    } catch (e) {
      setError(e.message)
      notify(e.message)
    } finally {
      busyRef.current = false
      setBusy(false)
    }
  }
  const title = kind === 'search' ? '全局检索' : kind === 'nav' ? '媒体导航' : '导入本地媒体'
  return (
    <dialog
      id="overlay"
      data-kind={kind}
      ref={el}
      className={kind === 'search' ? 'wide' : ''}
      aria-labelledby="dialog-title"
      onKeyDownCapture={(e) => {
        if (e.key === 'Escape') {
          e.preventDefault()
          e.stopPropagation()
          close()
        }
      }}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onClick={(e) => {
        if (e.target === el.current) {
          const r = el.current.getBoundingClientRect()
          if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) close()
        }
      }}
    >
      <header className="dialog-head">
        <h2 id="dialog-title">{title}</h2>
        <KeyButton icon="x" label="关闭弹窗" onClick={close} disabled={busy} />
      </header>
      <div className="dialog-body">
        {kind === 'search' ? (
          <>
            <label className="search-field search-entry">
              <Icon name="search" />
              <input
                ref={field}
                type="search"
                aria-label="全局搜索"
                placeholder="搜索标题、创作者或文件名…"
                value={term}
                onChange={(e) => setTerm(e.target.value)}
                onKeyDown={(e) => {
                  if (e.nativeEvent.isComposing || e.nativeEvent.keyCode === 229) return
                  if (e.key === 'Enter' && results[0]) {
                    e.preventDefault()
                    open(results[0])
                  }
                  if (e.key === 'ArrowDown') {
                    e.preventDefault()
                    el.current.querySelector('.row-main')?.focus()
                  }
                }}
              />
            </label>
            <div className="finder-toolbar">
              <div className="seg">
                {Object.entries({ all: '全部', ...mediaNames }).map(([k, v]) => (
                  <Button kind="" key={k} aria-pressed={type === k} onClick={() => setType(k)}>
                    {v}
                  </Button>
                ))}
              </div>
              <span id="search-summary" role="status">
                {pending ? '正在检索…' : !term.trim() && type === 'all' ? '近期常阅与新加入' : `共 ${results.length} 项匹配结果`}
              </span>
            </div>
            <div
              className="result-list"
              onKeyDown={(e) => {
                if (!['ArrowDown', 'ArrowUp'].includes(e.key)) return
                e.preventDefault()
                const rows = [...e.currentTarget.querySelectorAll('.row-main')],
                  i = rows.indexOf(document.activeElement) + (e.key === 'ArrowDown' ? 1 : -1)
                ;(i < 0 ? field.current : rows[Math.min(i, rows.length - 1)])?.focus()
              }}
            >
              {pending ? null : results.length ? (
                results.slice(0, limit).map((x) => (
                  <div className="media-row" key={mediaKey(x)}>
                    <button className="row-main" onClick={() => open(x)}>
                      <Art item={x} className="small-cover" />
                      <span className="row-text">
                        <strong>{mediaTitle(x)}</strong>
                        <small>{x.artist || mediaNames[x.type]}</small>
                      </span>
                    </button>
                    <small className="unit">{x.type === 'photo' ? '图片' : mediaTime(durationOf(x))}</small>
                  </div>
                ))
              ) : (
                <Empty title={term ? '没有匹配的媒体' : '暂无媒体记录'} />
              )}
            </div>
            {results.length > limit && (
              <Button kind="text-link" icon="down" onClick={() => setLimit((n) => n + 24)}>
                继续显示 {Math.min(24, results.length - limit)} 项
              </Button>
            )}
          </>
        ) : kind === 'nav' ? (
          <nav className="mobile-drawer-links">
            {[
              ['/', '书房'],
              ['/music', '音乐'],
              ['/video', '视频'],
              ['/photo', '画册'],
              ['/collect', '收藏'],
              ['/recent', '最近'],
              ['/music/style', '样式工坊'],
              ['/settings', '偏好设置']
            ].map(([p, n]) => (
              <Link
                key={p}
                to={p}
                aria-current={location.pathname === p ? 'page' : undefined}
                onClick={close}
              >
                <span>{n}</span>
                <Icon name="right" size={15} />
              </Link>
            ))}
            <Button onClick={() => setDialog({ kind: 'import', type: 'all' })}>导入媒体</Button>
          </nav>
        ) : (
          <>
            <div className="seg">
              {Object.entries({ all: '全部', ...mediaNames }).map(([k, v]) => (
                <Button
                  kind=""
                  key={k}
                  icon={mediaIcons[k]}
                  aria-pressed={type === k}
                  disabled={busy}
                  onClick={() => setType(k)}
                >
                  {v}
                </Button>
              ))}
            </div>
            <button
              type="button"
              className="file-drop"
              aria-label={'选择' + (mediaNames[type] || '本地媒体') + '文件'}
              disabled={busy}
              onClick={() => add(false)}
              onDragOver={(e) => {
                e.preventDefault()
                e.currentTarget.classList.add('drag-active')
              }}
              onDragLeave={(e) => e.currentTarget.classList.remove('drag-active')}
              onDrop={(e) => {
                e.preventDefault()
                e.currentTarget.classList.remove('drag-active')
                if (e.dataTransfer.files.length) add(false, Array.from(e.dataTransfer.files))
              }}
            >
              <Icon name="upload" size={28} />
              <strong>{busy ? '正在导入…' : '选择本地文件，或拖放至此区域'}</strong>
              <span>支持常见无损与有损音频、视频及图片格式，全部在本地直接读取</span>
            </button>
            <div className="actions">
              <Button
                kind="btn primary"
                icon="folderPlus"
                label={'添加' + (mediaNames[type] || '媒体') + '文件夹'}
                disabled={busy}
                onClick={() => add(true)}
              >
                选择整个文件夹
              </Button>
            </div>
          </>
        )}
        {error && <p role="alert">{error}</p>}
      </div>
    </dialog>
  )
}
