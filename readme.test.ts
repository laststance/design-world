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

test('the README sends no review to the deployed site: every review reads a local build, Page QA opens a local build, and pnpm live alone asks the host, six requests that review no page (the owner, 2026-12-15)', () => {
  // Arrange
  const readme = readFileSync(
    new URL('./README.md', import.meta.url),
    'utf8',
  ).replace(/\s+/gu, ' ')

  // Act
  const leftSaid = [
    'pnpm qa:production',
    'pnpm qa:record',
    'qa: visual pending',
    "Production is this project's staging",
  ].filter((words) => readme.includes(words))

  // Assert
  expect(leftSaid).toEqual([])
  expect(readme).toContain(
    'Every review reads a local build of the commit, never the deployed site: each request to it is billed (over 40 dollars by 2026-12-15), and nothing judges the deployed pages after a merge.',
  )
  expect(readme).toContain(
    'pnpm qa:pages # after pnpm build:e2e: Page QA, every page of a local build in three engines in four windows, 768 px both ways (weekly in CI); it asks the deployed site for nothing',
  )
  expect(readme).toContain(
    'These six requests are all that any workflow, script or step asks the deployed site, and they review no page',
  )
})
