import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'

const empty = Object.freeze([])
const hasWords = (data) => Boolean(data?.lyricData?.length || data?.plainLines?.length)

export default function useTrackLyrics(track) {
  const [sheet, setSheet] = useState(null)
  const active = useRef(track)
  const readVersion = useRef(0)
  const pickerVersion = useRef(0)
  const path = track?.path
  const association = track?.lyricPath || track?.lyricsPath || ''

  useLayoutEffect(() => {
    active.current = track
  }, [track])
  useLayoutEffect(
    () => () => {
      readVersion.current++
      pickerVersion.current++
    },
    [path]
  )

  const loadLyricsForTrack = useCallback(async (target = active.current) => {
    if (!target?.path || target.path !== active.current?.path) return
    const version = ++readVersion.current
    const bridge = window.electronFeatures
    const current = () => version === readVersion.current && target.path === active.current?.path
    let result
    try {
      result = await bridge?.loadLyrics?.(target.path)
    } catch {
      // The manuscript remains usable for attaching another local file.
    }
    if (!current()) return
    setSheet({ path: target.path, lyrics: result?.lyricData || empty, plain: result?.plainLines || empty })
    if (
      hasWords(result) &&
      result.lyricPath &&
      result.lyricPath !== (target.lyricPath || target.lyricsPath)
    ) {
      try {
        await bridge?.saveLyricsAssociation?.(target.id, result.lyricPath)
      } catch (error) {
        console.warn('未能记住自动找到的歌词文件', error)
      }
    }
  }, [])

  useEffect(() => {
    if (path) loadLyricsForTrack()
    else setSheet(null)
  }, [path, association, loadLyricsForTrack])

  const selectLyricsFile = useCallback(async () => {
    const target = active.current
    const bridge = window.electronFeatures
    if (!target?.path || !bridge?.selectLyricsFile) return null
    const ticket = ++pickerVersion.current
    const current = () => ticket === pickerVersion.current && target.path === active.current?.path
    let result
    try {
      result = await bridge.selectLyricsFile()
    } catch (error) {
      if (!current()) return null
      throw error
    }
    if (!current() || !result) return null
    if (result.error) throw new Error(result.error)
    if (!hasWords(result)) {
      if (result.lyricPath) throw new Error('歌词文件中没有可显示的内容')
      return null
    }

    // A canceled picker leaves an ongoing automatic read intact. A valid selection takes precedence.
    readVersion.current++
    try {
      if (result.lyricPath && bridge.saveLyricsAssociation) {
        const saved = await bridge.saveLyricsAssociation(target.id, result.lyricPath)
        if (saved?.success === false) throw new Error(saved.message || '未能保存歌词关联')
      }
    } catch (error) {
      if (current()) loadLyricsForTrack()
      throw error
    }
    if (!current()) return null
    readVersion.current++
    setSheet({ path: target.path, lyrics: result.lyricData || empty, plain: result.plainLines || empty })
    return result
  }, [loadLyricsForTrack])

  const loaded = Boolean(path && sheet?.path === path)
  const lyrics = loaded ? sheet.lyrics : empty
  const plainLyrics = loaded ? sheet.plain : empty
  return {
    lyrics,
    plainLyrics,
    hasLyrics: Boolean(lyrics.length || plainLyrics.length),
    lyricsLoading: Boolean(path && !loaded),
    loadLyricsForTrack,
    selectLyricsFile
  }
}
