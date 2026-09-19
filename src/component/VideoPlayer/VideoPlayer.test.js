import React from 'react';
import '@testing-library/jest-dom';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, useNavigate } from 'react-router-dom';
import VideoPlayer, { isPlaybackComplete } from './VideoPlayer';

const mockPauseMusic = jest.fn();
const mockNotify = { info: jest.fn(), success: jest.fn(), warning: jest.fn(), error: jest.fn(), popoverNotify: { info: jest.fn() } };
jest.mock('../../context/MusicPlayerContext', () => ({ useMusicPlayer: () => ({ pause: mockPauseMusic }) }));
jest.mock('../../utils/NotificationProvider', () => ({ useNotification: () => ({ notify: mockNotify }) }));

const first = { id: 'first', title: '夏日散步', path: 'C:/video/first.mp4', duration: 240, playback: { positionMs: 32000, durationMs: 240000 } };
const second = { id: 'second', title: '窗外，入夜以后', path: 'C:/video/second.mp4', duration: 120, coverUrl: 'blob:cover' };
const Navigation = () => {
    const navigate = useNavigate();
    return <><VideoPlayer /><button onClick={() => navigate('/video', { state: { mediaId: 'second', resume: true } })}>搜索结果打开第二个视频</button></>;
};
const createPage = (state = null) => <MemoryRouter initialEntries={[{ pathname: '/video', state }]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}><Navigation /></MemoryRouter>;
const setMetadata = (video, duration = 240) => {
    Object.defineProperty(video, 'duration', { configurable: true, value: duration });
    fireEvent.loadedMetadata(video);
};

test('matches the backend completion thresholds, including strict boundaries', () => {
    expect(isPlaybackComplete(95_000, 100_000)).toBe(true);
    expect(isPlaybackComplete(71_001, 100_000)).toBe(true);
    expect(isPlaybackComplete(270_000, 300_000)).toBe(false);
    expect(isPlaybackComplete(0, 100_000)).toBe(false);
    expect(isPlaybackComplete(1_000, 0)).toBe(false);
    expect(isPlaybackComplete(undefined, undefined)).toBe(false);
});

beforeEach(() => {
    jest.clearAllMocks();
    window.electronFeatures = {
        getVideoList: jest.fn().mockResolvedValue([first, second]),
        getUserConfig: jest.fn().mockResolvedValue({ volume: 0, playMode: 'repeat' }),
        onMessage: jest.fn(() => jest.fn()), setVideoVolume: jest.fn(), setVideoPlaybackMode: jest.fn(),
        updatePlaybackProgress: jest.fn().mockResolvedValue({ status: 'success' }),
        selectVideoFiles: jest.fn().mockResolvedValue([]), getVideoInfo: jest.fn(),
        addVideoToLibrary: jest.fn(), removeVideoFromLibrary: jest.fn().mockResolvedValue(undefined)
    };
    jest.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(function () {
        this.dispatchEvent(new Event('play'));
        return Promise.resolve();
    });
    jest.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(function () {
        this.dispatchEvent(new Event('pause'));
    });
    jest.spyOn(HTMLMediaElement.prototype, 'load').mockImplementation(() => {});
});
afterEach(() => { jest.restoreAllMocks(); delete window.electronFeatures; });

test('opens in the library, shows real progress, and falls back when artwork fails', async () => {
    const { container } = render(createPage());
    expect(await screen.findByRole('button', { name: '播放 夏日散步' })).toBeVisible();
    expect(screen.getByText('2 个视频')).toBeVisible();
    expect(screen.getByText('上次看到 00:32')).toBeVisible();
    expect(screen.queryByRole('region', { name: '视频播放器' })).not.toBeInTheDocument();
    expect(container.querySelector('video')).not.toHaveAttribute('src');
    const cover = container.querySelector('.VideoPlayer_card img');
    fireEvent.error(cover);
    expect(container.querySelector('.VideoPlayer_card img')).not.toBeInTheDocument();
    expect(HTMLMediaElement.prototype.play).not.toHaveBeenCalled();
});

test('restores progress, pauses music only on real play, and keeps the same media element through browsing', async () => {
    const user = userEvent.setup();
    const { container } = render(createPage());
    await user.click(await screen.findByRole('button', { name: '播放 夏日散步' }));
    const video = container.querySelector('video');
    expect(mockPauseMusic).not.toHaveBeenCalled();
    setMetadata(video);
    expect(video.currentTime).toBe(32);
    expect(mockPauseMusic).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('slider', { name: '视频音量' })).toHaveValue('0');
    video.currentTime = 63;
    fireEvent.timeUpdate(video);
    await user.click(screen.getByRole('button', { name: '返回视频库' }));
    expect(container.querySelector('video')).toBe(video);
    expect(video.currentTime).toBe(63);
    expect(screen.queryByRole('slider', { name: '视频播放进度' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: '暂停当前视频' })).toBeVisible();
    await user.click(screen.getByRole('button', { name: '返回观看' }));
    expect(container.querySelector('video')).toBe(video);
    expect(HTMLMediaElement.prototype.play).toHaveBeenCalledTimes(1);
    expect(window.electronFeatures.updatePlaybackProgress).toHaveBeenCalledWith(expect.objectContaining({ mediaId: 'first', positionMs: 63000 }));
});

