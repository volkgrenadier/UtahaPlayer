import React from 'react'
import '@testing-library/jest-dom'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { PlayerAwareLayout } from './App'

let mockPlaybackState = { currentMusic: null, isPlaying: false }

jest.mock('./context/MusicPlayerContext', () => ({
	MusicPlayerProvider: ({ children }) => children,
	useMusicPlayer: () => mockPlaybackState
}))

jest.mock('./component/Header/Header', () => () => <div data-testid="header" />)
jest.mock('./component/LeftNav/LeftNav', () => () => <div data-testid="navigation" />)
jest.mock('./component/Routes/Routes', () => () => <div data-testid="routes" />)
jest.mock('./component/Player/MiniPlayer', () => () => <div data-testid="global-mini-player" />)

const layout = (path) => (
	<MemoryRouter initialEntries={[path]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
		<PlayerAwareLayout />
	</MemoryRouter>
)

describe('player-aware app layout', () => {
	beforeEach(() => {
		mockPlaybackState = { currentMusic: null, isPlaying: false }
	})

	test('mounts floating controls without reserving a bottom layout row', () => {
		mockPlaybackState = { currentMusic: { id: 'track-1' }, isPlaying: true }
		render(layout('/photo'))
		expect(screen.getByTestId('global-mini-player')).toBeInTheDocument()
		expect(screen.getByTestId('app-shell')).not.toHaveClass('has-mini-player')
	})

	test('does not duplicate controls on the Music tab', () => {
		mockPlaybackState = { currentMusic: { id: 'track-1' }, isPlaying: true }
		render(layout('/music'))
		expect(screen.queryByTestId('global-mini-player')).not.toBeInTheDocument()
	})

	test('does not expose a restored track before first playback', () => {
		mockPlaybackState = { currentMusic: { id: 'track-1' }, isPlaying: false }
		render(layout('/video'))
		expect(screen.queryByTestId('global-mini-player')).not.toBeInTheDocument()
	})

	test('keeps the record mounted after playing and pausing in the same session', () => {
		mockPlaybackState = { currentMusic: { id: 'track-1' }, isPlaying: true }
		const { rerender } = render(layout('/photo'))
		mockPlaybackState = { ...mockPlaybackState, isPlaying: false }
		rerender(layout('/photo'))
		expect(screen.getByTestId('global-mini-player')).toBeInTheDocument()
		expect(screen.getByTestId('app-shell')).not.toHaveClass('has-mini-player')
	})

	test('hides the record when the selected track is removed', () => {
		mockPlaybackState = { currentMusic: { id: 'track-1' }, isPlaying: true }
		const { rerender } = render(layout('/photo'))
		mockPlaybackState = { currentMusic: null, isPlaying: false }
		rerender(layout('/photo'))
		expect(screen.queryByTestId('global-mini-player')).not.toBeInTheDocument()
	})
})
