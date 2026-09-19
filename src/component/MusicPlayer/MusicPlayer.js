import React, { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import ShuffleIcon from '@mui/icons-material/Shuffle';
import RepeatIcon from '@mui/icons-material/Repeat';
import RepeatOneIcon from '@mui/icons-material/RepeatOne';
import SkipPreviousIcon from '@mui/icons-material/SkipPrevious';
import SkipNextIcon from '@mui/icons-material/SkipNext';
import PlayArrowIcon from '@mui/icons-material/PlayArrow';
import PauseIcon from '@mui/icons-material/Pause';
import VolumeUpIcon from '@mui/icons-material/VolumeUp';
import VolumeOffIcon from '@mui/icons-material/VolumeOff';
import MusicNoteIcon from '@mui/icons-material/MusicNote';
import LinkIcon from '@mui/icons-material/Link';
import AlbumIcon from '@mui/icons-material/Album';
import LyricsOutlinedIcon from '@mui/icons-material/LyricsOutlined';
import AudioFileRoundedIcon from '@mui/icons-material/AudioFileRounded';
import FolderOpenRoundedIcon from '@mui/icons-material/FolderOpenRounded';
import ArrowBackRoundedIcon from '@mui/icons-material/ArrowBackRounded';
import OpenInFullRoundedIcon from '@mui/icons-material/OpenInFullRounded';
import DeleteOutlineRoundedIcon from '@mui/icons-material/DeleteOutlineRounded';
import './MusicPlayer.scss';
import VinylPlayer from './VinylPlayer';
import ImmersiveLyricsView from './ImmersiveLyricsView';
import { useNotification } from '../../utils/NotificationProvider';
import { useMusicPlayer } from '../../context/MusicPlayerContext';
import { findRequestedMedia } from '../../utils/mediaSelection';
import { toFileUrl } from '../../utils/mediaUrl';

const PLAYER_EFFECTS = [
    { id: 'VinylPlayer', label: '唱片播放', icon: <AlbumIcon fontSize="small" /> },
    { id: 'ImmersiveLyrics', label: '沉浸式歌词', icon: <LyricsOutlinedIcon fontSize="small" /> }
];
const PLAY_MODES = [
    { label: '随机播放', value: 'shuffle', icon: <ShuffleIcon /> },
    { label: '顺序播放', value: 'sequential play', icon: <RepeatIcon /> },
    { label: '单曲循环', value: 'single loop', icon: <RepeatOneIcon /> }
];
const formatTime = (seconds) => {
    const value = Number(seconds);
    if (!Number.isFinite(value) || value <= 0) return '0:00';
    return `${Math.floor(value / 60)}:${Math.floor(value % 60).toString().padStart(2, '0')}`;
};
const sameSong = (first, second) => Boolean(first && second && (
    (first.id && second.id && first.id === second.id) || (first.path && first.path === second.path)
));
const TrackCover = ({ song }) => {
    const source = toFileUrl(song.coverUrl || song.thumbnailUrl || '');
    const [failed, setFailed] = useState(null);
    return <span className="MusicPlayer_trackCover">{source && failed !== source
        ? <img src={source} alt="" onError={() => setFailed(source)} /> : <MusicNoteIcon />}</span>;
};
const releasePointerFocus = (event) => {
    const button = event.target.closest?.('button');
    if (button && event.currentTarget.contains(button)) button.blur();
};

const MusicPlayer = () => {
    const location = useLocation();
    const handledRouteSelectionRef = useRef('');
    const focusButtonRef = useRef(null);
    const returnButtonRef = useRef(null);
    const previousFocusView = useRef(false);
    const [isFocusView, setIsFocusView] = useState(false);
    const [isManaging, setIsManaging] = useState(false);
    const [isImporting, setIsImporting] = useState(false);
    const [isSelectingLyrics, setIsSelectingLyrics] = useState(false);
    const [currentPlayerEffect, setCurrentPlayerEffect] = useState(PLAYER_EFFECTS[0].id);
    const notifyContext = useNotification();
    const {
        musicList, currentMusic, isPlaying, isMuted, currentMode, currentTime, totalTime,
        progress, volumeLevel, lyrics, togglePlay, selectMusic, playPrevious, playNext,
        seekToTime, seekToProgress, applyVolume, toggleMute, setPlaybackMode, selectLyricsFile
    } = useMusicPlayer();
    const mode = PLAY_MODES.find((item) => item.value === currentMode) || PLAY_MODES[1];
    const nextEffect = PLAYER_EFFECTS[(PLAYER_EFFECTS.findIndex((item) => item.id === currentPlayerEffect) + 1) % PLAYER_EFFECTS.length];

    useEffect(() => {
        let active = true;
        const loadEffect = async () => {
            try {
                const config = await window.electronFeatures?.getUserConfig?.('music');
                if (active && PLAYER_EFFECTS.some((item) => item.id === config?.playerEffect)) setCurrentPlayerEffect(config.playerEffect);
            } catch (error) { console.error('加载音乐播放器设置失败:', error); }
        };
        loadEffect();
        return () => { active = false; };
    }, []);

    useEffect(() => {
        const requestedId = location.state?.mediaId;
        const requestedPath = location.state?.mediaPath;
        if ((!requestedId && !requestedPath) || !musicList.length) return;
        const requestKey = `${location.key}:${requestedId || ''}:${requestedPath || ''}`;
        if (handledRouteSelectionRef.current === requestKey) return;
        const track = findRequestedMedia(musicList, { mediaId: requestedId, mediaPath: requestedPath });
        if (!track) return;
        handledRouteSelectionRef.current = requestKey;
        selectMusic(track, { autoplay: Boolean(location.state?.resume) });
    }, [location.key, location.state, musicList, selectMusic]);

    useEffect(() => {
        if (isFocusView) returnButtonRef.current?.focus({ preventScroll: true });
        else if (previousFocusView.current) focusButtonRef.current?.focus({ preventScroll: true });
        previousFocusView.current = isFocusView;
    }, [isFocusView]);

    const handleSelectAudioFiles = async () => {
        if (isImporting) return;
        setIsImporting(true);
        try {
            const features = window.electronFeatures;
            if (!features?.selectAudioFiles || !features?.getAudioInfo) throw new Error('当前运行环境无法打开本地音乐文件');
            const paths = await features.selectAudioFiles();
            if (!paths?.length) return;
            const info = await features.getAudioInfo(paths);
            if (!info?.length) throw new Error('所选文件无法读取，或格式不受支持');
            await features.addMusicToLibrary?.(info);
            selectMusic(info[0]);
        } catch (error) {
            notifyContext.notify.error(error?.message || '添加音乐失败');
        } finally { setIsImporting(false); }
    };
    const handleImportMusicFolder = async () => {
        if (isImporting) return;
        setIsImporting(true);
        try {
            if (!window.electronFeatures?.importMusicFolder) throw new Error('当前运行环境无法打开本地音乐文件夹');
            const result = await window.electronFeatures.importMusicFolder();
            if (result?.status === 'imported') notifyContext.notify.info(`已导入 ${result.count} 首音乐`);
        } catch (error) {
            notifyContext.notify.error(error?.message || '导入音乐文件夹失败');
        } finally { setIsImporting(false); }
    };
    const handleSelectLyricsFile = async () => {
        if (!currentMusic || isSelectingLyrics) return;
        setIsSelectingLyrics(true);
        try {
            const data = await selectLyricsFile();
            if (!data) notifyContext.notify.regularNotify.info('未选择歌词文件或歌词格式不正确');
        } catch (error) {
            notifyContext.notify.error('选择歌词文件失败');
        } finally { setIsSelectingLyrics(false); }
    };
    const copyTrackInfo = async (text) => {
        try {
            await window.navigator.clipboard.writeText(text);
            notifyContext.notify.regularNotify.info('已复制至剪贴板');
        } catch (error) { notifyContext.notify.error('复制失败，请重试'); }
    };
    const showRemoveSongPopover = (event, song) => {
        notifyContext.notify.popoverNotify.info(event, '确定要从音乐库中移除歌曲吗？', {
            confirmText: '移除', cancelText: '取消',
            onConfirm: async () => {
                try {
                    if (sameSong(currentMusic, song) && musicList.length > 1) playNext();
                    await window.electronFeatures?.removeMusicFromLibrary?.(song.id);
                } catch (error) { notifyContext.notify.error('移除歌曲失败'); }
            },
            onCancel: () => {}
        });
    };
    const togglePlayMode = () => setPlaybackMode(PLAY_MODES[(PLAY_MODES.indexOf(mode) + 1) % PLAY_MODES.length].value);
    const handlePlayerEffectToggle = () => {
        setCurrentPlayerEffect(nextEffect.id);
        window.electronFeatures?.setMusicPlayerEffect?.(nextEffect.id);
    };
    const lyricsView = <ImmersiveLyricsView
        albumColor={currentMusic?.color || '#6d3155'} secondaryColor={currentMusic?.secondaryColor || '#30223a'}
        title={currentMusic?.title || '未选择音乐'} artist={currentMusic?.artist || '未知艺术家'}
        lyrics={lyrics} currentTime={currentTime} onSeek={seekToTime} />;

    return (
        <div className={`MusicPlayer_container${isFocusView ? ' is-focus' : ''}`} onPointerUp={releasePointerFocus}
            onKeyDown={(event) => { if (event.key === 'Escape' && isFocusView) { event.stopPropagation(); setIsFocusView(false); } }}>
            <header className="MusicPlayer_pageHeader">
                <div><h1>{isFocusView ? '正在播放' : '音乐'}</h1>{!isFocusView && <span>{musicList.length} 首</span>}</div>
                {isFocusView ? <button type="button" ref={returnButtonRef} onClick={() => setIsFocusView(false)}><ArrowBackRoundedIcon />返回音乐库</button> :
                    <div className="MusicPlayer_importActions">
                        <button type="button" onClick={handleImportMusicFolder} disabled={isImporting}><FolderOpenRoundedIcon />添加文件夹</button>
                        <button type="button" onClick={handleSelectAudioFiles} disabled={isImporting}><AudioFileRoundedIcon />{isImporting ? '正在添加…' : '添加音乐'}</button>
                    </div>}
            </header>
            <div className="MusicPlayer_workspace">
                <section className="MusicPlayer_library" hidden={isFocusView} aria-label="音乐库">
                    <div className="MusicPlayer_libraryToolbar">
                        <h2>全部音乐 <span>/ {musicList.length}</span></h2>
                        <div>
                            <button type="button" className={isManaging ? 'is-active' : ''} aria-pressed={isManaging} onClick={() => setIsManaging(!isManaging)}>管理</button>
                            <button type="button" className="MusicPlayer_playAll" disabled={!musicList.length} onClick={() => selectMusic(musicList[0])}><PlayArrowIcon />播放全部</button>
                        </div>
                    </div>
                    <div className="MusicPlayer_listHeading" aria-hidden="true"><span>#</span><span>歌曲 / 艺术家</span><span>时长</span></div>
                    <div className="MusicPlayer_playlist_items">
                        {!musicList.length ? <div className="MusicPlayer_libraryEmpty"><MusicNoteIcon /><strong>暂无音乐</strong><button type="button" onClick={handleSelectAudioFiles} disabled={isImporting}>添加音乐文件</button></div> :
                            musicList.map((song, index) => {
                                const isCurrent = sameSong(currentMusic, song);
                                return <div key={song.path || song.id} className={`MusicPlayer_playlist_item${isCurrent ? ' MusicPlayer_playlist_item_playing' : ''}${isManaging ? ' is-managing' : ''}`}>
                                    <button type="button" className="MusicPlayer_trackSelect" aria-current={isCurrent ? 'true' : undefined} aria-label={`播放 ${song.title || '未命名音乐'}`} onClick={() => selectMusic(song)}>
                                        <span className={`MusicPlayer_trackIndex${isCurrent && isPlaying ? ' is-playing' : ''}`}>{isCurrent ? (isPlaying ? '♫' : 'Ⅱ') : String(index + 1).padStart(2, '0')}</span>
                                        <TrackCover song={song} />
                                        <span className="MusicPlayer_trackInfo"><strong title={song.title}>{song.title || '未命名音乐'}</strong><small title={[song.artist || '未知艺术家', song.album].filter(Boolean).join(' · ')}>{song.artist || '未知艺术家'}{song.album ? ` · ${song.album}` : ''}</small></span>
                                        <span className="MusicPlayer_trackTime">{song.duration || song.playback?.durationMs ? formatTime(song.duration || song.playback.durationMs / 1000) : '—'}</span>
                                    </button>
                                    {isManaging && <button type="button" className="MusicPlayer_removeTrack" aria-label={`移除 ${song.title || '未命名音乐'}`} onClick={(event) => showRemoveSongPopover(event, song)}><DeleteOutlineRoundedIcon /></button>}
                                </div>;
                            })}
                    </div>
                </section>
                <section className="MusicPlayer_nowPlaying" aria-label="正在播放">
                    <div className="MusicPlayer_stageHeader"><span>{isPlaying ? '正在播放' : currentMusic ? '已暂停' : '未选择音乐'}</span>
                        <div>
                            {isFocusView && <button type="button" className="MusicPlayer_control_button" onClick={handlePlayerEffectToggle} aria-label={`切换为${nextEffect.label}`} title={`切换为${nextEffect.label}`}>{nextEffect.icon}</button>}
                            {isFocusView && <button type="button" className="MusicPlayer_control_button" onClick={handleSelectLyricsFile} disabled={!currentMusic || isSelectingLyrics} aria-label={isSelectingLyrics ? '正在关联歌词' : '关联歌词'} title={currentMusic?.lyricPath ? '已关联歌词，点击修改' : '关联 LRC 歌词'}><LinkIcon /></button>}
                        </div>
                    </div>
                    <div className={`MusicPlayer_visual${isFocusView && currentPlayerEffect === 'ImmersiveLyrics' ? ' lyrics-only' : ''}`}>
                        {(!isFocusView || currentPlayerEffect === 'VinylPlayer') && <VinylPlayer isPlaying={isPlaying} compact={!isFocusView} coverImage={currentMusic?.coverUrl || currentMusic?.thumbnailUrl || null} onTogglePlay={currentMusic ? togglePlay : null} />}
                        {isFocusView && lyricsView}
                    </div>
                    <div className="MusicPlayer_songInfo"><h2>{currentMusic?.title ? <button type="button" title={`${currentMusic.title} · 点击复制`} onClick={() => copyTrackInfo(currentMusic.title)}>{currentMusic.title}</button> : '未选择音乐'}</h2><p>{currentMusic?.artist ? <button type="button" title={`${currentMusic.artist} · 点击复制`} onClick={() => copyTrackInfo(currentMusic.artist)}>{currentMusic.artist}</button> : currentMusic ? '未知艺术家' : '从音乐库选择歌曲'}</p></div>
                    <div className="MusicPlayer_controller_container">
                        <div className="MusicPlayer_controller_buttons">
                            <button type="button" className="MusicPlayer_control_button" onClick={togglePlayMode} title={mode.label} aria-label={mode.label}>{mode.icon}</button>
                            <button type="button" className="MusicPlayer_control_button" onClick={playPrevious} disabled={!currentMusic} aria-label="上一首"><SkipPreviousIcon /></button>
                            <button type="button" className="MusicPlayer_control_button play_button" onClick={togglePlay} disabled={!currentMusic} aria-label={isPlaying ? '暂停' : '播放'}>{isPlaying ? <PauseIcon /> : <PlayArrowIcon />}</button>
                            <button type="button" className="MusicPlayer_control_button" onClick={playNext} disabled={!currentMusic} aria-label="下一首"><SkipNextIcon /></button>
                            <button type="button" className="MusicPlayer_control_button MusicPlayer_lyricsShortcut" onClick={handleSelectLyricsFile} disabled={!currentMusic || isSelectingLyrics} aria-label="导入歌词" title="导入 LRC 歌词"><LyricsOutlinedIcon /></button>
                        </div>
                        <div className="MusicPlayer_progress_container">
                            <input type="range" min="0" max="100" step="0.1" value={Math.min(100, Math.max(0, progress || 0))} disabled={!currentMusic || totalTime <= 0} onChange={(event) => seekToProgress(Number(event.target.value))} aria-label="音乐播放进度" aria-valuetext={`${formatTime(currentTime)} / ${formatTime(totalTime)}`} style={{ '--range-progress': `${progress || 0}%` }} />
                            <div className="MusicPlayer_times"><span>{formatTime(currentTime)}</span><span>{formatTime(totalTime)}</span></div>
                        </div>
                    </div>
                    <div className="MusicPlayer_stageFooter">
                        {!isFocusView ? <button type="button" className="MusicPlayer_focusButton" ref={focusButtonRef} onClick={() => setIsFocusView(true)}><OpenInFullRoundedIcon />专注播放</button> : <span />}
                        <div className="MusicPlayer_volume_container"><button type="button" className="MusicPlayer_control_button" onClick={toggleMute} aria-label={isMuted ? '取消静音' : '静音'}>{isMuted || volumeLevel === 0 ? <VolumeOffIcon /> : <VolumeUpIcon />}</button>
                            <input type="range" min="0" max="100" value={volumeLevel} onChange={(event) => applyVolume(event.target.value)} onPointerUp={(event) => applyVolume(event.currentTarget.value, { persist: true })} onKeyUp={(event) => applyVolume(event.currentTarget.value, { persist: true })} aria-label="音量" style={{ '--range-progress': `${volumeLevel}%` }} />
                        </div>
                    </div>
                </section>
            </div>
        </div>
    );
};
export default MusicPlayer;
