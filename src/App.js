import React, { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { NotificationProvider } from './utils/NotificationProvider'
import Header from './component/Header/Header'
import LeftNav from './component/LeftNav/LeftNav'
import Routes from './component/Routes/Routes'
import MiniPlayer from './component/Player/MiniPlayer'
import { MusicPlayerProvider, useMusicPlayer } from './context/MusicPlayerContext'
import { UIProvider, useUI, GlobalMusicCommands } from './ui/UIContext'
import { LibraryProvider } from './ui/atelier/Library'
import ShellDialogs from './ui/atelier/Dialogs'
import './ui/ui.scss'
import './ui/atelier/theme.css'
import './ui/atelier/workspaces.css'
import './ui/atelier/media.css'
import './ui/atelier/focus.css'
import './ui/atelier/integration.css'

export function PlayerAwareLayout() {
  const { pathname } = useLocation(),
    { currentMusic, isPlaying } = useMusicPlayer(),
    { windowState, dialog } = useUI()
  const [started, setStarted] = useState(false),
    workspace = useRef(null),
    previousRoute = useRef(null)
  const focus = pathname === '/music/focus' || pathname === '/slideshow',
    gallery = pathname === '/photo'
  const media = ['/music', '/video'].includes(pathname) || /^\/photo\/(?!edit\/)/.test(pathname)
  useEffect(() => {
    if (isPlaying) setStarted(true)
  }, [isPlaying])
  useLayoutEffect(() => {
    const photoView = /^\/photo(?:\/[^/]+)?$/
    const withinGallery = photoView.test(pathname) && photoView.test(previousRoute.current)
    previousRoute.current = pathname
    document.body.classList.toggle('immersive', focus)
    if (workspace.current) {
      workspace.current.scrollTop = 0
      const reduced = document.documentElement.dataset.reduce === 'true' ||
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
      if (!reduced && !withinGallery) {
        workspace.current.firstElementChild?.animate?.([{ opacity: 0.64 }, { opacity: 1 }], {
          duration: 185, easing: 'ease-out'
        })
      }
    }
    return () => document.body.classList.remove('immersive')
  }, [pathname, focus])
  const mini =
    currentMusic &&
    (started || isPlaying) &&
    !['/', '/video', '/music', '/music/focus', '/music/style', '/slideshow'].includes(pathname)
  return (
    <div
      id="shell"
      data-testid="app-shell"
      data-maximized={windowState.maximized}
      data-pinned={windowState.pinned}
    >
      <a
        className="skip-link"
        href="#workspace"
        onClick={(e) => {
          e.preventDefault()
          workspace.current.focus()
        }}
      >
        跳到工作区
      </a>
      <Header />
      <LeftNav playing={isPlaying} />
      <main id="workspace" ref={workspace} tabIndex={-1}>
        <div
          id="page"
          className={
            'page' +
            (media ? ' media-page' : '') +
            (gallery ? ' gallery-page' : '') +
            (pathname === '/' ? ' home-page' : '')
          }
        >
          <Routes />
        </div>
      </main>
      {mini && (
        <div id="mini">
          <MiniPlayer />
        </div>
      )}
      {dialog && <ShellDialogs key={dialog.kind} />}
    </div>
  )
}
function App() {
  return (
    <NotificationProvider>
      <UIProvider>
        <MusicPlayerProvider>
          <LibraryProvider>
            <GlobalMusicCommands />
            <PlayerAwareLayout />
          </LibraryProvider>
        </MusicPlayerProvider>
      </UIProvider>
    </NotificationProvider>
  )
}
export default App
