import { readFileSync } from 'node:fs'

import { expect, test } from 'vitest'

test('the README opens by saying who the site is for, developers who build UI with a coding agent, and links to the site at its address', () => {
  // Arrange
  const readme = readFileSync(new URL('./README.md', import.meta.url), 'utf8')

  // Act
  const opening = readme.slice(0, readme.indexOf('\n## '))

  // Assert
  expect(opening).toContain(
    'Design World is a reference site about interface design for developers who build UI with a coding agent.',
  )
  expect(opening).toContain(
    '[design-world-two.vercel.app](https://design-world-two.vercel.app)',
  )
})
