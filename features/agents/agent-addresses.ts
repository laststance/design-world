import {
  absoluteAddress,
  entryById,
  loadCatalog,
  markdownCopyAddress,
  shownVariantsOf,
  specimenAddress,
  stillAddress,
  variantDataAddress,
  VARIANTS_DATA_ADDRESS,
} from '../../lib/catalog.ts'
import type { Catalog } from '../../lib/catalog.ts'
import { markdownLink } from '../../lib/markdown.ts'
import { sectionsWithPages } from '../../lib/section-llms.ts'
import { SECTIONS, siteUrlFrom } from '../../lib/site.ts'
import { addressParts } from '../indexes/index-lists.ts'
import {
  REGISTRY_INDEX_ADDRESS,
  registryItemAddress,
} from '../registry/registry-addresses.ts'

/**
 * The entry whose addresses the page gives as the example of each pattern of address: its Markdown copy, its page in
 * the JSON API, its first variant's JSON file, specimen page and still. The Atlas keeps it, so the examples answer.
 */
const EXAMPLE_ENTRY_ID = 'drawer'

/** One row of the page's list: an address, where it leads, and what the file or the route returns. */
interface AgentAddressRow {
  /** The address as the row reads it, such as `/llms.txt`. */
  readonly title: string
  /** The address cut after each slash, which a line may break between and nowhere else. */
  readonly titleParts: readonly string[]
  /** Where the row leads: the same address. */
  readonly address: string
  /** What the address returns, in a sentence. */
  readonly note: string
  /** No shared name with another page: each row leads to a file, not to a page of the site. */
  readonly titleStyle: ''
  /** Each row leads to a file, which the client router leaves to the browser. */
  readonly isFile: true
}

/**
 * Lists the addresses the site answers for an agent: the two llms files and each section's, a page as Markdown, the
 * JSON API with its description, and a variant as data, as a page of its own, as a picture and as a registry item, with
 * the registry's index. Each is a file the build writes, which the production site answers with a plain GET and no key.
 *
 * The page "For agents" renders them as rows ({@link agentAddressRows} through `AgentAddresses.astro`), and its
 * Markdown copy writes them as a list ({@link agentAddressesMarkdown}). The examples are the entry
 * {@link EXAMPLE_ENTRY_ID} and its first variant.
 *
 * @param catalog - The catalog, which names the sections that have pages and the example entry and variant.
 * @returns The rows, in the order a reader meets them: the index, the whole site, each section, one page, the JSON API,
 * one variant, the registry.
 * @throws When the example entry or its first variant is gone: the page's examples would lead nowhere.
 *
 * @example
 * ```ts
 * agentAddressRows(catalog)[0]
 * // => { title: '/llms.txt', titleParts: ['/', 'llms.txt'], address: '/llms.txt', note: 'Every page of the site with its one-line definition, section by section', titleStyle: '', isFile: true }
 * ```
 */
export function agentAddressRows(catalog: Catalog): AgentAddressRow[] {
  const entry = entryById(catalog, EXAMPLE_ENTRY_ID)
  const variant =
    entry === undefined ? undefined : shownVariantsOf(catalog, entry)[0]
  // The examples are real addresses, or the page would send an agent to nothing
  if (entry === undefined || variant === undefined) {
    throw new Error(
      `The page "For agents" gives the entry "${EXAMPLE_ENTRY_ID}" and its first variant as its examples, and one of them is gone.`,
    )
  }
  const sectionFiles = sectionsWithPages(
    SECTIONS,
    [...catalog.entries, ...catalog.decisions].map((page) => page.address),
  ).map((section): [string, string] => [
    `${section.path}/llms-full.txt`,
    `Every page of the ${section.label} in one file`,
  ])
  const rows: [string, string][] = [
    [
      '/llms.txt',
      'Every page of the site with its one-line definition, section by section',
    ],
    ['/llms-full.txt', 'The Markdown of every page in one file'],
    ...sectionFiles,
    [
      markdownCopyAddress(entry.address),
      "One page as Markdown (add .md to any page's address): for an entry its definition, what it is used for, its variants with their addresses, its sources and its checks",
    ],
    [
      '/api/docs/pages.json',
      'Every page with its title, its address and the addresses of its Markdown and its JSON',
    ],
    [
      `/api/docs/pages${entry.address}.json`,
      'One page as JSON: its title, its definition, its addresses and its Markdown',
    ],
    [
      '/api/docs/navigation.json',
      'The page tree, each page with its title, its definition and its address',
    ],
    [
      '/openapi.json',
      'The OpenAPI description of those JSON routes and of the Markdown copies',
    ],
    [
      '/agent-readability.json',
      "A manifest of the agent-facing files the site has, with the pattern of a page's Markdown address",
    ],
    [
      VARIANTS_DATA_ADDRESS,
      'Every shown variant as JSON: its id, entry, platform, origin and the addresses of its JSON file, entry page and specimen',
    ],
    [
      variantDataAddress(variant.id),
      'One variant as JSON: its schema version, what its entry is used for, its checks, its platform and the addresses of its entry page and its specimen',
    ],
    [
      specimenAddress(variant.id),
      "The variant running on a page of its own, without the site's frame",
    ],
    [stillAddress(variant.id), 'The variant at rest, as a PNG picture'],
    [
      registryItemAddress(variant.id),
      'The variant as a registry item, which npx shadcn@latest add installs: its code, the packages it needs and where each file lands',
    ],
    [
      REGISTRY_INDEX_ADDRESS,
      "The registry's index: every variant's item, its files named",
    ],
  ]
  return rows.map(([address, note]) => ({
    title: address,
    titleParts: addressParts(address),
    address,
    note,
    titleStyle: '',
    isFile: true,
  }))
}

/**
 * Writes the list of addresses as Markdown, so that the page's Markdown copy carries the addresses and no component
 * tag.
 *
 * Blume calls it as the serializer of the {@link AgentAddresses} tag (`agents.markdownComponents` in `blume.config.ts`) for
 * `agents.md`, `llms-full.txt` and the search index; tests call it with the catalog on disk.
 *
 * @param catalog - The catalog.
 * @param siteUrl - The site's base address, or nothing while no domain is chosen.
 * @returns One line for each address: `- [address](absolute address): what it returns`.
 *
 * @example
 * ```ts
 * agentAddressesMarkdown(catalog, 'https://design-world.example').split('\n')[0]
 * // => '- [/llms.txt](https://design-world.example/llms.txt): Every page of the site with its one-line definition, section by section'
 * ```
 */
export function agentAddressesMarkdown(
  catalog: Catalog,
  siteUrl?: string,
): string {
  return agentAddressRows(catalog)
    .map(
      (row) =>
        `- ${markdownLink(row.title, absoluteAddress(row.address, siteUrl))}: ${row.note}`,
    )
    .join('\n')
}

/**
 * Blume's serializer for `<AgentAddresses />`: the list of addresses as Markdown, so that the page's `.md` copy holds
 * no component tag.
 *
 * `blume.config.ts` registers it under `agents.markdownComponents`; Blume calls it while it writes the page's
 * agent-facing Markdown.
 *
 * @returns The addresses as {@link agentAddressesMarkdown} writes them, from the catalog on disk.
 *
 * @example
 * ```ts
 * agentAddressesTag().startsWith('- [/llms.txt]') // => true
 * ```
 */
export function agentAddressesTag(): string {
  return agentAddressesMarkdown(loadCatalog(), siteUrlFrom(process.env))
}
