import React, { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import AddRoundedIcon from '@mui/icons-material/AddRounded'
import SearchRoundedIcon from '@mui/icons-material/SearchRounded'
import PlayArrowRoundedIcon from '@mui/icons-material/PlayArrowRounded'
import MusicNoteRoundedIcon from '@mui/icons-material/MusicNoteRounded'
import MovieRoundedIcon from '@mui/icons-material/MovieRounded'
import ImageRoundedIcon from '@mui/icons-material/ImageRounded'
import { toFileUrl } from '../../utils/mediaUrl'
import './HomeGuide.scss'
const empty={counts:{music:0,video:0,photo:0},nowPlaying:null,continueItems:[],recentItems:[],recentAdded:[],libraries:{music:[],video:[],photo:[]}}
const types=[['music','音乐'],['video','视频'],['photo','图片']]
const pathOf=item=>item?.path||item?.src||item?.filename||''
const typeOf=item=>item?.type||item?.mediaType||(item?.src?'photo':'music')
const titleOf=item=>item?.title||item?.name||pathOf(item).split(/[\\/]/).pop()||'未命名媒体'
const array=value=>Array.isArray(value)?value:[]
function Artwork({item}){const[failed,setFailed]=useState(''),src=toFileUrl(item?.thumbnailUrl||item?.coverUrl||item?.thumb||(typeOf(item)==='photo'?pathOf(item):'')),Icon=typeOf(item)==='video'?MovieRoundedIcon:typeOf(item)==='photo'?ImageRoundedIcon:MusicNoteRoundedIcon;return <span className={`Home_artwork Home_artwork_${typeOf(item)}`}>{src&&src!==failed?<img src={src} alt="" onError={()=>setFailed(src)}/>:<Icon/>}</span>}
function Card({item,kind='standard'}){
    const position=Number(item?.playback?.positionMs??item?.positionMs??0),duration=Number(item?.playback?.durationMs??item?.durationMs??Number(item?.duration||0)*1000),percent=duration>0?Math.min(100,Math.max(0,position/duration*100)):0
    return <Link className={`Home_mediaItem Home_mediaItem_${kind}`} to={`/${typeOf(item)}`} state={{mediaId:item.id,mediaPath:pathOf(item),resume:kind==='continue'}}><Artwork item={item}/><span className="Home_mediaMeta"><strong title={titleOf(item)}>{titleOf(item)}</strong><small>{item.artist||item.album||({music:'音乐',video:'视频',photo:'图片'}[typeOf(item)])}</small>{kind==='continue'&&<><span className="Home_resume"><PlayArrowRoundedIcon/>{typeOf(item)==='video'?'继续观看':'继续播放'}</span>{duration>0&&<span className="Home_progressTrack" aria-label={`播放进度 ${Math.round(percent)}%`}><i style={{width:`${percent}%`}}/></span>}</>}</span></Link>
}
export default function HomeGuide(){
    const [summary,setSummary]=useState(empty),[loading,setLoading]=useState(true),[error,setError]=useState(''),[importing,setImporting]=useState(false),[open,setOpen]=useState(false),[query,setQuery]=useState(''),[results,setResults]=useState([]),[searching,setSearching]=useState(false)
    const live=useRef(true),searchRef=useRef(null),importRef=useRef(null),location=useLocation()
    const load=useCallback(async()=>{
        try{
            const f=window.electronFeatures;let data
            if(f?.getHomeSummary)data=await f.getHomeSummary({limitPerSection:12})
            else{
                const [m,v,p]=await Promise.all([f?.getMusicList?.(),f?.getVideoList?.(),f?.getImageListShowConfig?.()]);const libraries={music:array(m).map(x=>({...x,type:'music'})),video:array(v).map(x=>({...x,type:'video'})),photo:array(p?.slideImagesCache).map(x=>({...x,type:'photo'}))};data={...empty,libraries,counts:Object.fromEntries(types.map(([key])=>[key,libraries[key].length])),recentAdded:Object.values(libraries).flat().slice(0,8)}
            }
            if(live.current){setSummary({...empty,...data,counts:{...empty.counts,...data?.counts},continueItems:array(data?.continueItems),recentItems:array(data?.recentItems),recentAdded:array(data?.recentAdded)});setError('')}
        }catch(e){if(live.current)setError(e.message||'媒体库读取失败')}finally{if(live.current)setLoading(false)}
    },[])
    useEffect(()=>{live.current=true;load();const clean=['music-list-updated','video-list-updated','photo-list-updated','library-updated'].map(c=>window.electronFeatures?.onMessage?.(c,load));return()=>{live.current=false;clean.forEach(fn=>fn?.())}},[load])
    useEffect(()=>{if(location.state?.focusSearch)searchRef.current?.focus();if(location.state?.openImport)setOpen(true)},[location.state])
    useEffect(()=>{const close=e=>{if(!importRef.current?.contains(e.target))setOpen(false)};document.addEventListener('pointerdown',close);return()=>document.removeEventListener('pointerdown',close)},[])
    useEffect(()=>{
        const term=query.trim();if(term.length<2){setResults([]);setSearching(false);return undefined}
        let active=true;setSearching(true)
        const timer=window.setTimeout(()=>Promise.resolve(window.electronFeatures?.searchLibrary?.({query:term,types:['music','video','photo'],limit:30})||[]).then(list=>{if(active)setResults(array(list))}).catch(()=>{if(active)setError('搜索失败，请重试')}).finally(()=>{if(active)setSearching(false)}),220)
        return()=>{active=false;window.clearTimeout(timer)}
    },[query])
    const importFolder=async type=>{if(importing)return;setImporting(true);setOpen(false);try{const f=window.electronFeatures,fn={music:f?.importMusicFolder,video:f?.importVideoFolder,photo:f?.importPhotoFolder}[type];if(!fn)throw new Error('当前环境无法打开本地文件夹');await fn();await load()}catch(e){setError(e.message)}finally{if(live.current)setImporting(false)}}
    const continued=[summary.nowPlaying,...summary.continueItems].filter(Boolean).filter((x,i,list)=>list.findIndex(y=>(y.id||pathOf(y))===(x.id||pathOf(x)))===i).filter(x=>typeOf(x)!=='photo').slice(0,2)
    const total=Object.values(summary.counts).reduce((sum,n)=>sum+Number(n||0),0)
    return <main className="Home_container" aria-busy={loading}><div className="Home_content"><header className="Home_header"><h1>首页</h1><div className="Home_commands"><div className="Home_searchWrap"><SearchRoundedIcon/><input ref={searchRef} type="search" aria-label="搜索媒体库" placeholder="搜索标题、艺术家或文件名" value={query} onChange={e=>setQuery(e.target.value)} onKeyDown={e=>{if(e.key==='Escape')setQuery('')}}/>{query.trim().length>=2&&<div className="Home_searchResults" aria-label="搜索结果">{searching?<p>正在搜索…</p>:!results.length?<p>没有匹配的媒体</p>:results.map(item=><Link key={item.id||pathOf(item)} to={`/${typeOf(item)}`} state={{mediaId:item.id,mediaPath:pathOf(item)}} onClick={()=>setQuery('')}><Artwork item={item}/><span>{titleOf(item)}</span></Link>)}</div>}</div><div className="Home_importWrap" ref={importRef}><button type="button" className="Ui_button primary" disabled={importing} aria-expanded={open} onClick={()=>setOpen(v=>!v)}><AddRoundedIcon/>{importing?'正在导入…':'导入媒体'}</button>{open&&<div className="Home_importMenu" role="menu">{types.map(([type,label])=><button type="button" role="menuitem" key={type} onClick={()=>importFolder(type)}>添加{label}文件夹</button>)}</div>}</div></div></header>
        <div className="Home_libraryLinks">{types.map(([type,label])=><Link to={`/${type}`} key={type}>{label}<strong>{summary.counts[type]||0}</strong></Link>)}</div>
        {error&&<div className="Home_notice" role="status">{error}<button type="button" onClick={load}>重试</button></div>}
        {loading?<div className="Home_loading" aria-label="正在读取媒体库"><span/><span/><span/></div>:!total?<section className="Home_empty"><MusicNoteRoundedIcon/><h2>添加本地媒体</h2><div>{types.map(([type,label])=><button type="button" className="Ui_button" key={type} disabled={importing} onClick={()=>importFolder(type)}>添加{label}文件夹</button>)}</div></section>:<>{!!continued.length&&<section><div className="Home_sectionHeader"><h2>继续播放</h2></div><div className="Home_continueGrid">{continued.map(item=><Card item={item} key={item.id||pathOf(item)} kind="continue"/>)}</div></section>}<div className="Home_bottom"><section><div className="Home_sectionHeader"><h2>最近加入</h2></div><div className="Home_artGrid">{summary.recentAdded.slice(0,6).map(item=><Card key={item.id||pathOf(item)} item={item}/>)}</div>{!summary.recentAdded.length&&<p className="Ui_muted">暂无最近加入的媒体</p>}</section><section className="Home_recent"><div className="Home_sectionHeader"><h2>最近使用</h2><Link to="/recent">全部 →</Link></div>{summary.recentItems.slice(0,5).map(item=><Card key={item.id||pathOf(item)} item={item} kind="recent"/>)}{!summary.recentItems.length&&<p className="Ui_muted">暂无记录</p>}</section></div></>}
    </div></main>
}
