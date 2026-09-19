import React from 'react';
import '@testing-library/jest-dom';
import { fireEvent, render, screen } from '@testing-library/react';
import ImmersiveLyricsView from './ImmersiveLyricsView';

const lyrics = [
    { time: 10, text: '第一句' }, { time: 20, text: '第二句' },
    { time: 30, text: '第三句' }, { time: 40, text: '第四句' },
    { time: 50, text: '第五句' }, { time: 60, text: '第六句' }
];

test('shows a real empty state when no lyrics are associated', () => {
    render(<ImmersiveLyricsView />);
    expect(screen.getByText('暂无歌词')).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
});

test('follows playback and uses accessible buttons for lyric seeking', () => {
    const onSeek = jest.fn();
    const { rerender } = render(<ImmersiveLyricsView lyrics={lyrics} currentTime={0} onSeek={onSeek} />);
    expect(screen.getByRole('button', { name: '跳转至歌词：第一句' })).toHaveClass('active');
    rerender(<ImmersiveLyricsView lyrics={lyrics} currentTime={51} onSeek={onSeek} />);
    expect(screen.getByRole('button', { name: '跳转至歌词：第五句' })).toHaveClass('active');
    expect(screen.queryByRole('button', { name: '跳转至歌词：第一句' })).not.toBeInTheDocument();
    const previousLine = screen.getByRole('button', { name: '跳转至歌词：第四句' });
    previousLine.focus();
    expect(previousLine).toHaveFocus();
    fireEvent.click(previousLine);
    expect(onSeek).toHaveBeenCalledWith(40);
});
