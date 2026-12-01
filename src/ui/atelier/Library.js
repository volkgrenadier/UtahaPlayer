import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'

const empty = {
  counts: { music: 0, video: 0, photo: 0 },
  recentAdded: [],
  recentItems: [],
  continueItems: [],
  nowPlaying: null
}
const Library = createContext(null)
export const useLibrary = () => useContext(Library)
export function LibraryProvider({ children }) {
  const [summary, setSummary] = useState(empty),
    [error, setError] = useState(''),
    [loading, setLoading] = useState(true)
  const revision = useRef(0),
    { pathname } = useLocation()
  const refresh = useCallback(async () => {
    const seq = ++revision.current
    try {
      const data = await window.electronFeatures.getHomeSummary({ limitPerSection: 12 })
      if (revision.current === seq) {
        setSummary({ ...empty, ...data, counts: { ...empty.counts, ...data?.counts } })
        setError('')
      }
    } catch (e) {
      if (revision.current === seq) setError(e.message || '读取本地媒体库失败')
    } finally {
      if (revision.current === seq) setLoading(false)
    }
  }, [])
  useEffect(() => {
    refresh()
  }, [pathname, refresh])
  useEffect(() => window.electronFeatures?.onMessage?.('library-updated', refresh), [refresh])
  useEffect(() => {
    if (pathname === '/') return window.electronFeatures?.onMessage?.('activity-updated', refresh)
  }, [pathname, refresh])
  return <Library.Provider value={{ summary, loading, error, refresh }}>{children}</Library.Provider>
}
