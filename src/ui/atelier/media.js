import { toFileUrl } from '../../utils/mediaUrl'
import sleeve from './silk-ribbon-sleeve.jpg'
import nocturne from './metronome-nocturne.jpg'

export { sleeve, nocturne }
export const mediaNames = { music: '音乐', video: '视频', photo: '图片' }
export const mediaIcons = { music: 'disc', video: 'film', photo: 'image' }
export const mediaPath = (item) => item?.path || item?.src || item?.url || ''
export const mediaTitle = (item) =>
  item?.title || item?.name || mediaPath(item).split(/[\\/]/).pop() || '未命名媒体'
export const mediaKey = (item) => item?.id || mediaPath(item)
export const mediaTime = (t) => {
  const n = Math.max(0, Math.floor(Number(t) || 0))
  return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`
}
export const durationOf = (item) =>
  (item?.playback?.durationMs || item?.durationMs || 0) / 1000 || Number(item?.duration) || 0
export const positionOf = (item) => (item?.playback?.positionMs ?? item?.positionMs ?? 0) / 1000
export function artwork(item, type = item?.type) {
  const value =
    item?.coverUrl ||
    item?.artworkUrl ||
    item?.thumbnailUrl ||
    item?.thumb ||
    item?.picture ||
    (type === 'photo' && mediaPath(item))
  return typeof value === 'string' && value ? toFileUrl(value) : type === 'video' ? nocturne : sleeve
}
export function destination(item, resume = false) {
  const type = item.type || 'music'
  return {
    to: type === 'photo' ? `/photo/${encodeURIComponent(mediaKey(item))}` : `/${type}`,
    state: {
      mediaId: item.id,
      mediaPath: mediaPath(item),
      resume,
      autoplay: true,
      ...(resume ? { positionMs: Math.round(positionOf(item) * 1000) } : {})
    }
  }
}
export async function importLocal(type, folder = false) {
  const api = window.electronFeatures
  if (type === 'all') return api.selectMixedMedia(folder)
  if (folder)
    return api[{ music: 'importMusicFolder', video: 'importVideoFolder', photo: 'importPhotoFolder' }[type]]()
  if (type === 'photo') return api.getImages('file')
  const files = await (type === 'music' ? api.selectAudioFiles() : api.selectVideoFiles())
  if (!files?.length) return []
  const records = await (type === 'music' ? api.getAudioInfo(files) : api.getVideoInfo(files))
  if (!records?.length) throw new Error('未能读取所选媒体')
  await (type === 'music' ? api.addMusicToLibrary(records) : api.addVideoToLibrary(records))
  return {status:'imported', count:records.length, skipped:files.length - records.length}
}
