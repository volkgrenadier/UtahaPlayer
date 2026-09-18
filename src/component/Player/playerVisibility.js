export const isMusicRoute = (pathname = '') => (
	pathname === '/music' || pathname.startsWith('/music/')
)

export const shouldShowGlobalMiniPlayer = ({ pathname = '', currentMusic, isPlaying, hasPlaybackStarted = false }) => (
	Boolean(currentMusic) && Boolean(isPlaying || hasPlaybackStarted) && !isMusicRoute(pathname)
)