test('native keyboard buttons activate once, seeking and keyboard volume remain available', async () => {
    const user = userEvent.setup();
    const { container } = render(createPage({ mediaId: 'first', resume: false }));
    await screen.findByRole('button', { name: '返回视频库' });
    const video = container.querySelector('video');
    setMetadata(video);
    const play = screen.getByRole('button', { name: '播放', exact: true });
    act(() => play.focus());
    await user.keyboard('K');
    expect(HTMLMediaElement.prototype.play).not.toHaveBeenCalled();
    await user.keyboard(' ');
    expect(HTMLMediaElement.prototype.play).toHaveBeenCalledTimes(1);
    await user.keyboard('{Enter}');
    expect(HTMLMediaElement.prototype.pause).toHaveBeenCalledTimes(1);
    const stage = screen.getByRole('region', { name: '视频播放器' });
    act(() => stage.focus());
    await user.keyboard('{ArrowRight}');
    expect(video.currentTime).toBe(42);
    await user.keyboard('{ArrowUp}');
    expect(window.electronFeatures.setVideoVolume).toHaveBeenLastCalledWith(5);
    fireEvent.change(screen.getByRole('slider', { name: '视频播放进度' }), { target: { value: '70' } });
    expect(video.currentTime).toBe(70);
});

test('normalizes uppercase playback, seek, mute, and fullscreen shortcuts once', async () => {
    const user = userEvent.setup();
    const { container } = render(createPage({ mediaId: 'first', resume: false }));
    await screen.findByRole('button', { name: '返回视频库' });
    const video = container.querySelector('video');
    setMetadata(video);
    video.currentTime = 40;
    const stage = screen.getByRole('region', { name: '视频播放器' });
    stage.requestFullscreen = jest.fn().mockResolvedValue(undefined);
    act(() => stage.focus());

    await user.keyboard('K');
    expect(HTMLMediaElement.prototype.play).toHaveBeenCalledTimes(1);
    await user.keyboard('J');
    expect(video.currentTime).toBe(30);
    await user.keyboard('L');
    expect(video.currentTime).toBe(40);
    await user.keyboard('M');
    expect(window.electronFeatures.setVideoVolume).toHaveBeenLastCalledWith(25);
    await user.keyboard('F');
    expect(stage.requestFullscreen).toHaveBeenCalledTimes(1);
});

test('queue closes with Escape and hidden controls leave the keyboard sequence', async () => {
    const user = userEvent.setup();
    render(createPage({ mediaId: 'first' }));
    await screen.findByRole('button', { name: '返回视频库' });
    const queueButton = screen.getByRole('button', { name: '视频列表' });
    if (queueButton.getAttribute('aria-expanded') !== 'true') await user.click(queueButton);
    const queue = screen.getByRole('complementary', { name: '视频列表' });
    const close = within(queue).getByRole('button', { name: '关闭视频列表' });
    act(() => close.focus());
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('complementary', { name: '视频列表' })).not.toBeInTheDocument();
    expect(queueButton).toHaveFocus();
});

test('same-page route requests select the target and preserve source progress before switching', async () => {
    const user = userEvent.setup();
    const { container } = render(createPage({ mediaId: 'first', resume: true }));
    await screen.findByRole('button', { name: '返回视频库' });
    const video = container.querySelector('video');
    setMetadata(video);
    video.currentTime = 90;
    await user.click(screen.getByRole('button', { name: '搜索结果打开第二个视频' }));
    expect(video).toHaveAttribute('src', 'file:///C:/video/second.mp4');
    expect(window.electronFeatures.updatePlaybackProgress).toHaveBeenCalledWith(expect.objectContaining({ mediaId: 'first', positionMs: 90000 }));
    setMetadata(video, 120);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('窗外，入夜以后');
    expect(HTMLMediaElement.prototype.play).toHaveBeenCalledTimes(2);
});

test('management removes only the selected library item without starting playback', async () => {
    const user = userEvent.setup();
    render(createPage());
    await user.click(await screen.findByRole('button', { name: '管理' }));
    await user.click(screen.getByRole('button', { name: '移除 夏日散步' }));
    const [, message, options] = mockNotify.popoverNotify.info.mock.calls[0];
    expect(message).toContain('本地文件将保留');
    await act(async () => options.onConfirm());
    await waitFor(() => expect(screen.getByText('1 个视频')).toBeVisible());
    expect(window.electronFeatures.removeVideoFromLibrary).toHaveBeenCalledWith('first');
    expect(screen.queryByRole('button', { name: '播放 夏日散步' })).not.toBeInTheDocument();
    expect(HTMLMediaElement.prototype.play).not.toHaveBeenCalled();
});

