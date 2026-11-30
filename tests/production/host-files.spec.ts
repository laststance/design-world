import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

import { expect, test } from '@playwright/test'

/** The folder of the production build, which the suite serves. */
const PRODUCTION_OUTPUT = fileURLToPath(new URL('../../dist/', import.meta.url))

/** One header rule of a Vercel configuration: the addresses it covers and the headers it sends. */
interface HeaderRule {
  readonly source: string
  readonly headers: readonly { readonly key: string; readonly value: string }[]
}

/**
 * Reads the header rules of a Vercel configuration, each as one line of its addresses and its headers, so that two
 * files that write a rule's keys in another order still compare.
 *
 * @param path - The configuration's file.
 * @returns The rules, one line each.
 */
function headerRuleLines(path: string): string[] {
  const config: { readonly headers?: readonly HeaderRule[] } = JSON.parse(
    readFileSync(path, 'utf8'),
  )
  return (config.headers ?? []).map(
    ({ source, headers }) => `${source} ${JSON.stringify(headers)}`,
  )
}

test('the root vercel.json, which a Git-connected Vercel project reads instead of the build, carries every header rule the build writes for its host', () => {
  // Arrange
  const rootRules = headerRuleLines(
    fileURLToPath(new URL('../../vercel.json', import.meta.url)),
  )
  const builtRules = headerRuleLines(`${PRODUCTION_OUTPUT}vercel.json`)

  // Act
  const missing = builtRules.filter((rule) => !rootRules.includes(rule))

  // Assert
  expect(builtRules.length).toBeGreaterThan(0)
  expect(missing).toEqual([])
})

test("the build's own host files let only the site frame a specimen page: vercel.json for a deploy of the build's folder, _headers for Netlify and Cloudflare", () => {
  // Arrange
  const builtRules = headerRuleLines(`${PRODUCTION_OUTPUT}vercel.json`)

  // Act
  const headersFile = readFileSync(`${PRODUCTION_OUTPUT}_headers`, 'utf8')

  // Assert
  expect(builtRules).toContain(
    `/specimens/(.*) ${JSON.stringify([{ key: 'Content-Security-Policy', value: "frame-ancestors 'self'" }])}`,
  )
  expect(headersFile).toContain(
    "/specimens/*\n  Content-Security-Policy: frame-ancestors 'self'\n",
  )
})
