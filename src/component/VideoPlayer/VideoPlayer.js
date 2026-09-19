import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import AddIcon from '@mui/icons-material/Add';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import CloseIcon from '@mui/icons-material/Close';
import MovieCreationIcon from '@mui/icons-material/MovieCreation';
import ShuffleIcon from '@mui/icons-material/Shuffle';
import RepeatIcon from '@mui/icons-material/Repeat';
import RepeatOneIcon from '@mui/icons-material/RepeatOne';
import SkipPreviousIcon from '@mui/icons-material/SkipPrevious';
import SkipNextIcon from '@mui/icons-material/SkipNext';
import PlayArrowIcon from '@mui/icons-material/PlayArrow';
import PauseIcon from '@mui/icons-material/Pause';
import VolumeUpIcon from '@mui/icons-material/VolumeUp';
import VolumeOffIcon from '@mui/icons-material/VolumeOff';
import QueueMusicIcon from '@mui/icons-material/QueueMusic';
import Replay10Icon from '@mui/icons-material/Replay10';
import Forward10Icon from '@mui/icons-material/Forward10';
import FullscreenIcon from '@mui/icons-material/Fullscreen';
import FullscreenExitIcon from '@mui/icons-material/FullscreenExit';
import PlaylistPlayIcon from '@mui/icons-material/PlaylistPlay';
import { useNotification } from '../../utils/NotificationProvider';
import { MAXVOLUME } from '../../config/reactConfig';
import { useMusicPlayer } from '../../context/MusicPlayerContext';
import { toFileUrl } from '../../utils/mediaUrl';
import { findRequestedMedia } from '../../utils/mediaSelection';
import './VideoPlayer.scss';

const clamp = (value, min, max) => Math.min(Math.max(value, min), max);
const isSameVideo = (left, right) => Boolean(left && right && (
    (left.id && right.id && left.id === right.id) || (left.path && right.path && left.path === right.path)
));
const videoKey = (video) => video?.id || video?.path;
const titleOf = (video) => video?.title || video?.path?.split(/[\\/]/).pop() || '未命名视频';
const formatTime = (seconds) => {
    const safe = Number.isFinite(Number(seconds)) ? Math.max(0, Math.floor(Number(seconds))) : 0;
    const hours = Math.floor(safe / 3600);
    const minutes = Math.floor((safe % 3600) / 60);
    const tail = `${String(minutes).padStart(2, '0')}:${String(safe % 60).padStart(2, '0')}`;
    return hours ? `${hours}:${tail}` : tail;
};
const durationOf = (video) => Number(video?.duration) || Number(video?.playback?.durationMs) / 1000 || 0;
export const isPlaybackComplete = (positionMs, durationMs) => {
    const position = Math.max(0, Number(positionMs) || 0);
    const duration = Math.max(0, Number(durationMs) || 0);
    if (!position || !duration) return false;
    return position / duration > 0.9 || duration - position < 30_000;
};
const modes = [
    { value: 'sequential', label: '顺序播放', icon: <PlaylistPlayIcon /> },
    { value: 'repeat', label: '列表循环', icon: <RepeatIcon /> },
    { value: 'repeat-one', label: '单个循环', icon: <RepeatOneIcon /> },
    { value: 'shuffle', label: '随机播放', icon: <ShuffleIcon /> }
];
const browserFallbackFeatures = {
    getVideoList: async () => [], getUserConfig: async () => ({ volume: 25 }),
    onMessage: () => undefined, setVideoVolume: () => undefined, setVideoPlaybackMode: () => undefined,
    selectVideoFiles: async () => [], getVideoInfo: async () => [], addVideoToLibrary: async () => undefined,
    removeVideoFromLibrary: async () => undefined
};

function VideoArtwork({ video, className = '' }) {
    const source = video?.coverUrl || video?.thumbnailUrl || video?.thumb;
    const [failedSource, setFailedSource] = useState(null);
    return (
        <span className={`VideoPlayer_artwork ${className}`}>
            {source && source !== failedSource
                ? <img src={toFileUrl(source)} alt="" onError={() => setFailedSource(source)} />
                : <MovieCreationIcon aria-hidden="true" />}
        </span>
    );
}

