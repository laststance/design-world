import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

import { expect, test } from '@playwright/test'

import {
  headersFileHasSpecimenFrameRule,
  vercelConfigHasSpecimenFrameRule,
} from '../../lib/host-headers.ts'

/** The folder of the production build, which the suite serves. */
const PRODUCTION_OUTPUT = fileURLToPath(new URL('../../dist/', import.meta.url))

/** A Vercel configuration as JSON reads it: each key with its value. */
type VercelConfig = Readonly<Record<string, unknown>>

/**
 * Reads a Vercel configuration.
 *
 * @param path - The configuration's file.
 * @returns Its keys, each with its value.
 */
function vercelConfig(path: string): VercelConfig {
  const config: VercelConfig = JSON.parse(readFileSync(path, 'utf8'))
  return config
}

/**
 * Writes a value of a configuration as one line of JSON whose objects have their keys in order, so that two files
 * that write a rule's keys in another order still compare.
 *
 * @param value - The value: a rule, a list, or any other value of a key.
 * @returns The line.
 */
function comparable(value: unknown): string {
  return JSON.stringify(value, (_key, item: unknown) =>
    // An object's keys in order; a list keeps its own
    typeof item === 'object' && item !== null && !Array.isArray(item)
      ? Object.fromEntries(
          Object.entries(item).toSorted(([first], [second]) =>
            first < second ? -1 : 1,
          ),
        )
      : item,
  )
}

/**
 * Lists what the root configuration lacks of the build's: each key but `$schema` whose value the root does not hold,
 * and, for a list (the header rules, the redirects), each rule of it that the root's list lacks or holds otherwise. The
 * root may carry more beside it. A list is asked for rule by rule, so an empty one asks nothing of the root: a missing
 * list and an empty one give a host the same, nothing.
 *
 * @param root - The root's configuration.
 * @param built - The build's configuration.
 * @returns Each key or rule the root lacks, as its key and its JSON.
 */
function lackedByRoot(root: VercelConfig, built: VercelConfig): string[] {
  return Object.entries(built).flatMap(([key, value]) => {
    // The address of the schema only helps an editor
    if (key === '$schema') {
      return []
    }
    const rootValue = root[key]
    // A list is compared rule by rule
    if (Array.isArray(value)) {
      // A root without the list holds none of its rules
      const rootRules = Array.isArray(rootValue)
        ? rootValue.map(comparable)
        : []
      return value
        .map(comparable)
        .filter((rule) => !rootRules.includes(rule))
        .map((rule) => `${key}: ${rule}`)
    }
    // Any other value the root holds as the build writes it, or lacks
    return comparable(rootValue) === comparable(value)
      ? []
      : [`${key}: ${comparable(value)}`]
  })
}

test('the root vercel.json, which a Git-connected Vercel project reads instead of the build, holds every key and every rule the build writes for its host', () => {
  // Arrange
  const root = vercelConfig(
    fileURLToPath(new URL('../../vercel.json', import.meta.url)),
  )
  const built = vercelConfig(`${PRODUCTION_OUTPUT}vercel.json`)

  // Act
  const lacked = lackedByRoot(root, built)

  // Assert
  expect(comparable(built.headers)).toContain('/specimens/(.*)')
  expect(lacked).toEqual([])
})

test('the comparison of the two vercel.json files reports each key, redirect and header rule the root lacks or holds otherwise, and nothing the root holds beside them', () => {
  // Arrange
  const root: VercelConfig = {
    headers: [
      { source: '/a', headers: [{ key: 'X-One', value: '1' }] },
      { source: '/only-in-the-root', headers: [] },
    ],
    trailingSlash: true,
    cleanUrls: true,
  }
  const built: VercelConfig = {
    $schema: 'https://openapi.vercel.sh/vercel.json',
    // The same rule as the root's, its keys written in another order
    headers: [
      { headers: [{ value: '1', key: 'X-One' }], source: '/a' },
      { source: '/b', headers: [{ key: 'X-Two', value: '2' }] },
    ],
    redirects: [{ source: '/old', destination: '/new' }],
    trailingSlash: false,
    rewrites: [],
  }

  // Act
  const lacked = lackedByRoot(root, built)

  // Assert
  expect(lacked).toEqual([
    'headers: {"headers":[{"key":"X-Two","value":"2"}],"source":"/b"}',
    'redirects: {"destination":"/new","source":"/old"}',
    'trailingSlash: false',
  ])
})

test("the build's own host files let only the site frame a specimen page: vercel.json for a deploy of the build's folder, _headers for Netlify and Cloudflare", () => {
  // Arrange
  const builtVercelConfig = readFileSync(
    `${PRODUCTION_OUTPUT}vercel.json`,
    'utf8',
  )
  const builtHeadersFile = readFileSync(`${PRODUCTION_OUTPUT}_headers`, 'utf8')

  // Act
  const hasRule = [
    vercelConfigHasSpecimenFrameRule(builtVercelConfig),
    headersFileHasSpecimenFrameRule(builtHeadersFile),
  ]

  // Assert
  expect(hasRule).toEqual([true, true])
})
