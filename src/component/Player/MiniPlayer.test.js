import React from 'react';
import '@testing-library/jest-dom';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import MiniPlayer from './MiniPlayer';

const mockNavigate = jest.fn();
let mockPlayer;

jest.mock('react-router-dom', () => ({
    ...jest.requireActual('react-router-dom'),
    useNavigate: () => mockNavigate
}));

jest.mock('../../context/MusicPlayerContext', () => ({ useMusicPlayer: () => mockPlayer }));

const view = () => (
    <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <MiniPlayer />
    </MemoryRouter>
);
const region = () => screen.getByRole('region', { name: '全局音乐播放器' });
const panel = () => screen.getByRole('group', { name: '播放控制' });
const expand = () => fireEvent.click(screen.getByRole('button', { name: '展开播放器' }));
const advance = (ms) => act(() => jest.advanceTimersByTime(ms));

beforeEach(() => {
    jest.useFakeTimers();
    mockNavigate.mockReset();
    mockPlayer = {
        currentMusic: { id: 'track-1', title: 'Demo', artist: 'Utaha' },
        isPlaying: true, isMuted: false, currentTime: 84, totalTime: 240, progress: 35, volumeLevel: 25,
        togglePlay: jest.fn(), playPrevious: jest.fn(), playNext: jest.fn(),
        seekToProgress: jest.fn(), applyVolume: jest.fn(), toggleMute: jest.fn()
    };
});

afterEach(() => {
    jest.clearAllTimers();
    jest.useRealTimers();
});

test('starts with an inert control panel and a keyboard-reachable expand button', () => {
    render(view());
    const toggle = screen.getByRole('button', { name: '展开播放器' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(toggle).not.toHaveAttribute('tabindex', '-1');
    expect(screen.getByTestId('floating-vinyl-record')).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: '播放控制' })).not.toBeInTheDocument();
    expect(document.getElementById(toggle.getAttribute('aria-controls'))).toHaveAttribute('inert');
});

test('hovering reveals only the entrance, never expands the panel', () => {
    render(view());
    fireEvent.pointerEnter(region());
    advance(1000);
    expect(screen.getByRole('button', { name: '展开播放器' })).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('group', { name: '播放控制' })).not.toBeInTheDocument();
});

test('clicking the record toggles playback without navigation or expansion', () => {
    render(view());
    fireEvent.click(screen.getByRole('button', { name: '暂停唱片播放' }));
    expect(mockPlayer.togglePlay).toHaveBeenCalledTimes(1);
    expect(mockNavigate).not.toHaveBeenCalled();
    expect(region()).not.toHaveClass('is-expanded');
});

test('clicking the arrow opens the panel and enables playback controls', () => {
    render(view());
    expand();
    expect(panel()).not.toHaveAttribute('inert');
    expect(screen.getByRole('button', { name: '收起播放器' })).toHaveAttribute('aria-expanded', 'true');
    fireEvent.click(screen.getByRole('button', { name: '下一首' }));
    fireEvent.click(screen.getByRole('button', { name: '上一首' }));
    expect(mockPlayer.playNext).toHaveBeenCalledTimes(1);
    expect(mockPlayer.playPrevious).toHaveBeenCalledTimes(1);
});

test('leaving starts a three-second panel timer, and re-entry cancels it', () => {
    render(view());
    fireEvent.pointerEnter(region());
    expand();
    fireEvent.pointerLeave(region());
    advance(2900);
    expect(region()).toHaveClass('is-expanded');
    fireEvent.pointerEnter(region());
    advance(4000);
    expect(region()).toHaveClass('is-expanded');
    fireEvent.pointerLeave(region());
    advance(3000);
    expect(region()).not.toHaveClass('is-expanded');
});

test('keeps the arrow exposed until the panel has returned to the record', () => {
    render(view());
    expand();
    fireEvent.click(screen.getByRole('button', { name: '收起播放器' }));
    expect(region()).toHaveClass('is-collapsing');
    advance(240);
    expect(region()).not.toHaveClass('is-collapsing');
});

