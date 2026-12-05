import { absoluteAddress, loadCatalog } from '../../lib/catalog.ts'
import type { Catalog } from '../../lib/catalog.ts'
import { markdownLink } from '../../lib/markdown.ts'
import { siteUrlFrom } from '../../lib/site.ts'
import { entryPageDirections } from '../indexes/index-lists.ts'
import {
  decisionLinksList,
  liveContentsList,
} from '../indexes/index-markdown.ts'

import { HOME_STILLS_LABEL, homeOpening, homeStills } from './home-view.ts'

/**
 * Writes the home page as Markdown, in the order the page shows it: the facts, the places its pills lead to, the stills'
 * entries, the directions about an entry page, the "Pattern library" of areas with their sentences and the newest
 * decisions. Every block stands only where the page shows it, so that the copy says what the page says and holds no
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
 * homePageList(catalog).includes('## Pattern library') // => true
 * ```
 */
export function homePageList(catalog: Catalog, siteUrl?: string): string {
  const { facts, actions } = homeOpening(catalog)
  const stills = homeStills(catalog)
  const directions = entryPageDirections(catalog)
  const blocks = [
    facts.join(' · '),
    actions
      .map(
        (action) =>
          `- ${markdownLink(action.label, absoluteAddress(action.address, siteUrl))}`,
      )
      .join('\n'),
    stills.length === 0
      ? ''
      : [
          `${HOME_STILLS_LABEL}:`,
          '',
          ...stills.map(
            (tile) =>
              `- ${markdownLink(tile.title, absoluteAddress(tile.address, siteUrl))} (${tile.meta})`,
          ),
        ].join('\n'),
    directions ?? '',
    `## Pattern library\n\n${liveContentsList(catalog, siteUrl)}`,
    decisionLinksList(catalog, siteUrl),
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
