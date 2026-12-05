// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import {
  copyWithMinimumTime,
  createClipboardWriter,
  selectText,
} from './clipboard.ts'

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  vi.useRealTimers()
  document.body.replaceChildren()
})

test('the writer hands the text to the browser clipboard when nothing blocks it', async () => {
  // Arrange
  const writeText = vi.fn(async () => Promise.resolve())
  const write = createClipboardWriter({
    isBlocked: false,
    clipboard: { writeText },
  })

  // Act
  await write('garden-cli grow')

  // Assert
  expect(writeText).toHaveBeenCalledWith('garden-cli grow')
})

test('a pretended block refuses with NotAllowedError and never touches the clipboard', async () => {
  // Arrange
  const writeText = vi.fn(async () => Promise.resolve())
  const write = createClipboardWriter({
    isBlocked: true,
    clipboard: { writeText },
  })

  // Act
  const refusal = write('garden-cli grow')

  // Assert
  await expect(refusal).rejects.toMatchObject({ name: 'NotAllowedError' })
  expect(writeText).not.toHaveBeenCalled()
})

test('a page with no clipboard refuses with NotSupportedError', async () => {
  // Arrange
  const write = createClipboardWriter({
    isBlocked: false,
    clipboard: undefined,
  })

  // Act
  const refusal = write('garden-cli grow')

  // Assert
  await expect(refusal).rejects.toMatchObject({ name: 'NotSupportedError' })
})

test('the copy answers true only after the minimum time, even when the clipboard answers at once', async () => {
  // Arrange
  const write = vi.fn(async () => Promise.resolve())
  let answer: boolean | undefined
  const copy = copyWithMinimumTime(write, 'text', 400).then((didCopy) => {
    answer = didCopy
  })

  // Act
  await vi.advanceTimersByTimeAsync(399)
  const beforeMinimum = answer
  await vi.advanceTimersByTimeAsync(1)
  await copy

  // Assert
  expect(beforeMinimum).toBeUndefined()
  expect(answer).toBe(true)
})

test('the copy answers false when the clipboard rejects, and never rejects itself', async () => {
  // Arrange
  const write = vi.fn(async () =>
    Promise.reject(new DOMException('blocked', 'NotAllowedError')),
  )
  const copy = copyWithMinimumTime(write, 'text', 400)

  // Act
  await vi.advanceTimersByTimeAsync(400)
  const didCopy = await copy

  // Assert
  expect(didCopy).toBe(false)
})

test('the copy answers false when the writer throws before it returns a promise', async () => {
  // Arrange
  const write = vi.fn(() => {
    throw new Error('no clipboard')
  })
  const copy = copyWithMinimumTime(write, 'text', 400)

  // Act
  await vi.advanceTimersByTimeAsync(400)
  const didCopy = await copy

  // Assert
  expect(didCopy).toBe(false)
})

test('selecting a code element selects every character of its text', () => {
  // Arrange
  const code = document.body.appendChild(document.createElement('code'))
  code.textContent = 'garden-cli grow --plot north-bed'

  // Act
  selectText(code)

  // Assert
  expect(window.getSelection()?.toString()).toBe(
    'garden-cli grow --plot north-bed',
  )
})

test('selecting a field selects the whole value it holds', () => {
  // Arrange
  const field = document.body.appendChild(document.createElement('input'))
  field.value = 'https://garden.example/join/k7d2-91fa'

  // Act
  selectText(field)

  // Assert
  expect(field.selectionStart).toBe(0)
  expect(field.selectionEnd).toBe(37)
})
