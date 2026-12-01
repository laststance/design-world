import { expect, test } from 'vitest'

import {
  copyToClipboard,
  promptCopyLabel,
  promptCopyText,
} from './copy-text.ts'

test('copies the Prompt, a blank line, "Checks:" and one line per check, as plain text', () => {
  // Arrange
  const prompt = 'Open the details in a drawer from the right.'
  const checks = [
    'Escape closes the drawer.',
    'Focus returns to the control that opened the drawer.',
  ]

  // Act
  const text = promptCopyText(prompt, checks)

  // Assert
  expect(text).toBe(
    'Open the details in a drawer from the right.\n\nChecks:\n- Escape closes the drawer.\n- Focus returns to the control that opened the drawer.',
  )
})

test('copies a Prompt without checks alone, with no empty heading', () => {
  // Arrange
  const prompt = 'Open the details in a drawer from the right.'

  // Act
  const text = promptCopyText(prompt, [])

  // Assert
  expect(text).toBe('Open the details in a drawer from the right.')
})

test("labels the copy control with the stage's variant and the number of checks", () => {
  // Arrange
  const variantTitle = 'Overlay'

  // Act
  const labels = [
    promptCopyLabel(variantTitle, 4),
    promptCopyLabel(variantTitle, 1),
  ]

  // Assert
  expect(labels).toEqual([
    'Copy prompt for Overlay + 4 checks',
    'Copy prompt for Overlay + 1 check',
  ])
})

test('labels the copy control of an entry that shows no variant with its checks alone', () => {
  // Arrange
  const variantTitle = null

  // Act
  const label = promptCopyLabel(variantTitle, 3)

  // Assert
  expect(label).toBe('Copy prompt + 3 checks')
})

test('reports a copy as done when the clipboard takes the text', async () => {
  // Arrange
  const written: string[] = []
  const clipboard = {
    writeText: async (text: string): Promise<void> => {
      written.push(text)
    },
  }

  // Act
  const outcome = await copyToClipboard('Open the details.', clipboard)

  // Assert
  expect([outcome, written]).toEqual(['copied', ['Open the details.']])
})

test('reports a copy as refused when the browser denies the clipboard', async () => {
  // Arrange
  const clipboard = {
    writeText: async (): Promise<void> => {
      throw new DOMException('Write permission denied.', 'NotAllowedError')
    },
  }

  // Act
  const outcome = await copyToClipboard('Open the details.', clipboard)

  // Assert
  expect(outcome).toBe('refused')
})

test('reports a copy as refused on a page that has no clipboard at all', async () => {
  // Arrange
  const clipboard = undefined

  // Act
  const outcome = await copyToClipboard('Open the details.', clipboard)

  // Assert
  expect(outcome).toBe('refused')
})
