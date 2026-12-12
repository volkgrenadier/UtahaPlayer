import React, {
	createContext,
	useCallback,
	useContext,
	useEffect,
	useMemo,
	useRef,
	useState
} from 'react';
import {toFileUrl} from '../utils/mediaUrl';
import {connectRecordMotor} from '../ui/atelier/recordMotion';
import useTrackLyrics from './useTrackLyrics';
import { MAXVOLUME } from '../config/reactConfig';

const DEFAULT_VOLUME = 25;
const PLAY_MODES = ['shuffle', 'sequential play', 'single loop'];
const MusicPlayerContext = createContext(null);

const sameTrack = (left, right) => Boolean(left && right && (
	(left.id && right.id && left.id === right.id) ||
	(left.path && right.path && left.path === right.path)
));

const getElectronFeatures = () => (
	typeof window !== 'undefined' ? window.electronFeatures : null
);

export const MusicPlayerProvider = ({ children }) => {
	const audioRef = useRef(null);
	const lastPositions = useRef(new Map());
	const requestedPosition = useRef(null);
	const engaged = useRef(false);
	const loadedTrackPathRef = useRef('');
	const autoplayNextTrackRef = useRef(false);
	const restoredPlaybackKeyRef = useRef('');
	const lastAudibleVolumeRef = useRef(DEFAULT_VOLUME);
	const activeMusicRef = useRef(null);
	const isSwitchingSourceRef = useRef(false);

	const [musicList, setMusicList] = useState([]);
	const [currentMusic, setCurrentMusic] = useState(null);
	const [showWaveform, setShowWaveform] = useState(false);
	const [analysis, setAnalysis] = useState(null);
	const trackPath = currentMusic?.path;
	const waveformFailed = showWaveform && analysis?.path === trackPath && analysis?.levels === null;
	const waveform = showWaveform && trackPath && analysis?.path === trackPath ? analysis.levels : null;
	useEffect(() => {
		const api = getElectronFeatures();
		setAnalysis(null);
		if (!showWaveform || !trackPath || !api?.getMusicWaveform) return;
		let active = true;
		api.getMusicWaveform(trackPath).then(levels => {
			if (active) setAnalysis({ path: trackPath, levels });
		}).catch(() => {
			if (active) setAnalysis({ path: trackPath, levels: null });
		});
		return () => {
			active = false;
			api.getMusicWaveform(null).catch(() => {});
		};
	}, [showWaveform, trackPath]);
	const [isPlaying, setIsPlaying] = useState(false);
	const [musicError, setMusicError] = useState('');
	const [currentTime, setCurrentTime] = useState(0);
	const [totalTime, setTotalTime] = useState(0);
	const [progress, setProgress] = useState(0);
	const [volumeLevel, setVolumeLevel] = useState(DEFAULT_VOLUME);
	const [isMuted, setIsMuted] = useState(false);
	const [currentMode, setCurrentMode] = useState('sequential play');
	const { lyrics, plainLyrics, hasLyrics, lyricsLoading, loadLyricsForTrack, selectLyricsFile } = useTrackLyrics(currentMusic);

	const applyVolume = useCallback((nextVolume, { persist = false } = {}) => {
		const numericVolume = Number(nextVolume);
		const normalizedVolume = Number.isFinite(numericVolume)
			? Math.min(Math.max(Math.round(numericVolume), 0), 100)
			: DEFAULT_VOLUME;
		const audio = audioRef.current;

		setVolumeLevel(normalizedVolume);
		setIsMuted(normalizedVolume === 0);
		if (normalizedVolume > 0) lastAudibleVolumeRef.current = normalizedVolume;

		if (audio) {
			audio.volume = ((normalizedVolume / 100) * MAXVOLUME) / 100;
			audio.muted = normalizedVolume === 0;
		}

		if (persist) {
			getElectronFeatures()?.setMusicVolume?.(normalizedVolume);
		}
	}, []);

	const pause = useCallback(() => {
		audioRef.current?.pause();
	}, []);

	const persistMusicProgress = useCallback(async (track = activeMusicRef.current) => {
		const electronFeatures = getElectronFeatures();
		const audio = audioRef.current;
		if (!track || !audio || !engaged.current || audio.readyState===0 || isSwitchingSourceRef.current) return;

		const positionMs = Math.max(0, Math.round((audio.currentTime || 0) * 1000));
		lastPositions.current.set(track.id || track.path,positionMs);
		const durationMs = Number.isFinite(audio.duration)
			? Math.max(0, Math.round(audio.duration * 1000))
			: Math.max(0, Number(track.playback?.durationMs) || Number(track.duration) * 1000 || 0);

		try {
			if (typeof electronFeatures?.updatePlaybackProgress === 'function') {
				const result = await electronFeatures.updatePlaybackProgress({
					mediaId: track.id || track.path,
					type: 'music',
					positionMs,
					durationMs
				});
				if (result?.status === 'error') {
					console.warn('保存音乐播放进度失败:', result.code, result.message);
				}
			} else {
				await electronFeatures?.recordMediaActivity?.({
					mediaId: track.id,
					path: track.path,
					type: 'music'
				});
			}
		} catch (error) {
			console.warn('保存音乐播放进度失败:', error);
		}
	}, []);

	const play = useCallback(async () => {
		const audio = audioRef.current;
		if (!audio || !currentMusic || !audio.src) return false;

		try {
			await audio.play();
			return true;
		} catch (error) {
			if(error.name === 'AbortError' || activeMusicRef.current?.path !== currentMusic.path) return false;
			console.error('音乐播放失败:', error);
			setIsPlaying(false);
			return false;
		}
	}, [currentMusic]);

	const togglePlay = useCallback(() => {
		if (isPlaying) {
			pause();
			return;
		}
		play();
	}, [isPlaying, pause, play]);

	const selectMusic = useCallback((track, { autoplay = true, positionMs } = {}) => {
		if (!track) return;
		if (sameTrack(track, currentMusic)) {
            if(Number.isFinite(positionMs)){
                const audio=audioRef.current;
                if(Number.isFinite(audio?.duration))audio.currentTime=Math.min(audio.duration,Math.max(0,positionMs/1000));
                else requestedPosition.current=positionMs;
            }
			if (autoplay) play();
			return;
		}

		persistMusicProgress();
		requestedPosition.current=Number.isFinite(positionMs)?positionMs:null;
		autoplayNextTrackRef.current = autoplay;
		setCurrentMusic(track);
	}, [currentMusic, persistMusicProgress, play]);

	const seekToTime = useCallback((seconds) => {
		const audio = audioRef.current;
		if (!audio || !Number.isFinite(audio.duration) || audio.duration <= 0) return;
		engaged.current=true;
		const nextTime = Math.min(Math.max(Number(seconds) || 0, 0), audio.duration);
		audio.currentTime = nextTime;
		setCurrentTime(nextTime);
		setProgress((nextTime / audio.duration) * 100);
	}, []);

	const seekToProgress = useCallback((progressPercent) => {
		const audio = audioRef.current;
		if (!audio || !Number.isFinite(audio.duration) || audio.duration <= 0) return;
		const normalizedProgress = Math.min(Math.max(Number(progressPercent) || 0, 0), 100);
		seekToTime((normalizedProgress / 100) * audio.duration);
	}, [seekToTime]);

	const toggleMute = useCallback(() => {
		if (isMuted || volumeLevel === 0) {
			applyVolume(lastAudibleVolumeRef.current || DEFAULT_VOLUME, { persist: true });
		} else {
			lastAudibleVolumeRef.current = volumeLevel;
			applyVolume(0, { persist: true });
		}
	}, [applyVolume, isMuted, volumeLevel]);

	const setPlaybackMode = useCallback((mode) => {
		if (!PLAY_MODES.includes(mode)) return;
		setCurrentMode(mode);
		getElectronFeatures()?.setMusicPlaybackMode?.(mode);
	}, []);

const advanceTrack = useCallback((direction, ended = false) => {
        const count = musicList.length;
        if (!count) return;
        const index = musicList.findIndex(track => sameTrack(track, currentMusic));
        let nextIndex = (index + direction + count) % count;
        if (ended && currentMode === 'single loop') nextIndex = Math.max(0, index);
        else if (currentMode === 'shuffle' && count > 1) {
            nextIndex = (index + 1 + Math.floor(Math.random() * (count - 1))) % count;
        }
        selectMusic(musicList[nextIndex], {positionMs: 0});
    }, [currentMode, currentMusic, musicList, selectMusic]);
    const playPrevious = useCallback(() => advanceTrack(-1), [advanceTrack]);
    const playNext = useCallback(() => advanceTrack(1), [advanceTrack]);

	useEffect(() => {
		if (typeof Audio === 'undefined') return undefined;
		const audio = new Audio();
		audio.preload = 'metadata';
		audio.volume = ((DEFAULT_VOLUME / 100) * MAXVOLUME) / 100;
		audioRef.current = audio;
		const disconnectMotor = connectRecordMotor(audio);

		const updateTiming = () => {
			const duration = audio.duration;
			const nextCurrentTime = Number.isFinite(audio.currentTime) ? audio.currentTime : 0;
			setCurrentTime(nextCurrentTime);
			if (Number.isFinite(duration) && duration > 0) {
				setTotalTime(duration);
				setProgress(Math.min(Math.max((nextCurrentTime / duration) * 100, 0), 100));
			}
		};
		const restorePlaybackPosition = () => {
			const track = activeMusicRef.current;
			const playbackKey = track?.id || track?.path;
			const restoreSeconds = Number(requestedPosition.current ?? lastPositions.current.get(playbackKey) ?? track?.playback?.positionMs ?? track?.positionMs) / 1000;
			if (
				playbackKey
				&& restoredPlaybackKeyRef.current !== playbackKey
				&& Number.isFinite(restoreSeconds)
				&& restoreSeconds > 0
				&& Number.isFinite(audio.duration)
				&& restoreSeconds < audio.duration - 0.15
			) {
				audio.currentTime = restoreSeconds;
				restoredPlaybackKeyRef.current = playbackKey;
			}
			requestedPosition.current=null;
			isSwitchingSourceRef.current=false;
			updateTiming();
		};
		const handlePlay = () => {
			setMusicError('');
			engaged.current=true;
			setIsPlaying(true);
			persistMusicProgress();
			document.querySelectorAll('video').forEach((video) => {
				try { video.pause(); } catch (_) { /* best effort */ }
			});
		};
		const handlePause = () => {
			setIsPlaying(false);
			if (!isSwitchingSourceRef.current) persistMusicProgress();
		};
		const handleError = () => {
			if (!audio.getAttribute?.('src') || !activeMusicRef.current) return;
			setMusicError('音频无法读取或解码，请检查文件是否仍在原位置。');
			setIsPlaying(false);
		};
		const handleSeeked = () => {
			if (audio.paused && engaged.current && !isSwitchingSourceRef.current) persistMusicProgress();
		};

		audio.addEventListener('timeupdate', updateTiming);
		audio.addEventListener('loadedmetadata', restorePlaybackPosition);
		audio.addEventListener('durationchange', updateTiming);
		audio.addEventListener('play', handlePlay);
		audio.addEventListener('pause', handlePause);
		audio.addEventListener('error', handleError);
		audio.addEventListener('seeked', handleSeeked);

		return () => {
			disconnectMotor();
			audio.removeEventListener('timeupdate', updateTiming);
			audio.removeEventListener('loadedmetadata', restorePlaybackPosition);
			audio.removeEventListener('durationchange', updateTiming);
			audio.removeEventListener('play', handlePlay);
			audio.removeEventListener('pause', handlePause);
			audio.removeEventListener('error', handleError);
			audio.removeEventListener('seeked', handleSeeked);
			persistMusicProgress();
			audio.pause();
			audio.removeAttribute('src');
			audio.load();
			audioRef.current = null;
		};
	}, [persistMusicProgress]);

	useEffect(() => {
		const intervalId = window.setInterval(() => {
			if (audioRef.current && !audioRef.current.paused) persistMusicProgress();
		}, 5000);
		const persistBeforeExit = () => persistMusicProgress();
		window.addEventListener('pagehide', persistBeforeExit);
		window.addEventListener('beforeunload', persistBeforeExit);

		return () => {
			window.clearInterval(intervalId);
			window.removeEventListener('pagehide', persistBeforeExit);
			window.removeEventListener('beforeunload', persistBeforeExit);
		};
	}, [persistMusicProgress]);

	useEffect(() => {
		const audio = audioRef.current;
		if (!audio) return;

		const handleEnded = () => {
			persistMusicProgress();
			advanceTrack(1, true);
		};
		audio.addEventListener('ended', handleEnded);
		return () => audio.removeEventListener('ended', handleEnded);
	}, [persistMusicProgress, advanceTrack]);

	useEffect(() => {
		const audio = audioRef.current;
		if (!audio) return;

		if (!currentMusic?.path) {
			isSwitchingSourceRef.current = true;
			setIsPlaying(false);
			setMusicError('');
			audio.pause();
			audio.removeAttribute('src');
			loadedTrackPathRef.current = '';
			restoredPlaybackKeyRef.current = '';
			setCurrentTime(0);
			setTotalTime(0);
			setProgress(0);
			activeMusicRef.current = null;
			isSwitchingSourceRef.current = false;
			return;
		}

		if (loadedTrackPathRef.current !== currentMusic.path) {
			isSwitchingSourceRef.current = true;
			setIsPlaying(false);
			setMusicError('');
			loadedTrackPathRef.current = currentMusic.path;
			restoredPlaybackKeyRef.current = '';
			activeMusicRef.current = currentMusic;
			engaged.current=false;
			audio.src = toFileUrl(currentMusic.path);
			audio.load();
			setCurrentTime(0);
			setTotalTime(0);
			setProgress(0);
		}

		if (autoplayNextTrackRef.current) {
			autoplayNextTrackRef.current = false;
			audio.play().catch((error) => {
				if (error.name === 'AbortError' || activeMusicRef.current?.path !== currentMusic.path) return;
				console.error('音乐播放失败:', error);
				setIsPlaying(false);
			});
		}
	}, [currentMusic]);

	useEffect(() => {
		let active = true;
		let receivedUpdate = false;
		const electronFeatures = getElectronFeatures();
		if (!electronFeatures) return undefined;

		const loadLibrary = async () => {
			try {
				const [listResult, configResult] = await Promise.all([
					electronFeatures.getMusicList?.(),
					electronFeatures.getUserConfig?.('music')
				]);
				if (!active) return;

				const configList = configResult?.musicLibrary?.musicList;
				const nextList = Array.isArray(listResult)
					? listResult
					: (Array.isArray(configList) ? configList : []);
				if (!receivedUpdate) {
					setMusicList(nextList);
					setCurrentMusic(previous => nextList.find(track => sameTrack(track, previous)) || nextList[0] || null);
				}
				applyVolume(configResult?.volume ?? DEFAULT_VOLUME);
				if (PLAY_MODES.includes(configResult?.playMode)) {
					setCurrentMode(configResult.playMode);
				}
			} catch (error) {
				console.error('加载音乐列表失败:', error);
			}
		};

		loadLibrary();
		const removeListListener = electronFeatures.onMessage?.('music-list-updated', (nextList) => {
			if (!Array.isArray(nextList)) return;
			receivedUpdate = true;
			setMusicList(nextList);
			setCurrentMusic((previous) => (
				nextList.find((track) => sameTrack(track, previous)) || nextList[0] || null
			));
		});

		return () => {
			active = false;
			if (typeof removeListListener === 'function') removeListListener();
		};
	}, [applyVolume]);

	const value = useMemo(() => ({
		audioRef,
		showWaveform,
		setShowWaveform,
		waveform,
		waveformFailed,
		musicList,
		currentMusic,
		musicError,
		isPlaying,
		currentTime,
		totalTime,
		progress,
		volumeLevel,
		isMuted,
		currentMode,
		lyrics,
		plainLyrics,
		lyricsLoading,
		hasLyrics,
		play,
		pause,
		togglePlay,
		selectMusic,
		playPrevious,
		playNext,
		seekToTime,
		seekToProgress,
		applyVolume,
		toggleMute,
		setPlaybackMode,
		selectLyricsFile,
		loadLyricsForTrack
	}), [
		applyVolume,
		showWaveform,
		waveform,
		waveformFailed,
		currentMode,
		currentMusic,
		currentTime,
		hasLyrics,
		isMuted,
		isPlaying,
		loadLyricsForTrack,
		lyrics,
		plainLyrics,
		lyricsLoading,
		musicList,
		musicError,
		pause,
		play,
		playNext,
		playPrevious,
		progress,
		seekToProgress,
		seekToTime,
		selectLyricsFile,
		selectMusic,
		setPlaybackMode,
		toggleMute,
		togglePlay,
		totalTime,
		volumeLevel
	]);

	return (
		<MusicPlayerContext.Provider value={value}>
			{children}
		</MusicPlayerContext.Provider>
	);
};

export const useMusicPlayer = () => {
	const context = useContext(MusicPlayerContext);
	if (!context) {
		throw new Error('useMusicPlayer must be used inside MusicPlayerProvider');
	}
	return context;
};