const VideoPlayer = () => {
    const location = useLocation();
    const features = window.electronFeatures || browserFallbackFeatures;
    const featuresRef = useRef(features);
    const { notify } = useNotification();
    const notifyRef = useRef(notify);
    notifyRef.current = notify;
    const { pause: pauseMusic } = useMusicPlayer();
    const videoRef = useRef(null);
    const playerContainerRef = useRef(null);
    const currentVideoRef = useRef(null);
    const activeVideoRef = useRef(null);
    const pendingPlayRef = useRef(false);
    const sourceChangingRef = useRef(false);
    const savedPositionsRef = useRef(new Map());
    const appliedRouteRef = useRef(null);
    const [videoList, setVideoList] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isImporting, setIsImporting] = useState(false);
    const [currentVideo, setCurrentVideo] = useState(null);
    const [view, setView] = useState('library');
    const [isManaging, setIsManaging] = useState(false);
    const [isPlaying, setIsPlaying] = useState(false);
    const [currentTime, setCurrentTime] = useState(0);
    const [totalTime, setTotalTime] = useState(0);
    const [volumeLevel, setVolumeLevel] = useState(25);
    const [isMuted, setIsMuted] = useState(false);
    const lastVolumeRef = useRef(25);
    const [currentMode, setCurrentMode] = useState('sequential');
    const [isPlaylistOpen, setIsPlaylistOpen] = useState(() => window.innerWidth > 1120);
    const [isFullscreen, setIsFullscreen] = useState(false);
    const [playbackError, setPlaybackError] = useState('');

    const persistPlaybackProgress = useCallback((sourceElement) => {
        const element = sourceElement?.tagName === 'VIDEO' ? sourceElement : videoRef.current;
        const track = activeVideoRef.current;
        if (!element || !track || sourceChangingRef.current) return;
        const duration = Number.isFinite(element.duration) ? element.duration : durationOf(track);
        const payload = {
            mediaId: videoKey(track), type: 'video',
            positionMs: Math.max(0, Math.round((element.currentTime || 0) * 1000)),
            durationMs: Math.max(0, Math.round(duration * 1000))
        };
        savedPositionsRef.current.set(videoKey(track), {
            positionMs: payload.positionMs, durationMs: payload.durationMs,
            completed: isPlaybackComplete(payload.positionMs, payload.durationMs)
        });
        const save = featuresRef.current.updatePlaybackProgress;
        if (typeof save === 'function') {
            Promise.resolve(save(payload)).catch((error) => console.warn('保存视频播放进度失败:', error));
        }
    }, []);

    const attemptPlay = useCallback(() => {
        const element = videoRef.current;
        const expected = currentVideoRef.current;
        if (!element || !expected) return;
        setPlaybackError('');
        Promise.resolve(element.play()).catch((error) => {
            if (!isSameVideo(expected, currentVideoRef.current) || error?.name === 'AbortError') return;
            setIsPlaying(false);
            setPlaybackError('视频无法播放，请检查文件或格式。');
        });
    }, []);

    const selectVideo = useCallback((video, { autoplay = true, view: nextView = 'watch', preserveManagement = false } = {}) => {
        if (!video) return;
        const targetView = nextView === 'library' ? 'library' : 'watch';
        setView(targetView);
        if (targetView !== 'library' || !preserveManagement) setIsManaging(false);
        if (isSameVideo(video, currentVideoRef.current)) {
            if (autoplay) attemptPlay();
            return;
        }
        persistPlaybackProgress();
        sourceChangingRef.current = true;
        pendingPlayRef.current = autoplay;
        currentVideoRef.current = video;
        setCurrentVideo(video);
        setCurrentTime(0);
        setTotalTime(0);
        setIsPlaying(false);
        setPlaybackError('');
    }, [attemptPlay, persistPlaybackProgress]);

    useEffect(() => {
        let disposed = false;
        const bridge = featuresRef.current;
        Promise.all([bridge.getVideoList(), bridge.getUserConfig('video')]).then(([list, config]) => {
            if (disposed) return;
            setVideoList(Array.isArray(list) ? list : []);
            const initialVolume = clamp(Number(config?.volume ?? 25), 0, 100);
            setVolumeLevel(initialVolume);
            setIsMuted(initialVolume === 0);
            lastVolumeRef.current = initialVolume || 25;
            if (modes.some((mode) => mode.value === config?.playMode)) setCurrentMode(config.playMode);
        }).catch(() => notifyRef.current.error('视频库加载失败')).finally(() => {
            if (!disposed) setIsLoading(false);
        });
        const filename = (path = '') => path.split(/[\\/]/).pop();
        const listeners = [
            bridge.onMessage('video-list-updated', (list) => Array.isArray(list) && setVideoList(list)),
            bridge.onMessage('video-transcode-start', (data) => notifyRef.current.info(`开始转码 ${filename(data.file)} (${data.current}/${data.total})`, 2000)),
            bridge.onMessage('video-transcode-progress', (data) => notifyRef.current.info(`正在转码 ${filename(data.file)}: ${data.percent}%`, 1000)),
            bridge.onMessage('video-transcode-success', (data) => notifyRef.current.success(`${filename(data.original)} 转码完成`)),
            bridge.onMessage('video-transcode-error', (data) => notifyRef.current.error(`${filename(data.file)} 转码失败: ${data.error || '未知错误'}`, 5000))
        ];
        return () => { disposed = true; listeners.forEach((unsubscribe) => typeof unsubscribe === 'function' && unsubscribe()); };
    }, []);

    useEffect(() => {
        if (isLoading || appliedRouteRef.current === location.key) return;
        appliedRouteRef.current = location.key;
        const requested = findRequestedMedia(videoList, location.state || {});
        if (requested) selectVideo(requested, { autoplay: Boolean(location.state?.resume) });
    }, [isLoading, location.key, location.state, selectVideo, videoList]);

    useEffect(() => {
        const element = videoRef.current;
        if (!element) return;
        element.volume = ((volumeLevel / 100) * MAXVOLUME) / 100;
        element.muted = isMuted;
    }, [isMuted, volumeLevel]);

    useEffect(() => {
        const interval = window.setInterval(() => {
            if (videoRef.current && !videoRef.current.paused) persistPlaybackProgress();
        }, 5000);
        window.addEventListener('pagehide', persistPlaybackProgress);
        window.addEventListener('beforeunload', persistPlaybackProgress);
        return () => {
            window.clearInterval(interval);
            window.removeEventListener('pagehide', persistPlaybackProgress);
            window.removeEventListener('beforeunload', persistPlaybackProgress);
        };
    }, [persistPlaybackProgress]);

    useEffect(() => {
        const element = videoRef.current;
        return () => {
            persistPlaybackProgress(element);
            pendingPlayRef.current = false;
            sourceChangingRef.current = true;
            element?.pause();
        };
    }, [persistPlaybackProgress]);

    useEffect(() => {
        const update = () => setIsFullscreen(document.fullscreenElement === playerContainerRef.current);
        document.addEventListener('fullscreenchange', update);
        return () => document.removeEventListener('fullscreenchange', update);
    }, []);

    const updateTiming = () => {
        const element = videoRef.current;
        if (!element || sourceChangingRef.current) return;
        setCurrentTime(element.currentTime || 0);
        setTotalTime(Number.isFinite(element.duration) ? element.duration : 0);
    };

    const handleLoadedMetadata = () => {
        const element = videoRef.current;
        const track = currentVideoRef.current;
        if (!element || !track) return;
        activeVideoRef.current = track;
        sourceChangingRef.current = false;
        const playback = savedPositionsRef.current.get(videoKey(track)) || track.playback;
        const position = Number(playback?.positionMs) / 1000;
        if (!playback?.completed && position > 0 && position < element.duration) element.currentTime = position;
        updateTiming();
        if (pendingPlayRef.current) {
            pendingPlayRef.current = false;
            attemptPlay();
        }
    };

    const togglePlay = () => {
        if (!currentVideo) return;
        if (isPlaying) videoRef.current?.pause();
        else attemptPlay();
    };
    const seekTo = (value) => {
        const element = videoRef.current;
        if (!element || !Number.isFinite(element.duration) || element.duration <= 0) return;
        element.currentTime = clamp(Number(value) || 0, 0, element.duration);
        updateTiming();
    };
    const seekBy = (seconds) => seekTo((videoRef.current?.currentTime || 0) + seconds);
    const applyVolume = (value) => {
        const next = clamp(Number(value) || 0, 0, 100);
        setVolumeLevel(next);
        setIsMuted(next === 0);
        if (next > 0) lastVolumeRef.current = next;
        features.setVideoVolume(next);
    };
    const toggleMute = () => applyVolume(isMuted || volumeLevel === 0 ? lastVolumeRef.current : 0);
    const togglePlayMode = () => {
        const next = modes[(modes.findIndex((mode) => mode.value === currentMode) + 1) % modes.length].value;
        setCurrentMode(next);
        features.setVideoPlaybackMode(next);
    };
    const restartCurrent = () => { seekTo(0); attemptPlay(); };
    const handlePrevious = () => {
        if (!currentVideo || !videoList.length) return;
        if ((videoRef.current?.currentTime || 0) > 3) { seekTo(0); return; }
        const index = videoList.findIndex((video) => isSameVideo(video, currentVideo));
        if (videoList.length === 1) restartCurrent();
        else selectVideo(videoList[(index - 1 + videoList.length) % videoList.length]);
    };
    const handleNext = ({ targetView = 'watch', preserveManagement = false } = {}) => {
        if (!videoList.length || !currentVideo) return;
        const nextView = targetView === 'library' ? 'library' : 'watch';
        const keepManagement = nextView === 'library' && preserveManagement;
        const index = videoList.findIndex((video) => isSameVideo(video, currentVideo));
        if (currentMode === 'repeat-one') { restartCurrent(); return; }
        if (currentMode === 'shuffle') {
            const alternatives = videoList.filter((video) => !isSameVideo(video, currentVideo));
            if (!alternatives.length) restartCurrent();
            else selectVideo(alternatives[Math.floor(Math.random() * alternatives.length)], { view: nextView, preserveManagement: keepManagement });
            return;
        }
        if (index + 1 < videoList.length) selectVideo(videoList[index + 1], { view: nextView, preserveManagement: keepManagement });
        else if (currentMode === 'repeat') {
            if (videoList.length === 1) restartCurrent();
            else selectVideo(videoList[0], { view: nextView, preserveManagement: keepManagement });
        }
    };
    const toggleFullscreen = async () => {
        try {
            if (document.fullscreenElement) await document.exitFullscreen();
            else await playerContainerRef.current?.requestFullscreen();
        } catch { notify.error('无法切换全屏'); }
    };
    const handleKeyDown = (event) => {
        if (event.key === 'Escape' && isPlaylistOpen && !isFullscreen) {
            setIsPlaylistOpen(false);
            playerContainerRef.current?.querySelector('.VideoPlayer_playlist_button')?.focus();
            return;
        }
        // Native buttons and sliders own their keys, including Space and Enter.
        if (event.target.closest('button, input, textarea, select, a')) return;
        const actions = {
            ' ': togglePlay, k: togglePlay, ArrowLeft: () => seekBy(-10), j: () => seekBy(-10),
            ArrowRight: () => seekBy(10), l: () => seekBy(10), ArrowUp: () => applyVolume(volumeLevel + 5),
            ArrowDown: () => applyVolume(volumeLevel - 5), m: toggleMute, f: toggleFullscreen
        };
        const key = /^[a-z]$/i.test(event.key) ? event.key.toLowerCase() : event.key;
        const action = actions[key];
        if (action) { event.preventDefault(); action(); }
    };

    const handleImport = async () => {
        if (isImporting) return;
        setIsImporting(true);
        try {
            const paths = await features.selectVideoFiles();
            if (!paths?.length) return;
            const info = await features.getVideoInfo(paths);
            if (!info?.length) { notify.warning('未能获取视频文件信息'); return; }
            await features.addVideoToLibrary(info);
            const list = await features.getVideoList();
            if (Array.isArray(list)) setVideoList(list);
            notify.success(`已添加 ${info.length} 个视频`);
        } catch (error) { notify.error(`添加视频失败: ${error.message || '未知错误'}`); }
        finally { setIsImporting(false); }
    };

    const removeVideo = async (video) => {
        const removingCurrent = isSameVideo(video, currentVideoRef.current);
        try {
            await features.removeVideoFromLibrary(videoKey(video));
            const remaining = videoList.filter((item) => !isSameVideo(item, video));
            setVideoList(remaining);
            if (removingCurrent) {
                sourceChangingRef.current = true;
                pendingPlayRef.current = false;
                videoRef.current?.pause();
                activeVideoRef.current = null;
                currentVideoRef.current = null;
                setCurrentVideo(null);
                setIsPlaying(false);
                setCurrentTime(0);
                setTotalTime(0);
                setPlaybackError('');
                setView('library');
            }
        } catch { notify.error('无法移除视频'); }
    };
    const confirmRemove = (event, video) => {
        event.stopPropagation();
        notify.popoverNotify.info(event, '从视频库移除此视频？本地文件将保留。', {
            confirmText: '移除', cancelText: '取消', onConfirm: () => removeVideo(video)
        });
    };

    const playbackOf = (video) => isSameVideo(video, currentVideo) && totalTime > 0
        ? { positionMs: currentTime * 1000, durationMs: totalTime * 1000, completed: isPlaybackComplete(currentTime * 1000, totalTime * 1000) }
        : savedPositionsRef.current.get(videoKey(video)) || video.playback;
    const metaOf = (video) => [
        video.width && video.height ? `${video.width} × ${video.height}` : '',
        durationOf(video) > 0 ? formatTime(durationOf(video)) : '', video.codec || video.format
    ].filter(Boolean).join(' · ');
    const currentModeInfo = modes.find((mode) => mode.value === currentMode) || modes[0];
    const canSeek = Boolean(currentVideo && totalTime > 0);
    const watchVisible = view === 'watch';
    const progress = totalTime > 0 ? clamp(currentTime / totalTime * 100, 0, 100) : 0;

    return (
        <section className={`VideoPlayer_container ${watchVisible ? 'is-watching' : ''}`} aria-label="视频">
            <header className="VideoPlayer_pageHeader">
                <div className="VideoPlayer_pageTitle">
                    <h1 title={watchVisible ? titleOf(currentVideo) : undefined}>{watchVisible ? titleOf(currentVideo) : '视频'}</h1>
                    <span>{watchVisible ? metaOf(currentVideo || {}) : `${videoList.length} 个视频`}</span>
                </div>
                <div className="VideoPlayer_pageActions">
                    {watchVisible ? <button type="button" className="VideoPlayer_outlineButton" onClick={() => { persistPlaybackProgress(); setView('library'); }}><ArrowBackIcon />返回视频库</button>
                        : <>
                            {currentVideo && <button type="button" className="VideoPlayer_outlineButton" onClick={() => setView('watch')}><PlayArrowIcon />返回观看</button>}
                            {videoList.length > 0 && <button type="button" className="VideoPlayer_outlineButton" aria-pressed={isManaging} onClick={() => setIsManaging(!isManaging)}>{isManaging ? '完成' : '管理'}</button>}
                        </>}
                    <button type="button" className="VideoPlayer_primaryButton" disabled={isImporting} onClick={handleImport}><AddIcon />{isImporting ? '正在添加…' : '添加视频'}</button>
                </div>
            </header>

            <div className="VideoPlayer_library" hidden={watchVisible}>
                {currentVideo && <div className="VideoPlayer_nowViewing">
                    <VideoArtwork video={currentVideo} />
                    <button type="button" className="VideoPlayer_resumeTitle" onClick={() => setView('watch')}><strong>{titleOf(currentVideo)}</strong><span>{isPlaying ? '正在播放' : '已暂停'} · {formatTime(currentTime)}</span></button>
                    <button type="button" className="VideoPlayer_iconButton" aria-label={isPlaying ? '暂停当前视频' : '继续当前视频'} onClick={togglePlay}>{isPlaying ? <PauseIcon /> : <PlayArrowIcon />}</button>
                </div>}
                {!videoList.length ? <div className="VideoPlayer_empty">
                    <MovieCreationIcon />
                    <h2>{isLoading ? '正在加载视频' : '暂无视频'}</h2>
                    {!isLoading && <button type="button" className="VideoPlayer_primaryButton" disabled={isImporting} onClick={handleImport}><AddIcon />添加视频文件</button>}
                </div> : <div className="VideoPlayer_grid">
                    {videoList.map((video) => {
                        const playback = playbackOf(video);
                        const watched = Number(playback?.positionMs) || 0;
                        const duration = Number(playback?.durationMs) || durationOf(video) * 1000;
                        return <article className={`VideoPlayer_card ${isSameVideo(video, currentVideo) ? 'is-current' : ''}`} key={videoKey(video)}>
                            <button type="button" className="VideoPlayer_cardOpen" aria-label={`播放 ${titleOf(video)}`} onClick={() => selectVideo(video)}>
                                <div className="VideoPlayer_cardCover">
                                    <VideoArtwork video={video} />
                                    <span className="VideoPlayer_coverPlay"><PlayArrowIcon /></span>
                                    {durationOf(video) > 0 && <span className="VideoPlayer_duration">{formatTime(durationOf(video))}</span>}
                                    {duration > 0 && watched > 0 && <span className="VideoPlayer_watched"><i style={{ width: `${clamp(watched / duration * 100, 0, 100)}%` }} /></span>}
                                </div>
                                <strong title={titleOf(video)}>{titleOf(video)}</strong>
                                <span className="VideoPlayer_cardMeta">{playback?.completed ? '已看完' : watched > 0 ? `上次看到 ${formatTime(watched / 1000)}` : metaOf(video) || '暂无封面'}</span>
                            </button>
                            {isManaging && <button type="button" className="VideoPlayer_removeButton" aria-label={`移除 ${titleOf(video)}`} onClick={(event) => confirmRemove(event, video)}><CloseIcon />移除</button>}
                        </article>;
                    })}
                </div>}
            </div>

            {/* Keep the same media element mounted when browsing the library. */}
            <div className={`VideoPlayer_watch ${isPlaylistOpen ? 'queue-open' : ''}`} hidden={!watchVisible}>
                <div className="VideoPlayer_stage" ref={playerContainerRef} role="region" aria-label="视频播放器" tabIndex={0} onKeyDown={handleKeyDown}>
                    <div className="VideoPlayer_display" onClick={() => playerContainerRef.current?.focus()}>
                        <video ref={videoRef} src={currentVideo?.path ? toFileUrl(currentVideo.path) : undefined} preload="metadata" controls={false}
                            className="VideoPlayer_video_element" onLoadedMetadata={handleLoadedMetadata} onTimeUpdate={updateTiming} onDurationChange={updateTiming}
                            onPlay={() => { pauseMusic(); setIsPlaying(true); }} onPause={() => { setIsPlaying(false); persistPlaybackProgress(); }}
                            onEnded={() => { setIsPlaying(false); persistPlaybackProgress(); handleNext({ targetView: view, preserveManagement: view === 'library' && isManaging }); }}
                            onError={() => { if (currentVideoRef.current) { pendingPlayRef.current = false; setIsPlaying(false); setPlaybackError('视频无法播放，请检查文件或格式。'); } }} />
                        {playbackError && <div className="VideoPlayer_error" role="alert"><MovieCreationIcon /><strong>{playbackError}</strong><span>{titleOf(currentVideo)}</span><button type="button" className="VideoPlayer_outlineButton" onClick={() => { pendingPlayRef.current = true; setPlaybackError(''); videoRef.current?.load(); }}>重新加载</button></div>}
                    </div>
                    <div className="VideoPlayer_controls">
                        <input type="range" className="VideoPlayer_progress" aria-label="视频播放进度" min="0" max={totalTime || 0} step="0.1" value={Math.min(currentTime, totalTime) || 0} disabled={!canSeek} onChange={(event) => seekTo(event.target.value)} onPointerUp={persistPlaybackProgress} onKeyUp={persistPlaybackProgress} style={{ '--progress': `${progress}%` }} />
                        <div className="VideoPlayer_controlRow">
                            <div className="VideoPlayer_transport">
                                <button type="button" className="VideoPlayer_iconButton" aria-label="上一个 / 回到开头" title="上一个 / 回到开头" onClick={handlePrevious} disabled={!currentVideo}><SkipPreviousIcon /></button>
                                <button type="button" className="VideoPlayer_iconButton" aria-label="快退 10 秒" title="快退 10 秒" onClick={() => seekBy(-10)} disabled={!canSeek}><Replay10Icon /></button>
                                <button type="button" className="VideoPlayer_iconButton VideoPlayer_playButton" aria-label={isPlaying ? '暂停' : '播放'} title={isPlaying ? '暂停' : '播放'} onClick={togglePlay} disabled={!currentVideo}>{isPlaying ? <PauseIcon /> : <PlayArrowIcon />}</button>
                                <button type="button" className="VideoPlayer_iconButton" aria-label="快进 10 秒" title="快进 10 秒" onClick={() => seekBy(10)} disabled={!canSeek}><Forward10Icon /></button>
                                <button type="button" className="VideoPlayer_iconButton" aria-label="下一个" title="下一个" onClick={() => handleNext()} disabled={!currentVideo}><SkipNextIcon /></button>
                                <span className="VideoPlayer_time">{formatTime(currentTime)} / {formatTime(totalTime)}</span>
                            </div>
                            <div className="VideoPlayer_auxControls">
                                <button type="button" className="VideoPlayer_iconButton" aria-label={`播放模式：${currentModeInfo.label}`} title={currentModeInfo.label} onClick={togglePlayMode}>{currentModeInfo.icon}</button>
                                <div className="VideoPlayer_volume">
                                    <button type="button" className="VideoPlayer_iconButton" aria-label={isMuted ? '取消静音' : '静音'} title={isMuted ? '取消静音' : '静音'} onClick={toggleMute}>{isMuted ? <VolumeOffIcon /> : <VolumeUpIcon />}</button>
                                    <input type="range" aria-label="视频音量" min="0" max="100" value={volumeLevel} onChange={(event) => applyVolume(event.target.value)} />
                                </div>
                                {!isFullscreen && <button type="button" className="VideoPlayer_iconButton VideoPlayer_playlist_button" aria-label="视频列表" aria-expanded={isPlaylistOpen} aria-controls="video-queue" title="视频列表" onClick={() => setIsPlaylistOpen(!isPlaylistOpen)}><QueueMusicIcon /></button>}
                                <button type="button" className="VideoPlayer_iconButton" aria-label={isFullscreen ? '退出全屏' : '全屏'} title={isFullscreen ? '退出全屏' : '全屏'} onClick={toggleFullscreen}>{isFullscreen ? <FullscreenExitIcon /> : <FullscreenIcon />}</button>
                            </div>
                        </div>
                    </div>
                </div>
                {isPlaylistOpen && !isFullscreen && <aside className="VideoPlayer_queue" id="video-queue" aria-label="视频列表" onKeyDown={handleKeyDown}>
                    <div className="VideoPlayer_queueHeader"><h2>视频列表 <span>{videoList.length}</span></h2><button type="button" className="VideoPlayer_iconButton" aria-label="关闭视频列表" onClick={() => { setIsPlaylistOpen(false); playerContainerRef.current?.querySelector('.VideoPlayer_playlist_button')?.focus(); }}><CloseIcon /></button></div>
                    <div className="VideoPlayer_queueItems">
                        {videoList.map((video) => <div className={`VideoPlayer_queueItem ${isSameVideo(video, currentVideo) ? 'is-current' : ''}`} key={videoKey(video)}>
                            <button type="button" className="VideoPlayer_queueSelect" aria-label={`播放 ${titleOf(video)}`} aria-current={isSameVideo(video, currentVideo) ? 'true' : undefined} onClick={() => selectVideo(video)}><VideoArtwork video={video} /><span><strong title={titleOf(video)}>{titleOf(video)}</strong><small>{durationOf(video) > 0 ? formatTime(durationOf(video)) : '本地视频'}</small></span></button>
                            <button type="button" className="VideoPlayer_iconButton VideoPlayer_queueRemove" aria-label={`移除 ${titleOf(video)}`} onClick={(event) => confirmRemove(event, video)}><CloseIcon /></button>
                        </div>)}
                    </div>
                </aside>}
            </div>
        </section>
    );
};

export default VideoPlayer;
