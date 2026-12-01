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

jest.mock('./VinylPlayer', () => () => <div data-testid="vinyl-player" />)

const renderPlayer = (path = '/music') => render(
    <MemoryRouter initialEntries={[path]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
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
            lyrics: [{time:0,text:'书签'}],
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

    test('switches all three room layouts and persists the selection', async () => {
        renderPlayer()

        expect(screen.queryByRole('combobox')).not.toBeInTheDocument()
        expect(screen.getByTestId('vinyl-player')).toBeInTheDocument()

        fireEvent.click(screen.getByRole('button', { name: '并置夜读' }))
        expect(screen.getByTestId('vinyl-player')).toBeVisible()
        expect(screen.getByRole('region', { name: '歌词手稿' })).toBeVisible()
        expect(window.electronFeatures.setMusicPlayerEffect).toHaveBeenCalledWith('Split')
        fireEvent.click(screen.getByRole('button', { name: '手稿' }))

        expect(window.electronFeatures.setMusicPlayerEffect).toHaveBeenCalledWith('ImmersiveLyrics')
        expect(screen.getByRole('region', { name: '歌词手稿' })).toBeInTheDocument()
        expect(screen.getByRole('button', { name: '唱盘' })).toBeInTheDocument()
        await waitFor(() => expect(window.electronFeatures.getUserConfig).toHaveBeenCalledWith('music'))
    })

test('selects the manuscript even without lyrics, and lets the listener import them in place', async () => {
        mockPlayerState.currentMusic = { id: 'song', path: 'song.mp3', title: '水平線は僕の古傷 / 長い曲名', artist: 'miiの楽譜棚' }
        mockPlayerState.lyrics = []
        renderPlayer('/music/focus')
        const heading = screen.getByRole('heading', {name: mockPlayerState.currentMusic.title})
        fireEvent.click(screen.getByRole('button', {name: '歌词手稿'}))
        expect(screen.getByRole('button', {name: '歌词手稿'})).toHaveAttribute('aria-pressed', 'true')
        expect(screen.queryByTestId('vinyl-player')).not.toBeInTheDocument()
        expect(screen.getByText('这首曲目尚未关联歌词手稿。')).toBeVisible()
        fireEvent.click(screen.getByRole('button', {name:'导入歌词文件'}))
        expect(mockPlayerState.selectLyricsFile).toHaveBeenCalledTimes(1)
        fireEvent.click(screen.getByRole('button', {name:'黑胶唱盘'}))
        expect(screen.getByTestId('vinyl-player')).toBeVisible()
        expect(screen.getByRole('heading', {name:mockPlayerState.currentMusic.title})).toBe(heading)
        expect(mockPlayerState.togglePlay).not.toHaveBeenCalled()
    })

    test('restores split as a manuscript on entering focus and reads untimed text without making seek cues', async () => {
        mockPlayerState.currentMusic = {id:'song',path:'song.mp3',title:'书签'}
        mockPlayerState.lyrics = []
        mockPlayerState.plainLyrics = ['一行正文', '第二行正文']
        window.electronFeatures.getUserConfig.mockResolvedValue({playerEffect:'Split'})
        renderPlayer('/music/focus')
        expect(await screen.findByText('一行正文')).toBeVisible()
        expect(screen.getByRole('button', {name:'歌词手稿'})).toHaveAttribute('aria-pressed','true')
        expect(screen.queryByRole('button',{name:/一行正文/})).not.toBeInTheDocument()
        expect(screen.getByText('纯文本')).toBeVisible()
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
