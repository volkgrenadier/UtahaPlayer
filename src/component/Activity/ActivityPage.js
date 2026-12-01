import React, { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Art, Button, Empty, Favorite, KeyButton } from '../../ui/atelier/Controls'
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
  const favorites = mode === 'favorites',
    title = favorites ? '收藏书签' : '阅听足迹',
    go = useNavigate()
  const [items, setItems] = useState([]),
    [loaded, setLoaded] = useState(false),
    [error, setError] = useState(''),
    [filter, setFilter] = useState('all'),
    [query, setQuery] = useState(''),
    [grid, setGrid] = useState(true)
  useEffect(() => {
    let alive = true,
      sequence = 0
    setItems([])
    setLoaded(false)
    setFilter('all')
    setQuery('')
    const fetch = async () => {
      const version = ++sequence
      try {
        const api = window.electronFeatures
        const rows = await (favorites
          ? api.getFavorites({ limit: 500 })
          : api.getRecentActivity({ limit: 500 }))
        if (alive && version === sequence) {
          setItems(rows || [])
          setError('')
        }
      } catch (e) {
        if (alive && version === sequence) setError(e.message)
      } finally {
        if (alive && version === sequence) setLoaded(true)
      }
    }
    fetch()
    const stop = window.electronFeatures.onMessage?.('library-updated', fetch)
    const stopActivity = !favorites && window.electronFeatures.onMessage?.('activity-updated', fetch)
    return () => {
      alive = false
      stop?.()
      if (stopActivity) stopActivity()
    }
  }, [favorites])
  const visible = items.filter(
    (x) =>
      (filter === 'all' || x.type === filter) &&
      [mediaTitle(x), x.artist, x.album, x.subtitle]
        .join(' ')
        .toLowerCase()
        .includes(query.trim().toLowerCase())
  )
  const open = (x) => {
    const d = destination(x, bookmark(x))
    go(d.to, { state: d.state })
  }
  const fav = (x) => (
    <Favorite
      item={x}
      onChange={(v) =>
        setItems((xs) =>
          favorites && !v
            ? xs.filter((m) => mediaKey(m) !== mediaKey(x))
            : xs.map((m) => (mediaKey(m) === mediaKey(x) ? { ...m, favorite: v } : m))
        )
      }
    />
  )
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
  const latest = visible[0]
  return (
    <>
      <div className="catalogue-head">
        <header className="page-heading">
          <div>
            <h1>{title}</h1>
            <p>{favorites ? '集中管理已加星标的本地音乐、视频与画册' : '随时回到上次聆听或审看的精确停点'}</p>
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
          <div className="collection-cabinet">
            {Object.entries(mediaNames).map(([type, label]) => {
              const xs = visible.filter((x) => x.type === type)
              return (
                xs.length > 0 && (
                  <section className={'collection-shelf shelf-' + type} key={type}>
                    <h2>
                      {label}
                      <small>共 {xs.length} 项</small>
                    </h2>
                    <div className="collection-grid">
                      {xs.map((x) => (
                        <div className="collect-tile" key={mediaKey(x)}>
                          <article className="media-card">
                            <button className="card-button" onClick={() => open(x)}>
                              <span className="art-frame">
                                <Art item={x} />
                              </span>
                              <strong className="card-name">{mediaTitle(x)}</strong>
                              <small className="card-detail">
                                {[
                                  x.artist || x.subtitle || label,
                                  durationOf(x) > 0 ? mediaTime(durationOf(x)) : null
                                ]
                                  .filter(Boolean)
                                  .join(' / ')}
                              </small>
                            </button>
                          </article>
                          {fav(x)}
                        </div>
                      ))}
                    </div>
                  </section>
                )
              )
            })}
          </div>
        ) : (
          visible.map(row)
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
            {Array.from(groupHistory(visible.slice(1)), ([name, xs]) => (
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
    </>
  )
}
