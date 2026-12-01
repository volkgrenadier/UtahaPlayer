import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useLocation, useNavigate, useParams, unstable_usePrompt as usePrompt } from 'react-router-dom'
import { useUI } from '../../ui/UIContext'
import { Art, Button, Empty, Favorite, KeyButton } from '../../ui/atelier/Controls'
import { mediaKey, mediaTitle, mediaPath } from '../../ui/atelier/media'
import PhotoEditor from './PhotoEditor/PhotoEditor'
import PhotoPreview from './PhotoPreview/PhotoPreview'

const capacities = [6, 12, 24, 48]
const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
export default function Photo() {
  const ui = useUI(),
    nav = useNavigate(),
    loc = useLocation(),
    { id } = useParams(),
    root = useRef(null),
    previous = useRef(null)
  const [list, setList] = useState([]),
    [ready, setReady] = useState(false),
    [problem, setProblem] = useState(''),
    [filter, setFilter] = useState(loc.state?.filter || 'all'),
    [layout, setLayout] = useState('grid'),
    [page, setPage] = useState(1),
    [jump, setJump] = useState(''),
    [size, setSize] = useState(() => {
      const n = Number(localStorage.getItem('utaha.gallery.pageSize'))
      return capacities.includes(n) ? n : 6
    }),
    [dimensions, setDimensions] = useState({}),
    [menu, setMenu] = useState(null)
  const menuDialog = useRef(null)
  useLayoutEffect(() => {
    const d = menuDialog.current
    if (!menu || !d) return
    d.showModal()
    return () => d.close()
  }, [menu])
  const edit = loc.pathname.startsWith('/photo/edit/'),
    dirtyRef = useRef(false)
  const setModified = useCallback((v) => {
    dirtyRef.current = v
  }, [])
  usePrompt({
    when: ({ currentLocation, nextLocation }) =>
      dirtyRef.current && currentLocation.pathname !== nextLocation.pathname,
    message: '离开将放弃尚未保存的编辑，确定继续？'
  })
  useEffect(() => {
    let live = true
    let serial = 0
    const load = async () => {
      const s = ++serial
      try {
        const d = await window.electronFeatures.getImageListShowConfig()
        if (live && s === serial) {
          setList(
            (d?.slideImagesCache || []).map((x) =>
              typeof x === 'string' ? { id: x, path: x, src: x, type: 'photo' } : { ...x, type: 'photo' }
            )
          )
          setReady(true)
          setProblem('')
        }
      } catch (e) {
        if (live) {
          setProblem(e.message)
          setReady(true)
        }
      }
    }
    load()
    const off = window.electronFeatures?.onMessage?.('photo-list-updated', load)
    return () => {
      live = false
      off?.()
    }
  }, [])
  const items = filter === 'fav' ? list.filter((x) => x.favorite) : list,
    count = Math.max(1, Math.ceil(items.length / size)),
    current = clamp(page, 1, count),
    start = (current - 1) * size,
    visible = items.slice(start, start + size)
  const selected = list.find((x) => mediaKey(x) === id || mediaPath(x) === id)
  useEffect(() => {
    if (id && selected) {
      const i = items.findIndex((x) => mediaKey(x) === id)
      if (i >= 0) setPage(Math.floor(i / size) + 1)
      previous.current = id
    }
  }, [selected, id, items, size])
  useEffect(() => {
    if (selected && !edit) {
      window.electronFeatures
        .recordMediaActivity({ type: 'photo', mediaId: selected.id, path: mediaPath(selected) })
        .catch((e) => ui.notify(e.message))
    }
  }, [selected?.id, selected?.path, edit, ui.notify]) // eslint-disable-line react-hooks/exhaustive-deps
  useLayoutEffect(() => {
    if (!id && previous.current && root.current) {
      const el = [...root.current.querySelectorAll('[data-photo]')].find(
        (e) => e.dataset.photo === previous.current
      )
      el?.focus({ preventScroll: true })
      el?.scrollIntoView?.({ block: 'nearest' })
      if (el) previous.current = null
    }
  }, [id, current, ready])
  const url = (x) => '/photo/' + encodeURIComponent(mediaKey(x))
  const open = (x) => nav(url(x), { state: { filter } })
  const slides = async () => {
    if (!list.length) return
    try {
      if (window.electronFeatures.runtime === 'browser')
        nav('/slideshow', { state: { returnTo: loc.pathname, first: id } })
      else {
        const config = await window.electronFeatures.getImageListShowConfig()
        await window.electronFeatures.openSlideShow(list, config.photoPlayCount || 1, id)
      }
    } catch (e) {
      ui.notify(e.message)
    }
  }
  const saved = (image, details) => {
    if (!image) return
    setModified(false)
    const next = { ...image, type: 'photo' }
    const all = [...list.filter((i) => mediaPath(i) !== mediaPath(next)), next]
    setList(all)
    nav(url(next), { replace: true, state: { filter: 'all' } })
    setFilter('all')
  }
  const remove = async (permanent) => {
    const target = menu
    setMenu(null)
    if (
      !target ||
      !window.confirm(
        permanent
          ? '永久删除“' + mediaTitle(target) + '”？此操作无法撤销。'
          : '从画册移除“' + mediaTitle(target) + '”？'
      )
    )
      return
    try {
      const { slideImagesCache } = await window.electronFeatures.getImageListShowConfig()
      const rest = slideImagesCache.filter((i) => mediaPath(i) !== mediaPath(target))
      if (permanent) {
        const r = await window.electronFeatures.deleteImageFile(mediaPath(target), rest)
        if (!r.success) throw new Error(r.message)
      } else await window.electronFeatures.updateSlideShowConfig(rest)
      setList(rest)
    } catch (e) {
      ui.notify(e.message)
    }
  }
  if (problem) return <Empty title="画册读取失败">{problem}</Empty>
  if (id) {
    if (!ready) return <p role="status">正在读取画册…</p>
    if (!selected)
      return (
        <Empty title="此图片已不在画册" action={<Button onClick={() => nav('/photo')}>返回画册</Button>} />
      )
    if (edit)
      return (
        <PhotoEditor
          key={mediaKey(selected)}
          selectedImage={selected}
          onDirtyChange={setModified}
          onSaved={saved}
          onExit={() => nav(url(selected))}
        />
      )
    return (
      <PhotoPreview
        image={selected}
        list={items.some((x) => mediaKey(x) === id) ? items : list}
        onSelect={open}
        onFavorite={(value) => {
          if (filter !== 'fav' || value) return
          const i = items.findIndex((x) => mediaKey(x) === id),
            rest = items.filter((x) => mediaKey(x) !== id)
          nav(rest.length ? url(rest[Math.min(Math.max(0, i), rest.length - 1)]) : '/photo', {
            replace: true,
            state: { filter: 'fav' }
          })
        }}
        onExit={() => nav('/photo', { state: { filter } })}
        onEdit={() => nav('/photo/edit/' + encodeURIComponent(id), { state: { filter } })}
        onSlides={slides}
      />
    )
  }
  const ratio = (x) => {
    const d = dimensions[mediaKey(x)] || x
    return d.width / d.height || 1.5
  }
  const photo = (x, kind) => {
    const key = mediaKey(x),
      d = dimensions[key] || x,
      r = ratio(x)
    const loaded = (e) => {
      const { naturalWidth: width, naturalHeight: height } = e.target
      if (width && height && (!d.width || !d.height))
        setDimensions((old) => ({ ...old, [key]: { width, height } }))
    }
    return (
      <article
        key={key}
        className={kind === 'list' ? 'media-row print-row' : 'gallery-card archive-print print-' + kind}
        style={{ '--print-ratio': r, '--print-weight': clamp(r, 0.55, 3.2) }}
        onContextMenu={(e) => {
          e.preventDefault()
          setMenu(x)
        }}
      >
        <button
          className={kind === 'list' ? 'row-main' : 'gallery-open'}
          data-photo={key}
          aria-label={'预览 ' + mediaTitle(x)}
          onClick={() => open(x)}
        >
          <Art
            item={x}
            type="photo"
            onLoad={loaded}
            className={kind === 'list' ? 'small-cover' : ''}
            width={d.width || undefined}
            height={d.height || undefined}
          />
          <span className={kind === 'list' ? 'row-text' : 'print-caption'}>
            <strong>{mediaTitle(x)}</strong>
            <small className="print-detail">
              本地画册{' '}
              <span className="print-dimensions">
                {d.width && d.height ? `${d.width} × ${d.height}` : ''}
              </span>
            </small>
          </span>
        </button>
        <Favorite
          item={x}
          type="photo"
          onChange={(v) => setList((a) => a.map((i) => (mediaKey(i) === key ? { ...i, favorite: v } : i)))}
        />
      </article>
    )
  }
  const first = visible.slice(0, 3),
    lead = first.length ? clamp(ratio(first[0]), 0.55, 3.2) : 1,
    side = first.length > 1 ? 1 / first.slice(1).reduce((n, x) => n + 1 / clamp(ratio(x), 0.55, 3.2), 0) : 0
  const nums = [
    ...new Set(
      (count <= 5
        ? Array.from({ length: count }, (_, i) => i + 1)
        : [1, current - 1, current, current + 1, count]
      ).filter((n) => n >= 1 && n <= count)
    )
  ].sort((a, b) => a - b)
  return (
    <>
      <header className="archive-mast">
        <h1>图片画册</h1>
        <div className="seg">
          {[
            ['all', '全部', list.length],
            ['fav', '已收藏', list.filter((x) => x.favorite).length]
          ].map(([k, n, c]) => (
            <button
              key={k}
              aria-pressed={filter === k}
              onClick={() => {
                setFilter(k)
                setPage(1)
              }}
            >
              {n} ({c})
            </button>
          ))}
        </div>
        <div className="seg archive-layout">
          {[
            ['grid', '展陈画版'],
            ['list', '目录列表']
          ].map(([k, n]) => (
            <KeyButton key={k} icon={k} label={n} aria-pressed={layout === k} onClick={() => setLayout(k)} />
          ))}
        </div>
        <div className="actions archive-commands">
          <Button kind="text-link" icon="slide" onClick={slides} disabled={!list.length}>
            幻灯放映
          </Button>
          <Button
            kind="btn primary"
            icon="folderPlus"
            onClick={() => ui.setDialog({ kind: 'import', type: 'photo' })}
          >
            导入图片
          </Button>
        </div>
      </header>
      <div id="gallery-results" ref={root}>
        {!visible.length ? (
          <Empty title={filter === 'fav' ? '暂无收藏画作' : '从本地文件导入图片'}>
            {ready ? '' : '正在读取画册…'}
          </Empty>
        ) : layout === 'list' ? (
          <div className="print-list archive-list">{visible.map((x) => photo(x, 'list'))}</div>
        ) : (
          <div className="gallery archive-gallery">
            <div
              className="archive-opening"
              data-count={first.length}
              style={{
                '--lead-track': `${lead}fr`,
                '--side-track': `${side}fr`,
                '--spread-ratio': lead + side
              }}
            >
              {photo(first[0], 'lead')}
              {first.length > 1 && (
                <div className="archive-facing">{first.slice(1).map((x) => photo(x, 'facing'))}</div>
              )}
            </div>
            {visible.length > 3 && (
              <div className="archive-continuation">{visible.slice(3).map((x) => photo(x, 'small'))}</div>
            )}
          </div>
        )}
      </div>
      {!!items.length && (
        <nav className="gallery-pager" aria-label="画册分页">
          <div className="page-range">
            <span role="status">
              第 {start + 1} 至 {start + visible.length} 幅，共 {items.length} 幅
            </span>
            <select
              aria-label="每页张数"
              value={size}
              onChange={(e) => {
                const v = +e.target.value
                setSize(v)
                localStorage.setItem('utaha.gallery.pageSize', String(v))
                setPage(Math.floor(start / v) + 1)
              }}
            >
              {capacities.map((n) => (
                <option key={n} value={n}>
                  每页 {n} 幅
                </option>
              ))}
            </select>
          </div>
          <div className="page-buttons">
            <KeyButton
              icon="left"
              label="上一页"
              disabled={current === 1}
              onClick={() => setPage(current - 1)}
            />
            {nums.map((n) => (
              <button
                className="folio-number"
                key={n}
                aria-current={n === current ? 'page' : undefined}
                onClick={() => setPage(n)}
              >
                {n}
              </button>
            ))}
            <KeyButton
              icon="right"
              label="下一页"
              disabled={current === count}
              onClick={() => setPage(current + 1)}
            />
          </div>
          {count > 7 && (
            <form
              className="page-jump"
              onSubmit={(e) => {
                e.preventDefault()
                if (jump) setPage(clamp(+jump, 1, count))
                setJump('')
              }}
            >
              <input
                aria-label="跳转页码"
                type="number"
                min="1"
                max={count}
                value={jump}
                onChange={(e) => setJump(e.target.value)}
              />
              <Button type="submit">跳转</Button>
            </form>
          )}
        </nav>
      )}
      {menu && (
        <dialog
          ref={menuDialog}
          aria-label="图片操作"
          onCancel={(e) => {
            e.preventDefault()
            setMenu(null)
          }}
        >
          <header className="dialog-head">
            <h2>{mediaTitle(menu)}</h2>
          </header>
          <div className="dialog-body actions">
            <Button onClick={() => remove(false)}>从画册移除</Button>
            <Button onClick={() => remove(true)}>删除本地文件</Button>
            <Button
              onClick={async () => {
                setMenu(null)
                if (!window.confirm('清空图片库中的全部条目？磁盘上的原图会保留。')) return
                try {
                  await window.electronFeatures.updateSlideShowConfig([])
                  setList([])
                  setPage(1)
                } catch (e) {
                  ui.notify(e.message)
                }
              }}
            >
              清空图片库
            </Button>
            <Button onClick={() => setMenu(null)}>关闭</Button>
          </div>
        </dialog>
      )}
    </>
  )
}
