// @vitest-environment happy-dom
import { expect, onTestFinished, test, vi } from 'vitest'

import { copyStateOf, showCopyByHand, watchCopyState } from './copy-state.ts'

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

/**
 * Writes the actions of an entry page into the body with the address of its Markdown copy, as Blume stamps it, and
 * answers that address with the given response.
 *
 * @param response - What the page's server answers for the Markdown.
 * @returns The label of "Copy page".
 */
function actionsWithMarkdown(response: Response): HTMLElement {
  document.body.innerHTML = `
    <div class="entry-actions" data-entry-actions>
      <div data-blume-page-actions data-i18n-copied="Copied!" data-i18n-copy-failed="Copy failed" data-md="/atlas/components/drawer.md">
        <button data-blume-copy-page type="button"><svg data-copy-icon></svg><span data-blume-copy-label>Copy page</span></button>
      </div>
      <a class="entry-report" href="#">Report a problem</a>
    </div>`
  const loads = vi.spyOn(globalThis, 'fetch').mockResolvedValue(response)
  onTestFinished(() => {
    loads.mockRestore()
    document.getElementById('copy-by-hand')?.remove()
  })
  const label = document.querySelector<HTMLElement>('[data-blume-copy-label]')
  // The actions above always have the label
  if (label === null) {
    throw new Error('the actions have no label')
  }
  return label
}

// protects=a reader whose clipboard refused the page still gets its text (#485, design review D22 rule 1: on a copy
// failure the text appears on the spot, selected, with a line asking the reader to copy it by hand); fails_when=a copy
// that failed shows only "Copy failed", or the text is not selected whole in a focused field; no_claim=Blume's own
// flash of the label, which tests/site/search-dialog.spec.ts reads in three browsers
test("after a copy that failed the reader gets the page's Markdown selected whole in a focused field, under a line that asks to copy it by hand", async () => {
  // Arrange
  const label = actionsWithMarkdown(
    new Response('# Drawer\n\nA panel that slides in from an edge.', {
      status: 200,
    }),
  )
  watchCopyState(document)

  // Act
  label.textContent = 'Copy failed'
  await vi.waitFor(() => {
    expect(document.getElementById('copy-by-hand')).not.toBeNull()
  })

  // Assert
  const dialog = document.getElementById('copy-by-hand')
  const field = dialog?.querySelector('textarea')
  expect(dialog?.hasAttribute('open')).toBe(true)
  expect(dialog?.querySelector('h2')?.textContent).toBe('Copy the page by hand')
  expect(dialog?.querySelector('p')?.textContent).toBe(
    'The page could not be copied for you. Its Markdown is selected below: copy it by hand.',
  )
  expect(field?.value).toBe('# Drawer\n\nA panel that slides in from an edge.')
  expect(field?.readOnly).toBe(true)
  expect(document.activeElement).toBe(field)
  expect([field?.selectionStart, field?.selectionEnd]).toEqual([0, 46])
  expect(label.textContent).toBe('Copy failed')
})

// protects=a reader whose Markdown did not load either is told so and can still reach it (#485); fails_when=the dialog
// offers an empty field, or no link to the Markdown's own address; no_claim=the address Blume stamps, which the build holds
test('after a copy that failed because the Markdown did not load, the dialog says so and links the Markdown at its own address', async () => {
  // Arrange
  const label = actionsWithMarkdown(new Response('', { status: 500 }))
  watchCopyState(document)

  // Act
  label.textContent = 'Copy failed'
  await vi.waitFor(() => {
    expect(document.getElementById('copy-by-hand')).not.toBeNull()
  })

  // Assert
  const dialog = document.getElementById('copy-by-hand')
  expect(dialog?.querySelector('p')?.textContent).toBe(
    'The page could not be copied for you, and its Markdown did not load. Open it at its own address and copy it from there.',
  )
  expect(dialog?.querySelector('textarea')).toBeNull()
  expect(dialog?.querySelector('a.pill')?.getAttribute('href')).toBe(
    '/atlas/components/drawer.md',
  )
  expect(dialog?.querySelector('a.pill')?.textContent).toBe(
    "Open the page's Markdown",
  )
})

// protects=one dialog at a time: a second failure gives the reader the text again, never a second dialog behind the
// first; fails_when=each failure adds a dialog to the page; no_claim=what the dialog says, which the tests above read
test('a second copy that failed replaces the dialog of the first, so that the page holds one', () => {
  // Arrange
  const { button } = actionsRow()
  onTestFinished(() => {
    document.getElementById('copy-by-hand')?.remove()
  })
  showCopyByHand(
    document,
    { address: '/atlas/components/drawer.md', markdown: '# Drawer' },
    button,
  )

  // Act
  showCopyByHand(
    document,
    { address: '/atlas/components/drawer.md', markdown: '# Drawer, again' },
    button,
  )

  // Assert
  expect(
    [...document.querySelectorAll('dialog')].map(
      (dialog) => dialog.querySelector('textarea')?.value,
    ),
  ).toEqual(['# Drawer, again'])
})

// protects=the reader goes back to where they asked for the copy, in every browser (#485): Safari gives a pressed button
// no focus, so the browser's own return after a dialog goes nowhere; fails_when=closing the dialog leaves the focus
// anywhere but "Copy page"; no_claim=Escape, which closes a dialog in the browser as "Close" does
test('closing the dialog of a copy that failed gives the focus back to "Copy page"', () => {
  // Arrange
  const { button } = actionsRow()
  onTestFinished(() => {
    document.getElementById('copy-by-hand')?.remove()
  })
  const dialog = showCopyByHand(
    document,
    { address: '/atlas/components/drawer.md', markdown: '# Drawer' },
    button,
  )

  // Act
  dialog.close()

  // Assert
  expect(document.activeElement).toBe(button)
})
