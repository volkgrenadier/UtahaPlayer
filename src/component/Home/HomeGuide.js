import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import AudiotrackRoundedIcon from '@mui/icons-material/AudiotrackRounded'
import FolderOpenRoundedIcon from '@mui/icons-material/FolderOpenRounded'
import ImageRoundedIcon from '@mui/icons-material/ImageRounded'
import MovieRoundedIcon from '@mui/icons-material/MovieRounded'
import PlayArrowRoundedIcon from '@mui/icons-material/PlayArrowRounded'
import ArrowOutwardRoundedIcon from '@mui/icons-material/ArrowOutwardRounded'
import MediaArtwork from '../Library/MediaArtwork'
import { importMediaFolder, mediaPath, mediaRoute, mediaSubtitle, mediaTime, mediaTitle, mediaType, playbackProgress } from '../../utils/mediaPresentation'
import './HomeGuide.scss'

const EMPTY_SUMMARY = { counts: { music: 0, video: 0, photo: 0 }, nowPlaying: null, continueItems: [], recentItems: [], recentAdded: [], libraries: { music: [], video: [], photo: [] } }
const LIBRARIES = [
    { type: 'music', title: '音乐', route: '/music', Icon: AudiotrackRoundedIcon },
    { type: 'video', title: '视频', route: '/video', Icon: MovieRoundedIcon },
    { type: 'photo', title: '图片', route: '/photo', Icon: ImageRoundedIcon }
]
const safeArray = value => Array.isArray(value) ? value : []
const uniqueItems = items => items.filter((item, index) => items.findIndex(candidate => (candidate.id || mediaPath(candidate)) === (item.id || mediaPath(item))) === index)
const legacySummary = async features => {
    const values = await Promise.allSettled([features?.getMusicList?.(), features?.getVideoList?.(), features?.getImageListShowConfig?.()])
    const music = safeArray(values[0].value).map(item => ({ ...item, type: 'music' }))
    const video = safeArray(values[1].value).map(item => ({ ...item, type: 'video' }))
    const photo = safeArray(values[2].value?.slideImagesCache).map(item => ({ ...item, type: 'photo' }))
    return { ...EMPTY_SUMMARY, counts: { music: music.length, video: video.length, photo: photo.length }, recentAdded: [...music, ...video, ...photo].slice(0, 6), libraries: { music, video, photo } }
}
const MediaCard = ({ item, kind = 'standard' }) => {
    const progress = playbackProgress(item)
    return (
        <Link className={`Home_mediaItem Home_mediaItem_${kind} Home_mediaItem_${mediaType(item)}`} to={mediaRoute(item)} state={{ mediaId: item.id, mediaPath: mediaPath(item), resume: kind === 'continue' }}>
            <MediaArtwork item={item} badge={kind === 'standard'} />
            <span className="Home_mediaMeta">
                {kind === 'continue' && <small className="Home_continueType">{mediaType(item) === 'video' ? '视频' : '音乐'}</small>}
                <strong title={mediaTitle(item)}>{mediaTitle(item)}</strong>
                <span title={mediaSubtitle(item)}>{mediaSubtitle(item)}</span>
                {kind === 'continue' && <>
                    <span className="Home_resume"><span><PlayArrowRoundedIcon />{mediaType(item) === 'video' ? '继续观看' : '继续播放'}</span>{progress.duration > 0 && <small>{mediaTime(progress.position)} / {mediaTime(progress.duration)}</small>}</span>
                    {progress.duration > 0 && <span className="Home_progressTrack" aria-label={`播放进度 ${Math.round(progress.percent)}%`}><span style={{ width: `${progress.percent}%` }} /></span>}
                </>}
            </span>
            {kind === 'recent' && <ArrowOutwardRoundedIcon className="Home_openIcon" aria-hidden="true" />}
        </Link>
    )
}
const SectionTitle = ({ number, children, more }) => <div className="Home_sectionHeader"><h2><span>{number}</span>{children}</h2>{more && <Link to={more}>全部<ArrowOutwardRoundedIcon /></Link>}</div>

