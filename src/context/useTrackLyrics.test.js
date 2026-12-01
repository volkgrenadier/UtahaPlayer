import { act, renderHook, waitFor } from '@testing-library/react'
import useTrackLyrics from './useTrackLyrics'

const a = { id: 'a', path: 'a.mp3' }
const b = { id: 'b', path: 'b.mp3' }
const data = (text) => ({ lyricData: [{ time: 0, text }] })
function pending() {
  let resolve
  const promise = new Promise((done) => {
    resolve = done
  })
  return { promise, resolve }
}
const setup = () => renderHook(({ track }) => useTrackLyrics(track), { initialProps: { track: a } })

afterEach(() => {
  delete window.electronFeatures
})

test('canceling a lyric picker leaves an in-flight sidecar read intact', async () => {
  const auto = pending()
  window.electronFeatures = { loadLyrics: () => auto.promise, selectLyricsFile: async () => null }
  const { result } = setup()
  expect(result.current.lyricsLoading).toBe(true)
  await act(() => result.current.selectLyricsFile())
  await act(async () => {
    auto.resolve(data('原有手稿'))
  })
  expect(result.current.lyrics).toEqual(data('原有手稿').lyricData)
  expect(result.current.lyricsLoading).toBe(false)
})

test('late reads and a picker opened for a previous track cannot replace the new manuscript', async () => {
  const auto = pending(),
    picker = pending()
  const save = jest.fn()
  window.electronFeatures = {
    loadLyrics: (path) => (path === a.path ? auto.promise : Promise.resolve(data('B'))),
    selectLyricsFile: () => picker.promise,
    saveLyricsAssociation: save
  }
  const { result, rerender } = setup()
  const select = result.current.selectLyricsFile()
  rerender({ track: b })
  await waitFor(() => expect(result.current.lyrics).toEqual(data('B').lyricData))
  await act(async () => {
    auto.resolve(data('A'))
    picker.resolve({ ...data('旧选择'), lyricPath: 'a.lrc' })
    await select
  })
  expect(save).not.toHaveBeenCalled()
  expect(result.current.lyrics).toEqual(data('B').lyricData)
})

test('choosing a replacement wins over an older automatic read, and metadata updates keep the same lyrics', async () => {
  const auto = pending()
  const load = jest.fn(() => auto.promise)
  window.electronFeatures = {
    loadLyrics: load,
    selectLyricsFile: async () => ({ ...data('选择'), lyricPath: 'a.lrc' }),
    saveLyricsAssociation: async () => ({ success: true })
  }
  const { result, rerender } = setup()
  await act(() => result.current.selectLyricsFile())
  const chosen = result.current.lyrics
  await act(async () => {
    auto.resolve(data('旧文件'))
  })
  rerender({ track: { ...a, favorite: true } })
  expect(result.current.lyrics).toBe(chosen)
  expect(load).toHaveBeenCalledTimes(1)
})