test('saves the final position and stops playback when leaving the video page', async () => {
    const { container, unmount } = render(createPage({ mediaId: 'first', resume: true }));
    await screen.findByRole('button', { name: '返回视频库' });
    const video = container.querySelector('video');
    setMetadata(video);
    video.currentTime = 93;
    unmount();
    expect(window.electronFeatures.updatePlaybackProgress).toHaveBeenLastCalledWith(expect.objectContaining({ mediaId: 'first', positionMs: 93000 }));
    expect(HTMLMediaElement.prototype.pause).toHaveBeenCalledTimes(1);
});

test('uses the completion threshold for the current card and completed-video restore', async () => {
    const user = userEvent.setup();
    const { container } = render(createPage({ mediaId: 'first', resume: true }));
    await screen.findByRole('button', { name: '返回视频库' });
    const video = container.querySelector('video');
    setMetadata(video);
    video.currentTime = 228;
    fireEvent.timeUpdate(video);
    fireEvent.pause(video);
    await user.click(screen.getByRole('button', { name: '返回视频库' }));
    expect(screen.getByText('已看完')).toBeVisible();

    await user.click(screen.getByRole('button', { name: '播放 窗外，入夜以后' }));
    video.currentTime = 0;
    setMetadata(video, 120);
    await user.click(screen.getByRole('button', { name: '返回视频库' }));
    await user.click(screen.getByRole('button', { name: '播放 夏日散步' }));
    video.currentTime = 0;
    setMetadata(video);
    expect(video.currentTime).toBe(0);
});

test('keeps the library visible while ended playback advances to the next video', async () => {
    const user = userEvent.setup();
    const { container } = render(createPage({ mediaId: 'first', resume: true }));
    await screen.findByRole('button', { name: '返回视频库' });
    const video = container.querySelector('video');
    setMetadata(video);
    await user.click(screen.getByRole('button', { name: '返回视频库' }));
    expect(screen.getByText('2 个视频')).toBeVisible();

    fireEvent.ended(video);

    expect(container.querySelector('video')).toBe(video);
    expect(video).toHaveAttribute('src', 'file:///C:/video/second.mp4');
    expect(screen.getByRole('button', { name: '播放 窗外，入夜以后' })).toBeVisible();
    expect(screen.queryByRole('region', { name: '视频播放器' })).not.toBeInTheDocument();
    setMetadata(video, 120);
    expect(HTMLMediaElement.prototype.play).toHaveBeenCalledTimes(2);
});

test('keeps the watch view while ended playback advances to the next video', async () => {
    const { container } = render(createPage({ mediaId: 'first', resume: true }));
    await screen.findByRole('button', { name: '返回视频库' });
    const video = container.querySelector('video');
    setMetadata(video);

    fireEvent.ended(video);

    expect(video).toHaveAttribute('src', 'file:///C:/video/second.mp4');
    expect(screen.getByRole('region', { name: '视频播放器' })).toBeVisible();
    setMetadata(video, 120);
    expect(HTMLMediaElement.prototype.play).toHaveBeenCalledTimes(2);
});

test('ignores the click event view when manually advancing from the watch view', async () => {
    const { container } = render(createPage({ mediaId: 'first', resume: true }));
    await screen.findByRole('button', { name: '返回视频库' });
    const video = container.querySelector('video');
    setMetadata(video);

    fireEvent.click(screen.getByRole('button', { name: '下一个' }), { view: window });

    expect(video).toHaveAttribute('src', 'file:///C:/video/second.mp4');
    expect(screen.getByRole('region', { name: '视频播放器' })).toBeVisible();
    setMetadata(video, 120);
});

test('keeps library management controls during background ended playback', async () => {
    const user = userEvent.setup();
    const { container } = render(createPage({ mediaId: 'first', resume: true }));
    await screen.findByRole('button', { name: '返回视频库' });
    const video = container.querySelector('video');
    setMetadata(video);
    await user.click(screen.getByRole('button', { name: '返回视频库' }));
    await user.click(screen.getByRole('button', { name: '管理' }));
    expect(screen.getByRole('button', { name: '完成' })).toBeVisible();

    fireEvent.ended(video);

    expect(video).toHaveAttribute('src', 'file:///C:/video/second.mp4');
    expect(screen.getByRole('button', { name: '完成' })).toBeVisible();
    expect(screen.getByRole('button', { name: '移除 窗外，入夜以后' })).toBeVisible();
    setMetadata(video, 120);
});
