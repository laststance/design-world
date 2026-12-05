/**
 * The Tailwind classes of the key of named states, which the specimens that name their states share. Only those
 * specimens load this file, so a build that shows none of them holds no rule of these classes (`class-names.ts` says
 * why).
 */

/** The key of the named states: a list of samples, each beside its name and a sentence. */
export const STATE_LIST_CLASS = 'grid gap-3 md:grid-cols-2 lg:grid-cols-3'

/** One state of the key: its sample above its words on a phone, beside them from 640 px up. */
export const STATE_ITEM_CLASS =
  'grid gap-2 rounded-lg border border-white/10 bg-neutral-900/50 p-3 sm:grid-cols-[9.5rem_1fr] sm:items-start'

/** The key of states in one column, for a page that is narrower than three samples side by side. */
export const STATE_STACKED_LIST_CLASS = 'grid gap-3'

/** One state of a stacked key: its sample above its words at every width, so that a sample may be as wide as the column. */
export const STATE_STACKED_ITEM_CLASS =
  'grid gap-2 rounded-lg border border-white/10 bg-neutral-900/50 p-3'

/**
 * One state of the key whose sample is too wide for a column beside the words (a form with its rules or its messages):
 * the sample stands above its name and its sentence, at the item's whole width.
 */
export const STATE_ITEM_ABOVE_CLASS =
  'grid gap-3 rounded-lg border border-white/10 bg-neutral-900/50 p-3 content-start'
