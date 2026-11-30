import { readFileSync } from 'node:fs'

import { expect, test } from 'vitest'

/** One header rule of vercel.json: the addresses it covers and the headers it sends. */
interface HeaderRule {
  readonly source: string
  readonly headers: readonly { readonly key: string; readonly value: string }[]
}

/**
 * Reads the header rules of the host's file, vercel.json at the project root (the file a Vercel project reads).
 *
 * @returns The rules, or none when the file has no `headers`.
 */
function hostHeaderRules(): readonly HeaderRule[] {
  const config: { readonly headers?: readonly HeaderRule[] } = JSON.parse(
    readFileSync(new URL('./vercel.json', import.meta.url), 'utf8'),
  )
  return config.headers ?? []
}

test('lets only the site itself frame a specimen page, through the host file of response headers', () => {
  // Arrange
  const rules = hostHeaderRules()

  // Act
  const specimenRule = rules.find((rule) => rule.source === '/specimens/(.*)')

  // Assert
  expect(specimenRule?.headers).toEqual([
    { key: 'Content-Security-Policy', value: "frame-ancestors 'self'" },
  ])
})
