import type { ComponentMarkdownContext } from 'blume'

import { buildMomentOf } from '../../lib/build-moment.ts'
import {
  absoluteAddress,
  comparedVariantsOf,
  decisionTitled,
  entryOnVariantAddress,
  loadCatalog,
  variantDataAddress,
} from '../../lib/catalog.ts'
import type { Catalog, Decision } from '../../lib/catalog.ts'
import { linkState } from '../../lib/link-state.ts'
import { markdownLink, markdownQuote } from '../../lib/markdown.ts'
import { siteUrlFrom } from '../../lib/site.ts'

/**
 * Writes a decision as Markdown for the page's copy: the decision in one sentence, its question, each variant with
 * when to choose it, its address on its entry's page, its JSON file and its Prompt, then the article as it is
 * written, the sources with where each stands with the owner, and the checks.
 *
 * {@link decisionPageMarkdown} calls it while Blume writes a decision's Markdown copy.
 *
 * @param catalog - The catalog.
 * @param decision - The decision.
 * @param article - The decision's article as Markdown, its components converted.
 * @param today - The day the sources' states are judged from: the build's moment.
 * @param siteUrl - The site's base address; without one the addresses stay root-relative.
 * @returns The Markdown, without the page's title.
 *
 * @example
 * ```ts
 * decisionMarkdown(catalog, decision, 'The two drawers look alike at rest.', new Date()).split('\n')[2]
 * // => 'Question: Does the page behind the drawer stay usable while the drawer is open?'
 * ```
 */
export function decisionMarkdown(
  catalog: Catalog,
  decision: Decision,
  article: string,
  today: Date,
  siteUrl?: string,
): string {
  const variantBlocks = comparedVariantsOf(catalog, decision).flatMap(
    ({ variant, entry, chooseWhen }) => [
      `### ${variant.title}`,
      [
        `Choose when: ${chooseWhen}`,
        `Address: ${absoluteAddress(entryOnVariantAddress(entry, variant.id), siteUrl)}`,
        `Data: ${absoluteAddress(variantDataAddress(variant.id), siteUrl)}`,
      ].join('\n\n'),
      'Prompt:',
      markdownQuote(variant.prompt),
    ],
  )
  const sourceItems = decision.read.map(
    (source) =>
      `- ${markdownLink(source.title, source.url)} (${source.publisher}, ${source.kind}). Look for: ${source.lookFor}. ${linkState(source, today).words}.`,
  )
  return [
    decision.description,
    `Question: ${decision.question}`,
    '## Choose',
    ...variantBlocks,
    article.trim(),
    '## Read',
    sourceItems.join('\n'),
    '## Check',
    decision.checks.map((check) => `- ${check}`).join('\n'),
  ].join('\n\n')
}

/**
 * The Markdown form of the `<DecisionPage>` tag: the serializer Blume calls while it writes the Markdown copy of each
 * decision's page. Blume hands a serializer the page's frontmatter and the tag's body, not the page's file, so the
 * decision is found by its title, which the catalog keeps unique among decisions.
 *
 * @param context - What Blume hands a serializer: the page's frontmatter and the article inside the tag.
 * @returns The decision as Markdown ({@link decisionMarkdown}).
 * @throws When the page's title is no decision's: the tag belongs in a decision's file only.
 *
 * @example
 * ```ts
 * decisionPageMarkdown({ frontmatter: { title: 'A drawer over the page or beside it?' }, children: '…' })
 * // => 'An overlay drawer takes the page away while it is open …'
 * ```
 */
export function decisionPageMarkdown(
  context: Pick<ComponentMarkdownContext, 'children' | 'frontmatter'>,
): string {
  const catalog = loadCatalog()
  const { title } = context.frontmatter
  const decision =
    typeof title === 'string' ? decisionTitled(catalog, title) : undefined
  // The tag belongs on a decision's page only; anywhere else the copy would be wrong
  if (!decision) {
    throw new Error(
      `<DecisionPage> is on a page titled ${JSON.stringify(title)}, which is no decision. It belongs in the files under content/decisions/ with type: decision.`,
    )
  }
  return decisionMarkdown(
    catalog,
    decision,
    context.children,
    buildMomentOf(process.env),
    siteUrlFrom(process.env),
  )
}
