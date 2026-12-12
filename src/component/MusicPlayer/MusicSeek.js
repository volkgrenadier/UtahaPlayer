import React, { memo } from 'react'
import { Range } from '../../ui/atelier/Controls'
import { mediaTime } from '../../ui/atelier/media'

const Bars = memo(function Bars({ levels, played }) {
  return (
    <span className={played ? 'wave-bars played-bars' : 'wave-bars'} aria-hidden="true">
      {levels.map((level, i) => (
        <i key={i} style={{ height: Math.max(8, Math.round(level ** 2.5 * 100)) + '%' }} />
      ))}
    </span>
  )
})

function previewTime(event) {
  const bar = event.currentTarget
  const rect = bar.getBoundingClientRect()
  const ratio = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width))
  bar.style.setProperty('--head', ratio * 100 + '%')
  bar.dataset.hint = mediaTime(Number(bar.querySelector('input').max) * ratio)
}

export default function MusicSeek({ player }) {
  const { currentTime, totalTime, seekToTime, waveform } = player
  const range = (
    <Range
      label="音乐播放进度"
      max={totalTime}
      step={0.01}
      value={currentTime}
      aria-valuetext={mediaTime(currentTime) + ' / ' + mediaTime(totalTime)}
      onValue={seekToTime}
      disabled={!totalTime}
    />
  )
  const active = waveform && totalTime
  return (
    <span className={active ? 'waveform' : 'linear-seek'} onPointerMove={active ? previewTime : undefined}
      style={active ? { '--played': Math.min(100, currentTime / totalTime * 100) + '%' } : undefined}>
      {active ? <Bars levels={waveform} /> : null}
      {active ? <Bars levels={waveform} played /> : null}
      {range}
    </span>
  )
}
