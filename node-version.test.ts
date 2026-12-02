import { readFileSync } from 'node:fs'

import { expect, test } from 'vitest'

test('the host builds the site with the Node.js release CI tests it on: package.json asks for the major that .node-version names, and no later one', () => {
  // Arrange
  const nodeVersionPath = '.node-version'
  const packagePath = 'package.json'

  // Act
  const pinnedMajor = readFileSync(nodeVersionPath, 'utf8').trim()
  const packageFile: unknown = JSON.parse(readFileSync(packagePath, 'utf8'))

  // Assert
  // Vercel reads `engines` before its own setting: `>=24` gave a build the newest release it had, 26.x, which no
  // check had run on
  expect(pinnedMajor).toBe('24')
  expect(packageFile).toMatchObject({ engines: { node: '24.x' } })
})
