/**
 * The Tailwind classes of the achievement badge specimen. Only that specimen loads this file, so a build that shows
 * none of it holds no rule of these classes (`../shared/class-names.ts` says why).
 *
 * Each look of a badge is written once, whole, in a record keyed by the badge's status: a Tailwind class has to
 * appear whole in a source file, and the record lets the live card and the pinned sample of the state key draw the
 * same look.
 */

import type { BadgeStatus } from './badge-model.ts'

/** The grid of badges: one column on a phone, two from 640 px up. */
export const BADGE_LIST_CLASS = 'grid gap-3 sm:grid-cols-2'

/** The shape every badge card shares, whatever its status. */
export const BADGE_CARD_BASE_CLASS =
  'relative flex min-w-0 gap-3 overflow-hidden rounded-xl border p-3 sm:p-4'

/** The paint of a badge card for each status: dim and dashed while locked, lit while unlocked, ringed while new. */
export const BADGE_CARD_CLASS: Readonly<Record<BadgeStatus, string>> = {
  locked: 'border-dashed border-white/15 bg-neutral-900/40',
  'in-progress': 'border-sky-300/40 bg-neutral-900/70',
  unlocked: 'border-amber-300/40 bg-neutral-900',
  'just-unlocked':
    'border-amber-300 bg-neutral-900 ring-2 ring-amber-300 ring-offset-2 ring-offset-neutral-950',
  hidden: 'border-dashed border-white/20 bg-neutral-900/40',
}

/** The colour of a badge's picture for each status: grey while locked, sky while in progress, amber once earned. */
export const BADGE_GLYPH_CLASS: Readonly<Record<BadgeStatus, string>> = {
  locked: 'text-neutral-500',
  'in-progress': 'text-sky-300',
  unlocked: 'text-amber-300',
  'just-unlocked': 'text-amber-200',
  hidden: 'text-neutral-400',
}

/** The words that name a status, as a small pill. The pill says the status in words, so colour is never the only sign. */
export const STATUS_PILL_CLASS: Readonly<Record<BadgeStatus, string>> = {
  locked: 'border-white/20 text-neutral-300',
  'in-progress': 'border-sky-300/50 text-sky-200',
  unlocked: 'border-amber-300/50 text-amber-200',
  'just-unlocked': 'border-amber-200 bg-amber-200 text-neutral-950',
  hidden: 'border-white/25 text-neutral-300',
}

/** The shape of the status pill; its "1 of 4" changes in place and the pill takes its width from its words, so its figures are tabular. */
export const STATUS_PILL_BASE_CLASS =
  'inline-flex w-fit items-center rounded-full border px-2 py-0.5 font-medium tabular-nums'

/** The groove a badge's progress fills. */
export const PROGRESS_TRACK_CLASS =
  'h-2 w-full overflow-hidden rounded-full bg-white/10'

/**
 * The fill of a badge's progress: a pill as wide as the groove that slides in from the left by the share still to come
 * (`translate` is set from the count, and the groove clips what has not arrived), so that its round end stays round
 * and the page is never laid out again. It eases only when motion is allowed.
 */
export const PROGRESS_FILL_CLASS =
  'h-full w-full rounded-full motion-safe:transition-[translate] motion-safe:duration-300'

/** The colour of the fill of a badge that is still filling. */
export const PROGRESS_ACTIVE_CLASS = 'bg-sky-300'

/** The colour of the fill of a badge that reached its target. */
export const PROGRESS_DONE_CLASS = 'bg-amber-300'

/** The band of light that crosses a badge when it unlocks: it rests see-through, and the script moves it. */
export const SHINE_CLASS =
  'pointer-events-none absolute inset-y-0 -left-1/2 w-1/3 -skew-x-12 bg-gradient-to-r from-transparent via-white/50 to-transparent opacity-0'

/** The same band held still part way across a sample of the state key, as a picture of the shine. */
export const SAMPLE_SHINE_CLASS =
  'pointer-events-none absolute inset-y-0 left-1/3 w-1/4 -skew-x-12 bg-gradient-to-r from-transparent via-white/40 to-transparent'

/** The "New" tag on a badge the latest action unlocked. */
export const NEW_TAG_CLASS =
  'inline-flex items-center rounded-full bg-amber-300 px-2 py-0.5 text-xs font-semibold text-neutral-950'

/** The row of counts and the buttons above the badges. */
export const COUNTS_CLASS =
  'flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-neutral-200'

/** A badge on a sample of the state key: smaller than the live one, which a sample is not for pressing. */
export const SAMPLE_CARD_CLASS =
  'relative flex min-w-0 flex-col items-start gap-2 overflow-hidden rounded-lg border p-2'
