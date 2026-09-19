import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import FavoriteBorderRoundedIcon from '@mui/icons-material/FavoriteBorderRounded'
import FavoriteRoundedIcon from '@mui/icons-material/FavoriteRounded'
import RefreshRoundedIcon from '@mui/icons-material/RefreshRounded'
import ScheduleRoundedIcon from '@mui/icons-material/ScheduleRounded'
import MediaArtwork from '../Library/MediaArtwork'
import { mediaType, mediaPath, mediaTitle, mediaSubtitle, mediaRoute, mediaDate, mediaTime } from '../../utils/mediaPresentation'
import './ActivityPage.scss'

const itemKey = item => `${mediaType(item)}:${item?.id || mediaPath(item)}`
const timestamp = item => new Date(mediaDate(item) || 0).getTime() || 0
const typeLabel = item => ({ music: '音乐', video: '视频', photo: '图片' }[mediaType(item)] || '媒体')
const relativeTime = value => {
    const date = new Date(value)
    if (!value || !Number.isFinite(date.getTime())) return ''
    const elapsed = Math.max(0, Date.now() - date.getTime())
    if (elapsed < 60_000) return '刚刚'
    if (elapsed < 3_600_000) return `${Math.floor(elapsed / 60_000)} 分钟前`
    if (elapsed < 86_400_000) return `${Math.floor(elapsed / 3_600_000)} 小时前`
    if (elapsed < 604_800_000) return `${Math.floor(elapsed / 86_400_000)} 天前`
    return new Intl.DateTimeFormat('zh-CN', { ...(date.getFullYear() !== new Date().getFullYear() ? { year: 'numeric' } : {}), month: 'short', day: 'numeric' }).format(date)
}
const ActivityTime = ({ item }) => {
    const value = mediaDate(item)
    const date = new Date(value)
    if (!value || !Number.isFinite(date.getTime())) return <span className="Activity_time">—</span>
    return <time className="Activity_time" dateTime={date.toISOString()} title={date.toLocaleString('zh-CN')}>{relativeTime(value)}</time>
}

