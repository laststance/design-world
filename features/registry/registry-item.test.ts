import {
  mkdirSync,
  mkdtempSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, posix } from 'node:path'

import ts from 'typescript'
import { expect, test } from 'vitest'

import { loadCatalog, shownVariants } from '../../lib/catalog.ts'
import type { Catalog, Entry, Variant } from '../../lib/catalog.ts'

import { registryItemAddress } from './registry-addresses.ts'
import { registryIndexOf, registryItemOf } from './registry-item.ts'
import type { RegistryItem } from './registry-item.ts'

/** The project's folder, where the specimens and `package.json` stand. */
const PROJECT_ROOT = process.cwd()

/** The catalog on disk, read once for the file's tests. */
let catalogOfTheFile: Catalog | undefined

/**
 * Reads the catalog on disk once for the tests of this file.
 *
 * @returns The catalog.
 */
function catalogOnce(): Catalog {
  catalogOfTheFile ??= loadCatalog()
  return catalogOfTheFile
}

/**
 * Finds the Overlay drawer and its entry, which the tests build probes from.
 *
 * @returns The variant and its entry.
 * @throws When the catalog has no such variant.
 */
function overlayOnce(): { readonly entry: Entry; readonly variant: Variant } {
  const shown = shownVariants(catalogOnce()).find(
    ({ variant }) => variant.id === 'drawer--overlay',
  )
  // The page For agents gives this variant as its example, so the catalog keeps it
  if (shown === undefined) {
    throw new Error('The catalog has no variant drawer--overlay.')
  }
  return shown
}

/**
 * Builds the registry item of one shown variant.
 *
 * @param variantId - The variant's id.
 * @returns Its item, or `undefined` when the site shows no such variant.
 */
function itemOf(variantId: string): RegistryItem | undefined {
  const shown = shownVariants(catalogOnce()).find(
    ({ variant }) => variant.id === variantId,
  )
  return shown === undefined
    ? undefined
    : registryItemOf(shown.entry, shown.variant, PROJECT_ROOT)
}

/**
 * Counts the variant files on disk: the site shows every variant it holds, so the registry has an item for each.
 *
 * @returns How many `variants/<entry>/<variant>.json` files there are.
 */
function variantFilesOnDisk(): number {
  return readdirSync(join(PROJECT_ROOT, 'variants'), {
    recursive: true,
    encoding: 'utf8',
  }).filter((path) => path.endsWith('.json')).length
}

/** The files a relative import may name, as a project's bundler resolves a specifier without its extension. */
const RESOLVED_ENDINGS = ['', '.ts', '.tsx', '/index.ts', '/index.tsx']

/** What each landed file's text imports, by its text: the test's own reading, apart from the code under test. */
const importsOfText = new Map<string, readonly string[]>()

/**
 * Reads what a landed file imports, once for each text.
 *
 * @param text - The file's text as it lands.
 * @returns The specifiers it imports, in order.
 */
function importsOf(text: string): readonly string[] {
  const known = importsOfText.get(text)
  // A shared module lands in many items with the same text
  if (known !== undefined) {
    return known
  }
  const specifiers = ts
    .preProcessFile(text, true, true)
    .importedFiles.map((imported) => imported.fileName)
  importsOfText.set(text, specifiers)
  return specifiers
}

/**
 * Lands an item in a project as the shadcn command line lands a universal item (each file at its target, from the
 * project's root) and lists what the project would lack: a relative import that finds no landed file, a package the
 * item does not name, a target outside the item's folder.
 *
 * @param item - The registry item.
 * @returns One line for each fault, naming the item, the file and the import.
 */
