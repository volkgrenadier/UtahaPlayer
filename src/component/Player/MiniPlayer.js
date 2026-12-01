import React, { useCallback, useEffect, useLayoutEffect, useId, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import Icon from '../../ui/atelier/Icon';
import {KeyButton} from '../../ui/atelier/Controls';
import ScrollTitle from '../MusicPlayer/ScrollTitle';
import {artwork} from '../../ui/atelier/media';
import {useRecordRotor} from '../../ui/atelier/recordMotion';
import { useMusicPlayer } from '../../context/MusicPlayerContext';


const AUTO_COLLAPSE_DELAY = 3000;
// Keep the arrow visible until the panel has returned to the record.
const COLLAPSE_MOTION_MS = 240;

const formatTime = (seconds) => {
    if (!Number.isFinite(seconds) || seconds <= 0) return '0:00';
    return Math.floor(seconds / 60) + ':' + Math.floor(seconds % 60).toString().padStart(2, '0');
};

const FloatingRecord = ({track,isPlaying,onTogglePlay}) => {
    const rotor=useRecordRotor()
    const [failed,setFailed]=useState('')
    const src=artwork(track)
    return <button type="button" className="mini-disc-btn" onClick={onTogglePlay} disabled={!track} aria-label={isPlaying?'暂停唱片播放':'开始唱片播放'} title={track?.title||'尚未选择音乐'}>
        <span ref={rotor} className="mini-disc-rotor" data-testid="floating-vinyl-record"><span className="mini-disc-art">{src===failed?<span>U</span>:<img src={src} alt="" data-testid="floating-vinyl-cover" onError={()=>setFailed(src)}/>}</span></span>
        <i className="mini-disc-pin" aria-hidden="true"/><span className="mini-disc-play-overlay"><Icon name={isPlaying?'pause':'play'} size={18}/></span></button>
}

const MiniPlayer = () => {
    const navigate = useNavigate();
    const { pathname } = useLocation();
    const panelId = useId();
    const {
        currentMusic, isPlaying, isMuted, currentTime, totalTime, progress, volumeLevel,
        togglePlay, playPrevious, playNext, seekToProgress, applyVolume, toggleMute
    } = useMusicPlayer();
    const [isExpanded, setIsExpanded] = useState(false);
    const [isCollapsing, setIsCollapsing] = useState(false);
    const [isTouchInput, setIsTouchInput] = useState(false);
    const panelRef = useRef(null);
    const toggleRef = useRef(null);
    const returnFocus=useRef(false), focusPanel=useRef(false);
    const expandedRef = useRef(false);
    const collapseTimerRef = useRef(null);
    const motionTimerRef = useRef(null);
    const pointerInsideRef = useRef(false);
    const keyboardFocusRef = useRef(false);
    const keyboardInputRef = useRef(true);
    const activeSliderRef = useRef(null);

    const clearCollapseTimer = useCallback(() => {
        window.clearTimeout(collapseTimerRef.current);
        collapseTimerRef.current = null;
    }, []);

    const collapse = useCallback((restoreFocus = false) => {
        clearCollapseTimer();
        if (restoreFocus || panelRef.current?.contains(document.activeElement)) {
            // Move focus before the panel becomes inert, including mouse-focused sliders.
            returnFocus.current=true;
            toggleRef.current?.focus({ preventScroll: true });
        }
        if (!expandedRef.current) return;
        expandedRef.current = false;
        setIsExpanded(false);
        window.clearTimeout(motionTimerRef.current);
        const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
        setIsCollapsing(!reduceMotion);
        if (!reduceMotion) {
            motionTimerRef.current = window.setTimeout(() => setIsCollapsing(false), COLLAPSE_MOTION_MS);
        }
    }, [clearCollapseTimer]);

    useLayoutEffect(()=>{
        if(isExpanded && focusPanel.current){focusPanel.current=false;panelRef.current?.querySelector('.mini-room-link:not(:disabled)')?.focus({preventScroll:true})}
        if(!isExpanded && !isCollapsing && returnFocus.current){returnFocus.current=false;toggleRef.current?.focus({preventScroll:true})}
    },[isExpanded,isCollapsing])
    const scheduleCollapse = useCallback(() => {
        clearCollapseTimer();
        if (expandedRef.current && !pointerInsideRef.current && !keyboardFocusRef.current && !activeSliderRef.current) {
            collapseTimerRef.current = window.setTimeout(() => collapse(), AUTO_COLLAPSE_DELAY);
        }
    }, [clearCollapseTimer, collapse]);

    useEffect(() => {
        collapse();
        pointerInsideRef.current = false;
        keyboardFocusRef.current = false;
        activeSliderRef.current = null;
    }, [pathname, collapse]);

    useEffect(() => {
        const finishSliderInteraction = () => {
            const slider = activeSliderRef.current;
            if (!slider) return;
            if (slider.dataset.control === 'volume') applyVolume(slider.value, { persist: true });
            activeSliderRef.current = null;
            scheduleCollapse();
        };
        const handleWindowBlur = () => {
            pointerInsideRef.current = false;
            keyboardFocusRef.current = false;
            finishSliderInteraction();
            scheduleCollapse();
        };
        const handleKeyboardInput = () => { keyboardInputRef.current = true; };
        window.addEventListener('pointerup', finishSliderInteraction);
        window.addEventListener('pointercancel', finishSliderInteraction);
        window.addEventListener('blur', handleWindowBlur);
        window.addEventListener('keydown', handleKeyboardInput, true);
        return () => {
            clearCollapseTimer();
            window.clearTimeout(motionTimerRef.current);
            window.removeEventListener('pointerup', finishSliderInteraction);
            window.removeEventListener('pointercancel', finishSliderInteraction);
            window.removeEventListener('blur', handleWindowBlur);
            window.removeEventListener('keydown', handleKeyboardInput, true);
        };
    }, [applyVolume, clearCollapseTimer, scheduleCollapse]);

    const toggleExpanded = () => {
        if (expandedRef.current) {
            collapse();
        } else {
            window.clearTimeout(motionTimerRef.current);
            setIsCollapsing(false);
            focusPanel.current=keyboardInputRef.current && document.activeElement===toggleRef.current;
            expandedRef.current = true;
            setIsExpanded(true);
            scheduleCollapse();
        }
    };

    const handleKeyDown = (event) => {
        keyboardInputRef.current = true;
        keyboardFocusRef.current = true;
        clearCollapseTimer();
        if (event.key === 'Escape' && expandedRef.current) {
            event.preventDefault();
            event.stopPropagation();
            collapse(true);
        }
    };

    const hasTrack = Boolean(currentMusic);
    const controlsDisabled = !isExpanded || !hasTrack;
    const safeProgress = Number.isFinite(progress) ? Math.min(100, Math.max(0, progress)) : 0;
    const safeVolume = Number.isFinite(volumeLevel) ? Math.min(100, Math.max(0, volumeLevel)) : 0;

    return (
        <section
            data-expanded={isExpanded||isCollapsing} className={'mini-vinyl-dock GlobalMiniPlayer' + (isExpanded ? ' is-expanded' : '') + (isCollapsing ? ' is-collapsing' : '') + (isTouchInput ? ' has-touch-input' : '')}
            aria-label="全局音乐播放器"
            onPointerEnter={(event) => {
                if (event.pointerType === 'touch') return;
                setIsTouchInput(false);
                pointerInsideRef.current = true;
                clearCollapseTimer();
            }}
            onPointerLeave={() => {
                pointerInsideRef.current = false;
                scheduleCollapse();
            }}
            onPointerDownCapture={(event) => {
                keyboardInputRef.current = false;
                keyboardFocusRef.current = false;
                if (event.pointerType === 'touch') setIsTouchInput(true);
                if (event.target.matches('input[type="range"]')) activeSliderRef.current = event.target;
                clearCollapseTimer();
            }}
            onFocusCapture={() => {
                keyboardFocusRef.current = keyboardInputRef.current;
                clearCollapseTimer();
            }}
            onBlurCapture={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget)) {
                    keyboardFocusRef.current = false;
                    scheduleCollapse();
                }
            }}
            onKeyDownCapture={handleKeyDown}
        >
