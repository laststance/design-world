/**
 * The Tailwind classes of the key of named states, which the specimens that name their states share. Only those
 * specimens load this file, so a build that shows none of them holds no rule of these classes (`class-names.ts` says
 * why).
 */

/**
 * The key of the named states: a list of states in as many columns as the room the list has holds, each at least 19rem
 * wide. The columns count the list's own width and not the window's, so that a key that stands beside a panel (the push
 * and inline drawers) is no narrower than a key that has the page to itself.
 */
export const STATE_LIST_CLASS =
  'grid grid-cols-[repeat(auto-fill,minmax(min(100%,19rem),1fr))] gap-x-4 gap-y-6'

/**
 * One state of the key: its sample over its words, in the width of its column, under a hairline. It is no card: the
 * samples keep the radius of the thing they show (4 to 16px), and no outer radius would be concentric with all of them
 * (`DESIGN.md`, "Specimens: feedback, motion and states"). A state is as tall as its own words, so a short one leaves
 * no empty room under it.
 */
export const STATE_ITEM_CLASS =
  'grid content-start gap-3 border-t border-white/10 pt-3 [&>div:first-child]:min-w-0'

/** The words of a state: a name and a sentence, at the measure a sentence of the key reads at. */
export const STATE_WORDS_CLASS = 'max-w-[60ch]'
