import { twelveColumnSpans } from '../../lib/balanced-rows.ts'

/**
 * The Tailwind classes of the key of named states, which the specimens that name their states share. Only those
 * specimens load this file, so a build that shows none of them holds no rule of these classes (`class-names.ts` says
 * why).
 */

/**
 * The key of the named states: a twelve-column container grid whose items share balanced rows at each width threshold
 * (`37rem` for up to 2 columns, `56rem` for up to 3, `75rem` for up to 4 — each column at least 18rem wide, matching
 * `DESIGN.md`, "State key"). The columns count the key's own width and not the window's, so a key beside a panel (the
 * push and inline drawers) or in a narrow column lays itself out by the room it has, and no row leaves one state alone
 * unless it spans the whole row. Each state is as tall as its own sample and words (`items-start`), never stretched to
 * the tallest state of its row (`Y7`).
 */
export const STATE_LIST_CLASS =
  'grid grid-cols-1 @[37rem]:grid-cols-12 items-start gap-x-4 gap-y-6'

/**
 * One state of the key: its sample over its words, in the whole width of its column, under a hairline. It is no card:
 * the samples keep the radius of the thing they show (4 to 16px), no outer radius would be concentric with all of them
 * (the review of #143, `W8`; `DESIGN.md`, "State key"), and a state is as tall as its own words, so that a short one
 * beside a long one leaves no empty room under a surface (`Y7`).
 */
const STATE_ITEM_CLASS =
  'grid grid-cols-[minmax(0,1fr)] content-start gap-3 border-t border-white/10 pt-3'

/** The words of a state: its name and its sentence, which stop at 32rem (about 70 letters) in a wide column. */
export const STATE_WORDS_CLASS = 'max-w-[32rem]'

/** Static Tailwind classes for each twelve-column span at 37rem (up to 2 columns), written whole for Tailwind's scanner. */
const SPAN_TWO_CLASS: Readonly<Record<number, string>> = {
  6: '@[37rem]:col-span-6',
  12: '@[37rem]:col-span-12',
}

/** Static Tailwind classes for each twelve-column span at 56rem (up to 3 columns), written whole for Tailwind's scanner. */
const SPAN_THREE_CLASS: Readonly<Record<number, string>> = {
  4: '@[56rem]:col-span-4',
  6: '@[56rem]:col-span-6',
  12: '@[56rem]:col-span-12',
}

/** Static Tailwind classes for each twelve-column span at 75rem (up to 4 columns), written whole for Tailwind's scanner. */
const SPAN_FOUR_CLASS: Readonly<Record<number, string>> = {
  3: '@[75rem]:col-span-3',
  4: '@[75rem]:col-span-4',
  6: '@[75rem]:col-span-6',
  12: '@[75rem]:col-span-12',
}

/**
 * Gives the classes of one state item of a key so its row stays balanced at 2, 3 and 4 columns with no lone state on
 * the last row (issue #341; `DESIGN.md`, "State key").
 *
 * Called by {@link StateKeyList} for each state in its list.
 *
 * @param index - The state's zero-based position in the list.
 * @param count - The total number of states in the list.
 * @returns The item's class list, combining {@link STATE_ITEM_CLASS} with its balanced column spans.
 *
 * @example
 * ```ts
 * stateItemClassOf(6, 7)
 * // => '... @[37rem]:col-span-12 @[56rem]:col-span-6 @[75rem]:col-span-4'
 * ```
 */
export function stateItemClassOf(index: number, count: number): string {
  const two = SPAN_TWO_CLASS[twelveColumnSpans(count, 2)[index] ?? 12]
  const three = SPAN_THREE_CLASS[twelveColumnSpans(count, 3)[index] ?? 12]
  const four = SPAN_FOUR_CLASS[twelveColumnSpans(count, 4)[index] ?? 12]
  return [STATE_ITEM_CLASS, two, three, four].filter(Boolean).join(' ')
}