function faultsOfAnInstall(item: RegistryItem): string[] {
  const landed = new Map(
    item.files.map((file) => [file.target.replace(/^~\//u, ''), file.content]),
  )
  const installed = new Set(
    item.dependencies.map((dependency) =>
      dependency.slice(0, dependency.lastIndexOf('@')),
    ),
  )
  return [...landed].flatMap(([path, text]) => [
    // Every file lands in the one folder of the site's items
    ...(path.startsWith('components/design-world/')
      ? []
      : [`${item.name}: ${path} lands outside its folder`]),
    ...importsOf(text)
      .filter((specifier) =>
        specifier.startsWith('.')
          ? !isLanded(landed, path, specifier)
          : !installed.has(packageOf(specifier)),
      )
      .map((specifier) => `${item.name}: ${path} imports ${specifier}`),
  ])
}

/**
 * Says whether a relative import of a landed file finds a landed file, as a bundler resolves a specifier without its
 * extension, and is written without `.ts` or `.tsx`, which a project that does not allow those may refuse.
 *
 * @param landed - The landed files by their path from the project's root.
 * @param path - The path of the file that imports.
 * @param specifier - The relative specifier it imports.
 * @returns Whether the import resolves in the project.
 */
function isLanded(
  landed: ReadonlyMap<string, string>,
  path: string,
  specifier: string,
): boolean {
  const base = posix.join(posix.dirname(path), specifier)
  return (
    !/\.tsx?$/u.test(specifier) &&
    RESOLVED_ENDINGS.some((ending) => landed.has(`${base}${ending}`))
  )
}

/**
 * Names the package a bare specifier imports from, its own paths (`react/jsx-runtime`) belonging to it.
 *
 * @param specifier - A bare specifier.
 * @returns The package's name.
 */
function packageOf(specifier: string): string {
  const parts = specifier.split('/')
  return (
    specifier.startsWith('@') ? parts.slice(0, 2) : parts.slice(0, 1)
  ).join('/')
}

/**
 * The shown variants in parts, each a test of its own: building and landing all 635 items in one test took 2.4 s under
 * the coverage of the unit suite (TypeScript's scanner reads each module twice), over the 2 s a test of the suite may
 * take; a part takes a sixth of it.
 */
const INSTALL_PARTS = 6

// Each part of the shown variants, landed in an empty project
for (let part = 0; part < INSTALL_PARTS; part += 1) {
  test(`every variant the site shows has a registry item, and each lands in an empty project whole: every import of every landed file finds a landed file or a package the item installs (part ${String(part + 1)} of ${String(INSTALL_PARTS)})`, () => {
    // Arrange
    const shown = shownVariants(catalogOnce())
    const size = Math.ceil(shown.length / INSTALL_PARTS)
    const inPart = shown.slice(part * size, (part + 1) * size)

    // Act
    const items = inPart.map(({ entry, variant }) =>
      registryItemOf(entry, variant, PROJECT_ROOT),
    )
    const faults = items.flatMap((item) => faultsOfAnInstall(item))

    // Assert
    expect(items.map((item) => item.name)).toEqual(
      inPart.map(({ variant }) => variant.id),
    )
    expect(faults).toEqual([])
  })
}

test('an item names only the packages on the owner’s list, at the range this site builds with, and a static specimen names none', () => {
  // Arrange
  const index = registryIndexOf(catalogOnce(), PROJECT_ROOT, undefined)

  // Act
  const namedPackages = new Set(
    index.items.flatMap((item) =>
      item.dependencies.map((dependency) =>
        dependency.slice(0, dependency.lastIndexOf('@')),
      ),
    ),
  )
  const staticItem = itemOf('settings--section-menu')
  const overlay = itemOf('drawer--overlay')

  // Assert
  expect([...namedPackages].toSorted()).toEqual([
    '@base-ui/react',
    'react',
    'react-dom',
  ])
  expect(staticItem?.dependencies).toEqual([])
  expect(overlay?.dependencies).toEqual([
    'react@^19.3.1',
    '@base-ui/react@^1.10.0',
  ])
})

test('the Overlay drawer installs as a universal item: its own module first, at its path under components/design-world, with its relative imports written without .tsx', () => {
  // Arrange
  const overlay = itemOf('drawer--overlay')

  // Act
  const firstFile = overlay?.files[0]

  // Assert
  expect(overlay?.type).toBe('registry:item')
  expect(overlay?.title).toBe('Drawer: Overlay')
  expect(firstFile?.type).toBe('registry:file')
  expect(firstFile?.target).toBe(
    '~/components/design-world/specimens/drawer/Overlay.tsx',
  )
  expect(firstFile?.content).toContain(
    "import { AppScreen } from '../shared/AppScreen'\n",
  )
  expect(overlay?.docs).toContain(
    'Render the default export of components/design-world/specimens/drawer/Overlay with initialState="open"',
  )
})

test('a static variant installs as its one file of markup and style, as the site holds it', () => {
  // Arrange
  const sectionMenu = itemOf('settings--section-menu')

  // Act
  const files = sectionMenu?.files.map(({ path, target }) => ({
    path,
    target,
  }))

  // Assert
  expect(files).toEqual([
    {
      path: 'specimens/settings/section-menu.html',
      target: '~/components/design-world/specimens/settings/section-menu.html',
    },
  ])
  expect(sectionMenu?.files[0]?.content).toContain('<main class="sp"')
})

test('a specimen that imports a package off the owner’s list, or a file that is no module, fails the build and names the variant and what it imports', () => {
  // Arrange
  const root = mkdtempSync(join(tmpdir(), 'registry-item-'))
  const write = (path: string, text: string): void => {
    mkdirSync(dirname(join(root, path)), { recursive: true })
    writeFileSync(join(root, path), text)
  }
  write(
    'specimens/probe/Package.tsx',
    "import confetti from 'canvas-confetti'\n",
  )
  write('specimens/probe/Style.tsx', "import './look.css'\n")
  const overlay = overlayOnce()
  const messages: string[] = []

  // Act
  // Each probe specimen, built as an item from the folder that holds it
  for (const specimen of ['probe/Package.tsx', 'probe/Style.tsx']) {
    try {
      registryItemOf(
        overlay.entry,
        { ...overlay.variant, id: 'probe--one', specimen },
        root,
      )
      messages.push('built')
    } catch (error) {
      messages.push(
        String(error)
          .replace(/^Error: /u, '')
          .split(':')[0] ?? '',
      )
    }
  }
  rmSync(root, { recursive: true, force: true })

  // Assert
  expect(messages).toEqual([
    'The specimen of the variant "probe--one" imports the package "canvas-confetti" in specimens/probe/Package.tsx, which no registry item may name',
    'The specimen of the variant "probe--one" imports "./look.css" in specimens/probe/Style.tsx, which is no TypeScript module',
  ])
})

test('the registry’s index lists every item with its files’ paths and targets and leaves their text to each item’s own address', () => {
  // Arrange
  const catalog = catalogOnce()

  // Act
  const index = registryIndexOf(
    catalog,
    PROJECT_ROOT,
    'https://design-world.example',
  )
  const overlay = index.items.find((item) => item.name === 'drawer--overlay')

  // Assert
  expect(index.name).toBe('design-world')
  expect(index.homepage).toBe('https://design-world.example/')
  expect(index.items).toHaveLength(variantFilesOnDisk())
  expect(overlay?.files[0]).toEqual({
    path: 'specimens/drawer/Overlay.tsx',
    type: 'registry:file',
    target: '~/components/design-world/specimens/drawer/Overlay.tsx',
  })
  expect(registryItemAddress('drawer--overlay')).toBe('/r/drawer--overlay.json')
})
