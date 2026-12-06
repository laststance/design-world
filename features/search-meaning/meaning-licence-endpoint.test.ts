import { expect, test } from 'vitest'

import { GET } from './meaning-licence-endpoint.ts'

test('serves the notices of the model as UTF-8 text, with the two MIT licences and the corpus its card names, so that the licence page has a file to link', async () => {
  // Arrange
  const response = GET()

  // Act
  const text = await response.text()

  // Assert
  expect(response.headers.get('Content-Type')).toBe('text/plain; charset=utf-8')
  expect(text).toContain('Copyright (c) 2024 Thomas van Dongen')
  expect(text).toContain('Copyright (c) 2022 staoxiao')
  expect(text).toContain('allenai/c4')
  expect(text).toContain('ODC-BY 1.0')
})
