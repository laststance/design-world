import { readFileSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'

import ts from 'typescript'
import { z } from 'zod'

import {
  absoluteAddress,
  isStaticSpecimen,
  shownVariants,
  specimenFile,
} from '../../lib/catalog.ts'
import type { Catalog, Entry, Variant } from '../../lib/catalog.ts'

/**
 * The npm packages a registry item may name, the short list the owner kept for the install line (design document,
 * decision P4): a specimen that imports any other package fails the build, naming the variant and the package, and a
 * package joins the list only by a change to this line that the owner reviews.
 */
const ALLOWED_PACKAGES = ['react', 'react-dom', '@base-ui/react'] as const

/** A package of {@link ALLOWED_PACKAGES}. */
type AllowedPackage = (typeof ALLOWED_PACKAGES)[number]

/** The folder of a project, from its root, that every item's files land in: one folder, so that two items never clash. */
const INSTALL_FOLDER = 'components/design-world'

/** The shadcn schema of one registry item, which its command line checks an item against. */
const ITEM_SCHEMA = 'https://ui.shadcn.com/schema/registry-item.json'

/** The shadcn schema of a registry's index. */
const REGISTRY_SCHEMA = 'https://ui.shadcn.com/schema/registry.json'

/** A module of a React specimen: TypeScript, with or without JSX. */
const MODULE_FILE = /\.tsx?$/u

/** The extension of a relative import, which a project that does not allow `.ts` imports cannot resolve. */
const MODULE_EXTENSION = /\.tsx?$/u

/** One file of an item, as the shadcn command line writes it into a project: where it lands and what it holds. */
interface RegistryFile {
  /** The file in this repository, such as `specimens/drawer/Overlay.tsx`. */
  readonly path: string
  /** Every file is a plain file with a target of its own, so that an item installs with no `components.json`. */
  readonly type: 'registry:file'
  /** Where it lands, from the project's root: under {@link INSTALL_FOLDER}, at its path in this repository. */
  readonly target: `~/${string}`
  /** The file's text, its relative imports without their `.ts` or `.tsx`. */
  readonly content: string
}

/**
 * One variant as a registry item in the shadcn format: a "universal" item (`registry:item`), whose every file names its
 * target, which `npx shadcn@latest add <address>` installs into any project, an empty one included.
 */
export interface RegistryItem {
  readonly $schema: typeof ITEM_SCHEMA
  /** The variant's id. */
  readonly name: string
  readonly type: 'registry:item'
  /** The entry's title and the variant's. */
  readonly title: string
  /** The entry's one-sentence definition. */
  readonly description: string
  /** The packages the item's code imports, each with the range this site builds with; none for a static specimen. */
  readonly dependencies: readonly string[]
  /** How to use what lands: which file to render or paste. */
  readonly docs: string
  readonly files: readonly RegistryFile[]
}

/** The index of the registry (`/r/registry.json`): every item, its files named without their text. */
interface RegistryIndex {
  readonly $schema: typeof REGISTRY_SCHEMA
  readonly name: 'design-world'
  readonly homepage: string
  readonly items: readonly (Omit<RegistryItem, '$schema' | 'files'> & {
    readonly files: readonly Omit<RegistryFile, 'content'>[]
  })[]
}

/** The part of the site's `package.json` that names the versions the items ask for. */
const PACKAGE_FILE = z.object({
  dependencies: z.record(z.string(), z.string()),
})

/** A module of a specimen as read once: its text and the modules and packages it imports, in the order it names them. */
interface ReadModule {
  readonly text: string
  /** Each relative import's specifier and where it stands in the text, for the rewrite. */
  readonly relativeImports: readonly {
    readonly specifier: string
    readonly start: number
    readonly end: number
  }[]
  /** The packages its bare imports name (`@base-ui/react/drawer` names `@base-ui/react`). */
  readonly packages: readonly string[]
}

/** Each module read so far, by its full path: an item shares most of its modules with the others. */
const modulesRead = new Map<string, ReadModule>()

/**
 * Names the package a bare import specifier imports from: its scope and name, without the path inside the package.
 *
 * @param specifier - A bare specifier, such as `react/jsx-runtime` or `@base-ui/react/drawer`.
 * @returns The package's name, such as `react` or `@base-ui/react`.
 */
function packageOf(specifier: string): string {
  const parts = specifier.split('/')
  return (
    specifier.startsWith('@') ? parts.slice(0, 2) : parts.slice(0, 1)
  ).join('/')
}

/**
 * Reads a module of a specimen once and finds what it imports, with TypeScript's own scanner of imports.
 *
 * @param projectRoot - The project's folder.
 * @param path - The module's path from the project's root.
 * @returns The module's text and its imports.
 */
function readModule(projectRoot: string, path: string): ReadModule {
  const fullPath = join(projectRoot, path)
  const known = modulesRead.get(fullPath)
  // A module that another item carries too was read already
  if (known !== undefined) {
    return known
  }
  const text = readFileSync(fullPath, 'utf8')
  const { importedFiles } = ts.preProcessFile(text, true, true)
  const read: ReadModule = {
    text,
    // TypeScript's place of an import is its opening quote: the specifier starts one character on
    relativeImports: importedFiles
      .filter((imported) => imported.fileName.startsWith('.'))
      .map((imported) => ({
        specifier: imported.fileName,
        start: imported.pos + 1,
        end: imported.pos + 1 + imported.fileName.length,
      })),
    packages: importedFiles
      .filter((imported) => !imported.fileName.startsWith('.'))
      .map((imported) => packageOf(imported.fileName)),
  }
  modulesRead.set(fullPath, read)
  return read
}

/**
 * Says whether a package is one an item may name.
 *
 * @param name - A package's name.
 * @returns Whether {@link ALLOWED_PACKAGES} holds it.
 */
function isAllowedPackage(name: string): name is AllowedPackage {
  return ALLOWED_PACKAGES.some((allowed) => allowed === name)
}

/**
 * Collects every module a React specimen needs: its own file and each module it imports, at any depth, and the packages
 * they import.
 *
 * @param projectRoot - The project's folder.
 * @param variant - The variant whose specimen the item carries.
 * @returns The modules' paths from the project's root, its own file first, and the packages, in the list's order.
 * @throws When a module imports a file that is no TypeScript module, or a package off {@link ALLOWED_PACKAGES}: the item
 * could not carry it.
 */
function specimenModulesOf(
  projectRoot: string,
  variant: Variant,
): { readonly paths: string[]; readonly packages: AllowedPackage[] } {
  const paths: string[] = []
  const packages = new Set<AllowedPackage>()
  const waiting = [specimenFile(variant)]
  // Each module in turn, until every module its imports reach is in the list
  for (let path = waiting.shift(); path !== undefined; path = waiting.shift()) {
    // A module two others import is carried once
    if (paths.includes(path)) {
      continue
    }
    paths.push(path)
    const read = readModule(projectRoot, path)
    // Each package a module imports must be on the owner's list
    for (const name of read.packages) {
      // A package off the list would land in a reader's project unreviewed
      if (!isAllowedPackage(name)) {
        throw new Error(
          `The specimen of the variant "${variant.id}" imports the package "${name}" in ${path}, which no registry item may name: the packages an item may name are ${ALLOWED_PACKAGES.join(', ')} (features/registry/registry-item.ts). Build the specimen on them, or add the package to the list in a change the owner reviews.`,
        )
      }
      packages.add(name)
    }
    // Each relative import is one more module of the item
    for (const { specifier } of read.relativeImports) {
      const imported = relative(
        projectRoot,
        join(projectRoot, dirname(path), specifier),
      )
      // A style sheet, a picture or a JSON file would need a bundler's own rule in the reader's project
      if (!MODULE_FILE.test(imported)) {
        throw new Error(
          `The specimen of the variant "${variant.id}" imports "${specifier}" in ${path}, which is no TypeScript module: a registry item carries .ts and .tsx modules alone. Write it as one.`,
        )
      }
      waiting.push(imported)
    }
  }
  return {
    paths,
    packages: ALLOWED_PACKAGES.filter((name) => packages.has(name)),
  }
}

/**
 * Writes a module's text as it lands in a reader's project: each relative import without its `.ts` or `.tsx`, which a
 * project resolves whether or not it allows importing TypeScript's own extensions.
 *
 * @param read - The module, read.
 * @returns The text with its relative imports rewritten, and nothing else changed.
 */
function landedText(read: ReadModule): string {
  // From the last import to the first, so that each cut leaves the places of those before it as they were
  return read.relativeImports.toReversed().reduce((text, imported) => {
    const landed = imported.specifier.replace(MODULE_EXTENSION, '')
    return `${text.slice(0, imported.start)}${landed}${text.slice(imported.end)}`
  }, read.text)
}

/**
 * Gives the target of a file of this repository in a reader's project.
 *
 * @param path - The file's path from this project's root.
 * @returns Its target, under {@link INSTALL_FOLDER}.
 */
function targetOf(path: string): `~/${string}` {
  return `~/${INSTALL_FOLDER}/${path}`
}

/**
 * Reads the versions this site builds with, which an item asks for as a range from them.
 *
 * @param projectRoot - The project's folder.
 * @returns A dependency of each allowed package, such as `react@^19.3.1`.
 * @throws When `package.json` names no version of an allowed package.
 */
function dependencyRangesOf(
  projectRoot: string,
): ReadonlyMap<AllowedPackage, string> {
  const { dependencies } = PACKAGE_FILE.parse(
    JSON.parse(readFileSync(join(projectRoot, 'package.json'), 'utf8')),
  )
  return new Map(
    ALLOWED_PACKAGES.map((name) => {
      const version = dependencies[name]
      // An allowed package the site does not build with would be offered at a version nobody tried
      if (version === undefined) {
        throw new Error(
          `package.json names no version of "${name}", which registry items may name: add it to the dependencies or take it off the list in features/registry/registry-item.ts.`,
        )
      }
      return [name, `${name}@^${version.replace(/^[\^~]/u, '')}`]
    }),
  )
}

/**
 * Writes one variant as a registry item: a React specimen with every module it imports and the packages they name, a
 * static specimen as its one file of markup and style.
 *
 * The route `/r/<variant-id>.json` ({@link registryItemPaths}) writes one for each shown variant, and the MCP tool
 * `get_variant` hands its files to an agent.
 *
 * @param entry - The variant's entry.
 * @param variant - The variant.
 * @param projectRoot - The project's folder, where the specimens and `package.json` stand.
 * @returns The item.
 * @throws When the specimen imports what an item cannot carry ({@link specimenModulesOf}).
 *
 * @example
 * ```ts
 * registryItemOf(drawer, overlay, process.cwd()).files[0]?.target
 * // => '~/components/design-world/specimens/drawer/Overlay.tsx'
 * ```
 */
export function registryItemOf(
  entry: Entry,
  variant: Variant,
  projectRoot: string,
): RegistryItem {
  const shared: Pick<
    RegistryItem,
    '$schema' | 'name' | 'type' | 'title' | 'description'
  > = {
    $schema: ITEM_SCHEMA,
    name: variant.id,
    type: 'registry:item',
    title: `${entry.title}: ${variant.title}`,
    description: entry.definition,
  }
  const ownFile = specimenFile(variant)
  // A static specimen is markup with its style and no script: one file, no package
  if (isStaticSpecimen(variant)) {
    return {
      ...shared,
      dependencies: [],
      docs: `Markup and its own <style>, with no script. The file shows the thing in each of its states side by side, each named (rest, hover, focus, and the others it has): take the state you need from ${INSTALL_FOLDER}/${ownFile} into a page, or write it as a component of your own stack.`,
      files: [
        {
          path: ownFile,
          type: 'registry:file',
          target: targetOf(ownFile),
          content: readFileSync(join(projectRoot, ownFile), 'utf8'),
        },
      ],
    }
  }
  const { paths, packages } = specimenModulesOf(projectRoot, variant)
  const ranges = dependencyRangesOf(projectRoot)
  return {
    ...shared,
    dependencies: packages.flatMap((name) => ranges.get(name) ?? []),
    docs: `Render the default export of ${INSTALL_FOLDER}/${ownFile.replace(MODULE_EXTENSION, '')} with initialState="${variant.stillState}" (or "${variant.stillState === 'open' ? 'closed' : 'open'}"). It is a React component styled with Tailwind CSS v4 utility classes, so the project needs Tailwind CSS v4.`,
    files: paths.map((path) => ({
      path,
      type: 'registry:file',
      target: targetOf(path),
      content: landedText(readModule(projectRoot, path)),
    })),
  }
}

/**
 * Lists the files of the route `/r/[id].json`: one registry item for each shown variant.
 *
 * `features/registry/registry-item-endpoint.ts` calls it from its `getStaticPaths`.
 *
 * @param catalog - The catalog.
 * @returns One path for each shown variant, with its entry and the variant as props.
 *
 * @example
 * ```ts
 * registryItemPaths(catalog)[0]?.params // => { id: 'drawer--overlay' }
 * ```
 */
export function registryItemPaths(catalog: Catalog): {
  readonly params: { readonly id: string }
  readonly props: { readonly entry: Entry; readonly variant: Variant }
}[] {
  return shownVariants(catalog).map(({ entry, variant }) => ({
    params: { id: variant.id },
    props: { entry, variant },
  }))
}

/**
 * Writes the registry's index: every shown variant's item, its files named by their paths and targets, without their
 * text, which each item's own address holds.
 *
 * The route `/r/registry.json` writes it.
 *
 * @param catalog - The catalog.
 * @param projectRoot - The project's folder.
 * @param siteUrl - The site's base address, or nothing while it has none.
 * @returns The index.
 *
 * @example
 * ```ts
 * registryIndexOf(catalog, process.cwd(), 'https://design-world-two.vercel.app').items.length // => 635
 * ```
 */
export function registryIndexOf(
  catalog: Catalog,
  projectRoot: string,
  siteUrl: string | null | undefined,
): RegistryIndex {
  return {
    $schema: REGISTRY_SCHEMA,
    name: 'design-world',
    homepage: absoluteAddress('/', siteUrl),
    items: shownVariants(catalog).map(({ entry, variant }) => {
      const {
        $schema: _schema,
        files,
        ...item
      } = registryItemOf(entry, variant, projectRoot)
      return {
        ...item,
        files: files.map(({ content: _content, ...file }) => file),
      }
    }),
  }
}
