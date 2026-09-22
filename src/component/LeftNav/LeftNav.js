import React from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import AccessTimeRoundedIcon from '@mui/icons-material/AccessTimeRounded'
import FavoriteBorderRoundedIcon from '@mui/icons-material/FavoriteBorderRounded'
import HomeOutlinedIcon from '@mui/icons-material/HomeOutlined'
import MusicNoteOutlinedIcon from '@mui/icons-material/MusicNoteOutlined'
import SlideshowOutlinedIcon from '@mui/icons-material/SlideshowOutlined'
import PhotoOutlinedIcon from '@mui/icons-material/PhotoOutlined'
import SettingsOutlinedIcon from '@mui/icons-material/SettingsOutlined'
import CreateNewFolderOutlinedIcon from '@mui/icons-material/CreateNewFolderOutlined'
import './LeftNav.scss'
const items=[['/','首页',HomeOutlinedIcon],['/music','音乐',MusicNoteOutlinedIcon],['/video','视频',SlideshowOutlinedIcon],['/photo','图片',PhotoOutlinedIcon],['/collect','收藏',FavoriteBorderRoundedIcon],['/recent','最近',AccessTimeRoundedIcon]]
export default function LeftNav(){
    const navigate=useNavigate()
    return <aside className="sideBar_container" aria-label="主导航"><div className="sideBar_brand"><span>U</span><strong>Utaha.</strong></div><nav className="sideBar"><div className="sideBar_sectionLabel">媒体库</div>{items.map(([to,label,Icon])=><NavLink key={to} to={to} end={to==='/'} draggable={false} onDragStart={e=>e.preventDefault()} title={label} aria-label={label} className={({isActive})=>`nav-item${isActive?' active':''}`}><Icon className="nav-icon" aria-hidden="true" /><span className="nav-txt">{label}</span></NavLink>)}</nav><div className="sideBar_bottom"><button type="button" className="nav-item" aria-label="添加本地媒体" title="添加本地媒体" onClick={()=>navigate('/',{state:{openImport:Date.now()}})}><CreateNewFolderOutlinedIcon className="nav-icon" /><span className="nav-txt">添加本地媒体</span></button><NavLink to="/settings" title="设置" aria-label="设置" className={({isActive})=>`nav-item sideBar_settings${isActive?' active':''}`}><SettingsOutlinedIcon className="nav-icon" aria-hidden="true" /><span className="nav-txt">设置</span></NavLink></div></aside>
}
