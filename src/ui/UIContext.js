import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { CssBaseline, ThemeProvider } from '@mui/material'
import { createUtahaTheme } from '../theme'
import { useMusicPlayer } from '../context/MusicPlayerContext'
import { DEFAULTS, COMMANDS, keyFromEvent, isEditable, patchPreferences, validatePreferences } from './schema'

const noop = () => {}
const UIContext = createContext({ preferences:DEFAULTS, focus:false, setFocus:noop, notice:'', notify:noop, ready:true,
    windowState:{maximized:false,fullscreen:false,pinned:false,focused:true},
    patch:async () => DEFAULTS, windowAction:async () => {}, register:() => noop, capture:null, setCapture:noop })
export const useUI = () => useContext(UIContext)
export function UIProvider({ children }) {
    const [preferences,setPreferences] = useState(() => validatePreferences({}))
    const [ready,setReady] = useState(false), [focus,setFocus] = useState(false), [notice,setNotice] = useState('')
    const [capture,setCapture] = useState(null)
    const [systemDark,setSystemDark] = useState(() => Boolean(window.matchMedia?.('(prefers-color-scheme: dark)').matches))
    const [windowState,setWindowState] = useState({maximized:false,fullscreen:false,pinned:false,focused:true})
    const preferencesRef = useRef(preferences), handlers = useRef(new Map()), queue = useRef(Promise.resolve()), pending = useRef(0)
    const location = useLocation(), navigate = useNavigate()
    const notify = useCallback(message => setNotice(String(message || '')), [])
    useEffect(() => { if (!notice) return undefined; const id=window.setTimeout(() => setNotice(''),5000); return () => window.clearTimeout(id) },[notice])
    useEffect(() => {
        const query=window.matchMedia?.('(prefers-color-scheme: dark)');
        const change=e=>setSystemDark(e.matches)
        query?.addEventListener?.('change',change)
        return () => query?.removeEventListener?.('change',change)
    },[])
    useEffect(() => {
        let active=true
        const bridge=window.desktopUI
        const apply=value=>{ const p=validatePreferences(value); preferencesRef.current=p; setPreferences(p) }
        Promise.resolve(bridge?.getPreferences?.() || DEFAULTS).then(value=>{if(active)apply(value)}).catch(()=>notify('无法读取界面设置，已使用默认值')).finally(()=>{if(active)setReady(true)})
        Promise.resolve(bridge?.getWindowState?.()).then(value=>{if(active&&value)setWindowState(value)}).catch(()=>{})
        const removePrefs=bridge?.onPreferences?.(value=>{if(active&&!pending.current)apply(value)})
        const removeWindow=bridge?.onWindowState?.(value=>{if(active)setWindowState(value)})
        return ()=>{active=false;removePrefs?.();removeWindow?.()}
    },[notify])
    const patch=useCallback(delta=>{
        let optimistic
        try { optimistic=patchPreferences(preferencesRef.current,delta) } catch(error) {notify(error.message);return Promise.reject(error)}
        preferencesRef.current=optimistic; setPreferences(optimistic); pending.current++
        const work=queue.current.catch(()=>{}).then(async()=>{
            if (!window.desktopUI?.patchPreferences) throw new Error('当前环境不能持久保存设置')
            return window.desktopUI.patchPreferences(delta)
        })
        queue.current=work
        return work.then(value=>{
            if(pending.current===1){const clean=validatePreferences(value);preferencesRef.current=clean;setPreferences(clean)}
            return value
        }).catch(error=>{notify(error.message || '保存设置失败');throw error}).finally(()=>{pending.current--})
    },[notify])
    const dark=preferences.theme==='dark'||(preferences.theme==='system'&&systemDark)
    useEffect(()=>{
        document.documentElement.dataset.utahaTheme=dark?'dark':'light'
        document.documentElement.dataset.utahaDensity=preferences.compact?'compact':'comfortable'
        document.documentElement.dataset.utahaMotion=preferences.reduceMotion?'reduce':'normal'
        document.documentElement.dataset.utahaWindow=windowState.maximized||windowState.fullscreen?'maximized':'normal'
        document.documentElement.dataset.utahaFocused=windowState.focused?'true':'false'
    },[dark,preferences.compact,preferences.reduceMotion,windowState])
    useEffect(()=>{if(location.pathname!=='/music')setFocus(false)},[location.pathname])
    const windowAction=useCallback(async action=>{
        try {
            if(!window.desktopUI?.windowAction)throw new Error('该操作需要桌面窗口')
            const value=await window.desktopUI.windowAction(action); if(value)setWindowState(value)
        } catch(error){notify(error.message)}
    },[notify])
    const register=useCallback((scope,callback)=>{const id=Symbol();handlers.current.set(id,{scope,callback});return()=>handlers.current.delete(id)},[])
    useEffect(()=>{
        const page=location.pathname.startsWith('/music/style')?'studio':location.pathname==='/video'?'video':location.pathname==='/music'?'music':'app'
        const onKey=e=>{
            if(e.defaultPrevented||e.isComposing||isEditable(e.target)||document.querySelector('[data-recording="true"]')||e.target.closest?.('[role="menu"],[role="dialog"],dialog[open]'))return
            if(e.key==='Escape'&&focus&&!document.querySelector('.MusicPlayer_playlist')){e.preventDefault();setFocus(false);return}
            const key=keyFromEvent(e)
            const command=COMMANDS.find(c=>preferences.shortcuts[c.id]===key&&key&&(
                c.scope==='app'||c.scope===page||(c.scope==='playback'&&page!=='studio')))
            if(!command)return
            e.preventDefault();e.stopImmediatePropagation()
            if(e.repeat&&!['back','forward','backJ','forwardL','frameBack','frameNext','volumeUp','volumeDown'].includes(command.id))return
            if(command.id==='settings'){navigate('/settings');return}
            if(command.id==='search'){navigate('/',{state:{focusSearch:Date.now()}});return}
            if(command.id==='focus'){setFocus(v=>!v);return}
            const scope=page==='video'?'video':'music'
            for(const entry of handlers.current.values())if(entry.scope===scope)entry.callback(command.id)
        }
        document.addEventListener('keydown',onKey,true)
        return()=>document.removeEventListener('keydown',onKey,true)
    },[location.pathname,navigate,preferences.shortcuts,focus])
    const theme=useMemo(()=>createUtahaTheme(dark),[dark])
    const value=useMemo(()=>({preferences,focus,setFocus,notice,notify,patch,ready,windowState,windowAction,register,capture,setCapture}),[preferences,focus,notice,notify,patch,ready,windowState,windowAction,register,capture])
    return <UIContext.Provider value={value}><ThemeProvider theme={theme}><CssBaseline />{children}{notice&&<div className="Ui_notice" role="status"><span>{notice}</span><button type="button" aria-label="关闭提示" onClick={()=>setNotice('')}>×</button></div>}</ThemeProvider></UIContext.Provider>
}
export function useCommands(scope, callback) {
    const {register}=useUI(), latest=useRef(callback)
    latest.current=callback
    useEffect(()=>register(scope,id=>latest.current(id)),[register,scope])
}
export function GlobalMusicCommands(){
    const player=useMusicPlayer()
    useCommands('music',id=>{
        if(id==='play')player.togglePlay();if(id==='previous')player.playPrevious();if(id==='next')player.playNext()
    })
    return null
}
