import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

import { expect, test } from '@playwright/test'
import { z } from 'zod'

import {
  headersFileHasImmutableAssetCacheRule,
  headersFileHasSpecimenFrameRule,
  hostRewriteFilesIn,
  nonRedirectRulesOf,
  vercelConfigHasImmutableAssetCacheRule,
  vercelConfigHasSpecimenFrameRule,
  vercelSourcesMayMatchOneAddress,
} from '../../lib/host-headers.ts'

/** The folder of the production build, which the suite serves. */
const PRODUCTION_OUTPUT = fileURLToPath(new URL('../../dist/', import.meta.url))

/** The folder of the hosted build (with a base address, as Vercel builds it). */
const HOSTED_OUTPUT = fileURLToPath(
  new URL('../../.hosted-build/dist/', import.meta.url),
)

/** A Vercel configuration as JSON reads it: each key with its value. */
type VercelConfig = Readonly<Record<string, unknown>>

/** A rule of a list of vercel.json as far as its order goes: its source, and the names of the headers it sets. */
const ROUTING_RULE = z.looseObject({
  source: z.string(),
  headers: z.array(z.looseObject({ key: z.string() })).default([]),
})

/** Where the root holds one of the build's rules from another rule that changes what it does. */
type ChangingPlace = 'after' | 'before'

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
 * Tells whether the order of two rules of one list can change what a host does with them. Vercel processes a list's
 * rules in their order ("Vercel processes routes in the order you define them in the array"), so two redirects, or two
 * rewrites, whose sources may match one address meet: the first that matches wins. Every `headers` rule that matches
 * applies, and Vercel's documentation does not say which value a page gets when two of them set one header (the first,
 * the last, or both), so two header rules meet where their sources may match one address and they set a header of one
 * name. A rule without a source (a route's is a regular expression) meets every other: the reading that fails closed.
 *
 * @param key - The list's key.
 * @param first - One rule of the list.
 * @param second - Another rule of the list.
 * @returns Whether their order can change what a host does.
 */
function meet(key: string, first: unknown, second: unknown): boolean {
  const one = ROUTING_RULE.safeParse(first)
  const other = ROUTING_RULE.safeParse(second)
  // A rule without a source path-to-regexp reads is taken to meet every other
  if (!one.success || !other.success) {
    return true
  }
  const names = new Set(
    one.data.headers.map(({ key: name }) => name.toLowerCase()),
  )
  return (
    vercelSourcesMayMatchOneAddress(one.data.source, other.data.source) &&
    // Header rules meet only where they set one header; the rules of another list wherever their addresses do
    (key !== 'headers' ||
      other.data.headers.some(({ key: name }) => names.has(name.toLowerCase())))
  )
}

/**
 * Says where the root holds one of the build's rules from another rule they meet ({@link meet}), when that order
 * changes what the build's rule does: "after" another of the build's rules that the build puts after it, or "after" a
 * rule of the root alone (which, for a redirect, wins first); "before" a rule of the root alone in `headers`, whose
 * value may be the one a page gets.
 *
 * @param key - The list's key.
 * @param isAfter - Whether the root holds the build's rule after the other.
 * @param builtIndex - The place of the build's rule in the build's list.
 * @param otherBuiltIndex - The place of the other rule in the build's list, or -1 for a rule of the root alone.
 * @returns The place, or nothing when that order changes nothing.
 */
function changingPlace(
  key: string,
  isAfter: boolean,
  builtIndex: number,
  otherBuiltIndex: number,
): ChangingPlace | null {
  // Two of the build's rules change what one does only where the root holds them the other way round
  if (otherBuiltIndex !== -1) {
    return isAfter && otherBuiltIndex > builtIndex ? 'after' : null
  }
  // A rule of the root alone before it can take its place, and after it in headers its value may be the one sent
  if (isAfter) {
    return 'after'
  }
  return key === 'headers' ? 'before' : null
}

/**
 * Lists each of the build's rules that the root's list holds where another rule changes what it does
 * ({@link changingPlace}), as its key, its JSON, where it stands and the JSON of that other rule.
 *
 * @param key - The list's key.
 * @param rootRules - The root's list.
 * @param builtRules - The build's list.
 * @returns Each rule the root holds otherwise for its order.
 */
function changedByOrder(
  key: string,
  rootRules: readonly unknown[],
  builtRules: readonly unknown[],
): string[] {
  const rootOrder = rootRules.map(comparable)
  const builtOrder = builtRules.map(comparable)
  return rootOrder.flatMap((rule, index) =>
    rootOrder.flatMap((other, otherIndex) => {
      const builtIndex = builtOrder.indexOf(rule)
      // Only one of the build's rules can be changed, and only by another rule it meets
      if (
        builtIndex === -1 ||
        otherIndex === index ||
        !meet(key, rootRules[index], rootRules[otherIndex])
      ) {
        return []
      }
      const place = changingPlace(
        key,
        otherIndex < index,
        builtIndex,
        builtOrder.indexOf(other),
      )
      // An order that changes nothing is no finding
      return place === null ? [] : [`${key}: ${rule} ${place} ${other}`]
    }),
  )
}

/**
 * Lists what the root configuration lacks of the build's: each key but `$schema` whose value the root does not hold,
 * and, for a list (the header rules, the redirects), each rule of it that the root's list lacks or holds otherwise,
 * also where another rule changes what it does for their order ({@link changedByOrder}). The root may carry more
 * beside it. A list is asked for rule by rule, so an empty one asks nothing of the root: a missing list and an empty
 * one give a host the same, nothing.
 *
 * @param root - The root's configuration.
 * @param built - The build's configuration.
 * @returns Each key or rule the root lacks, as its key and its JSON, and each rule it holds where another changes it.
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
      const rootRules = Array.isArray(rootValue) ? rootValue : []
      const rootOrder = rootRules.map(comparable)
      return [
        ...value
          .map(comparable)
          .filter((rule) => !rootOrder.includes(rule))
          .map((rule) => `${key}: ${rule}`),
        ...changedByOrder(key, rootRules, value),
      ]
    }
    // Any other value the root holds as the build writes it, or lacks
    return comparable(rootValue) === comparable(value)
      ? []
      : [`${key}: ${comparable(value)}`]
  })
}

test('the root vercel.json, which a Git-connected Vercel project reads instead of the build, holds every key and every rule the hosted build writes for its host, including the catalog CORS rules and homepage Link header', () => {
  // Arrange
  const root = vercelConfig(
    fileURLToPath(new URL('../../vercel.json', import.meta.url)),
  )
  const built = vercelConfig(`${HOSTED_OUTPUT}vercel.json`)

  // Act
  const lacked = lackedByRoot(root, built)

  // Assert
  const builtHeaders = comparable(built.headers)
  expect(builtHeaders).toContain('/specimens/(.*)')
  expect(builtHeaders).toContain('/.well-known/ai-catalog.json')
  expect(builtHeaders).toContain('rel=\\"ai-catalog\\"')
  expect(lacked).toEqual([])
})

test('the comparison of the two vercel.json files reports each key, redirect and header rule the root lacks or holds otherwise, a redirect it holds after one that takes its place, and nothing the root holds beside them', () => {
  // Arrange
  const root: VercelConfig = {
    headers: [
      { source: '/a', headers: [{ key: 'X-One', value: '1' }] },
      { source: '/only-in-the-root', headers: [] },
    ],
    redirects: [
      // The catch-all moved ahead of a redirect it now takes the place of, and a redirect of the root alone after it
      { source: '/(.*)', destination: '/' },
      { source: '/blog/:slug', destination: '/news/:slug' },
      { source: '/blog/:slug/:part', destination: '/news/:slug' },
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
    redirects: [
      { source: '/old', destination: '/new' },
      { source: '/blog/:slug', destination: '/news/:slug' },
      { source: '/(.*)', destination: '/' },
    ],
    trailingSlash: false,
    rewrites: [],
  }

  // Act
  const lacked = lackedByRoot(root, built)

  // Assert
  expect(lacked).toEqual([
    'headers: {"headers":[{"key":"X-Two","value":"2"}],"source":"/b"}',
    'redirects: {"destination":"/new","source":"/old"}',
    'redirects: {"destination":"/news/:slug","source":"/blog/:slug"} after {"destination":"/","source":"/(.*)"}',
    'trailingSlash: false',
  ])
})

test('the comparison of the two vercel.json files reports two header rules of the build that set one header for the same addresses, held the other way round, and no two that cannot meet', () => {
  // Arrange
  const cacheAll = {
    source: '/(.*)',
    headers: [{ key: 'Cache-Control', value: 'max-age=60' }],
  }
  const cacheAssets = {
    source: '/assets/(.*)',
    headers: [{ key: 'Cache-Control', value: 'immutable' }],
  }
  const specimenPolicy = {
    source: '/specimens/(.*)',
    headers: [
      { key: 'Content-Security-Policy', value: "frame-ancestors 'self'" },
    ],
  }
  const svgPolicy = {
    source: '/blume-assets/(.*).svg',
    headers: [{ key: 'Content-Security-Policy', value: 'sandbox' }],
  }
  // The specimen pages' rule first, as the root writes it, and last, as the build writes it: their addresses never meet
  const root: VercelConfig = {
    headers: [specimenPolicy, cacheAssets, cacheAll, svgPolicy],
  }
  const built: VercelConfig = {
    headers: [cacheAll, cacheAssets, svgPolicy, specimenPolicy],
  }

  // Act
  const lacked = lackedByRoot(root, built)

  // Assert
  expect(lacked).toEqual([
    'headers: {"headers":[{"key":"Cache-Control","value":"max-age=60"}],"source":"/(.*)"} after {"headers":[{"key":"Cache-Control","value":"immutable"}],"source":"/assets/(.*)"}',
  ])
})

test('the comparison of the two vercel.json files reports a header rule of the build that a rule of the root alone meets, before it or after it, and none that sets another header', () => {
  // Arrange
  const poweredBy = {
    source: '/:path(.*)?',
    headers: [{ key: 'X-Powered-By', value: 'Blume' }],
  }
  const root: VercelConfig = {
    headers: [
      { source: '/(.*)', headers: [{ key: 'x-powered-by', value: 'Other' }] },
      poweredBy,
      { source: '/(.*)', headers: [{ key: 'X-Root', value: 'yes' }] },
      { source: '/(.*)', headers: [{ key: 'X-Powered-By', value: 'Last' }] },
    ],
  }
  const built: VercelConfig = { headers: [poweredBy] }

  // Act
  const lacked = lackedByRoot(root, built)

  // Assert
  expect(lacked).toEqual([
    'headers: {"headers":[{"key":"X-Powered-By","value":"Blume"}],"source":"/:path(.*)?"} after {"headers":[{"key":"x-powered-by","value":"Other"}],"source":"/(.*)"}',
    'headers: {"headers":[{"key":"X-Powered-By","value":"Blume"}],"source":"/:path(.*)?"} before {"headers":[{"key":"X-Powered-By","value":"Last"}],"source":"/(.*)"}',
  ])
})

/**
 * Checks a built folder's host files (`vercel.json`, `_headers`, `_redirects`, and forbidden rewrite files).
 *
 * @param output - The built folder's path with a trailing slash.
 * @returns The specimen-frame and immutable-cache flags beside any forbidden redirect or rewrite entries.
 */
function hostFileChecks(output: string): readonly unknown[] {
  const builtVercelConfig = readFileSync(`${output}vercel.json`, 'utf8')
  const builtHeadersFile = readFileSync(`${output}_headers`, 'utf8')
  // A build without a _redirects gives its hosts no rule, as an empty one does
  const builtRedirectsFile = existsSync(`${output}_redirects`)
    ? readFileSync(`${output}_redirects`, 'utf8')
    : ''
  return [
    vercelConfigHasSpecimenFrameRule(builtVercelConfig),
    headersFileHasSpecimenFrameRule(builtHeadersFile),
    vercelConfigHasImmutableAssetCacheRule(builtVercelConfig),
    headersFileHasImmutableAssetCacheRule(builtHeadersFile),
    nonRedirectRulesOf(builtRedirectsFile),
    hostRewriteFilesIn(output, 'output'),
  ]
}

test("both the addressless and hosted builds' own host files let only the site frame a specimen page: vercel.json for a deploy of the build's folder, _headers for Netlify and Cloudflare, a _redirects with nothing but redirects, and in their output nothing the root guard refuses at the checkout's root, no _worker.js or _routes.json", () => {
  // Arrange
  const outputs = [PRODUCTION_OUTPUT, HOSTED_OUTPUT]

  // Act
  const results = outputs.map((output) => hostFileChecks(output))

  // Assert
  expect(results).toEqual([
    [true, true, true, true, [], []],
    [true, true, true, true, [], []],
  ])
})
