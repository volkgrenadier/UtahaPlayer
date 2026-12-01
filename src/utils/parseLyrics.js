function parseLyrics(content) {
  if (typeof content !== 'string') return []
  const result = []
  const tag = /\[(\d+):([0-5]\d)(?:[.:](\d{1,3}))?\]/g
  const offset = Number(content.match(/\[offset:\s*([+-]?\d+)\s*\]/i)?.[1] || 0) / 1000
  for (const line of content.split(/\r?\n/)) {
    const text = line.replace(tag, '').trim()
    if (!text) continue
    for (const match of line.matchAll(tag)) {
      const time = Number(match[1]) * 60 + Number(match[2]) + Number('0.' + (match[3] || 0)) - offset
      result.push({ time: Math.max(0, time), text })
    }
  }
  return result.sort((a, b) => a.time - b.time)
}
function parseLyricText(content, allowUntimed = false) {
  const lyricData = parseLyrics(content)
  const plainLines =
    !lyricData.length && allowUntimed && typeof content === 'string'
      ? content
          .split(/\r?\n/)
          .map((line) => line.trim())
          .filter((line) => line && !/^\[[\w-]+:.*\]$/.test(line))
      : []
  return { lyricData, plainLines }
}

function activeLyricIndex(lines, seconds) {
  let start = 0
  let end = lines?.length || 0
  while (start < end) {
    const middle = Math.floor((start + end) / 2)
    if (lines[middle].time <= seconds) start = middle + 1
    else end = middle
  }
  return start - 1
}

function decodeLyricText(buffer) {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer)
  const encoding =
    bytes[0] === 0xff && bytes[1] === 0xfe
      ? 'utf-16le'
      : bytes[0] === 0xfe && bytes[1] === 0xff
        ? 'utf-16be'
        : 'utf-8'
  return new TextDecoder(encoding).decode(bytes)
}

module.exports = { parseLyrics, parseLyricText, activeLyricIndex, decodeLyricText }
