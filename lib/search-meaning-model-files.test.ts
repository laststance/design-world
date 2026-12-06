import { expect, test } from 'vitest'

import { MODEL } from './search-meaning-model-files.ts'

test('fetches the model from one fixed revision of its repository and never from main, so that a model uploaded again changes nothing', () => {
  // Arrange
  const address = MODEL.address

  // Act
  const revision = address.split('/resolve/')[1]

  // Assert
  expect(address.startsWith('https://huggingface.co/minishlab/')).toBe(true)
  expect(revision).toBe('73908c3438cf03b6a01bcb9611d62b23d0726f08')
  expect(address).not.toContain('/main')
})

test('pins each file of the model by a SHA-256 of 64 hexadecimal digits', () => {
  // Arrange
  const files = Object.entries(MODEL.files)

  // Act
  const hashes = files.map(([name, hash]) => [
    name,
    /^[0-9a-f]{64}$/u.test(hash),
  ])

  // Assert
  expect(hashes).toEqual([
    ['model.safetensors', true],
    ['tokenizer.json', true],
  ])
})
