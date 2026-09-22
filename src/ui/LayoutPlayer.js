import React, { useEffect, useRef, useState } from 'react'
import PlayArrowIcon from '@mui/icons-material/PlayArrow'
import PauseIcon from '@mui/icons-material/Pause'
import SkipNextIcon from '@mui/icons-material/SkipNext'
import SkipPreviousIcon from '@mui/icons-material/SkipPrevious'
import VolumeUpIcon from '@mui/icons-material/VolumeUp'
import MusicNoteIcon from '@mui/icons-material/MusicNote'
import { useMusicPlayer } from '../context/MusicPlayerContext'
import { toFileUrl } from '../utils/mediaUrl'
import VinylPlayer from '../component/MusicPlayer/VinylPlayer'
import './PlayerStudio.scss'
const time=n=>Number.isFinite(n)&&n>=0?`${Math.floor(n/60)}:${String(Math.floor(n%60)).padStart(2,'0')}`:'0:00'
function Artwork({source}){const[failed,setFailed]=useState('');return source&&failed!==source?<img src={source} alt="专辑封面" onError={()=>setFailed(source)}/>:<MusicNoteIcon/>}
function NodeContent({node:n,player:p,width,height}){
    const cover=toFileUrl(p.currentMusic?.coverUrl||p.currentMusic?.thumbnailUrl||'')
    switch(n.type){
        case 'deck':{const w=Math.min(width,height*1.38),h=w/1.38;return <VinylPlayer standalone isPlaying={p.isPlaying} coverImage={cover} onTogglePlay={p.currentMusic?p.togglePlay:null} style={{width:w,height:h}}/>}
        case 'cover':return <Artwork source={cover}/>
        case 'vinyl':return <div className={`Layout_vinyl${p.isPlaying?' is-playing':''}`} style={{width:Math.min(width,height),height:Math.min(width,height)}}><span><Artwork source={cover}/></span><i/></div>
        case 'title':return <span>{p.currentMusic?.title||'未选择音乐'}</span>
        case 'artist':return <span>{p.currentMusic?.artist||'—'}</span>
        case 'text':return <span>{n.text||'文字'}</span>
        case 'block':return <div className="Layout_block" style={{background:n.background}}/>
        case 'controls':return <div className="Layout_transport"><button type="button" disabled={!p.currentMusic} aria-label="上一首" onClick={p.playPrevious}><SkipPreviousIcon/></button><button type="button" disabled={!p.currentMusic} aria-label={p.isPlaying?'暂停':'播放'} onClick={p.togglePlay}>{p.isPlaying?<PauseIcon/>:<PlayArrowIcon/>}</button><button type="button" disabled={!p.currentMusic} aria-label="下一首" onClick={p.playNext}><SkipNextIcon/></button></div>
        case 'progress':return <input type="range" min="0" max="100" step="0.1" value={Number.isFinite(p.progress)?Math.min(100,Math.max(0,p.progress)):0} disabled={!p.currentMusic||!p.totalTime} aria-label="样式播放进度" onChange={e=>p.seekToProgress(e.target.value)}/>
        case 'volume':return <div className="Layout_volume"><VolumeUpIcon/><input type="range" min="0" max="100" value={p.volumeLevel} aria-label="样式音量" onChange={e=>p.applyVolume(e.target.value)} onPointerUp={e=>p.applyVolume(e.currentTarget.value,{persist:true})} onKeyUp={e=>p.applyVolume(e.currentTarget.value,{persist:true})}/></div>
        case 'time':return <span className="Layout_time">{time(p.currentTime)} / {time(p.totalTime)}</span>
        case 'lyrics':{
            const lines=p.lyrics||[];let index=0;for(let i=0;i<lines.length;i++)if(lines[i].time<=p.currentTime)index=i
            return <div className="Layout_lyrics">{lines.length?lines.slice(Math.max(0,index-2),index+3).map((line,i)=><button type="button" className={line===lines[index]?'active':''} key={`${line.time}-${i}`} onClick={()=>p.seekToTime(line.time)}>{line.text}</button>):<span>暂无歌词</span>}</div>
        }
        default:return null
    }
}
export default function LayoutPlayer({layout,fit='adaptive',editing=false,boardRef,children}){
    const p=useMusicPlayer(),host=useRef(null),[size,setSize]=useState({width:1280,height:720})
    useEffect(()=>{
        const measure=()=>{const r=host.current?.getBoundingClientRect();if(r&&r.width&&r.height)setSize({width:r.width,height:r.height})};measure()
        if(typeof ResizeObserver==='undefined')return undefined
        const observer=new ResizeObserver(measure);if(host.current)observer.observe(host.current);return()=>observer.disconnect()
    },[])
    const ratio=layout.ratio==='4:3'?4/3:16/9,contained=fit==='contain'
    const width=contained?Math.min(size.width,size.height*ratio):size.width,height=contained?width/ratio:size.height
    const scale=Math.min(width/1280,height/720)
    return <div ref={host} className="Layout_host" style={{background:layout.background}}><div ref={boardRef} className="Layout_board" style={{width,height}}>
        <div className="Layout_nodes" inert={editing}>{layout.nodes.filter(n=>!n.hidden).map(n=><div key={n.id} className={`Layout_node Layout_${n.type}`} style={{left:`${n.x}%`,top:`${n.y}%`,width:`${n.w}%`,height:`${n.h}%`,color:n.color,opacity:n.opacity,fontSize:Math.max(12,n.fontSize*scale)}}><NodeContent node={n} player={p} width={width*n.w/100} height={height*n.h/100}/></div>)}</div>{children}
    </div></div>
}
