import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { NotificationProvider } from './utils/NotificationProvider'
import Header from './component/Header/Header'
import LeftNav from './component/LeftNav/LeftNav'
import Routes from './component/Routes/Routes'
import MiniPlayer from './component/Player/MiniPlayer'
import { shouldShowGlobalMiniPlayer } from './component/Player/playerVisibility'
import { MusicPlayerProvider, useMusicPlayer } from './context/MusicPlayerContext'
import { UIProvider, useUI, GlobalMusicCommands } from './ui/UIContext'
import './app.scss'
import './ui/ui.scss'
export const PlayerAwareLayout = () => {
    const location=useLocation(),{currentMusic,isPlaying}=useMusicPlayer(),{focus}=useUI()
    const [hasPlaybackStarted,setHasPlaybackStarted]=useState(false)
    useEffect(()=>{if(isPlaying)setHasPlaybackStarted(true)},[isPlaying])
    const studio=location.pathname==='/music/style'
    const showMiniPlayer=shouldShowGlobalMiniPlayer({pathname:location.pathname,currentMusic,isPlaying,hasPlaybackStarted})&&!studio
    return <div className={`app_container${focus?' is-focus':''}${studio?' is-studio':''}`} data-testid="app-shell"><Header /><div className="main_container"><LeftNav /><div className="right_container"><Routes /></div></div>{showMiniPlayer&&<MiniPlayer />}</div>
}
function App(){
    const {pathname}=useLocation()
    return <NotificationProvider><UIProvider>{pathname==='/slideshow'?<div className="slideshow_layout"><Routes /></div>:<MusicPlayerProvider><GlobalMusicCommands /><PlayerAwareLayout /></MusicPlayerProvider>}</UIProvider></NotificationProvider>
}
export default App
