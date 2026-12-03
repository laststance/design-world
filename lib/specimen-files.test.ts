import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { posix } from 'node:path'

import { expect, test } from 'vitest'
import { z } from 'zod'

import { loadCatalog, shownVariants } from './catalog.ts'
import { SPECIMEN_FILES, SPECIMEN_IDS } from './specimen-files.ts'

/** The `specimens/` folder, which the registry's paths start from. */
const SPECIMENS_FOLDER = new URL('../specimens/', import.meta.url)

/** A relative import in TypeScript source: the path between the quotes after `from`. */
const RELATIVE_IMPORT =
  /\bfrom\s+(?<quote>['"])(?<path>\.{1,2}\/[^'"]+)\k<quote>/gu

/** The part of `.fallowrc.json` that names the files only the generated registry loads. */
const FALLOW_CONFIG = z.object({ dynamicallyLoaded: z.array(z.string()) })

/**
 * Lists the files under `specimens/` that a file imports by a relative path, as paths from `specimens/`.
 *
 * @param file - The importing file, as a path from `specimens/`.
 * @param source - Its text.
 * @returns The imported files inside `specimens/`; an import that leaves the folder is not one of them.
 */
function relativeImports(file: string, source: string): string[] {
  return [...source.matchAll(RELATIVE_IMPORT)]
    .map((match) => posix.join(posix.dirname(file), match.groups?.path ?? ''))
    .filter((path) => !path.startsWith('../'))
}

/**
 * Reads a file under `specimens/` and lists what it imports there.
 *
 * @param file - The file, as a path from `specimens/`.
 * @returns The files it imports by a relative path, inside `specimens/`; nothing for a file that does not exist.
 */
function importsOnDisk(file: string): string[] {
  const location = new URL(file, SPECIMENS_FOLDER)
  // A registered file that is missing imports nothing; the test of the registry's files names it
  if (!existsSync(location)) {
    return []
  }
  return relativeImports(file, readFileSync(location, 'utf8'))
}

/**
 * Lists the component files that the generated registry never loads: the registry does not name them and no specimen
 * it names imports them, directly or through another file. fallow is told that the generated registry loads the
 * registry's files and no others, so such a file would be dead code that no check reports.
 *
 * @param componentFiles - The component files to check, as paths from `specimens/`.
 * @param registeredFiles - The files the registry names.
 * @param importsOf - What a file imports inside `specimens/`.
 * @returns The component files nothing loads, in the order given.
 */
function unloadedComponents(
  componentFiles: readonly string[],
  registeredFiles: readonly string[],
  importsOf: (file: string) => readonly string[],
): string[] {
  const reached = new Set(registeredFiles)
  const queue = [...registeredFiles]
  // The queue grows while it is walked, so every file reached has its own imports followed once
  for (const file of queue) {
    // Each file that a reached file imports is reached through it
    for (const imported of importsOf(file)) {
      // A file reached before has its imports queued already
      if (!reached.has(imported)) {
        reached.add(imported)
        queue.push(imported)
      }
    }
  }
  return componentFiles.filter((file) => !reached.has(file))
}

test('has a specimen for exactly the variants on disk, so that every specimen page runs one', () => {
  // Arrange
  const reviewCatalog = loadCatalog({
    environment: { DESIGN_WORLD_SHOW_DRAFTS: '1' },
  })
  const variantIds = shownVariants(reviewCatalog).map(
    ({ variant }) => variant.id,
  )

  // Act
  const registered = [...SPECIMEN_IDS].toSorted()

  // Assert
  expect(registered).toEqual(variantIds.toSorted())
})

test('names a file that exists for every specimen it registers, so that each one can be bundled', () => {
  // Arrange
  const registeredFiles = Object.values(SPECIMEN_FILES)

  // Act
  const missingFiles = registeredFiles.filter(
    (file) => !existsSync(new URL(file, SPECIMENS_FOLDER)),
  )

  // Assert
  expect(missingFiles).toEqual([])
})

test("leaves no component in an entry's specimen folder that the generated registry never loads", () => {
  // Arrange
  const reviewCatalog = loadCatalog({
    environment: { DESIGN_WORLD_SHOW_DRAFTS: '1' },
  })
  const componentFiles = reviewCatalog.entries.flatMap(({ id }) => {
    const folder = new URL(`${id}/`, SPECIMENS_FOLDER)
    // An entry whose specimens are not written yet has no folder
    if (!existsSync(folder)) {
      return []
    }
    return readdirSync(folder)
      .filter((name) => name.endsWith('.tsx') && !name.endsWith('.test.tsx'))
      .map((name) => `${id}/${name}`)
  })

  // Act
  const unloaded = unloadedComponents(
    componentFiles,
    Object.values(SPECIMEN_FILES),
    importsOnDisk,
  )

  // Assert
  expect(componentFiles.length).toBeGreaterThan(0)
  expect(unloaded).toEqual([])
})

test('the unloaded-component guard catches a component that neither the registry names nor a registered specimen imports', () => {
  // Arrange
  const sources: Readonly<Record<string, string>> = {
    'drawer/Overlay.tsx': [
      "import { AppScreen } from '../shared/AppScreen.tsx'",
      "import type { SpecimenProps } from '../specimen-state.ts'",
      "import { DrawerFileList } from './DrawerParts.tsx'",
    ].join('\n'),
    'drawer/DrawerParts.tsx':
      "import { FileList } from '../shared/FileList.tsx'",
  }

  // Act
  const unloaded = unloadedComponents(
    ['drawer/DrawerParts.tsx', 'drawer/Overlay.tsx', 'drawer/Sheet.tsx'],
    ['drawer/Overlay.tsx'],
    (file) => relativeImports(file, sources[file] ?? ''),
  )

  // Assert
  expect(unloaded).toEqual(['drawer/Sheet.tsx'])
})

test('tells fallow that the generated registry loads exactly its specimens, so fallow still reports any other unused file', () => {
  // Arrange
  const fallowConfig = FALLOW_CONFIG.parse(
    JSON.parse(
      readFileSync(new URL('../.fallowrc.json', import.meta.url), 'utf8'),
    ),
  )

  const registeredFiles = Object.values(SPECIMEN_FILES).map(
    (file) => `specimens/${file}`,
  )

  // Act
  const describedFiles = fallowConfig.dynamicallyLoaded
  const registeredButNotDescribed = registeredFiles.filter(
    (file) => !describedFiles.includes(file),
  )
  const describedButNotRegistered = describedFiles.filter(
    (file) => !registeredFiles.includes(file),
  )
  const describedTwice = describedFiles.filter(
    (file, index) => describedFiles.indexOf(file) !== index,
  )

  // Assert
  expect(registeredButNotDescribed).toEqual([])
  expect(describedButNotRegistered).toEqual([])
  expect(describedTwice).toEqual([])
})
