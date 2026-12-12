import React from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useUI } from '../../ui/UIContext'
import { useLibrary } from '../../ui/atelier/Library'
import Icon from '../../ui/atelier/Icon'
const links = [
  ['/', '书房', 'home'],
  ['/music', '音乐', 'disc'],
  ['/video', '视频', 'film'],
  ['/photo', '画册', 'image'],
  ['/collect', '收藏', 'heart'],
  ['/recent', '最近', 'history'],
  ['/music/style', '样式工坊', 'sliders']
]
export default function LeftNav({ playing = false }) {
  const { pathname } = useLocation(),
    lib = useLibrary(),
    { setDialog, preferences, patch } = useUI()
  const active =
    pathname === '/photo-capture' ? '/video' : pathname.startsWith('/photo/') ? '/photo' : pathname
  function row([path, name, glyph]) {
    const count = path === '/collect' ? lib?.summary.favoriteCount : lib?.summary.counts[path.slice(1)]
    return (
      <Link
        key={path}
        to={path}
        className="nav-item"
        aria-current={active === path ? 'page' : undefined}
        draggable={false}
        onDragStart={(e) => e.preventDefault()}
      >
        <span className="nav-item-main">
          <Icon name={glyph} />
          <span>{name}</span>
        </span>
        {path === '/music' && playing ? (
          <span className="nav-eq" aria-label="播放中">
            <i />
            <i />
            <i />
          </span>
        ) : (
          count !== undefined && <span className="nav-item-count">{count}</span>
        )}
      </Link>
    )
  }
  return (
    <aside className="app-sidebar" aria-label="主导航侧栏">
      <nav id="navigation" className="sidebar-nav" aria-label="媒体库导航">
        {links.slice(0, 4).map(row)}
        <div className="sidebar-divider" />
        {links.slice(4).map(row)}
      </nav>
      <div className="sidebar-footer">
        <section className="metronome-surface" aria-label="夜读节拍器"
          data-ticking={preferences.metronomeIdle}
          style={{ '--beat-dur': `${60 / preferences.tempo}s` }}>
          <button className="metronome-figure"
            aria-label={preferences.metronomeIdle ? '暂停摆锤' : '开启摆锤'}
            title={preferences.metronomeIdle ? '暂停摆锤' : '开启摆锤'}
            onClick={() => patch({ metronomeIdle: !preferences.metronomeIdle }).catch(() => {})}>
            <span className="metronome-pyramid"><i className="metronome-ticks" /></span>
            <i className="metronome-pendulum" />
          </button>
          <div>
            <h2>夜读节拍器</h2>
            <label className="beat-choice">
              <select aria-label="节拍器速度" value={preferences.tempo}
                onChange={e => patch({ tempo: Number(e.target.value) }).catch(() => {})}>
                {[66, 76, 108].map(bpm => <option key={bpm} value={bpm}>{bpm} BPM</option>)}
              </select>
              <Icon name="down" size={13} />
            </label>
          </div>
        </section>
        <button className="nav-item" onClick={() => setDialog({ kind: 'import', type: 'all' })}>
          <span className="nav-item-main">
            <Icon name="folderPlus" />
            导入媒体
          </span>
        </button>
        {row(['/settings', '偏好设置', 'settings'])}
      </div>
    </aside>
  )
}
