import React from 'react'
import { useLocation } from 'react-router-dom'
import RemoveRoundedIcon from '@mui/icons-material/RemoveRounded'
import CropSquareRoundedIcon from '@mui/icons-material/CropSquareRounded'
import FilterNoneRoundedIcon from '@mui/icons-material/FilterNoneRounded'
import CloseRoundedIcon from '@mui/icons-material/CloseRounded'
import PushPinOutlinedIcon from '@mui/icons-material/PushPinOutlined'
import { useUI } from '../../ui/UIContext'
import './Header.scss'
const names={'/':'首页','/music':'音乐','/video':'视频','/photo':'图片','/collect':'收藏','/recent':'最近','/settings':'设置','/music/style':'播放器样式','/photo-capture':'截图编辑'}
export default function Header(){
    const {pathname}=useLocation(), {windowState,windowAction,focus}=useUI()
    return <header className="Header_container" aria-label="窗口标题栏">
        <div className="Header_dragArea" onDoubleClick={()=>windowAction('maximize')}><b>U.</b><strong>Utaha Player</strong><span>·</span><small>{focus?'正在播放':names[pathname]||'Utaha Player'}</small></div>
        <div className="Header_windowButtons"><button type="button" aria-label="窗口置顶" aria-pressed={windowState.pinned} title="窗口置顶" onClick={()=>windowAction('pin')}><PushPinOutlinedIcon /></button><button type="button" aria-label="最小化窗口" title="最小化" onClick={()=>windowAction('minimize')}><RemoveRoundedIcon /></button><button type="button" aria-label={windowState.maximized?'还原窗口':'最大化窗口'} title={windowState.maximized?'还原':'最大化'} onClick={()=>windowAction('maximize')}>{windowState.maximized?<FilterNoneRoundedIcon />:<CropSquareRoundedIcon />}</button><button type="button" className="Header_close" aria-label="关闭窗口" title="关闭" onClick={()=>windowAction('close')}><CloseRoundedIcon /></button></div>
    </header>
}
