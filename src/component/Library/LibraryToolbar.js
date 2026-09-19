import React, { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import AddRoundedIcon from '@mui/icons-material/AddRounded'
import SearchRoundedIcon from '@mui/icons-material/SearchRounded'
import KeyboardArrowDownRoundedIcon from '@mui/icons-material/KeyboardArrowDownRounded'
import AudiotrackRoundedIcon from '@mui/icons-material/AudiotrackRounded'
import MovieRoundedIcon from '@mui/icons-material/MovieRounded'
import ImageRoundedIcon from '@mui/icons-material/ImageRounded'
import CloseRoundedIcon from '@mui/icons-material/CloseRounded'
import { importMediaFolder, mediaPath, mediaRoute, mediaSubtitle, mediaTitle } from '../../utils/mediaPresentation'
import MediaArtwork from './MediaArtwork'
import './LibraryToolbar.scss'

const LibraryToolbar = () => {
    const location = useLocation()
    const [query, setQuery] = useState('')
    const [results, setResults] = useState([])
    const [searching, setSearching] = useState(false)
    const [searchOpen, setSearchOpen] = useState(false)
    const [searchError, setSearchError] = useState('')
    const [importOpen, setImportOpen] = useState(false)
    const [importing, setImporting] = useState(false)
    const [notice, setNotice] = useState('')
    const toolbarRef = useRef(null)
    const searchRef = useRef(null)
    const importRef = useRef(null)
    const mountedRef = useRef(true)
    const pageName = { '/': '首页', '/music': '音乐', '/video': '视频', '/photo': '图片', '/collect': '收藏', '/recent': '最近', '/resently': '最近' }[location.pathname] || '媒体库'

    useEffect(() => {
        mountedRef.current = true
        const outside = event => {
            if (!toolbarRef.current?.contains(event.target)) { setSearchOpen(false); setImportOpen(false) }
        }
        document.addEventListener('pointerdown', outside)
        return () => { mountedRef.current = false; document.removeEventListener('pointerdown', outside) }
    }, [])

    useEffect(() => { setQuery(''); setSearchOpen(false); setImportOpen(false) }, [location.key])
    useEffect(() => {
        if (importOpen) toolbarRef.current?.querySelector('.LibraryToolbar_importMenu button')?.focus()
    }, [importOpen])
    useEffect(() => {
        const term = query.trim()
        let active = true
        setResults([])
        setSearchError('')
        if (term.length < 2) { setSearching(false); return undefined }
        setSearching(true)
        const timer = window.setTimeout(async () => {
            try {
                if (typeof window.electronFeatures?.searchLibrary !== 'function') throw new Error('当前环境不支持媒体搜索')
                const found = await window.electronFeatures.searchLibrary({ query: term, types: ['music', 'video', 'photo'], limit: 30 })
                if (active) setResults(Array.isArray(found) ? found : [])
            } catch (error) {
                if (active) setSearchError(error?.message || '搜索失败')
            } finally { if (active) setSearching(false) }
        }, 220)
        return () => { active = false; window.clearTimeout(timer) }
    }, [query])

    const handleImport = async type => {
        setImportOpen(false)
        setImporting(true)
        setNotice('')
        try { await importMediaFolder(type) }
        catch (error) { if (mountedRef.current) setNotice(error?.message || '导入媒体失败') }
        finally { if (mountedRef.current) setImporting(false) }
    }
    const handleKeys = event => {
        if (event.key === 'Escape') {
            event.stopPropagation()
            if (importOpen) { importRef.current?.focus(); setImportOpen(false) }
            else if (searchOpen) { searchRef.current?.focus(); setSearchOpen(false) }
        }
        if (!['ArrowDown', 'ArrowUp'].includes(event.key)) return
        const selectors = importOpen ? '.LibraryToolbar_importMenu button' : '.LibraryToolbar_results a'
        const options = [...(toolbarRef.current?.querySelectorAll(selectors) || [])]
        if (!options.length || (!importOpen && !searchOpen)) return
        event.preventDefault()
        const index = options.indexOf(document.activeElement)
        const next = index < 0 ? (event.key === 'ArrowDown' ? 0 : options.length - 1) : (index + (event.key === 'ArrowDown' ? 1 : -1) + options.length) % options.length
        options[next].focus()
    }

    return (
        <div className="LibraryToolbar" ref={toolbarRef} onKeyDown={handleKeys}>
            <span className="LibraryToolbar_breadcrumb">我的媒体 <span>/ {pageName}</span></span>
            <div className="LibraryToolbar_search">
                <SearchRoundedIcon aria-hidden="true" />
                <input ref={searchRef} type="search" value={query} onChange={event => { setQuery(event.target.value); setSearchOpen(true); setImportOpen(false) }} onFocus={() => setSearchOpen(true)} placeholder="搜索标题、艺术家或文件名" aria-label="搜索媒体库" aria-controls={searchOpen && query.trim().length >= 2 ? 'library-search-results' : undefined} />
                {searchOpen && query.trim().length >= 2 && (
                    <div className="LibraryToolbar_results" id="library-search-results" role="region" aria-label="搜索结果">
                        {searching ? <p role="status">正在搜索…</p> : searchError ? <p role="status">{searchError}</p> : !results.length ? <p role="status">没有找到匹配内容</p> : results.map((item, index) => (
                            <Link key={item.id || mediaPath(item) || index} to={mediaRoute(item)} state={{ mediaId: item.id, mediaPath: mediaPath(item) }} onClick={() => { setSearchOpen(false); setQuery('') }}>
                                <MediaArtwork item={item} /><span><strong>{mediaTitle(item)}</strong><small>{mediaSubtitle(item)}</small></span>
                            </Link>
                        ))}
                    </div>
                )}
            </div>
            <div className="LibraryToolbar_import">
                <button ref={importRef} type="button" className="LibraryToolbar_importButton" disabled={importing} aria-expanded={importOpen} aria-controls={importOpen ? 'library-import-menu' : undefined} onClick={() => { setImportOpen(value => !value); setSearchOpen(false) }}>
                    <AddRoundedIcon aria-hidden="true" />{importing ? '正在导入…' : '导入媒体'}<KeyboardArrowDownRoundedIcon aria-hidden="true" />
                </button>
                {importOpen && <div id="library-import-menu" className="LibraryToolbar_importMenu" aria-label="导入媒体选项">
                    <button onClick={() => handleImport('music')}><AudiotrackRoundedIcon />添加音乐文件夹</button>
                    <button onClick={() => handleImport('video')}><MovieRoundedIcon />添加视频文件夹</button>
                    <button onClick={() => handleImport('photo')}><ImageRoundedIcon />添加图片文件夹</button>
                </div>}
            </div>
            {notice && <div className="LibraryToolbar_notice" role="status">{notice}<button aria-label="关闭提示" onClick={() => setNotice('')}><CloseRoundedIcon /></button></div>}
        </div>
    )
}

export default LibraryToolbar
