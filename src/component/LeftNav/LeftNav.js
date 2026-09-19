import React from 'react'
import { NavLink } from 'react-router-dom'
import AccessTimeRoundedIcon from '@mui/icons-material/AccessTimeRounded'
import FavoriteRoundedIcon from '@mui/icons-material/FavoriteRounded'
import HomeRoundedIcon from '@mui/icons-material/HomeRounded'
import MusicNoteRoundedIcon from '@mui/icons-material/MusicNoteRounded'
import VideocamRoundedIcon from '@mui/icons-material/VideocamRounded'
import PhotoRoundedIcon from '@mui/icons-material/PhotoRounded'
import StorageRoundedIcon from '@mui/icons-material/StorageRounded'
import portrait from '../../assets/utaha-avatar.jpg'
import './LeftNav.scss'

const navItems = [
    { to: '/', label: '首页', Icon: HomeRoundedIcon, end: true },
    { to: '/music', label: '音乐', Icon: MusicNoteRoundedIcon },
    { to: '/video', label: '视频', Icon: VideocamRoundedIcon },
    { to: '/photo', label: '图片', Icon: PhotoRoundedIcon },
    { to: '/collect', label: '收藏', Icon: FavoriteRoundedIcon },
    { to: '/recent', label: '最近', Icon: AccessTimeRoundedIcon }
]

const preventNavigationDrag = (event) => event.preventDefault()

const LeftNav = () => (
    <aside className="sideBar_container" aria-label="主导航">
        <div className="sideBar_brand"><img src={portrait} alt="" draggable={false} /><div><strong>Utaha.</strong><small>PRIVATE SHELF</small></div></div>
        <nav className="sideBar">
            {[{ label: '', items: navItems.slice(0, 1) }, { label: '媒体库', items: navItems.slice(1, 4) }, { label: '我的', items: navItems.slice(4) }].map(group => (
                <div className="sideBar_group" key={group.label || 'home'}>
                {group.label && <div className="sideBar_sectionLabel">{group.label}</div>}
                {group.items.map(({ to, label, Icon, end }) => (
                <NavLink
                    key={to}
                    to={to}
                    end={end}
                    draggable={false}
                    onDragStart={preventNavigationDrag}
                    aria-label={label}
                    title={label}
                    className={({ isActive }) => `nav-item${isActive ? ' active' : ''}`}
                >
                    <Icon className="nav-icon" aria-hidden="true" />
                    <span className="nav-txt">{label}</span>
                </NavLink>
                ))}
                </div>
            ))}
        </nav>
        <div className="sideBar_footer"><StorageRoundedIcon aria-hidden="true" /><span>本地媒体</span></div>
    </aside>
)

export default LeftNav
