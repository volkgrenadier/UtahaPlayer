import React, { useState } from 'react'
import { toFileUrl } from '../../utils/mediaUrl'
import './VinylPlayer.scss'
import './VinylPlayer.design.scss'
export default function VinylPlayer({isPlaying=false,labelColor='#9d2f5c',coverImage=null,onTogglePlay=null,className='',style={},title='未选择音乐',artist='',album='',standalone=false}){
    const [failed,setFailed]=useState(''),source=toFileUrl(coverImage||'')
    const interactive=typeof onTogglePlay==='function'
    const key=e=>{if(interactive&&(e.key==='Enter'||e.key===' ')){e.preventDefault();onTogglePlay()}}
    return <div className={`VinylPlayer_container${isPlaying?' is-playing':''}${standalone?' is-standalone':''}${className?' '+className:''}`} role={interactive?'button':'img'} tabIndex={interactive?0:-1} aria-label={interactive?(isPlaying?'暂停唱片播放':'开始唱片播放'):'Utaha 唱片播放视觉'} onClick={interactive?onTogglePlay:undefined} onKeyDown={key} style={{'--vinyl-label':labelColor,...style}}>
        <div className="VinylPlayer_ambient" aria-hidden="true" /><div className="VinylPlayer_stage">
        {!standalone&&<div className="VinylPlayer_caption"><span className="VinylPlayer_state"><i aria-hidden="true" />{isPlaying?'正在播放':coverImage||artist?'已暂停':'等待播放'}</span><strong title={title}>{title}</strong>{artist&&<p>{artist}</p>}{album&&<small>{album}</small>}</div>}
        <div className="VinylPlayer_deck" aria-hidden="true"><span className="VinylPlayer_deckBrand">U / 01</span><div className="VinylPlayer_platter" /><div className="VinylPlayer_record" data-testid="vinyl-record"><span className="VinylPlayer_recordShine" /><span className="VinylPlayer_label">{source&&failed!==source?<img src={source} alt="" data-testid="vinyl-cover" onError={()=>setFailed(source)}/>:<span className="VinylPlayer_monogram"><b>U</b><i><span/><span/><span/><span/></i></span>}</span><span className="VinylPlayer_spindle" /></div><div className="VinylPlayer_tonearm"><span className="VinylPlayer_counterweight"/><span className="VinylPlayer_pivot"/><span className="VinylPlayer_arm"/><span className="VinylPlayer_head"/></div><div className="VinylPlayer_speedControl"><span className="VinylPlayer_statusLight"/><span>33</span><span>45</span></div></div>
        </div>
    </div>
}