const ActivityPage = ({ mode }) => {
    const isFavorites = mode === 'favorites'
    const [items, setItems] = useState([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')
    const [pendingId, setPendingId] = useState('')
    const mounted = useRef(false)
    const scope = useRef(0)
    const requestId = useRef(0)
    const mutationPending = useRef(false)

    const loadItems = useCallback(async () => {
        const request = ++requestId.current
        const features = window.electronFeatures
        setLoading(true)
        try {
            let result
            if (isFavorites) result = await features?.getFavorites?.({ limit: 100 })
            else if (features?.getRecentActivity) result = await features.getRecentActivity({ limit: 100 })
            else result = (await features?.getHomeSummary?.({ limitPerSection: 100 }))?.recentItems
            if (!mounted.current || request !== requestId.current) return
            setItems(Array.isArray(result) ? result : [])
            setError('')
        } catch (loadError) {
            if (mounted.current && request === requestId.current) setError(loadError?.message || '无法读取媒体活动')
        } finally {
            if (mounted.current && request === requestId.current) setLoading(false)
        }
    }, [isFavorites])

    useEffect(() => {
        mounted.current = true
        scope.current += 1
        mutationPending.current = false
        setItems([])
        setPendingId('')
        setError('')
        loadItems()
        const cleanup = window.electronFeatures?.onMessage?.('library-updated', loadItems)
        window.addEventListener('utaha-library-refresh', loadItems)
        return () => {
            mounted.current = false
            scope.current += 1
            requestId.current += 1
            if (typeof cleanup === 'function') cleanup()
            window.removeEventListener('utaha-library-refresh', loadItems)
        }
    }, [loadItems])

    const groupedItems = useMemo(() => {
        if (isFavorites) return [{ label: '全部收藏', items }]
        const today = new Date()
        today.setHours(0, 0, 0, 0)
        const week = new Date(today)
        week.setDate(week.getDate() - 6)
        const groups = [{ label: '今天', items: [] }, { label: '最近 7 天', items: [] }, { label: '更早', items: [] }]
        ;[...items].sort((a, b) => timestamp(b) - timestamp(a)).forEach(item => {
            const time = timestamp(item)
            groups[time >= today.getTime() ? 0 : time >= week.getTime() ? 1 : 2].items.push(item)
        })
        return groups.filter(group => group.items.length)
    }, [isFavorites, items])

    const toggleFavorite = async item => {
        if (mutationPending.current || !window.electronFeatures?.setFavorite) return
        const currentScope = scope.current
        const key = itemKey(item)
        const favorite = !(isFavorites || item.favorite)
        mutationPending.current = true
        setPendingId(key)
        try {
            const result = await window.electronFeatures.setFavorite({ mediaId: item.id, path: mediaPath(item), type: mediaType(item), favorite })
            if (result?.status === 'error' || result?.success === false) throw new Error(result.message || '收藏状态更新失败')
            if (!mounted.current || scope.current !== currentScope) return
            // A library event may have started a read before the mutation completed.
            // Keep that stale result from restoring a just-removed favorite.
            requestId.current += 1
            setLoading(false)
            setItems(current => isFavorites && !favorite
                ? current.filter(candidate => itemKey(candidate) !== key)
                : current.map(candidate => itemKey(candidate) === key ? { ...candidate, favorite } : candidate))
            setError('')
        } catch (favoriteError) {
            if (mounted.current && scope.current === currentScope) setError(favoriteError?.message || '收藏状态更新失败')
        } finally {
            if (mounted.current && scope.current === currentScope) {
                mutationPending.current = false
                setPendingId('')
            }
        }
    }

    return (
        <main className={`Activity_page ${isFavorites ? 'is-favorites' : 'is-recent'}`}>
            <div className="Activity_content">
                <header className="Activity_header">
                    <div><h1>{isFavorites ? '收藏' : '最近'}</h1>{isFavorites && <span>{items.length} 个收藏</span>}</div>
                    <button type="button" onClick={loadItems} disabled={loading}><RefreshRoundedIcon aria-hidden="true" />{loading && items.length ? '刷新中…' : '刷新'}</button>
                </header>
                {error && <div className="Activity_notice" role="status">{error}</div>}
                {loading && !items.length ? <section className="Activity_loading" aria-label="正在加载"><span /><span /><span /><span /></section> : !items.length ? (
                    <section className="Activity_empty">
                        {isFavorites ? <FavoriteBorderRoundedIcon aria-hidden="true" /> : <ScheduleRoundedIcon aria-hidden="true" />}
                        <h2>{isFavorites ? '还没有收藏内容' : '还没有活动记录'}</h2>
                        <p>{isFavorites ? '点击媒体条目旁的爱心即可收藏。' : '播放音乐、视频或查看图片后，记录会显示在这里。'}</p>
                        <Link to="/">返回首页</Link>
                    </section>
                ) : groupedItems.map(group => (
                    <section className="Activity_group" key={group.label} aria-label={group.label}>
                        {!isFavorites && <div className="Activity_groupTitle"><h2>{group.label}</h2><span>{group.items.length} 项</span></div>}
                        <div className="Activity_grid">
                            {group.items.map((item, index) => {
                                const key = itemKey(item)
                                const favorite = isFavorites || Boolean(item.favorite)
                                const duration = Number(item.duration) * 1000 || Number(item.playback?.durationMs) || 0
                                return (
                                    <article className="Activity_card" key={key || index}>
                                        <Link className="Activity_link" to={mediaRoute(item)} state={{ mediaId: item.id, mediaPath: mediaPath(item), resume: true }} aria-label={`打开 ${mediaTitle(item)}`}>
                                            <span className="Activity_artworkFrame"><MediaArtwork item={item} badge={isFavorites} className="Activity_artwork" />{isFavorites && duration > 0 && <small className="Activity_duration">{mediaTime(duration)}</small>}</span>
                                            <span className="Activity_meta"><strong title={mediaTitle(item)}>{mediaTitle(item)}</strong><span title={mediaSubtitle(item)}>{typeLabel(item)} · {mediaSubtitle(item)}</span></span>
                                        </Link>
                                        {!isFavorites && <ActivityTime item={item} />}
                                        <button type="button" className={`Activity_favorite${favorite ? ' is-favorite' : ''}`} disabled={Boolean(pendingId)} onClick={() => toggleFavorite(item)} aria-label={`${favorite ? '取消收藏' : '收藏'} ${mediaTitle(item)}`} title={favorite ? '取消收藏' : '收藏'} aria-pressed={favorite}>
                                            {favorite ? <FavoriteRoundedIcon /> : <FavoriteBorderRoundedIcon />}
                                        </button>
                                    </article>
                                )
                            })}
                        </div>
                    </section>
                ))}
            </div>
        </main>
    )
}
export default ActivityPage
