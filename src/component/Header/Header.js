import React from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useUI } from '../../ui/UIContext'
import { formatKey } from '../../ui/schema'
import Icon from '../../ui/atelier/Icon'

export default function Header() {
  const { windowState, windowAction, patch, dark, setDialog, preferences } = useUI(),
    navigate = useNavigate()
  const native = !!window.desktopUI?.windowAction
  return (
    <header className="window-titlebar" aria-label="应用窗口标题栏">
      <div className="titlebar-left">
        <button
          className="icon-btn mobile-menu-btn"
          aria-label="打开导航侧栏"
          onClick={() => setDialog({ kind: 'nav' })}
        >
          <Icon name="list" />
        </button>
        <Link className="brand" to="/" draggable={false} aria-label="Utaha Player 书房">
          <img className="brand-mark" src={`${process.env.PUBLIC_URL}/utaha-mark.svg`} alt="" draggable={false} />
          <span className="brand-wordmark">Utaha</span>
        </Link>
        <div className="history-controls" role="group" aria-label="历史导航">
          <button className="titlebar-icon" aria-label="后退" onClick={() => navigate(-1)}>
            <Icon name="left" />
          </button>
          <button className="titlebar-icon" aria-label="前进" onClick={() => navigate(1)}>
            <Icon name="right" />
          </button>
        </div>
      </div>
      <div className="titlebar-center">
        <button
          className="command-trigger"
          aria-label="全局搜索媒体"
          onClick={() => setDialog({ kind: 'search' })}
        >
          <span className="command-trigger-main">
            <Icon name="search" />
            <span>搜索曲目、视频、画册…</span>
          </span>
          <span className="command-shortcut">{formatKey(preferences.shortcuts.search)}</span>
        </button>
      </div>
      <div className="titlebar-right">
        <div className="seg theme-seg" aria-label="主题切换" role="group">
          {[
            ['dark', '夜想'],
            ['light', '朝雾']
          ].map(([t, n]) => (
            <button
              key={t}
              aria-pressed={dark === (t === 'dark')}
              onClick={() => patch({ theme: t }).catch(() => {})}
            >
              <span><Icon name={t === 'dark' ? 'moon' : 'sun'} size={15} /></span>
              {n}
            </button>
          ))}
        </div>
        <div className="window-controls" role="group" aria-label="窗口控制">
          {[
            ['pin', '窗口置顶', 'pin'],
            ['minimize', '最小化窗口', 'minimize'],
            [
              'maximize',
              windowState.maximized ? '还原窗口' : '最大化窗口',
              windowState.maximized ? 'restore' : 'maximize'
            ],
            ['close', '关闭窗口', 'x']
          ].map(([a, n, i]) => (
            <button
              key={a}
              className={'win-btn' + (a === 'close' ? ' win-close' : '')}
              disabled={!native}
              aria-label={n}
              title={n}
              aria-pressed={a === 'pin' ? windowState.pinned : undefined}
              onClick={() => windowAction(a)}
            >
              <Icon name={i} />
            </button>
          ))}
        </div>
      </div>
    </header>
  )
}
