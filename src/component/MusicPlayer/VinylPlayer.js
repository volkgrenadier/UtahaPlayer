import React, { useState } from 'react'
import { toFileUrl } from '../../utils/mediaUrl'
import './VinylPlayer.scss'

const VinylPlayer = ({
    isPlaying = false,
    labelColor = '#9d2f5c',
    coverImage = null,
    onTogglePlay = null,
    compact = false,
    className = '',
    style = {},
}) => {
    const coverSource = toFileUrl(coverImage)
    const [failedCover, setFailedCover] = useState(null)
    const hasCover = Boolean(coverSource && failedCover !== coverSource)
    const interactive = typeof onTogglePlay === 'function'
    const handleKeyDown = (event) => {
        if (!interactive || (event.key !== 'Enter' && event.key !== ' ')) return
        event.preventDefault()
        onTogglePlay()
    }

    return (
        <div
            className={`VinylPlayer_container${isPlaying ? ' is-playing' : ''}${compact ? ' is-compact' : ''}${className ? ` ${className}` : ''}`}
            role={interactive ? 'button' : 'img'}
            tabIndex={interactive ? 0 : -1}
            aria-label={interactive ? (isPlaying ? '暂停唱片播放' : '开始唱片播放') : 'Utaha 唱片播放视觉'}
            onClick={interactive ? onTogglePlay : undefined}
            onKeyDown={handleKeyDown}
            style={{ '--vinyl-label': labelColor, ...style }}
        >
            <div className="VinylPlayer_ambient" aria-hidden="true" />
            <div className="VinylPlayer_stage">
                <div className="VinylPlayer_deck" aria-hidden="true">
                    <div className="VinylPlayer_platter" />
                    <div className="VinylPlayer_record" data-testid="vinyl-record">
                        <span className="VinylPlayer_recordShine" />
                        <span className="VinylPlayer_label">
                            {hasCover
                                ? <img src={coverSource} alt="" data-testid="vinyl-cover" onError={() => setFailedCover(coverSource)} />
                                : (
                                    <span className="VinylPlayer_monogram">
                                        <b>U</b>
                                        <i><span /><span /><span /><span /></i>
                                    </span>
                                )}
                        </span>
                        <span className="VinylPlayer_spindle" />
                    </div>

                    <div className="VinylPlayer_tonearm">
                        <span className="VinylPlayer_counterweight" />
                        <span className="VinylPlayer_pivot" />
                        <span className="VinylPlayer_arm" />
                        <span className="VinylPlayer_head" />
                    </div>

                    <div className="VinylPlayer_speedControl">
                        <span className="VinylPlayer_statusLight" />
                        <span>33</span>
                        <span>45</span>
                    </div>
                </div>
            </div>
        </div>
    )
}

export default VinylPlayer
