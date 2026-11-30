import {
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { expect, onTestFinished, test } from 'vitest'

import {
  addSpecimenFrameRule,
  headersFileWithSpecimenFrameRule,
  withSpecimenFrameRule,
} from './host-headers.ts'

test("adds the specimen pages' frame-ancestors to a Vercel configuration after the rules it has, once", () => {
  // Arrange
  const config =
    '{"redirects":[],"headers":[{"source":"/(.*).md","headers":[{"key":"Content-Type","value":"text/markdown; charset=utf-8"}]}]}'

  // Act
  const once = withSpecimenFrameRule(config)
  const twice = withSpecimenFrameRule(once)

  // Assert
  expect([JSON.parse(once), twice === once]).toEqual([
    {
      redirects: [],
      headers: [
        {
          source: '/(.*).md',
          headers: [
            { key: 'Content-Type', value: 'text/markdown; charset=utf-8' },
          ],
        },
        {
          source: '/specimens/(.*)',
          headers: [
            {
              key: 'Content-Security-Policy',
              value: "frame-ancestors 'self'",
            },
          ],
        },
      ],
    },
    true,
  ])
})

test("adds the specimen pages' frame-ancestors to the end of a _headers file, once", () => {
  // Arrange
  const headersFile = '/*.md\n  Content-Type: text/markdown; charset=utf-8\n'

  // Act
  const once = headersFileWithSpecimenFrameRule(headersFile)
  const twice = headersFileWithSpecimenFrameRule(once)

  // Assert
  expect([once, twice === once]).toEqual([
    "/*.md\n  Content-Type: text/markdown; charset=utf-8\n/specimens/*\n  Content-Security-Policy: frame-ancestors 'self'\n",
    true,
  ])
})

test("puts the specimen pages' frame-ancestors into the vercel.json and the _headers a build has, and writes no file it lacks", () => {
  // Arrange
  const withBoth = mkdtempSync(join(tmpdir(), 'design-world-host-'))
  const withNone = mkdtempSync(join(tmpdir(), 'design-world-host-'))
  onTestFinished(() => {
    rmSync(withBoth, { recursive: true, force: true })
    rmSync(withNone, { recursive: true, force: true })
  })
  writeFileSync(join(withBoth, 'vercel.json'), '{"headers":[]}')
  writeFileSync(join(withBoth, '_headers'), '/*\n  X-Powered-By: Blume\n')

  // Act
  addSpecimenFrameRule(withBoth)
  addSpecimenFrameRule(withNone)

  // Assert
  expect([
    JSON.parse(readFileSync(join(withBoth, 'vercel.json'), 'utf8')),
    readFileSync(join(withBoth, '_headers'), 'utf8'),
    existsSync(join(withNone, 'vercel.json')),
    existsSync(join(withNone, '_headers')),
  ]).toEqual([
    {
      headers: [
        {
          source: '/specimens/(.*)',
          headers: [
            {
              key: 'Content-Security-Policy',
              value: "frame-ancestors 'self'",
            },
          ],
        },
      ],
    },
    "/*\n  X-Powered-By: Blume\n/specimens/*\n  Content-Security-Policy: frame-ancestors 'self'\n",
    false,
    false,
  ])
})
