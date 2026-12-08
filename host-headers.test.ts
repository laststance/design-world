import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

import { expect, test } from 'vitest'

import {
  hostRewriteFilesIn,
  vercelConfigHasImmutableAssetCacheRule,
  vercelConfigHasSpecimenFrameRule,
} from './lib/host-headers.ts'

/** One header rule of vercel.json: the addresses it covers and the headers it sends. */
interface HeaderRule {
  readonly source: string
  readonly headers: readonly { readonly key: string; readonly value: string }[]
}

/**
 * Reads the host's file, vercel.json at the project root (the file a Vercel project reads).
 *
 * @returns Its text.
 */
function hostConfig(): string {
  return readFileSync(new URL('./vercel.json', import.meta.url), 'utf8')
}

/**
 * Reads the header rules of the host's file.
 *
 * @returns The rules, or none when the file has no `headers`.
 */
function hostHeaderRules(): readonly HeaderRule[] {
  const config: { readonly headers?: readonly HeaderRule[] } =
    JSON.parse(hostConfig())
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

test('no other rule of the host file that may match a specimen page sends it another framing policy, as Vercel reads the file', () => {
  // Arrange
  const config = hostConfig()

  // Act
  const hasRule = vercelConfigHasSpecimenFrameRule(config)

  // Assert
  expect(hasRule).toBe(true)
})

test('serves content-hashed /_astro bundles with immutable one-year caching through the host file', () => {
  // Arrange
  const config = hostConfig()
  const rules = hostHeaderRules()

  // Act
  const astroRule = rules.find((rule) => rule.source === '/_astro/(.*)')
  const hasImmutableCache = vercelConfigHasImmutableAssetCacheRule(config)

  // Assert
  expect(astroRule?.headers).toEqual([
    { key: 'Cache-Control', value: 'public, max-age=31536000, immutable' },
  ])
  expect(hasImmutableCache).toBe(true)
})

test('the checkout root holds no file or folder through which a host could rewrite an address to a specimen page unseen: no Netlify configuration or functions, no Cloudflare Pages Functions, no Vercel configuration written as code, no Vercel middleware', () => {
  // Arrange
  const projectRoot = fileURLToPath(new URL('.', import.meta.url))

  // Act
  const files = hostRewriteFilesIn(projectRoot, 'checkout')

  // Assert
  expect(
    files,
    'these checks do not read them: remove them, or teach lib/host-headers.ts to read them',
  ).toEqual([])
})
