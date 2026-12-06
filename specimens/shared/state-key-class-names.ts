/**
 * The Tailwind classes of the key of named states, which the specimens that name their states share. Only those
 * specimens load this file, so a build that shows none of them holds no rule of these classes (`class-names.ts` says
 * why).
 */

/**
 * The key of the named states: a list of states in as many columns as the room the list has holds, each at least 18rem
 * wide. The columns count the list's own width and not the window's, so that a key that stands beside a panel (the push
 * and inline drawers) or in a narrow column is laid out by the room it has, and a sample is never squeezed into a
 * column beside its words (the review of #185, `P1`; the review of #187, `pr187-mi-15`). Each state is as tall as its own sample and words
 * (`items-start`), never stretched to the tallest state of its row (`Y7`).
 */
export const STATE_LIST_CLASS =
  'grid grid-cols-[repeat(auto-fill,minmax(min(100%,18rem),1fr))] items-start gap-x-4 gap-y-6'

/**
 * One state of the key: its sample over its words, in the whole width of its column, under a hairline. It is no card:
 * the samples keep the radius of the thing they show (4 to 16px), no outer radius would be concentric with all of them
 * (the review of #143, `W8`; `DESIGN.md`, "State key"), and a state is as tall as its own words, so that a short one
 * beside a long one leaves no empty room under a surface (`Y7`).
 */
export const STATE_ITEM_CLASS =
  'grid grid-cols-[minmax(0,1fr)] content-start gap-3 border-t border-white/10 pt-3'

/** The words of a state: its name and its sentence, which stop at 32rem (about 70 letters) in a wide column. */
export const STATE_WORDS_CLASS = 'max-w-[32rem]'
