import { useLayoutEffect, useRef } from 'react'
let started = null,
  elapsed = 0
const rotors = new Set()
const now = () => document.timeline?.currentTime ?? performance.now()
function synchronize(el) {
  const animation = el?.getAnimations?.().find((a) => ['vinyl-turn', 'mini-spin'].includes(a.animationName))
  if (!animation) return
  if (started === null) {
    animation.pause()
    animation.currentTime = elapsed
  } else {
    animation.play()
    animation.startTime = started - elapsed
  }
}
export function connectRecordMotor(audio) {
  const run = () => {
    if (audio.paused || started !== null) return
    started = now()
    document.body.classList.add('music-spins')
    rotors.forEach(synchronize)
  }
  const stop = () => {
    if (started !== null) elapsed += now() - started
    started = null
    document.body.classList.remove('music-spins')
    rotors.forEach(synchronize)
  }
  const stops = ['pause', 'waiting', 'ended', 'emptied', 'error']
  audio.addEventListener('playing', run)
  stops.forEach((e) => audio.addEventListener(e, stop))
  const query = window.matchMedia?.('(prefers-reduced-motion: reduce)')
  const sync = () => rotors.forEach(synchronize)
  query?.addEventListener?.('change', sync)
  const watcher = new MutationObserver(sync)
  watcher.observe(document.documentElement, { attributes: true, attributeFilter: ['data-reduce'] })
  return () => {
    audio.removeEventListener('playing', run)
    stops.forEach((e) => audio.removeEventListener(e, stop))
    watcher.disconnect()
    query?.removeEventListener?.('change', sync)
    stop()
  }
}
export function useRecordRotor() {
  const ref = useRef(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    rotors.add(el)
    synchronize(el)
    return () => rotors.delete(el)
  }, [])
  return ref
}
