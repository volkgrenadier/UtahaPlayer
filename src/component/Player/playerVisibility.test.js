import { isMusicRoute, shouldShowGlobalMiniPlayer } from './playerVisibility'

describe('global mini player visibility', () => {
	test('shows while music is playing outside the music tab', () => {
		expect(shouldShowGlobalMiniPlayer({ pathname: '/', currentMusic: { id: 'track-1' }, isPlaying: true })).toBe(true)
	})

	test('never duplicates the controls on the music tab', () => {
		expect(isMusicRoute('/music')).toBe(true)
		expect(isMusicRoute('/music/album/1')).toBe(true)
		for (const pathname of ['/music', '/music/album/1']) {
			expect(shouldShowGlobalMiniPlayer({ pathname, currentMusic: { id: 'track-1' }, isPlaying: true, hasPlaybackStarted: true })).toBe(false)
		}
	})

	test('stays hidden for a restored selection before first playback', () => {
		expect(shouldShowGlobalMiniPlayer({ pathname: '/photo', currentMusic: { id: 'track-1' }, isPlaying: false })).toBe(false)
	})

	test('keeps the record available when an active session is paused', () => {
		expect(shouldShowGlobalMiniPlayer({ pathname: '/video', currentMusic: { id: 'track-1' }, isPlaying: false, hasPlaybackStarted: true })).toBe(true)
	})

	test('stays hidden without a track, even after playback has started', () => {
		expect(shouldShowGlobalMiniPlayer({ pathname: '/video', currentMusic: null, isPlaying: true, hasPlaybackStarted: true })).toBe(false)
	})
})
