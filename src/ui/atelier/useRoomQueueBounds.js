import { useLayoutEffect } from 'react'

// The overlaid queue occupies the stage between the two control bars.
export function useRoomQueueBounds(ref, active = true) {
  useLayoutEffect(() => {
    const root = ref.current
    if (!active || !root) return
    const toolbar = root.querySelector('.room-toolbar')
    const footer = root.querySelector('.console-footer')
    const measure = () => {
      root.style.setProperty('--queue-toolbar-height', `${toolbar?.offsetHeight || 0}px`)
      root.style.setProperty('--queue-footer-height', `${footer?.offsetHeight || 0}px`)
    }
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(measure)
    if (toolbar) observer.observe(toolbar)
    if (footer) observer.observe(footer)
    return () => observer.disconnect()
  }, [ref, active])
}
