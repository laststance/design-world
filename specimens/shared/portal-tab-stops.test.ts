// @vitest-environment happy-dom

import { afterEach, expect, test } from 'vitest'

import { giveBackTabStops } from './portal-tab-stops.ts'

afterEach(() => {
  document.body.innerHTML = ''
})

test('restores controls and focus guards inside a popover portal while leaving the popup container itself untouched', () => {
  // Arrange
  document.body.innerHTML = `
    <div data-base-ui-portal="">
      <span data-base-ui-focus-guard="" tabindex="-1" data-tabindex="0"></span>
      <div id="panel" role="dialog" tabindex="-1" data-tabindex="-1">
        <button id="filter" type="button" tabindex="-1" data-tabindex="">Filter</button>
        <input id="search" type="search" tabindex="-1" data-tabindex="">
        <div id="custom" tabindex="-1" data-tabindex="0">Custom</div>
      </div>
      <span id="end-guard" data-base-ui-focus-guard="" tabindex="-1" data-tabindex="0"></span>
    </div>
  `
  const panel = document.getElementById('panel')
  // Fail loudly if the test fixture did not render the panel element
  if (panel === null) {
    throw new Error('panel not found')
  }

  // Act
  giveBackTabStops(panel)

  // Assert
  expect(document.getElementById('filter')?.getAttribute('tabindex')).toBeNull()
  expect(document.getElementById('filter')?.dataset.tabindex).toBeUndefined()
  expect(document.getElementById('search')?.getAttribute('tabindex')).toBeNull()
  expect(document.getElementById('custom')?.getAttribute('tabindex')).toBe('0')
  expect(document.getElementById('end-guard')?.getAttribute('tabindex')).toBe(
    '0',
  )
  expect(panel.getAttribute('tabindex')).toBe('-1')
  expect(panel.dataset.tabindex).toBe('-1')
})

test('does nothing when no panel is mounted or when Base UI already restored the Tab stops', () => {
  // Arrange
  document.body.innerHTML = `
    <div id="panel" role="dialog" tabindex="-1">
      <button id="ok" type="button">OK</button>
    </div>
  `
  const panel = document.getElementById('panel')

  // Act
  giveBackTabStops(null)
  giveBackTabStops(panel)

  // Assert
  expect(document.getElementById('ok')?.getAttribute('tabindex')).toBeNull()
  expect(panel?.getAttribute('tabindex')).toBe('-1')
})
