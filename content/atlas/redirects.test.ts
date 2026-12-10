import { readFileSync } from 'node:fs'

import { expect, test } from 'vitest'
import { z } from 'zod'

import {
  entryAddress,
  loadCatalog,
  markdownCopyAddress,
  shownEntries,
  shownVariants,
  specimenAddress,
  stillAddress,
  variantDataAddress,
} from '../../lib/catalog.ts'
import type { Catalog } from '../../lib/catalog.ts'
import { vercelSourcesMayMatchOneAddress } from '../../lib/host-headers.ts'

/** A redirect of vercel.json, as far as these tests read it. */
const REDIRECT = z.object({
  source: z.string(),
  destination: z.string(),
  permanent: z.boolean(),
})

/** The redirects of the vercel.json that Vercel reads from the root of the repository, in the order it reads them. */
const REDIRECTS = z
  .object({ redirects: z.array(REDIRECT) })
  .parse(
    JSON.parse(
      readFileSync(new URL('../../vercel.json', import.meta.url), 'utf8'),
    ),
  ).redirects

/** The catalog, read once for the whole file: a read of all the content takes seconds under coverage in CI. */
let catalogOfTheFile: Catalog | undefined

/**
 * Reads the catalog the first time a test of the file asks for it, and hands the same one to every test after.
 *
 * @returns The catalog.
 */
function catalogOnce(): Catalog {
  catalogOfTheFile ??= loadCatalog()
  return catalogOfTheFile
}

/**
 * Finds the redirect Vercel follows for an address: the first in the file's order whose source matches it, read as
 * Vercel reads a source (path-to-regexp, {@link vercelSourcesMayMatchOneAddress}).
 *
 * @param address - A root-relative address.
 * @returns Where the address leads and whether for good, or nothing when no redirect matches it.
 */
function redirectOf(
  address: string,
): { destination: string; permanent: boolean } | undefined {
  const redirect = REDIRECTS.find(({ source }) =>
    vercelSourcesMayMatchOneAddress(source, address),
  )
  return redirect === undefined
    ? undefined
    : { destination: redirect.destination, permanent: redirect.permanent }
}

/**
 * Lists every address the site builds for its entries and their variants: each entry's page and its Markdown copy, and
 * each variant's specimen page, JSON file and two stills.
 *
 * @param catalog - The catalog.
 * @returns The addresses.
 */
function builtAddresses(catalog: Catalog): Set<string> {
  return new Set([
    ...shownEntries(catalog).flatMap((entry) => [
      entry.address,
      markdownCopyAddress(entry.address),
    ]),
    ...shownVariants(catalog).flatMap(({ variant }) => [
      specimenAddress(variant.id),
      variantDataAddress(variant.id),
      stillAddress(variant.id),
      stillAddress(variant.id, 'narrow'),
    ]),
  ])
}

test('every old address of Input placeholder, which became one entry with Placeholder (#557), leads for good to the same thing on Placeholder: the page, its Markdown copy, and the specimen page, JSON file and stills of its variant', () => {
  // Arrange
  const oldPage = entryAddress('ux', 'placeholder-text')
  const oldVariant = 'placeholder-text--states'
  const oldAddresses = [
    oldPage,
    markdownCopyAddress(oldPage),
    specimenAddress(oldVariant),
    variantDataAddress(oldVariant),
    stillAddress(oldVariant),
    stillAddress(oldVariant, 'narrow'),
  ]

  // Act
  const redirects = oldAddresses.map((address) => [
    address,
    redirectOf(address),
  ])

  // Assert
  expect(redirects).toEqual([
    [
      '/atlas/ux/placeholder-text',
      { destination: '/atlas/components/placeholder', permanent: true },
    ],
    [
      '/atlas/ux/placeholder-text.md',
      { destination: '/atlas/components/placeholder.md', permanent: true },
    ],
    [
      '/specimens/placeholder-text--states',
      {
        destination: '/specimens/placeholder--kept-and-broken',
        permanent: true,
      },
    ],
    [
      '/variants/placeholder-text--states.json',
      {
        destination: '/variants/placeholder--kept-and-broken.json',
        permanent: true,
      },
    ],
    [
      '/stills/placeholder-text--states.png',
      {
        destination: '/stills/placeholder--kept-and-broken.png',
        permanent: true,
      },
    ],
    [
      '/stills/placeholder-text--states.narrow.png',
      {
        destination: '/stills/placeholder--kept-and-broken.narrow.png',
        permanent: true,
      },
    ],
  ])
})

test('no redirect of vercel.json hides an address the site builds, and each leads to one, so that a moved entry or variant never sends a reader to a page that is not there', () => {
  // Arrange
  const built = builtAddresses(catalogOnce())

  // Act
  const sourcesBuilt = REDIRECTS.filter(({ source }) => built.has(source)).map(
    ({ source }) => source,
  )
  const destinationsNotBuilt = REDIRECTS.filter(
    ({ destination }) => !built.has(destination),
  ).map(({ destination }) => destination)

  // Assert
  expect({ sourcesBuilt, destinationsNotBuilt }).toEqual({
    sourcesBuilt: [],
    destinationsNotBuilt: [],
  })
})
