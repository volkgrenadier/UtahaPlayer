/** @jest-environment node */
const fs = require('fs/promises')
const os = require('os')
const path = require('path')
const { deflateSync } = require('zlib')
const { findTrackLyrics, readLyricFile, embeddedLyrics } = require('./musicLyrics')
const { KrcParser } = require('../utils/krc_parser')

let dir
beforeEach(async () => {
  dir = await fs.mkdtemp(path.join(os.tmpdir(), 'utaha-lyrics-'))
})
afterEach(async () => {
  await fs.rm(dir, { recursive: true, force: true })
})

test('reads a KRC cue at zero and converts later cues from milliseconds to seconds', async () => {
  const text = '[ar:测试]\n[0,1500]<0,500,0>书<500,1000,0>签\n[1500,500]<0,500,0>夜色'
  const payload = deflateSync(Buffer.from(text))
  const encrypted = Buffer.from(payload.map((value, index) => value ^ KrcParser.krcEncryptionKey[index % 16]))
  const file = path.join(dir, 'song.krc')
  await fs.writeFile(file, Buffer.concat([Buffer.from('krc1'), encrypted]))
  const result = await findTrackLyrics(path.join(dir, 'song.mp3'))
  expect(result.lyricData).toEqual([
    { time: 0, text: '书签' },
    { time: 1.5, text: '夜色' }
  ])
  expect(result.lyricPath).toBe(file)
})

test('a broken association can fall back to a sidecar, and plain text remains untimed', async () => {
  const song = path.join(dir, 'a.mp3'),
    sidecar = path.join(dir, 'a.txt'),
    broken = path.join(dir, 'broken.lrc')
  await fs.writeFile(broken, '没有时间标签')
  await fs.writeFile(sidecar, '一行正文\n下一行')
  await expect(readLyricFile(broken)).rejects.toThrow('时间标签')
  await expect(findTrackLyrics(song, { lyricPath: broken })).resolves.toEqual({
    lyricPath: sidecar,
    lyricData: [],
    plainLines: ['一行正文', '下一行']
  })
})

test('embedded lyrics are readable when no external file exists', async () => {
  const song = path.join(dir, 'book.mp3')
  expect((await findTrackLyrics(song, { lyrics: ['[00:02.50]绯色书签'] })).lyricData).toEqual([
    { time: 2.5, text: '绯色书签' }
  ])
  expect((await findTrackLyrics(song, { lyrics: ['雨中的月台', '手稿'] })).plainLines).toEqual([
    '雨中的月台',
    '手稿'
  ])
})

test('reads both UTF-16 byte orders and keeps a zero-time cue', async () => {
  const source = Buffer.from('\ufeff[00:00.00]水平线', 'utf16le')
  for (const bytes of [source, Buffer.from(source).swap16()]) {
    const filename = path.join(dir, 'wide.lrc')
    await fs.writeFile(filename, bytes)
    expect((await readLyricFile(filename)).lyricData).toEqual([{ time: 0, text: '水平线' }])
  }
})

test('retains ID3 unsynchronized text frames omitted by the common metadata mapping', () => {
  expect(
    embeddedLyrics({ common: {}, native: { 'ID3v2.3': [{ id: 'USLT', value: { text: '[00:00]第一句' } }] } })
  ).toEqual(['[00:00]第一句'])
})
