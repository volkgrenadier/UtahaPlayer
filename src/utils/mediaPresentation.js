import { toFileUrl } from './mediaUrl'

export const mediaType = item => item?.type || item?.mediaType || (item?.src ? 'photo' : 'music')
export const mediaPath = item => item?.path || item?.src || item?.filename || ''
export const mediaTitle = item => item?.title || item?.name || String(mediaPath(item)).split(/[\\/]/).pop() || '未命名媒体'
export const mediaSubtitle = item => item?.subtitle || item?.artist || item?.album || ({ music: '本地音乐', video: '本地视频', photo: '本地图片' }[mediaType(item)] || '本地媒体')
export const mediaRoute = item => ({ music: '/music', video: '/video', photo: '/photo' }[mediaType(item)] || '/')
export const mediaArtwork = item => toFileUrl(item?.thumbnailUrl || item?.artworkUrl || item?.coverUrl || item?.picture || item?.thumb || (mediaType(item) === 'photo' ? mediaPath(item) : ''))
export const mediaDate = item => item?.recentAt || item?.lastAccessedAt || item?.updatedAt || item?.importedAt
export const playbackProgress = item => {
    const position = Number(item?.positionMs ?? item?.playback?.positionMs ?? 0) || 0
    const duration = Number(item?.durationMs ?? item?.playback?.durationMs ?? (Number(item?.duration) * 1000)) || 0
    return { position, duration, percent: duration > 0 ? Math.max(0, Math.min(100, position / duration * 100)) : 0 }
}
export const mediaTime = milliseconds => {
    const seconds = Math.max(0, Math.floor((Number(milliseconds) || 0) / 1000))
    return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}
export const importMediaFolder = async type => {
    const features = window.electronFeatures
    const importer = { music: features?.importMusicFolder, video: features?.importVideoFolder, photo: features?.importPhotoFolder }[type]
    if (typeof importer !== 'function') throw new Error('当前环境不支持文件夹导入')
    const result = await importer()
    if (result?.status === 'error') throw new Error(result.message || '导入媒体失败')
    window.dispatchEvent(new Event('utaha-library-refresh'))
    return result
}
