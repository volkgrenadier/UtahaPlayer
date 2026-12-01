import React from 'react'
import { fireEvent, render, screen } from '@testing-library/react'
import ScrollTitle from './ScrollTitle'

let width, textWidth, lastObserver, animate
const previousObserver = global.ResizeObserver
const previousAnimate = HTMLElement.prototype.animate

beforeEach(() => {
  width = 200
  textWidth = 560
  jest.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function () {
    return { width: this.classList.contains('ScrollTitle_content') ? textWidth : width }
  })
  global.ResizeObserver = class {
    constructor(callback) {
      lastObserver = callback
    }
    observe() {}
    disconnect() {}
  }
  animate = jest.fn((frames, timing) => ({
    effect: { getTiming: () => timing },
    currentTime: 0,
    cancel: jest.fn()
  }))
  HTMLElement.prototype.animate = animate
  window.desktopUI = { copyTrackTitle: jest.fn().mockResolvedValue(undefined) }
})
afterEach(() => {
  jest.restoreAllMocks()
  if (previousObserver) global.ResizeObserver = previousObserver
  else delete global.ResizeObserver
  if (previousAnimate) HTMLElement.prototype.animate = previousAnimate
  else delete HTMLElement.prototype.animate
  delete window.desktopUI
})

test('keeps the title hit area still and traverses the exact overflow with a dwell at both ends', () => {
  const { unmount } = render(<ScrollTitle title="水平線は僕の古傷 / 特別収録" />)
  const [frames, timing] = animate.mock.calls[0]
  expect(animate.mock.instances[0]).toBe(screen.getByText('水平線は僕の古傷 / 特別収録'))
  expect(frames.map((f) => f.transform)).toEqual([
    'translateX(0)',
    'translateX(0)',
    'translateX(-360px)',
    'translateX(-360px)'
  ])
  expect(frames[1].offset).toBeGreaterThan(0)
  expect(frames[2].offset).toBeLessThan(1)
  expect(timing).toMatchObject({ direction: 'alternate', iterations: Infinity })
  const motor = animate.mock.results[0].value
  lastObserver()
  expect(animate).toHaveBeenCalledTimes(1)
  width = 650
  lastObserver()
  expect(motor.cancel).toHaveBeenCalled()
  expect(screen.getByRole('button').dataset.overflow).toBe('false')
  unmount()
})

test('copies the exact original on double-click or keyboard activation, leaving a single pointer click alone', () => {
  const title = '水平線は僕の古傷 / 広川卯月、赤城　—  完整版'
  render(<ScrollTitle title={title} />)
  const button = screen.getByRole('button', { name: /水平線は僕の古傷/ })
  fireEvent.click(button, { detail: 1 })
  expect(window.desktopUI.copyTrackTitle).not.toHaveBeenCalled()
  fireEvent.doubleClick(button, { detail: 2 })
  fireEvent.click(button, { detail: 0 })
  expect(window.desktopUI.copyTrackTitle.mock.calls).toEqual([[title], [title]])
})

test('short titles stay stationary', () => {
  textWidth = 45
  render(<ScrollTitle title="书签" />)
  expect(animate).not.toHaveBeenCalled()
})
