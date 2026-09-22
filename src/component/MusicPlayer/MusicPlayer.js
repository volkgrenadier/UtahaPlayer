import React, { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import PlayArrowIcon from '@mui/icons-material/PlayArrow'
import PauseIcon from '@mui/icons-material/Pause'
import SkipPreviousIcon from '@mui/icons-material/SkipPrevious'
import SkipNextIcon from '@mui/icons-material/SkipNext'
import ShuffleIcon from '@mui/icons-material/Shuffle'
import RepeatIcon from '@mui/icons-material/Repeat'
import RepeatOneIcon from '@mui/icons-material/RepeatOne'
import VolumeUpIcon from '@mui/icons-material/VolumeUp'
import VolumeOffIcon from '@mui/icons-material/VolumeOff'
import QueueMusicIcon from '@mui/icons-material/QueueMusic'
import CloseIcon from '@mui/icons-material/Close'
import LinkIcon from '@mui/icons-material/Link'
import AlbumIcon from '@mui/icons-material/Album'
import LyricsOutlinedIcon from '@mui/icons-material/LyricsOutlined'
import OpenInFullIcon from '@mui/icons-material/OpenInFull'
import ArrowBackIcon from '@mui/icons-material/ArrowBack'
import AddIcon from '@mui/icons-material/Add'
import FavoriteBorderIcon from '@mui/icons-material/FavoriteBorder'
import FavoriteIcon from '@mui/icons-material/Favorite'
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline'
import MusicNoteIcon from '@mui/icons-material/MusicNote'
import { useMusicPlayer } from '../../context/MusicPlayerContext'
import { useUI } from '../../ui/UIContext'
import { toFileUrl } from '../../utils/mediaUrl'
import { findRequestedMedia } from '../../utils/mediaSelection'
import { useNotification } from '../../utils/NotificationProvider'
import VinylPlayer from './VinylPlayer'
import ImmersiveLyricsView from './ImmersiveLyricsView'
import LayoutPlayer from '../../ui/LayoutPlayer'
import './MusicPlayer.scss'
const MODES=[['sequential play','顺序播放',RepeatIcon],['shuffle','随机播放',ShuffleIcon],['single loop','单曲循环',RepeatOneIcon]]
const time=v=>Number.isFinite(v)&&v>0?`${Math.floor(v/60)}:${String(Math.floor(v%60)).padStart(2,'0')}`:'0:00'
const same=(a,b)=>Boolean(a&&b&&((a.id&&a.id===b.id)||(a.path&&a.path===b.path)))
function Cover({song}){const [failed,setFailed]=useState('');const src=toFileUrl(song?.coverUrl||song?.thumbnailUrl||'');return src&&failed!==src?<img src={src} alt="" onError={()=>setFailed(src)}/>:<MusicNoteIcon />}
export default function MusicPlayer(){
    const player=useMusicPlayer(),ui=useUI(),{notify:notifications}=useNotification(),navigate=useNavigate(),location=useLocation()
    const {musicList,currentMusic,isPlaying,isMuted,currentMode,currentTime,totalTime,progress,volumeLevel,lyrics,togglePlay,selectMusic,playPrevious,playNext,seekToTime,seekToProgress,applyVolume,toggleMute,setPlaybackMode,selectLyricsFile}=player
    const [effect,setEffect]=useState('VinylPlayer'),[queueOpen,setQueueOpen]=useState(false),[query,setQuery]=useState(''),[managing,setManaging]=useState(false),[busy,setBusy]=useState(false),[addOpen,setAddOpen]=useState(false),[idle,setIdle]=useState(false),[favorite,setFavorite]=useState(false)
    const queueRef=useRef(null),queueToggle=useRef(null),effectTouched=useRef(false),routeHandled=useRef(''),idleTimer=useRef(null)
    const mode=MODES.find(m=>m[0]===currentMode)||MODES[0],ModeIcon=mode[2]
    const layout=ui.preferences.layouts.find(l=>l.id===ui.preferences.activeLayout)
    useEffect(()=>{let active=true;Promise.resolve(window.electronFeatures?.getUserConfig?.('music')).then(config=>{if(active&&!effectTouched.current&&['VinylPlayer','ImmersiveLyrics'].includes(config?.playerEffect))setEffect(config.playerEffect)}).catch(()=>{});return()=>{active=false}},[])
    useEffect(()=>{setFavorite(Boolean(currentMusic?.favorite))},[currentMusic])
    useEffect(()=>{
        const id=location.state?.mediaId,path=location.state?.mediaPath,key=`${location.key}:${id||path||''}`
        if((!id&&!path)||!musicList.length||routeHandled.current===key)return
        const requested=findRequestedMedia(musicList,{mediaId:id,mediaPath:path})
        if(requested){routeHandled.current=key;selectMusic(requested,{autoplay:Boolean(location.state?.resume)})}
    },[location.key,location.state,musicList,selectMusic])
    useEffect(()=>{
        const outside=e=>{if(queueOpen&&!queueRef.current?.contains(e.target)&&!queueToggle.current?.contains(e.target)&&!e.target.closest?.('[role="dialog"],[role="alertdialog"]'))setQueueOpen(false)}
        const escape=e=>{if(e.key==='Escape'&&queueOpen){e.preventDefault();e.stopPropagation();setQueueOpen(false);queueToggle.current?.focus()}}
        document.addEventListener('pointerdown',outside);document.addEventListener('keydown',escape)
        return()=>{document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',escape)}
    },[queueOpen])
    useEffect(()=>{window.clearTimeout(idleTimer.current);setIdle(false);if(isPlaying&&ui.focus)idleTimer.current=window.setTimeout(()=>setIdle(true),2400);return()=>window.clearTimeout(idleTimer.current)},[isPlaying,ui.focus])
    const wake=()=>{setIdle(false);window.clearTimeout(idleTimer.current);if(isPlaying&&ui.focus)idleTimer.current=window.setTimeout(()=>setIdle(true),2400)}
    const changeEffect=value=>{effectTouched.current=true;setEffect(value);window.electronFeatures?.setMusicPlayerEffect?.(value);ui.patch({activeLayout:''}).catch(()=>{})}
    const importMusic=async folder=>{
        if(busy)return;setBusy(true);setAddOpen(false)
        try{
            const f=window.electronFeatures
            if(folder){if(!f?.importMusicFolder)throw new Error('无法打开本地文件夹');await f.importMusicFolder()}
            else{if(!f?.selectAudioFiles)throw new Error('无法打开本地音乐');const files=await f.selectAudioFiles();if(files?.length){const tracks=await f.getAudioInfo(files);if(!tracks?.length)throw new Error('所选音频无法读取');await f.addMusicToLibrary(tracks);selectMusic(tracks[0])}}
        }catch(error){ui.notify(error.message)}finally{setBusy(false)}
    }
    const linkLyrics=async()=>{if(!currentMusic||busy)return;setBusy(true);try{if(!await selectLyricsFile())ui.notify('未选择歌词或歌词格式不正确')}catch(error){ui.notify(error.message)}finally{setBusy(false)}}
    const favoriteTrack=async()=>{try{const result=await window.electronFeatures?.setFavorite?.({mediaId:currentMusic?.id,path:currentMusic?.path,type:'music',favorite:!favorite});if(!result||result.status==='error')throw new Error(result?.message||'收藏更新失败');setFavorite(!favorite)}catch(error){ui.notify(error.message)}}
    const remove=(e,song)=>notifications.popoverNotify.info(e,`从媒体库移除“${song.title||'未命名音乐'}”？不会删除源文件。`,{confirmText:'移除',cancelText:'取消',onConfirm:async()=>{try{if(same(song,currentMusic)){if(musicList.length>1)playNext();else player.pause?.()}await window.electronFeatures?.removeMusicFromLibrary?.(song.id)}catch(error){ui.notify(error.message)}},onCancel:()=>{}})
    const filtered=musicList.filter(song=>`${song.title||''} ${song.artist||''} ${song.album||''}`.toLocaleLowerCase().includes(query.toLocaleLowerCase()))
    return <div className={`MusicPlayer_container${ui.focus?' is-focus':''}${idle&&!queueOpen&&!addOpen?' is-idle':''}`} onPointerMove={wake} onFocusCapture={wake} onPointerUp={e=>{const b=e.target.closest?.('button');if(b&&e.currentTarget.contains(b))b.blur()}}>
        <header className="MusicPlayer_header"><div className="MusicPlayer_headerLeft">{ui.focus?<button type="button" className="Ui_button" onClick={()=>ui.setFocus(false)}><ArrowBackIcon />返回</button>:<h1>音乐</h1>}<div className="MusicPlayer_effects"><button type="button" aria-pressed={effect==='VinylPlayer'} onClick={()=>changeEffect('VinylPlayer')}><AlbumIcon />唱片</button><button type="button" aria-pressed={effect==='ImmersiveLyrics'} onClick={()=>changeEffect('ImmersiveLyrics')}><LyricsOutlinedIcon />歌词</button></div></div><div className="MusicPlayer_headerRight"><button type="button" className="Ui_button" disabled={busy} aria-expanded={addOpen} onClick={()=>setAddOpen(v=>!v)}><AddIcon />添加</button>{ui.focus?<button type="button" className="Ui_button" onClick={()=>navigate('/music/style',{state:{preset:effect}})}>编辑当前样式</button>:<button type="button" className="Ui_button" onClick={()=>ui.setFocus(true)}><OpenInFullIcon />专注播放</button>}</div>{addOpen&&<div className="MusicPlayer_addMenu" role="menu"><button type="button" role="menuitem" onClick={()=>importMusic(false)}>添加音乐文件</button><button type="button" role="menuitem" onClick={()=>importMusic(true)}>添加音乐文件夹</button></div>}</header>
        <div className="MusicPlayer_display_container">{ui.focus&&layout?<LayoutPlayer layout={layout} fit={ui.preferences.layoutFit}/>:effect==='VinylPlayer'?<VinylPlayer isPlaying={isPlaying} labelColor="var(--utaha-accent, #9d2f5c)" coverImage={currentMusic?.coverUrl||currentMusic?.thumbnailUrl} onTogglePlay={currentMusic?togglePlay:null} title={currentMusic?.title||'未选择音乐'} artist={currentMusic?.artist||''} album={currentMusic?.album||''}/>:<ImmersiveLyricsView albumColor={currentMusic?.color||'#6d3155'} secondaryColor={currentMusic?.secondaryColor||'#30223a'} title={currentMusic?.title||'未选择音乐'} artist={currentMusic?.artist||'未知艺术家'} lyrics={lyrics} currentTime={currentTime} onSeek={seekToTime}/>}{!currentMusic&&<div className="MusicPlayer_emptyActions"><button type="button" className="Ui_button primary" disabled={busy} onClick={()=>importMusic(false)}>添加音乐文件</button><button type="button" className="Ui_button" disabled={busy} onClick={()=>importMusic(true)}>添加音乐文件夹</button></div>}</div>
        <footer className={`MusicPlayer_controller_outer_container${ui.focus&&layout?' MusicPlayer_customFallback':''}`}><div className="MusicPlayer_info_container"><span className="MusicPlayer_info_cover_container"><Cover song={currentMusic}/></span><div><strong title={currentMusic?.title}>{currentMusic?.title||'未选择音乐'}</strong><small>{currentMusic?.artist||'—'}</small></div><button type="button" className="Ui_iconButton" disabled={!currentMusic} aria-label={favorite?'取消收藏当前歌曲':'收藏当前歌曲'} onClick={favoriteTrack}>{favorite?<FavoriteIcon/>:<FavoriteBorderIcon/>}</button></div><div className="MusicPlayer_controller_container"><div className="MusicPlayer_controls"><button type="button" className="Ui_iconButton" title={mode[1]} aria-label={mode[1]} onClick={()=>setPlaybackMode(MODES[(MODES.indexOf(mode)+1)%MODES.length][0])}><ModeIcon/></button><button type="button" className="Ui_iconButton" disabled={!currentMusic} aria-label="上一首" onClick={playPrevious}><SkipPreviousIcon/></button><button type="button" className="MusicPlayer_playButton" disabled={!currentMusic} aria-label={isPlaying?'暂停':'播放'} onClick={togglePlay}>{isPlaying?<PauseIcon/>:<PlayArrowIcon/>}</button><button type="button" className="Ui_iconButton" disabled={!currentMusic} aria-label="下一首" onClick={playNext}><SkipNextIcon/></button><button type="button" className="Ui_iconButton" aria-label={effect==='VinylPlayer'?'切换为沉浸式歌词':'切换为唱片播放'} onClick={()=>changeEffect(effect==='VinylPlayer'?'ImmersiveLyrics':'VinylPlayer')}>{effect==='VinylPlayer'?<LyricsOutlinedIcon/>:<AlbumIcon/>}</button></div><div className="MusicPlayer_progressRow"><small>{time(currentTime)}</small><input type="range" min="0" max="100" step="0.1" value={Number.isFinite(progress)?Math.max(0,Math.min(100,progress)):0} disabled={!currentMusic||!Number.isFinite(totalTime)||totalTime<=0} aria-label="音乐播放进度" aria-valuetext={`${time(currentTime)} / ${time(totalTime)}`} onChange={e=>seekToProgress(Number(e.target.value))}/><small>{time(totalTime)}</small></div></div><div className="MusicPlayer_rightControls">{ui.focus&&layout&&!layout.nodes.some(n=>n.type==='controls'&&!n.hidden)&&<button type="button" className="Ui_iconButton MusicPlayer_fallbackPlay" disabled={!currentMusic} aria-label={isPlaying?'暂停':'播放'} onClick={togglePlay}>{isPlaying?<PauseIcon/>:<PlayArrowIcon/>}</button>}<button type="button" className="Ui_iconButton" disabled={!currentMusic||busy} aria-label="关联歌词" onClick={linkLyrics}><LinkIcon/></button><button type="button" className="Ui_iconButton" aria-label={isMuted?'取消静音':'静音'} onClick={toggleMute}>{isMuted?<VolumeOffIcon/>:<VolumeUpIcon/>}</button><input type="range" min="0" max="100" value={volumeLevel} aria-label="音乐音量" onChange={e=>applyVolume(e.target.value)} onPointerUp={e=>applyVolume(e.currentTarget.value,{persist:true})} onKeyUp={e=>applyVolume(e.currentTarget.value,{persist:true})}/><button type="button" ref={queueToggle} className="Ui_iconButton MusicPlayer_playlist_button" aria-label="播放列表" aria-expanded={queueOpen} onClick={()=>setQueueOpen(v=>!v)}><QueueMusicIcon/></button></div></footer>
        {queueOpen&&<aside ref={queueRef} className="MusicPlayer_playlist" role="dialog" aria-label="播放列表"><header><h2>播放列表 <small>{musicList.length}</small></h2><button type="button" className="Ui_iconButton" aria-label="关闭音乐播放列表" onClick={()=>{setQueueOpen(false);queueToggle.current?.focus()}}><CloseIcon/></button></header><div className="MusicPlayer_queueSearch"><input type="search" aria-label="搜索播放列表" placeholder="搜索歌曲、艺术家" value={query} onChange={e=>setQuery(e.target.value)}/><button type="button" className="Ui_button" aria-pressed={managing} onClick={()=>setManaging(v=>!v)}>管理</button></div><div className="MusicPlayer_queueItems">{filtered.map(song=><div className={`MusicPlayer_queueItem${same(song,currentMusic)?' is-current':''}`} key={song.id||song.path}><button type="button" className="MusicPlayer_queueSelect" aria-label={`播放 ${song.title||'未命名音乐'}`} onClick={()=>selectMusic(song)}><span className="MusicPlayer_queueCover"><Cover song={song}/></span><span><strong>{song.title||'未命名音乐'}</strong><small>{song.artist||'未知艺术家'}{song.album?` · ${song.album}`:''}</small></span><small>{same(song,currentMusic)&&isPlaying?'♫':time(Number(song.duration))}</small></button>{managing&&<button type="button" className="Ui_iconButton" aria-label={`从媒体库移除 ${song.title||'未命名音乐'}`} onClick={e=>remove(e,song)}><DeleteOutlineIcon/></button>}</div>)}{!filtered.length&&<p className="Ui_muted MusicPlayer_queueEmpty">{musicList.length?'没有匹配的歌曲':'暂无音乐'}</p>}</div><footer><button type="button" className="Ui_button" disabled={busy} onClick={()=>importMusic(false)}>添加音乐文件</button></footer></aside>}
    </div>
}
