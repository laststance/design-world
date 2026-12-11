import { expect, onTestFinished, test, vi } from 'vitest'

import { buildCatalog, loadCatalog } from '../../lib/catalog.ts'
import type { Catalog } from '../../lib/catalog.ts'

import {
  agentAddressesMarkdown,
  agentAddressesTag,
  agentAddressRows,
} from './agent-addresses.ts'

/** The catalog, read once for the whole file: a read of all the content takes over a second under coverage in CI. */
let catalogOfTheFile: Catalog | undefined

/**
 * Reads the catalog the first time a test of the file asks for it, and hands the same one to every test after.
 *
 * @returns The catalog.
 *
 * @example
 * ```ts
 * catalogOnce().entries.length // => 464
 * ```
 */
function catalogOnce(): Catalog {
  catalogOfTheFile ??= loadCatalog()
  return catalogOfTheFile
}

test('lists the two llms files first and then, for each section that has pages, its own file, so that an agent can take the whole site or one section', () => {
  // Arrange
  const catalog = catalogOnce()

  // Act
  const titles = agentAddressRows(catalog).map((row) => row.title)

  // Assert
  expect(titles.slice(0, 2)).toEqual(['/llms.txt', '/llms-full.txt'])
  expect(titles).toContain('/atlas/llms-full.txt')
  expect(titles).toContain('/decisions/llms-full.txt')
})

test('gives the Drawer entry and its first variant as the examples: its Markdown copy, its page in the JSON API, and its variant as data, as a page of its own, as a picture and as a registry item, with the registry’s index last', () => {
  // Arrange
  const catalog = catalogOnce()

  // Act
  const rows = agentAddressRows(catalog)
  const examples = rows.slice(-12).map((row) => row.address)

  // Assert
  expect(examples).toEqual([
    '/atlas/components/drawer.md',
    '/api/docs/pages.json',
    '/api/docs/pages/atlas/components/drawer.json',
    '/api/docs/navigation.json',
    '/openapi.json',
    '/agent-readability.json',
    '/variants.json',
    '/variants/drawer--overlay.json',
    '/specimens/drawer--overlay',
    '/stills/drawer--overlay.png',
    '/r/drawer--overlay.json',
    '/r/registry.json',
  ])
})

test('marks every row as a file the client router leaves to the browser, and gives each row a sentence of what the address returns', () => {
  // Arrange
  const catalog = catalogOnce()

  // Act
  const rows = agentAddressRows(catalog)

  // Assert
  expect(rows.every((row) => row.isFile)).toBe(true)
  expect(rows.every((row) => row.note.length > 20)).toBe(true)
})

test('fails the build with the reason when the Drawer entry is gone, since the page’s examples would lead nowhere', () => {
  // Arrange
  const catalogWithoutDrawer = buildCatalog({
    contentFiles: [],
    variantFiles: [],
  })

  // Act
  const list = () => agentAddressRows(catalogWithoutDrawer)

  // Assert
  expect(list).toThrow(
    'The page "For agents" gives the entry "drawer" and its first variant as its examples, and one of them is gone.',
  )
})

test('writes the addresses as Markdown links to the site’s own addresses when the site has a base address, and as root-relative ones without', () => {
  // Arrange
  const catalog = catalogOnce()

  // Act
  const withAddress = agentAddressesMarkdown(
    catalog,
    'https://design-world.example',
  ).split('\n')[0]
  const withoutAddress = agentAddressesMarkdown(catalog).split('\n')[0]

  // Assert
  expect(withAddress).toBe(
    '- [/llms.txt](https://design-world.example/llms.txt): Every page of the site with its one-line definition, section by section',
  )
  expect(withoutAddress).toBe(
    '- [/llms.txt](/llms.txt): Every page of the site with its one-line definition, section by section',
  )
})

test('the serializer Blume calls writes the same list, from the catalog on disk', () => {
  // Arrange
  vi.stubEnv('SITE_URL', 'https://design-world.example')
  onTestFinished(() => {
    vi.unstubAllEnvs()
  })

  // Act
  const markdown = agentAddressesTag().split('\n')[1]

  // Assert
  expect(markdown).toBe(
    '- [/llms-full.txt](https://design-world.example/llms-full.txt): The Markdown of every page in one file',
  )
})

test('cuts each address after its slashes, so that the rows break between folders and keep a file name such as drawer.json whole', () => {
  // Arrange
  const catalog = catalogOnce()

  // Act
  const rows = agentAddressRows(catalog)
  const drawerJson = rows.find(
    (row) => row.title === '/api/docs/pages/atlas/components/drawer.json',
  )

  // Assert
  expect(rows.every((row) => row.titleParts.join('') === row.title)).toBe(true)
  expect(drawerJson?.titleParts.at(-1)).toBe('drawer.json')
})
