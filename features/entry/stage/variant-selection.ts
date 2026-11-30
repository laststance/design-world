import type { SpecimenWindow } from '../../../lib/specimen-window.ts'

import { VARIANT_ATTRIBUTE } from './variant-address.ts'

/** A variant as the selection styles need it: its id and the window it runs in. */
interface SelectableVariant {
  readonly id: string
  readonly window: SpecimenWindow
}

/** How the selected variant's tab looks: a white line under its name, so that the selection never rests on a shade
 * alone (the top bar marks the current section the same way). */
const SELECTED_TAB_DECLARATIONS =
  'color: var(--fg); text-decoration: underline 2px var(--fg); text-underline-offset: 5px;'

/** How the mark behind the selected tab looks, the segmented control's raised segment: it is the tab's `::before`, so
 * that it can slide to the tab pressed while the tab itself stays where it is. */
const SELECTED_MARK_DECLARATIONS =
  'background: var(--s4); box-shadow: inset 0 0 0 1px var(--line-2);'

/**
 * Writes the rules that show one variant on the stage according to the mark on `<html>`, which the inline head line
 * sets from the address before the first paint: every part of the other variants (`[data-variant-part]`) is hidden,
 * the variant's tab looks selected, and the stage takes the variant's window size. When the mark names none of the
 * entry's variants (no `?variant=`, an unknown or unpublished id), the first variant shows.
 *
 * The entry page's view calls it when the page renders; the first screen puts the rules in a `<style>` before the
 * stage, so they apply from the first paint, before the island hydrates and after.
 *
 * @param variants - The variants on the stage, the default first.
 * @returns The CSS, or an empty string when the stage shows no variant.
 *
 * @example
 * ```ts
 * variantSelectionStyles([{ id: 'drawer--overlay', window }, { id: 'drawer--push', window }]).split('\n')[0]
 * // => ':root:not([data-entry-variant="drawer--overlay"], [data-entry-variant="drawer--push"]) [data-variant-part]:not([data-variant-part="drawer--overlay"]) { display: none; }'
 * ```
 */
export function variantSelectionStyles(
  variants: readonly SelectableVariant[],
): string {
  const named = (variantId: string): string =>
    `[${VARIANT_ATTRIBUTE}=${JSON.stringify(variantId)}]`
  const scopes = variants.map((variant) => ({
    variant,
    scope: `:root${named(variant.id)}`,
  }))
  const [first] = variants
  // A stage without variants needs no rules
  if (first === undefined) {
    return ''
  }
  const noneNamed = `:root:not(${variants.map((variant) => named(variant.id)).join(', ')})`
  return [{ variant: first, scope: noneNamed }, ...scopes]
    .flatMap(({ variant, scope }) => {
      const id = JSON.stringify(variant.id)
      return [
        `${scope} [data-variant-part]:not([data-variant-part=${id}]) { display: none; }`,
        `${scope} [data-variant-tab=${id}] { ${SELECTED_TAB_DECLARATIONS} }`,
        `${scope} [data-variant-tab=${id}]::before { ${SELECTED_MARK_DECLARATIONS} }`,
        `${scope} [data-entry-stage] { --window-width: ${variant.window.widthPx}; --window-height: ${variant.window.heightPx}; }`,
      ]
    })
    .join('\n')
}
