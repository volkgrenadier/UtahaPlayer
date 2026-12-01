import { validatePreferences, patchPreferences } from '../schema'
const key = 'utaha.browser.preferences.v1'
const prefs = () => {
  try {
    return validatePreferences(JSON.parse(localStorage.getItem(key) || '{}'))
  } catch {
    return validatePreferences({})
  }
}
export function installBrowserUI() {
  if (window.desktopUI || window.electronFeatures?.runtime !== 'browser') return
  const marks = new Map(),
    captures = new Set()
  function download(blob, name) {
    const url = URL.createObjectURL(blob),
      a = document.createElement('a')
    a.href = url
    a.download = name
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 30000)
    return { canceled: false }
  }
  window.desktopUI = {
    getPreferences: async () => prefs(),
    patchPreferences: async (p) => {
      const next = patchPreferences(prefs(), p)
      localStorage.setItem(key, JSON.stringify(next))
      return next
    },
    getVideoMarks: async (source) => marks.get(source) || [],
    saveVideoMarks: async (source, list) => {
      marks.set(source, list)
      return list
    },
    saveExport: async ({ kind, name, data, json, format }) =>
      kind === 'image'
        ? download(
            new Blob([data], { type: 'image/' + format }),
            name + '.' + (format === 'jpeg' ? 'jpg' : 'png')
          )
        : download(new Blob([json], { type: 'application/json' }), name + '.json'),
    createCapture: async (bytes) => {
      const path = URL.createObjectURL(new Blob([bytes], { type: 'image/png' }))
      captures.add(path)
      return { src: path, path, title: '视频截图' }
    },
    saveCaptureEdit: async (p) => window.electronFeatures.saveEditedImage({ ...p, mode: 'copy' })
  }
  window.addEventListener(
    'pagehide',
    () => {
      captures.forEach(URL.revokeObjectURL)
      captures.clear()
    },
    { once: true }
  )
}
