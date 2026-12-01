const fs = require('fs/promises')
const path = require('path')
const { lyricFileType } = require('../config/config')
const { parseLyricText, decodeLyricText } = require('../utils/parseLyrics')

const extensions = [...new Set(lyricFileType.map((format) => format.type.toLowerCase()))]

async function readLyricFile(filename) {
  const extension = path.extname(filename).slice(1).toLowerCase()
  const format = lyricFileType.find((item) => item.type === extension)
  if (!format) throw new Error('请选择 LRC、KRC 或 TXT 歌词文件')
  let data
  if (format.handler) {
    const decoded = await format.handler(filename)
    if (!decoded.success) throw new Error('无法解码这份歌词文件')
    const lyricData = decoded.lyricStrData.map((line) => ({ time: line.time / 1000, text: line.text }))
    data = { lyricData, plainLines: [] }
  } else {
    data = parseLyricText(decodeLyricText(await fs.readFile(filename)), extension === 'txt')
  }
  if (!data.lyricData.length && !data.plainLines.length) {
    throw new Error(extension === 'lrc' ? '歌词文件中没有可识别的时间标签' : '歌词文件中没有可显示的内容')
  }
  return { lyricPath: filename, ...data }
}

function embeddedLyrics(metadata) {
  const common = metadata.common?.lyrics || []
  const comments = Object.values(metadata.native || {})
    .flat()
    .filter((tag) => ['USLT', 'ULT'].includes(tag.id))
    .map((tag) => tag.value?.text)
  return [...new Set([common, comments].flat(2).filter((line) => typeof line === 'string' && line.trim()))]
}

async function findTrackLyrics(filename, track, readOlderTags) {
  const { dir, name } = path.parse(filename)
  const associated = track?.lyricPath || track?.lyricsPath
  const candidates = new Set([
    associated,
    ...lyricFileType.map(({ type }) => path.join(dir, `${name}.${type}`))
  ])
  for (const candidate of candidates) {
    if (!candidate) continue
    try {
      return await readLyricFile(candidate)
    } catch {
      // Try the remaining sources for this track.
    }
  }
  const tags = track?.lyrics ?? (await readOlderTags?.())
  const embedded = Array.isArray(tags) ? tags.filter((line) => typeof line === 'string').join('\n') : tags
  return { lyricPath: '', ...parseLyricText(embedded, true) }
}

module.exports = { extensions, readLyricFile, findTrackLyrics, embeddedLyrics }
