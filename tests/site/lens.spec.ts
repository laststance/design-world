import { existsSync, readFileSync } from 'node:fs'

import { expect, test } from '@playwright/test'

import { compareAccessibilityTree } from '../../lib/accessibility-tree.ts'

import { recordedVariants, recordingAtOwnWindow } from './recorded-variants.ts'

// The trees are recorded with reduced motion (`pnpm specimens:record` opens each page that way, so that nothing is
// caught mid-animation), so the running specimen is read the same way: a thing that moves by itself (a typed line, a
// word that rotates) names a different phase at every moment, and with the setting on it holds one still
test.use({ reducedMotion: 'reduce' })

/** Every variant that has a file, as its tree was recorded. */
const RECORDINGS = recordedVariants().map(recordingAtOwnWindow)

/**
 * Reads a committed accessibility tree.
 *
 * @param path - The tree's path from the project root.
 * @returns Its text, or `null` when it is not committed.
 */
function committedTree(path: string): string | null {
  const file = new URL(`../../${path}`, import.meta.url)
  return existsSync(file) ? readFileSync(file, 'utf8') : null
}

test('there are accessibility trees to compare', () => {
  // Arrange
  const recordings = RECORDINGS

  // Act
  const count = recordings.length

  // Assert
  expect(count).toBeGreaterThan(0)
})

// One test per variant, named after its tree's file
for (const recording of RECORDINGS) {
  test(`the running specimen has exactly its committed accessibility tree ${recording.path}.aria.yml`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({
      width: recording.window.widthPx,
      height: recording.window.heightPx,
    })
    await page.goto(recording.address)
    await expect(page.locator('html')).toHaveAttribute(
      'data-specimen-ready',
      '',
    )

    // Act
    const comparison = compareAccessibilityTree(
      await page.locator('body').ariaSnapshot(),
      committedTree(`${recording.path}.aria.yml`),
    )

    // Assert
    expect(comparison).toEqual({ outcome: 'equal' })
  })
}

test('a control added to a specimen breaks the equality with its committed tree', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1024, height: 576 })
  await page.goto('/specimens/modal--confirm')
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')

  // Act
  await page.getByRole('alertdialog').evaluate((dialog) => {
    const extra = document.createElement('button')
    extra.type = 'button'
    extra.textContent = 'Archive'
    dialog.append(extra)
  })
  const comparison = compareAccessibilityTree(
    await page.locator('body').ariaSnapshot(),
    committedTree('variants/modal/modal--confirm.aria.yml'),
  )

  // Assert
  expect(comparison).toEqual({
    outcome: 'different',
    line: 6,
    committed: '',
    running: '  - button "Archive"',
  })
})
