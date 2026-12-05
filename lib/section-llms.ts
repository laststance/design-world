import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs'
import { join } from 'node:path'

import { parse } from 'yaml'

import { SITE_NAME } from './site.ts'
import type { Section } from './site.ts'

/** The name of a section's full file, in the section's folder. */
const FULL_FILE = 'llms-full.txt'

/** A page's Markdown twin: its keys (the title among them) between two lines of dashes, then its text. */
const TWIN = /^---\r?\n(?<head>[\s\S]*?)\r?\n---\r?\n(?<text>[\s\S]*)$/u

/** A page as its Markdown twin gives it: its address and the twin's text. */
interface PageTwin {
  /** The page's root-relative address. */
  readonly address: string
  /** The twin's whole text, frontmatter first. */
  readonly markdown: string
}

/**
 * Writes one page as llms-full.txt writes it: its title as a heading, its address, then its text.
 *
 * @param twin - The page's twin.
 * @returns The page's block.
 */
function pageBlock(twin: PageTwin): string {
  const { head = '', text = twin.markdown } =
    TWIN.exec(twin.markdown)?.groups ?? {}
  const keys: unknown = parse(head)
  const title =
    typeof keys === 'object' && keys !== null && 'title' in keys
      ? String(keys.title)
      : twin.address
  return `# ${title}\nSource: ${twin.address}\n\n${text.trim()}\n`
}

/**
 * Writes a section's full file: the site and the section, then every page of the section as llms-full.txt gives it,
 * the pages apart by a rule.
 *
 * {@link writeSectionLlmsFiles} calls it for each section a build has pages of.
 *
 * @param section - The section.
 * @param twins - The Markdown twins of the section's pages, in the order they are to stand.
 * @returns The file's text.
 *
 * @example
 * ```ts
 * sectionLlmsText({ label: 'Atlas', path: '/atlas' }, [{ address: '/atlas', markdown: '---\ntitle: Atlas\n---\n\nThe areas.\n' }])
 * // => '# Design World: Atlas\n\n> Every page of the Atlas of Design World in one file. The whole site is at /llms-full.txt.\n\n# Atlas\nSource: /atlas\n\nThe areas.\n'
 * ```
 */
export function sectionLlmsText(
  section: Section,
  twins: readonly PageTwin[],
): string {
  return [
    `# ${SITE_NAME}: ${section.label}\n`,
    `> Every page of the ${section.label} of ${SITE_NAME} in one file. The whole site is at /${FULL_FILE}.\n`,
    twins.map(pageBlock).join('\n---\n\n'),
  ].join('\n')
}

/**
 * Lists the Markdown twins of a section's pages in a build: the section's own page and every page under it, in the
 * order of their addresses.
 *
 * @param outputFolder - The build's output folder.
 * @param section - The section.
 * @returns The twins; none when the build has no page of the section.
 */
function twinsOf(outputFolder: string, section: Section): PageTwin[] {
  const ownTwin = `${section.path.slice(1)}.md`
  const folder = join(outputFolder, section.path.slice(1))
  const under = existsSync(folder)
    ? readdirSync(folder, { recursive: true, encoding: 'utf8' })
        .filter((file) => file.endsWith('.md'))
        .map((file) => `${section.path.slice(1)}/${file.replaceAll('\\', '/')}`)
    : []
  return [ownTwin, ...under.toSorted()]
    .filter((file) => existsSync(join(outputFolder, file)))
    .map((file) => ({
      address: `/${file.slice(0, -'.md'.length)}`,
      markdown: readFileSync(join(outputFolder, file), 'utf8'),
    }))
}

/**
 * Writes a full file for each section a build has pages below, at `<section>/llms-full.txt`: the Markdown of the
 * section's own page and of every page under it in one file, beside the site's own `llms-full.txt`. A section that is
 * one page of its own (About) gets none.
 *
 * The site's integration calls it once a build is done, when the twins are written.
 *
 * @param outputFolder - The build's output folder.
 * @param sections - The site's sections.
 * @returns The files written, from the output folder.
 *
 * @example
 * ```ts
 * writeSectionLlmsFiles('dist', SECTIONS) // => ['atlas/llms-full.txt']
 * ```
 */
export function writeSectionLlmsFiles(
  outputFolder: string,
  sections: readonly Section[],
): string[] {
  return sections.flatMap((section) => {
    const twins = twinsOf(outputFolder, section)
    // A section gets a file for the pages below it, as llms.txt names it ({@link sectionsWithPages}): the page at the
    // section's own address (About is one page) is no page of it, and a file of that page alone would go unnamed
    if (!twins.some((twin) => twin.address.startsWith(`${section.path}/`))) {
      return []
    }
    const file = `${section.path.slice(1)}/${FULL_FILE}`
    mkdirSync(join(outputFolder, section.path.slice(1)), { recursive: true })
    writeFileSync(join(outputFolder, file), sectionLlmsText(section, twins))
    return [file]
  })
}

/**
 * Gives the sentence that tells a reader of llms.txt where each live section's full file is.
 *
 * `blume.config.ts` hands it to Blume as the details of llms.txt, with the live sections.
 *
 * @param liveSections - The sections with pages.
 * @returns The sentence, or `undefined` while no section is live.
 *
 * @example
 * ```ts
 * sectionLlmsDetails([{ label: 'Atlas', path: '/atlas' }])
 * // => 'Each section also has every page of its own in one file: Atlas at /atlas/llms-full.txt.'
 * ```
 */
export function sectionLlmsDetails(
  liveSections: readonly Section[],
): string | undefined {
  // With no section there is no file to name
  if (liveSections.length === 0) {
    return undefined
  }
  const files = liveSections.map(
    (section) => `${section.label} at ${section.path}/${FULL_FILE}`,
  )
  return `Each section also has every page of its own in one file: ${files.join(', ')}.`
}

/**
 * Picks the sections that have a page below them, in the order given: the sections a build writes a file for, and so
 * the ones the sentence of llms.txt names. A section counts by its pages, not by whether the site links it yet: a
 * section with a page and no index page still has a file.
 *
 * The site's configuration calls it with the addresses of the catalog's entries and decisions.
 *
 * @param sections - The site's sections.
 * @param pageAddresses - The address of each page the catalog holds.
 * @returns The sections with at least one of those pages below them.
 *
 * @example
 * ```ts
 * sectionsWithPages(SECTIONS, addresses).map((section) => section.label)
 * // => ['Decisions', 'Atlas'], when a page of each is among the addresses
 * ```
 */
export function sectionsWithPages(
  sections: readonly Section[],
  pageAddresses: readonly string[],
): Section[] {
  return sections.filter((section) =>
    pageAddresses.some((address) => address.startsWith(`${section.path}/`)),
  )
}
