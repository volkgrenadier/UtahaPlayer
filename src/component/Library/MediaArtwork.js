import React, { useState } from 'react'
import ImageRoundedIcon from '@mui/icons-material/ImageRounded'
import MovieRoundedIcon from '@mui/icons-material/MovieRounded'
import { mediaArtwork, mediaType } from '../../utils/mediaPresentation'
import './MediaArtwork.scss'

const MediaArtwork = ({ item, badge = false, className = '' }) => {
    const source = mediaArtwork(item)
    const type = mediaType(item)
    const [failedSource, setFailedSource] = useState(null)
    const hasImage = Boolean(source && source !== failedSource)
    return (
        <span className={`MediaArtwork MediaArtwork_${type} ${hasImage ? 'has-artwork' : 'is-placeholder'} ${className}`}>
            {hasImage ? <img src={source} alt="" onError={() => setFailedSource(source)} /> : type === 'music' ? (
                <span className="MediaArtwork_record" aria-hidden="true"><span>U</span></span>
            ) : type === 'video' ? <MovieRoundedIcon aria-hidden="true" /> : <ImageRoundedIcon aria-hidden="true" />}
            {badge && <span className="MediaArtwork_badge">{{ music: '音乐', video: '视频', photo: '图片' }[type]}</span>}
        </span>
    )
}

export default MediaArtwork
