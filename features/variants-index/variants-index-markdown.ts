import {
  absoluteAddress,
  entryOnVariantAddress,
  loadCatalog,
  variantDataAddress,
  VARIANTS_DATA_ADDRESS,
  variantsNewestFirst,
} from '../../lib/catalog.ts'
import type { Catalog } from '../../lib/catalog.ts'
import { markdownLink } from '../../lib/markdown.ts'
import { AREA_LABELS } from '../../lib/schemas.ts'
import { siteUrlFrom } from '../../lib/site.ts'
import { NOTHING_PUBLISHED } from '../indexes/index-lists.ts'

import { VARIANTS_INDEX_LEAD } from './variants-index-view.ts'

/**
 * Writes the Variants index as Markdown, newest first: the lead, a link to the JSON variant index (`/variants.json`),
 * and each shown variant linked with its entry, area, origin, platform, the day it was added (which orders the list) and
 * JSON file address; or the empty state while no variant is published.
 *
 * {@link variantsIndexMarkdown} calls it for the Variants index's Markdown copy; tests call it with plain catalogs.
 *
 * @param catalog - The catalog.
 * @param siteUrl - The site's base address, or nothing while no domain is chosen.
 * @returns The Variants index as Markdown, or "Nothing is published yet."
 *
 * @example
 * ```ts
 * variantsIndexList(catalog).includes('/variants.json') // => true
 * ```
 */
export function variantsIndexList(catalog: Catalog, siteUrl?: string): string {
  const variants = variantsNewestFirst(catalog)
  // Without a published variant the copy says what the page says
  if (variants.length === 0) {
    return NOTHING_PUBLISHED
  }
  const indexAddress = absoluteAddress(VARIANTS_DATA_ADDRESS, siteUrl)
  const items = variants
    .map(({ entry, variant }) => {
      const address = absoluteAddress(
        entryOnVariantAddress(entry, variant.id),
        siteUrl,
      )
      const dataAddress = absoluteAddress(
        variantDataAddress(variant.id),
        siteUrl,
      )
      return `- ${markdownLink(`${entry.title} · ${variant.title}`, address)}: ${AREA_LABELS[entry.area]}, ${variant.origin}, ${variant.platform}, added ${variant.added}. Data: ${dataAddress}`
    })
    .join('\n')
  return [
    VARIANTS_INDEX_LEAD,
    `JSON index: ${markdownLink(VARIANTS_DATA_ADDRESS, indexAddress)}`,
    items,
  ].join('\n\n')
}

/**
 * Blume's serializer for `<VariantsIndex />`: the Variants index as Markdown, so that `/variants.md` and `llms.txt`
 * carry every shown variant with its entry and platform and no component tag.
 *
 * `blume.config.ts` registers it under `agents.markdownComponents`.
 *
 * @returns The Variants index as Markdown (see {@link variantsIndexList}).
 *
 * @example
 * ```ts
 * variantsIndexMarkdown().includes('/variants/') // => true
 * ```
 */
export function variantsIndexMarkdown(): string {
  return variantsIndexList(loadCatalog(), siteUrlFrom(process.env))
}
