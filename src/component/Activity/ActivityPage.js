import React, { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Art, Button, Empty, Favorite, KeyButton, MediaCard } from '../../ui/atelier/Controls'
import { useLibrary } from '../../ui/atelier/Library'
import Icon from '../../ui/atelier/Icon'
import {
  destination,
  durationOf,
  mediaKey,
  mediaNames,
  mediaTime,
  mediaTitle,
  positionOf
} from '../../ui/atelier/media'

const stamp = (x) => new Date(x.lastAccessedAt || x.recentAt || x.updatedAt || x.importedAt || 0)
const bookmark = (x) => positionOf(x) > 0 && positionOf(x) < durationOf(x) && !x.playback?.completed
const position = (x) =>
  x.type === 'photo'
    ? '已检视画幅'
    : bookmark(x)
      ? `停在 ${mediaTime(positionOf(x))}`
      : mediaTime(durationOf(x))
function groupHistory(rows) {
  const midnight = new Date()
  midnight.setHours(0, 0, 0, 0)
  const groups = new Map()
  for (const row of rows) {
    const days = Math.ceil((midnight - stamp(row)) / 86400000),
      name = days <= 0 ? '今天' : days === 1 ? '昨天' : days < 7 ? '最近七天' : '更早记录'
    if (!groups.has(name)) groups.set(name, [])
    groups.get(name).push(row)
  }
  return groups
}
export default function ActivityPage({ mode }) {
  const { summary } = useLibrary()
  const favorites = mode === 'favorites',
    title = favorites ? '收藏' : '最近',
    go = useNavigate()
  const [items, setItems] = useState([]),
    [loaded, setLoaded] = useState(false),
    [error, setError] = useState(''),
    [filter, setFilter] = useState('all'),
    [query, setQuery] = useState(''),
    [grid, setGrid] = useState(true),
    [pages, setPages] = useState(1),
    [more, setMore] = useState(false)
  const term = query.trim()
  useEffect(() => {
    setFilter('all')
    setQuery('')
  }, [mode])
  useEffect(() => setPages(1), [mode, filter, term])
  useEffect(() => {
    let alive = true,
      sequence = 0
    const fetch = async () => {
      const version = ++sequence
      const api = window.electronFeatures
      try {
        const rows = []
        // The bridge bounds each response to 100. One lookahead row avoids a blank last page.
        const limit = 99 * pages
        while (rows.length <= limit) {
          const options = { query: term, type: filter, offset: rows.length, limit: Math.min(100, limit + 1 - rows.length) }
          const batch = await (favorites ? api.getFavorites(options) : api.getRecentActivity(options))
          if (!alive || version !== sequence) return
          rows.push(...batch)
          if (batch.length < options.limit) break
        }
        setMore(rows.length > limit)
        setItems(rows.slice(0, limit))
        setError('')
      } catch (e) {
        if (alive && version === sequence) {
          setError(e.message)
          setItems([])
          setMore(false)
        }
      } finally {
        if (alive && version === sequence) setLoaded(true)
      }
    }
    if (pages === 1) setLoaded(false)
    setMore(false)
    const timer = setTimeout(fetch, term ? 120 : 0)
    const stop = window.electronFeatures.onMessage?.('library-updated', fetch)
    const stopActivity = favorites ? undefined : window.electronFeatures.onMessage?.('activity-updated', fetch)
    return () => {
      alive = false
      clearTimeout(timer)
      stop?.()
      stopActivity?.()
    }
  }, [favorites, filter, term, pages])
  const open = (x) => {
    const d = destination(x, bookmark(x))
    go(d.to, { state: d.state })
  }
  const changeFavorite = (item, value) => {
    setItems(rows => favorites && !value
      ? rows.filter(row => mediaKey(row) !== mediaKey(item))
      : rows.map(row => mediaKey(row) === mediaKey(item) ? { ...row, favorite: value } : row))
  }
  const fav = item => <Favorite item={item} onChange={value => changeFavorite(item, value)} />
  const row = (x) => (
    <div key={mediaKey(x)} className="media-row">
      <button className="row-main" onClick={() => open(x)}>
        <Art item={x} className="small-cover" />
        <span className="row-text">
          <strong>{mediaTitle(x)}</strong>
          <small>{x.artist || x.subtitle || mediaNames[x.type]}</small>
        </span>
      </button>
      {!favorites && <span className="history-position">{position(x)}</span>}
      {fav(x)}
    </div>
  )
  const latest = items[0]
  return (
    <>
      <div className="catalogue-head">
        <header className="page-heading">
          <div>
            <h1>{title}</h1>
            <p>{favorites ? `已收藏 ${summary.favoriteCount ?? items.length} 件作品` : '按上次打开的时间排列'}</p>
          </div>
        </header>
        <label className="catalogue-search">
          <Icon name="search" size={15} />
          <input
            type="search"
            aria-label={'在' + title + '中检索'}
            placeholder="检索标题或创作者…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
      </div>
      <div className="toolbar catalogue-tools">
        <div className="seg" role="group" aria-label="媒介类型筛选">
          {Object.entries({ all: '全部', ...mediaNames }).map(([v, n]) => (
            <Button kind="" key={v} aria-pressed={filter === v} onClick={() => setFilter(v)}>
              {n}
            </Button>
          ))}
        </div>
        {favorites && (
          <div className="seg" role="group" aria-label="视图切换">
            <KeyButton icon="grid" label="封面视图" aria-pressed={grid} onClick={() => setGrid(true)} />
            <KeyButton icon="list" label="列表视图" aria-pressed={!grid} onClick={() => setGrid(false)} />
          </div>
        )}
      </div>
      {error && <p role="alert">{error}</p>}
      {!loaded ? (
        <p role="status">正在读取馆藏…</p>
      ) : !latest ? (
        <Empty
          title={
            query || filter !== 'all' ? '没有匹配的馆藏作品' : favorites ? '收藏书签夹暂空' : '尚无阅听足迹'
          }
          action={
            query || filter !== 'all' ? (
              <Button
                onClick={() => {
                  setQuery('')
                  setFilter('all')
                }}
              >
                清除筛选
              </Button>
            ) : (
              <Link className="btn primary" to="/">
                返回首页
              </Link>
            )
          }
        >
          {favorites
            ? '点击作品旁的爱心，即可收入此处。'
            : '聆听唱片、审看短片或翻阅画册后，这里会记录时间线。'}
        </Empty>
      ) : favorites ? (
        grid ? (
          <div id="catalogue-results">
            <div className="collection-grid" data-count={items.length}>
              {items.map(item => (
                <div className="collect-tile" key={mediaKey(item)} data-type={item.type}>
                  <MediaCard item={item} onOpen={() => open(item)} onFavorite={value => changeFavorite(item, value)} />
                </div>
              ))}
            </div>
          </div>
        ) : (
          items.map(row)
        )
      ) : (
        <div className="history-layout">
          <article className="latest-work" data-medium={latest.type}>
            <button onClick={() => open(latest)}>
              <span className="latest-image">
                <Art item={latest} />
              </span>
              <strong>{mediaTitle(latest)}</strong>
              <small>
                {latest.artist || mediaNames[latest.type]} ·{' '}
                {stamp(latest).toLocaleString('zh-CN', {
                  month: 'numeric',
                  day: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit'
                })}{' '}
                · {position(latest)}
              </small>
            </button>
            {fav(latest)}
          </article>
          <div className="timeline">
            {Array.from(groupHistory(items.slice(1)), ([name, xs]) => (
              <section key={name}>
                <h2>{name}</h2>
                <div>
                  {xs.map((x) => (
                    <div key={mediaKey(x)} className="timeline-entry">
                      <time>
                        {stamp(x).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })}
                      </time>
                      {row(x)}
                    </div>
                  ))}
                </div>
              </section>
            ))}
          </div>
        </div>
      )}
      {loaded && more && <Button onClick={() => setPages(n => n + 1)}>加载更多</Button>}
    </>
  )
}
