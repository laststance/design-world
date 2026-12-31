import { absoluteAddress, loadCatalog } from '../../lib/catalog.ts'
import type { Catalog } from '../../lib/catalog.ts'
import { markdownLink } from '../../lib/markdown.ts'
import { siteUrlFrom } from '../../lib/site.ts'
import {
  decisionLinksList,
  liveContentsList,
} from '../indexes/index-markdown.ts'

import { HOME_PARTS_LABEL, homePartsView } from './home-parts-view.ts'
import {
  HOME_ATLAS_HEADING,
  homeAgentsPanel,
  homeOpening,
  homeWorkedExamples,
  WORKED_EXAMPLE_LABEL,
} from './home-view.ts'

/**
 * Writes the home page's worked example as Markdown: its label, the description in quotes and the name it returns, linked
 * to the entry on the variant whose still the page shows. The page picks one of several on each visit; the copy, and with
 * it the search index, always holds the first, which the server draws. Nothing stands while the page draws no example.
 *
 * {@link homePageList} calls it; tests call it with plain catalogs.
 *
 * @param catalog - The catalog.
 * @param siteUrl - The site's base address, or nothing while no domain is chosen.
 * @returns One line; an empty string while no example is published.
 *
 * @example
 * ```ts
 * workedExampleLine(catalog)
 * // => 'For example, "panel that slides out from the right edge": [Drawer](/atlas/components/drawer?variant=drawer--overlay)'
 * ```
 */
function workedExampleLine(catalog: Catalog, siteUrl?: string): string {
  const [example] = homeWorkedExamples(catalog)
  // A page that draws no example has no words about it
  if (example === undefined) {
    return ''
  }
  return `${WORKED_EXAMPLE_LABEL}, "${example.description}": ${markdownLink(example.name, absoluteAddress(example.address, siteUrl))}`
}

/**
 * Writes the panel that closes the home page as Markdown: its heading, its sentence and the link to the page for agents.
 * Nothing stands while the page draws no panel.
 *
 * {@link homePageList} calls it; tests call it with plain catalogs.
 *
 * @param catalog - The catalog.
 * @param siteUrl - The site's base address, or nothing while no domain is chosen.
 * @returns The Markdown section; an empty string while the page for agents is not live.
 *
 * @example
 * ```ts
 * agentsPanelSection(catalog)
 * // => '## For agents\n\nA coding agent can read any page as Markdown, ...\n\n- [For agents](/agents)'
 * ```
 */
function agentsPanelSection(catalog: Catalog, siteUrl?: string): string {
  const panel = homeAgentsPanel(catalog)
  // A page that draws no panel has no words about it
  if (panel === null) {
    return ''
  }
  return `## ${panel.title}\n\n${panel.sentence}\n\n- ${markdownLink(panel.title, absoluteAddress(panel.address, siteUrl))}`
}

/**
 * Writes the home page's stage as Markdown: the stage's label, then each part linked to its entry by name, with its
 * definition, which are the words the page's caption shows as the reader reaches the part. Nothing stands while no part
 * is published, as the page draws no stage.
 *
 * {@link homePageList} calls it; tests call it with plain catalogs.
 *
 * @param catalog - The catalog.
 * @param siteUrl - The site's base address, or nothing while no domain is chosen.
 * @returns The label and a Markdown list of the parts; an empty string while no part is published.
 *
 * @example
 * ```ts
 * homePartsList(catalog).split('\n')[2]
 * // => '- [Segmented control](/atlas/components/segmented-control): A segmented control is one connected bar of ...'
 * ```
 */
export function homePartsList(catalog: Catalog, siteUrl?: string): string {
  const { parts } = homePartsView(catalog)
  // A page that draws no stage has no words about it
  if (parts.length === 0) {
    return ''
  }
  const items = parts
    .map(
      (part) =>
        `- ${markdownLink(part.name, absoluteAddress(part.address, siteUrl))}: ${part.definition}`,
    )
    .join('\n')
  return `${HOME_PARTS_LABEL}:\n\n${items}`
}

/**
 * Writes the home page as Markdown, in the order the page shows it: the facts, the places its pills lead to, the worked
 * example, the stage's parts with their definitions, the "Atlas" list of areas with their sentences (led into by the
 * directions about an entry page), the newest decisions and the panel for agents. Every block stands only where the page shows it, so that the copy says what the page says and holds no
 * component tag, and its addresses are absolute once the site has a base address.
 *
 * {@link homePageMarkdown} calls it for the `.md` copy Blume writes beside the page (and for `llms-full.txt` and the
 * search index); tests call it with a catalog of plain objects.
 *
 * @param catalog - The catalog.
 * @param siteUrl - The site's base address, or nothing while no domain is chosen.
 * @returns The Markdown that replaces `<HomePage />` in the copy.
 *
 * @example
 * ```ts
 * homePageList(catalog).includes('## Atlas') // => true
 * ```
 */
export function homePageList(catalog: Catalog, siteUrl?: string): string {
  const { facts, actions } = homeOpening(catalog)
  const blocks = [
    facts.join(' · '),
    actions
      .map(
        (action) =>
          `- ${markdownLink(action.label, absoluteAddress(action.address, siteUrl))}`,
      )
      .join('\n'),
    workedExampleLine(catalog, siteUrl),
    homePartsList(catalog, siteUrl),
    `## ${HOME_ATLAS_HEADING}\n\n${liveContentsList(catalog, siteUrl)}`,
    decisionLinksList(catalog, siteUrl),
    agentsPanelSection(catalog, siteUrl),
  ]
  // A block the page does not show leaves no blank lines behind
  return blocks.filter((block) => block !== '').join('\n\n')
}

/**
 * Blume's serializer for `<HomePage />`: it turns the tag into the page's Markdown, so that the home page's `.md` copy,
 * `llms-full.txt` and the search index carry the page instead of a component tag.
 *
 * `blume.config.ts` registers it under `agents.markdownComponents`; Blume calls it while it writes the agent-facing
 * Markdown of the home page.
 *
 * @returns The home page's Markdown (see {@link homePageList}).
 *
 * @example
 * ```ts
 * homePageMarkdown().startsWith('345 entries in 14 areas') // => true
 * ```
 */
export function homePageMarkdown(): string {
  return homePageList(loadCatalog(), siteUrlFrom(process.env))
}
