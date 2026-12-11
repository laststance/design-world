import { readFileSync } from 'node:fs'

import { expect, test } from 'vitest'

test('the README opens with the purpose, the name of a design or a UI part one has seen and cannot name, asks the question every judgement asks, shuts out no reader, and links to the site at its address', () => {
  // Arrange
  const readme = readFileSync(new URL('./README.md', import.meta.url), 'utf8')

  // Act
  const opening = readme.slice(0, readme.indexOf('\n## '))
  const firstLine = opening.split('\n')[2]
  const openingOnOneLine = opening.replace(/\s+/gu, ' ')

  // Assert
  expect(firstLine).toMatch(
    /^\*\*Design World is where you find the name of a design or a UI part that you have seen and cannot name\.\*\*/u,
  )
  expect(openingOnOneLine).toContain(
    'ask: **what does this do for a person who is looking for a name?**',
  )
  expect(openingOnOneLine).not.toContain(
    'for developers who build UI with a coding agent',
  )
  expect(opening).toContain(
    '[design-world-two.vercel.app](https://design-world-two.vercel.app)',
  )
})
