import { useLayoutEffect, useRef, useState } from 'react'

// Follow the room's breakpoint until the listener explicitly chooses a layout.
export function useRoomQueue(music) {
  const [choice, setChoice] = useState(null)
  const [small, setSmall] = useState(() => window.innerWidth <= 760)
  useLayoutEffect(() => {
    const media = window.matchMedia?.('(max-width: 760px)')
    const resize = (e) => setSmall(e.matches)
    media?.addEventListener?.('change', resize)
    return () => media?.removeEventListener?.('change', resize)
  }, [])
  return [choice ?? (music ? !small : small), setChoice, choice !== null]
}

// On small screens the queue follows the player. Only move focus after an explicit request.
export function useRoomQueueBounds(ref, active, open) {
  const previous = useRef(open)
  useLayoutEffect(() => {
    const changed = previous.current !== open
    previous.current = open
    if (!active || !changed || !window.matchMedia?.('(max-width: 760px)').matches) return
    const target = ref.current?.querySelector(open ? '.queue' : '.queue-trigger')
    const reduced = document.documentElement.dataset.reduce === 'true' ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    target?.scrollIntoView({ block: 'start', behavior: reduced ? 'instant' : 'smooth' })
    const control = open ? target?.querySelector('input, .row-main') : target
    control?.focus({ preventScroll: true })
  }, [ref, active, open])
}
