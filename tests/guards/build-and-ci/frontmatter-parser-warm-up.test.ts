import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

import { expect, test } from 'vitest'

import vitestConfig from '../../../vitest.config.ts'

import { frontmatterParserAddress } from './frontmatter-parser-warm-up.ts'

test('starts every test process with the warm-up of the frontmatter parser, before the coverage starts, so that a read of the catalog parses the pages without block counts', () => {
  // Arrange
  const warmUp = fileURLToPath(
    new URL('./frontmatter-parser-warm-up.ts', import.meta.url),
  )

  // Act
  const execArgv = vitestConfig.test?.execArgv

  // Assert
  expect(execArgv).toEqual(['--import', warmUp])
})

test("warms the copy of js-yaml that Blume's frontmatter reader parses every page with: its ES module build, which Blume's reader imports by name", () => {
  // Arrange
  const reader = readFileSync(
    fileURLToPath(import.meta.resolve('blume/core/frontmatter.ts')),
    'utf8',
  )

  // Act
  const address = frontmatterParserAddress()
  const build = readFileSync(fileURLToPath(address), 'utf8')

  // Assert
  // The reader parses with js-yaml's load and the schema of yaml.ts, which takes its tags from js-yaml too
  expect(reader).toContain('import { dump, load } from "js-yaml";')
  expect(address).toMatch(/\/node_modules\/js-yaml\/dist\/js-yaml\.mjs$/u)
  expect(build).toContain('timestampTag')
})