<div className="mini-hover-zone"><FloatingRecord track={currentMusic} isPlaying={isPlaying} onTogglePlay={togglePlay}/>
                <button ref={toggleRef} type="button" className="mini-expand-ear" onClick={toggleExpanded} aria-label={isExpanded?'收起播放器':'展开播放器'} aria-expanded={isExpanded} aria-controls={panelId}><Icon name="right" size={15}/></button></div>
            <div ref={panelRef} id={panelId} className="pocket-controls" hidden={!isExpanded&&!isCollapsing} role="group" aria-label="播放控制" aria-hidden={!isExpanded} inert={!isExpanded}>
              <div className="pocket-meta"><ScrollTitle title={currentMusic?.title||'尚未选择音乐'} copyable={hasTrack} disabled={controlsDisabled}/><button className="mini-room-link" onClick={()=>navigate('/music')} disabled={controlsDisabled} aria-label="在音乐页查看当前歌曲"><small>{currentMusic?.artist||'未知艺术家'}</small><Icon name="arrow" size={13}/></button></div>
              <div className="pocket-keys"><KeyButton icon="prev" label="上一首" disabled={controlsDisabled} onClick={playPrevious}/><KeyButton icon={isPlaying?'pause':'play'} label={isPlaying?'暂停':'播放'} disabled={controlsDisabled} onClick={togglePlay}/><KeyButton icon="next" label="下一首" disabled={controlsDisabled} onClick={playNext}/></div>
              <div className="pocket-times"><time>{formatTime(currentTime)}</time><input type="range" min="0" max="100" step=".1" value={safeProgress} aria-label="音乐播放进度" disabled={controlsDisabled||!totalTime} onChange={e=>seekToProgress(e.target.value)} style={{'--fill':`${safeProgress}%`}}/><time>{formatTime(totalTime)}</time></div>
              <div className="mini-volume"><KeyButton icon={isMuted?'mute':'vol'} label={isMuted?'取消静音':'静音'} disabled={controlsDisabled} onClick={toggleMute}/><input type="range" min="0" max="100" data-control="volume" value={safeVolume} aria-label="音乐音量" disabled={controlsDisabled} onChange={e=>applyVolume(e.target.value)} onKeyUp={e=>applyVolume(e.currentTarget.value,{persist:true})} style={{'--fill':`${safeVolume}%`}}/></div>
              <KeyButton icon="focus" kind="icon-btn pocket-focus" label="进入沉浸播放" disabled={controlsDisabled} onClick={()=>navigate('/music/focus')}/><KeyButton icon="left" label="收起控制栏" disabled={!isExpanded} onClick={()=>collapse(true)}/>
            </div>
        </section>
    );
};

export default MiniPlayer;
