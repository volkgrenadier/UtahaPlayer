export async function copyTrackTitle(title) {
  if (window.desktopUI?.copyTrackTitle) return window.desktopUI.copyTrackTitle(title)
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(title)
      return
    } catch {
      // Some file viewers only allow a copy operation using the active document selection.
    }
  }
  const previous = document.activeElement
  const field = document.createElement('textarea')
  field.value = title
  field.readOnly = true
  field.style.cssText =
    'position:fixed;inset:0 auto auto 0;width:1px;height:1px;opacity:0;pointer-events:none'
  ;(document.querySelector('dialog[open]') || document.body).append(field)
  try {
    field.focus({ preventScroll: true })
    field.select()
    if (!document.execCommand?.('copy')) throw new Error('无法访问剪贴板')
  } finally {
    field.remove()
    previous?.focus?.({ preventScroll: true })
  }
}
