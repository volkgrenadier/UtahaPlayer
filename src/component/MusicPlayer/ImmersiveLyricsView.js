import React from 'react';
import './ImmersiveLyricsView.scss';

const ImmersiveLyricsView = ({
    albumColor = '#6d3155', secondaryColor = '#30223a', title = '未知歌曲',
    artist = '未知艺术家', lyrics = [], currentTime = 0, onSeek = null
}) => {
    const activeLyricIndex = Math.max(0, lyrics.reduce((active, lyric, index) => (
        currentTime >= lyric.time ? index : active
    ), -1));
    const visibleLyrics = lyrics.slice(Math.max(0, activeLyricIndex - 2), activeLyricIndex + 3);
    const firstIndex = Math.max(0, activeLyricIndex - 2);

    return (
        <div className="immersiveLyrics_container" style={{ '--album-color-primary': albumColor, '--album-color-secondary': secondaryColor }}>
            <div className="background_layer" aria-hidden="true"><div className="color_gradient" /></div>
            <div className="glass_overlay" aria-hidden="true" />
            <div className="content_container">
                <div className="song_info"><h2 className="title" title={title}>{title}</h2><h3 className="artist">{artist}</h3></div>
                <div className="lyrics_container" aria-label="歌词">
                    {visibleLyrics.length ? visibleLyrics.map((lyric, offset) => {
                        const index = firstIndex + offset;
                        const className = `lyrics_item ${index === activeLyricIndex ? 'active' : index < activeLyricIndex ? 'previous' : 'next'}`;
                        return onSeek ? <button type="button" key={index} className={`${className} clickable`} onClick={() => onSeek(lyric.time)} aria-label={`跳转至歌词：${lyric.text}`}>{lyric.text}</button> : <div key={index} className={className}>{lyric.text}</div>;
                    }) : <div className="lyrics_item empty">暂无歌词</div>}
                </div>
            </div>
        </div>
    );
};
export default ImmersiveLyricsView;
