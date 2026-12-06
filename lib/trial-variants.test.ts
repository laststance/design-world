import { readFileSync } from 'node:fs'

import { expect, test } from 'vitest'

import {
  loadCatalog,
  specimenAddress,
  stillAddress,
  variantDataAddress,
} from './catalog.ts'
import type { Catalog } from './catalog.ts'

/** The catalog, read once for the whole file: a read of all the content takes seconds under coverage in CI. */
let catalogOfTheFile: Catalog | undefined

/**
 * Reads the catalog the first time a test of the file asks for it, and hands the same one to every test after.
 *
 * @returns The catalog.
 * @throws When the content has a problem, as {@link loadCatalog} does.
 *
 * @example
 * ```ts
 * catalogOnce().entries.length // => 461
 * ```
 */
function catalogOnce(): Catalog {
  catalogOfTheFile ??= loadCatalog()
  return catalogOfTheFile
}

/**
 * The variants that moved from one entry to another after they were published, each with its id before and after.
 * A variant's id holds its entry's id, so a move renames the id; the addresses of the old id were live, and
 * `vercel.json` sends each of them to the new id's (a reader's bookmark of the specimen page or of the variant's file
 * keeps working). Add a line here, and the redirects, for every move.
 */
const MOVED_VARIANTS: readonly {
  readonly from: string
  readonly to: string
}[] = [
  {
    from: 'live-activity--icon-ring',
    to: 'menu-bar-extra--icon-ring',
  },
  {
    from: 'live-activity--leading-chip',
    to: 'menu-bar-extra--leading-chip',
  },
  {
    from: 'live-activity--notch-island',
    to: 'menu-bar-extra--notch-island',
  },
  {
    from: 'live-activity--overflow-fold',
    to: 'menu-bar-extra--overflow-fold',
  },
  {
    from: 'live-activity--stop-pill',
    to: 'menu-bar-extra--stop-pill',
  },
]

/** A Kept because line that says where the idea runs: `In <a setting>: <what the idea does>`. */
const SAYS_ITS_SETTING = /^In [^:]+: \S/u

/**
 * Reads the redirects of the root `vercel.json` as pairs of a source and a destination.
 *
 * @returns Each redirect's source, destination and whether it is permanent.
 */
function rootRedirects(): readonly {
  readonly source: string
  readonly destination: string
  readonly permanent: boolean
}[] {
  const config: {
    redirects?: readonly {
      source: string
      destination: string
      permanent?: boolean
    }[]
  } = JSON.parse(
    readFileSync(new URL('../vercel.json', import.meta.url), 'utf8'),
  )
  return (config.redirects ?? []).map(
    ({ source, destination, permanent = true }) => ({
      source,
      destination,
      permanent,
    }),
  )
}

test('a variant tried in a product says where it runs in its Kept because line, in an entry that has a variant of another origin, so that a reader knows before a tab change that the subject changes with the idea', () => {
  // Arrange
  const catalog = catalogOnce()
  const entriesWithOtherOrigins = new Set(
    catalog.variants
      .filter((variant) =>
        catalog.variants.some(
          (other) =>
            other.entry === variant.entry && other.origin !== variant.origin,
        ),
      )
      .map((variant) => variant.entry),
  )

  // Act
  const withoutSetting = catalog.variants
    .filter(
      (variant) =>
        variant.origin === 'trial' &&
        entriesWithOtherOrigins.has(variant.entry),
    )
    .filter((variant) => !SAYS_ITS_SETTING.test(variant.keptBecause))
    .map((variant) => variant.id)

  // Assert
  expect(entriesWithOtherOrigins).toContain('hud-panel')
  expect(entriesWithOtherOrigins).toContain('menu-bar-extra')
  expect(withoutSetting).toEqual([])
})

test('a variant that moved to another entry is live under its new id only, and the old id is no variant', () => {
  // Arrange
  const catalog = catalogOnce()
  const ids = new Set(catalog.variants.map((variant) => variant.id))

  // Act
  const live = MOVED_VARIANTS.filter(({ from }) => ids.has(from))
  const missing = MOVED_VARIANTS.filter(({ to }) => !ids.has(to))

  // Assert
  expect(live).toEqual([])
  expect(missing).toEqual([])
})

test('every address a moved variant had is a permanent redirect to the new id’s address in vercel.json, so that an old link to its specimen page, its JSON file or its stills does not end on the 404 page', () => {
  // Arrange
  const redirects = rootRedirects()
  const addresses = (id: string): readonly string[] => [
    specimenAddress(id),
    variantDataAddress(id),
    stillAddress(id),
    stillAddress(id, 'narrow'),
  ]

  // Act
  const lacking = MOVED_VARIANTS.flatMap(({ from, to }) =>
    addresses(from).filter((address, index) => {
      const target = addresses(to)[index]
      return !redirects.some(
        (redirect) =>
          redirect.source === address &&
          redirect.destination === target &&
          redirect.permanent,
      )
    }),
  )

  // Assert
  expect(lacking).toEqual([])
})