const HomeGuide = () => {
    const [summary, setSummary] = useState(EMPTY_SUMMARY)
    const [loading, setLoading] = useState(true)
    const [loadError, setLoadError] = useState('')
    const [importing, setImporting] = useState(false)
    const mountedRef = useRef(true)
    const loadSummary = useCallback(async () => {
        try {
            const features = window.electronFeatures
            const result = typeof features?.getHomeSummary === 'function' ? await features.getHomeSummary({ limitPerSection: 12 }) : await legacySummary(features)
            if (!mountedRef.current) return
            setSummary({ ...EMPTY_SUMMARY, ...result, counts: { ...EMPTY_SUMMARY.counts, ...result?.counts }, continueItems: safeArray(result?.continueItems), recentItems: safeArray(result?.recentItems), recentAdded: safeArray(result?.recentAdded), libraries: { ...EMPTY_SUMMARY.libraries, ...result?.libraries } })
            setLoadError('')
        } catch (error) { if (mountedRef.current) setLoadError(error?.message || '媒体库读取失败') }
        finally { if (mountedRef.current) setLoading(false) }
    }, [])
    useEffect(() => {
        mountedRef.current = true
        loadSummary()
        const cleanups = ['music-list-updated', 'video-list-updated', 'photo-list-updated', 'library-updated'].map(channel => window.electronFeatures?.onMessage?.(channel, loadSummary)).filter(cleanup => typeof cleanup === 'function')
        window.addEventListener('utaha-library-refresh', loadSummary)
        return () => { mountedRef.current = false; cleanups.forEach(cleanup => cleanup()); window.removeEventListener('utaha-library-refresh', loadSummary) }
    }, [loadSummary])
    const handleImport = async type => {
        setImporting(true)
        try { await importMediaFolder(type); await loadSummary() }
        catch (error) { if (mountedRef.current) setLoadError(error?.message || '导入媒体失败') }
        finally { if (mountedRef.current) setImporting(false) }
    }
    const totalCount = Object.values(summary.counts).reduce((sum, value) => sum + Number(value || 0), 0)
    const continueItems = useMemo(() => uniqueItems([summary.nowPlaying, ...summary.continueItems].filter(item => item && ['music', 'video'].includes(mediaType(item)))).slice(0, 2), [summary.nowPlaying, summary.continueItems])
    const recentAdded = summary.recentAdded.length ? summary.recentAdded : Object.values(summary.libraries).flatMap(safeArray)
    return (
        <main className="Home_container" aria-busy={loading}><div className="Home_content">
            <header className="Home_header"><h1>首页</h1><div className="Home_libraryLinks" aria-label="媒体库入口">{LIBRARIES.map(({ type, title, route, Icon }) => <Link to={route} key={type}><Icon /><span>{title}</span><strong>{summary.counts[type] || 0}</strong></Link>)}</div></header>
            {loadError && <div className="Home_notice" role="status">{loadError}</div>}
            {loading ? <section className="Home_loading" aria-label="正在读取媒体库"><span /><span /><span /></section> : !totalCount ? (
                <section className="Home_empty"><FolderOpenRoundedIcon /><h2>媒体库为空</h2><p>添加音乐、视频或图片文件夹。</p><div className="Home_emptyShortcuts">{LIBRARIES.map(({ type, title, Icon }) => <button type="button" key={type} disabled={importing} onClick={() => handleImport(type)}><Icon />{importing ? '正在导入…' : `添加${title}文件夹`}</button>)}</div></section>
            ) : <>
                {continueItems.length > 0 && <section aria-label="继续播放"><SectionTitle number="01">继续播放</SectionTitle><div className="Home_continueGrid">
                    {continueItems.map(item => <MediaCard key={item.id || mediaPath(item)} item={item} kind="continue" />)}
                    {continueItems.length === 1 && <div className="Home_browseCard"><h3>浏览媒体库</h3>{LIBRARIES.filter(({ type }) => summary.counts[type] > 0).map(({ type, title, route, Icon }) => <Link to={route} key={type}><Icon />{title}<ArrowOutwardRoundedIcon /></Link>)}</div>}
                </div></section>}
                <div className={`Home_bottom${!summary.recentItems.length ? ' Home_bottom_full' : ''}`}>
                    <section aria-label="最近加入"><SectionTitle number={continueItems.length ? '02' : '01'}>最近加入</SectionTitle><div className="Home_artGrid">{recentAdded.slice(0, 6).map((item, index) => <MediaCard key={item.id || mediaPath(item) || index} item={item} />)}</div>{!recentAdded.length && <p className="Home_noRecent">暂无最近加入的内容</p>}</section>
                    {summary.recentItems.length > 0 && <section className="Home_recent" aria-label="最近使用"><SectionTitle number={continueItems.length ? '03' : '02'} more="/recent">最近使用</SectionTitle><div>{summary.recentItems.slice(0, 5).map((item, index) => <MediaCard key={item.id || mediaPath(item) || index} item={item} kind="recent" />)}</div></section>}
                </div>
            </>}
        </div></main>
    )
}
export default HomeGuide
