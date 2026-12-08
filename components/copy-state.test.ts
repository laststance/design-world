// @vitest-environment happy-dom
import { expect, test } from 'vitest'

import { copyStateOf, watchCopyState } from './copy-state.ts'

/** The words Blume flashes, as the site's actions row carries them. */
const WORDS = { copied: 'Copied!', failed: 'Copy failed' }

/**
 * Writes an actions row into the page's body as `PageActionsRow.astro` renders it: Blume's actions with the words it
 * flashes, its "Copy page" button holding the copy icon and the label, and "Report a problem".
 *
 * @returns The button and its label.
 */
function actionsRow(): { button: HTMLElement; label: HTMLElement } {
  document.body.innerHTML = `
    <div class="entry-actions" data-entry-actions>
      <div data-blume-page-actions data-i18n-copied="Copied!" data-i18n-copy-failed="Copy failed">
        <button data-blume-copy-page type="button"><svg data-copy-icon></svg><span data-blume-copy-label>Copy page</span></button>
      </div>
      <a class="entry-report" href="#">Report a problem</a>
    </div>`
  const button = document.querySelector<HTMLElement>('[data-blume-copy-page]')
  const label = document.querySelector<HTMLElement>('[data-blume-copy-label]')
  // The row above always has both
  if (button === null || label === null) {
    throw new Error('the actions row has no button or no label')
  }
  return { button, label }
}

/**
 * Waits for the observers to hear the change made just before: a MutationObserver reports after the task that made it.
 */
async function observersHeard(): Promise<void> {
  await new Promise((resolve) => {
    setTimeout(resolve, 0)
  })
}

test('the label "Copied!" marks a copy that landed, "Copy failed" one that failed, and its own words none', () => {
  // Arrange
  const labels = ['Copied!', ' Copy failed ', 'Copy page']

  // Act
  const states = labels.map((label) => copyStateOf(label, WORDS))

  // Assert
  expect(states).toEqual(['copied', 'failed', null])
})

test('after a copy that landed the button says copied, so that the check icon shows', async () => {
  // Arrange
  const { button, label } = actionsRow()
  watchCopyState(document)

  // Act
  label.textContent = 'Copied!'
  await observersHeard()

  // Assert
  expect(button.getAttribute('data-copy-state')).toBe('copied')
})

test('after a copy that failed the button says failed, so that the copy icon stays', async () => {
  // Arrange
  const { button, label } = actionsRow()
  watchCopyState(document)

  // Act
  label.textContent = 'Copy failed'
  await observersHeard()

  // Assert
  expect(button.getAttribute('data-copy-state')).toBe('failed')
})

test('once the label shows its own words again the button is back at rest', async () => {
  // Arrange
  const { button, label } = actionsRow()
  watchCopyState(document)
  label.textContent = 'Copied!'
  await observersHeard()

  // Act
  label.textContent = 'Copy page'
  await observersHeard()

  // Assert
  expect(button.hasAttribute('data-copy-state')).toBe(false)
})

test('the button gets one check icon after its copy icon, hidden from assistive technology, however often it is watched', () => {
  // Arrange
  const { button } = actionsRow()

  // Act
  watchCopyState(document)
  watchCopyState(document)

  // Assert
  const icons = [...button.querySelectorAll('svg')].map((icon) =>
    icon.hasAttribute('data-copy-check')
      ? `check ${String(icon.getAttribute('aria-hidden'))}`
      : 'copy',
  )
  expect(icons).toEqual(['copy', 'check true'])
})

test('a stopped watch leaves the button as it is when the label changes', async () => {
  // Arrange
  const { button, label } = actionsRow()
  const stop = watchCopyState(document)

  // Act
  stop()
  label.textContent = 'Copied!'
  await observersHeard()

  // Assert
  expect(button.hasAttribute('data-copy-state')).toBe(false)
})

test('watches a doc-page actions block outside [data-entry-actions] and marks copied with a check icon', async () => {
  // Arrange
  document.body.innerHTML = `
    <aside data-blume-toc>
      <div data-blume-page-actions data-i18n-copied="Copied!" data-i18n-copy-failed="Copy failed">
        <button data-blume-copy-page type="button"><svg data-copy-icon></svg><span data-blume-copy-label>Copy as Markdown</span></button>
      </div>
    </aside>`
  const button = document.querySelector<HTMLElement>('[data-blume-copy-page]')
  const label = document.querySelector<HTMLElement>('[data-blume-copy-label]')
  // Both nodes exist in the fixture above
  if (button === null || label === null) {
    throw new Error('the doc actions block has no button or no label')
  }
  watchCopyState(document)

  // Act
  label.textContent = 'Copied!'
  await observersHeard()

  // Assert
  expect(button.getAttribute('data-copy-state')).toBe('copied')
  expect(button.querySelector('[data-copy-check]')).not.toBeNull()
})
