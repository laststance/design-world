// @vitest-environment happy-dom
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { expect, test } from 'vitest'

/**
 * Reads the menu bar extra's states page as a browser would, its style block left out.
 *
 * @returns The page's document.
 */
function statesPage(): Document {
  // A path and not a URL: happy-dom's own URL stands in for Node's here, and Node reads no file by it
  const markup = readFileSync(
    join(dirname(fileURLToPath(import.meta.url)), 'states.html'),
    'utf8',
  ).replace(/<style[\s\S]*?<\/style>/gu, '')
  return new DOMParser().parseFromString(markup, 'text/html')
}

test("each panel picture of the menu bar extra's states draws the bar's icon in the shape of the state its panel names, so the Error panel's icon is the ring with ! (#1088)", () => {
  // Arrange
  const page = statesPage()

  // Act
  const panels = [...page.querySelectorAll('section.cell')]
    .filter((cell) => cell.querySelector('.stg .pn .ps') !== null)
    .map((cell) => [
      cell.querySelector('h2')?.textContent.trim() ?? '',
      cell.querySelector('.stg .mb .xi .gl')?.className ?? 'no icon',
      cell.querySelector('.stg .pn .ps .gl')?.className ?? 'no icon',
    ])

  // Assert
  expect(panels).toEqual([
    ['Rest', 'gl t run', 'gl t run'],
    ['Open', 'gl t', 'gl t'],
    ['Empty panel', 'gl', 'gl'],
    ['Error panel', 'gl e', 'gl e'],
  ])
})
