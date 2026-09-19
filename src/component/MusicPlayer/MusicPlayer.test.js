import React from 'react'
import '@testing-library/jest-dom'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import MusicPlayer from './MusicPlayer'

let mockPlayerState

jest.mock('../../context/MusicPlayerContext', () => ({
    useMusicPlayer: () => mockPlayerState,
}))

jest.mock('../../utils/NotificationProvider', () => ({
    useNotification: () => ({
        currentNoficationType: '',
        notify: {
            error: jest.fn(),
            info: jest.fn(),
            regularNotify: { info: jest.fn() },
            popoverNotify: { info: jest.fn() },
        },
    }),
}))

jest.mock('../../utils/toolsFunction', () => ({ clickCopy: jest.fn() }))
jest.mock('./ScrollTitle', () => ({ title }) => <span>{title}</span>)
jest.mock('./VinylPlayer', () => () => <div data-testid="vinyl-player" />)
jest.mock('./ImmersiveLyricsView', () => () => <div data-testid="lyrics-player" />)

const renderPlayer = () => render(
    <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <MusicPlayer />
    </MemoryRouter>
)

describe('MusicPlayer controls', () => {
    beforeEach(() => {
        mockPlayerState = {
            musicList: [],
            currentMusic: null,
            isPlaying: false,
            isMuted: false,
            currentMode: 'sequential play',
            currentTime: 0,
            totalTime: 0,
            progress: 0,
            volumeLevel: 50,
            lyrics: [],
            togglePlay: jest.fn(),
            selectMusic: jest.fn(),
            playPrevious: jest.fn(),
            playNext: jest.fn(),
            seekToTime: jest.fn(),
            seekToProgress: jest.fn(),
            applyVolume: jest.fn(),
            toggleMute: jest.fn(),
            setPlaybackMode: jest.fn(),
            selectLyricsFile: jest.fn(),
        }
        window.electronFeatures = {
            getUserConfig: jest.fn().mockResolvedValue({}),
            setMusicPlayerEffect: jest.fn(),
        }
    })

    afterEach(() => {
        delete window.electronFeatures
    })

    test('keeps the library as the default and exposes visual switching in focus view', async () => {
        renderPlayer()

        expect(screen.queryByRole('combobox')).not.toBeInTheDocument()
        expect(screen.getByTestId('vinyl-player')).toBeInTheDocument()
        expect(screen.getByRole('region', { name: '音乐库' })).toBeInTheDocument()
        fireEvent.click(screen.getByRole('button', { name: '专注播放' }))
        expect(screen.queryByRole('region', { name: '音乐库' })).not.toBeInTheDocument()

        fireEvent.click(screen.getByRole('button', { name: '切换为沉浸式歌词' }))

        expect(window.electronFeatures.setMusicPlayerEffect).toHaveBeenCalledWith('ImmersiveLyrics')
        expect(screen.getByTestId('lyrics-player')).toBeInTheDocument()
        expect(screen.getByRole('button', { name: '切换为唱片播放' })).toBeInTheDocument()
        fireEvent.click(screen.getByRole('button', { name: '返回音乐库' }))
        expect(screen.getByRole('region', { name: '音乐库' })).toBeInTheDocument()
        expect(screen.getByRole('button', { name: '专注播放' })).toHaveFocus()
        expect(mockPlayerState.selectMusic).not.toHaveBeenCalled()
        expect(mockPlayerState.togglePlay).not.toHaveBeenCalled()
        await waitFor(() => expect(window.electronFeatures.getUserConfig).toHaveBeenCalledWith('music'))
    })

    test('shows real tracks, selects one by click, and keeps selection while switching views', () => {
        const song = { id: 'one', path: 'one.mp3', title: '未完的序章', artist: 'Utaha', duration: 248 }
        mockPlayerState.musicList = [song]
        mockPlayerState.currentMusic = song
        renderPlayer()
        expect(screen.getByText('1 首')).toBeInTheDocument()
        expect(screen.getByText('4:08')).toBeInTheDocument()
        const row = screen.getByRole('button', { name: '播放 未完的序章' })
        expect(row).toHaveAttribute('aria-current', 'true')
        fireEvent.click(row)
        expect(mockPlayerState.selectMusic).toHaveBeenCalledTimes(1)
        expect(mockPlayerState.selectMusic).toHaveBeenCalledWith(song)
        fireEvent.click(screen.getByRole('button', { name: '专注播放' }))
        fireEvent.keyDown(screen.getByRole('button', { name: '返回音乐库' }), { key: 'Escape' })
        expect(screen.getByRole('button', { name: '播放 未完的序章' })).toBe(row)
        expect(mockPlayerState.selectMusic).toHaveBeenCalledTimes(1)
    })

    test('seeking, volume, and lyrics continue to use the shared player in both views', async () => {
        mockPlayerState.currentMusic = { id: 'one', title: '曲目' }
        mockPlayerState.totalTime = 200
        mockPlayerState.selectLyricsFile.mockResolvedValue([{ time: 0, text: '歌词' }])
        renderPlayer()
        fireEvent.change(screen.getByRole('slider', { name: '音乐播放进度' }), { target: { value: '42.5' } })
        expect(mockPlayerState.seekToProgress).toHaveBeenCalledWith(42.5)
        fireEvent.change(screen.getByRole('slider', { name: '音量' }), { target: { value: '80' } })
        expect(mockPlayerState.applyVolume).toHaveBeenCalledWith('80')
        fireEvent.click(screen.getByRole('button', { name: '专注播放' }))
        fireEvent.click(screen.getByRole('button', { name: '关联歌词' }))
        await waitFor(() => expect(mockPlayerState.selectLyricsFile).toHaveBeenCalledTimes(1))
        fireEvent.click(screen.getByRole('button', { name: '播放' }))
        expect(mockPlayerState.togglePlay).toHaveBeenCalledTimes(1)
    })

    test('selects requested route media only once, without losing resume intent', () => {
        const song = { id: 'route-song', path: 'route.mp3', title: '跳转歌曲' }
        mockPlayerState.musicList = [song]
        render(<MemoryRouter initialEntries={[{ pathname: '/music', state: { mediaId: song.id, resume: true } }]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}><MusicPlayer /></MemoryRouter>)
        expect(mockPlayerState.selectMusic).toHaveBeenCalledWith(song, { autoplay: true })
        fireEvent.click(screen.getByRole('button', { name: '专注播放' }))
        expect(mockPlayerState.selectMusic).toHaveBeenCalledTimes(1)
    })

    test('releases pointer focus without affecting keyboard-only behavior', () => {
        renderPlayer()
        const modeButton = screen.getByTitle('顺序播放')

        modeButton.focus()
        expect(modeButton).toHaveFocus()
        fireEvent.pointerUp(modeButton, { pointerType: 'mouse' })

        expect(modeButton).not.toHaveFocus()
    })
})
