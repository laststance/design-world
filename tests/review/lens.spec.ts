import { existsSync, readFileSync } from 'node:fs'

import { expect, test } from '@playwright/test'

import { compareAccessibilityTree } from '../../lib/accessibility-tree.ts'

/** Every specimen of the review build, with its committed accessibility tree. */
const SPECIMENS = [
  { id: 'drawer--overlay', tree: 'variants/drawer/drawer--overlay.aria.yml' },
  { id: 'drawer--push', tree: 'variants/drawer/drawer--push.aria.yml' },
  { id: 'drawer--inline', tree: 'variants/drawer/drawer--inline.aria.yml' },
  { id: 'modal--confirm', tree: 'variants/modal/modal--confirm.aria.yml' },
]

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

for (const specimen of SPECIMENS) {
  test(`the running ${specimen.id} has exactly its committed accessibility tree`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1024, height: 576 })
    await page.goto(`/specimens/${specimen.id}`)
    await expect(page.locator('html')).toHaveAttribute(
      'data-specimen-ready',
      '',
    )

    // Act
    const comparison = compareAccessibilityTree(
      await page.locator('body').ariaSnapshot(),
      committedTree(specimen.tree),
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