test('reopening during collapse cancels the old closing timer', () => {
    render(view());
    expand();
    fireEvent.click(screen.getByRole('button', { name: '收起播放器' }));
    advance(100);
    expand();
    advance(200);
    expect(region()).toHaveClass('is-expanded');
    expect(region()).not.toHaveClass('is-collapsing');
});

test('Escape closes the panel and restores focus to the arrow', () => {
    render(view());
    expand();
    act(() => screen.getByRole('button', { name: '下一首' }).focus());
    fireEvent.keyDown(document.activeElement, { key: 'Escape' });
    expect(screen.getByRole('button', { name: '展开播放器' })).toHaveFocus();
    expect(region()).not.toHaveClass('is-expanded');
});

test('keyboard focus prevents automatic collapse until it leaves the player', () => {
    render(view());
    const toggle = screen.getByRole('button', { name: '展开播放器' });
    act(() => toggle.focus());
    fireEvent.keyDown(toggle, { key: 'Enter' });
    expand();
    fireEvent.pointerLeave(region());
    advance(5000);
    expect(region()).toHaveClass('is-expanded');
    const focusedControl = screen.getByRole('button', { name: '在音乐页查看当前歌曲' });
    expect(focusedControl).toHaveFocus();
    act(() => focusedControl.blur());
    advance(3000);
    expect(region()).not.toHaveClass('is-expanded');
});

test('does not close during a slider drag; persists volume on release outside', () => {
    render(view());
    fireEvent.pointerEnter(region());
    expand();
    const volume = screen.getByRole('slider', { name: '音乐音量' });
    fireEvent.pointerDown(volume);
    fireEvent.pointerLeave(region());
    advance(4000);
    expect(region()).toHaveClass('is-expanded');
    fireEvent.pointerUp(window);
    expect(mockPlayer.applyVolume).toHaveBeenCalledWith('25', { persist: true });
    advance(3000);
    expect(region()).not.toHaveClass('is-expanded');
});

test('finishes a cancelled slider drag when the window loses focus', () => {
    render(view());
    expand();
    fireEvent.pointerDown(screen.getByRole('slider', { name: '音乐音量' }));
    fireEvent.blur(window);
    expect(mockPlayer.applyVolume).toHaveBeenCalledWith('25', { persist: true });
    advance(3000);
    expect(region()).not.toHaveClass('is-expanded');
});

test('changes progress and opens Music only from the track metadata', () => {
    render(view());
    expand();
    fireEvent.change(screen.getByRole('slider', { name: '音乐播放进度' }), { target: { value: '50' } });
    expect(mockPlayer.seekToProgress).toHaveBeenCalledWith('50');
    fireEvent.click(screen.getByRole('button', { name: '在音乐页查看当前歌曲' }));
    expect(mockNavigate).toHaveBeenCalledWith('/music');
});

test('uses a fallback record when cover loading fails', () => {
    mockPlayer.currentMusic.coverUrl = 'file:///missing-cover.jpg';
    render(view());
    fireEvent.error(screen.getByTestId('floating-vinyl-cover'));
    expect(screen.queryByTestId('floating-vinyl-cover')).not.toBeInTheDocument();
    expect(screen.getByText('U')).toBeInTheDocument();
});

test('paused playback stops spinning and exposes the resume action', () => {
    mockPlayer.isPlaying = false;
    render(view());
    const record = screen.getByRole('button', { name: '开始唱片播放' });
    expect(record).not.toHaveClass('is-playing');
    fireEvent.click(record);
    expect(mockPlayer.togglePlay).toHaveBeenCalledTimes(1);
});

test('invalid duration and progress do not produce an enabled seek control', () => {
    mockPlayer.totalTime = NaN;
    mockPlayer.progress = NaN;
    mockPlayer.volumeLevel = Infinity;
    render(view());
    expand();
    expect(screen.getByRole('slider', { name: '音乐播放进度' })).toBeDisabled();
    expect(screen.getByRole('slider', { name: '音乐音量' })).toHaveValue('0');
});

test('unmounting clears pending collapse and motion timers', () => {
    const { unmount } = render(view());
    expand();
    unmount();
    expect(jest.getTimerCount()).toBe(0);
});
