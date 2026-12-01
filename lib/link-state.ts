import type { Source } from './schemas.ts'
import { formatReaderDay, utcDayNumber, utcDayNumberOf } from './utc-day.ts'

/** After this many days a source the owner opened is due another look: pages move and rename their headings. */
const STALE_AFTER_DAYS = 180

/** The words of a source the owner has not opened yet. */
const NOT_OPENED_WORDS = 'Not yet opened by the owner'

/**
 * Where a source stands with the owner, and the words a page shows for it:
 * - `not-opened`: no `lastSeen` yet;
 * - `seen`: opened on `seenOn`, at most {@link STALE_AFTER_DAYS} days ago;
 * - `stale`: opened on `seenOn`, longer ago than that.
 */
export type LinkState =
  | { readonly kind: 'not-opened'; readonly words: typeof NOT_OPENED_WORDS }
  | {
      readonly kind: 'seen' | 'stale'
      readonly words: `Seen ${string}`
      readonly seenOn: string
    }

/**
 * Tells where a source stands with the owner, so that an entry page and its Markdown copy show whether its link was
 * checked and how long ago.
 *
 * The entry page's view and its Markdown copy call it for every Read and See source, with the moment of the build;
 * it reads no clock itself.
 *
 * @param source - The source; only its `lastSeen` counts.
 * @param today - The moment to judge from; only its UTC day counts.
 * @returns
 * - `{ kind: 'not-opened', words: 'Not yet opened by the owner' }` without a `lastSeen`
 * - `{ kind: 'seen', words: 'Seen Nov 24, 2026', seenOn }` when it was seen at most 180 days before `today`
 * - `{ kind: 'stale', words: 'Seen May 1, 2026, over 180 days ago', seenOn }` when it was seen longer ago
 * @throws When `lastSeen` is not written `YYYY-MM-DD` (the schema refuses such a value first).
 *
 * @example
 * ```ts
 * linkState({}, new Date('2026-11-30T00:00:00Z')).words // => 'Not yet opened by the owner'
 * linkState({ lastSeen: '2026-11-24' }, new Date('2026-11-30T00:00:00Z')).words // => 'Seen Nov 24, 2026'
 * ```
 */
export function linkState(
  source: Pick<Source, 'lastSeen'>,
  today: Date,
): LinkState {
  const { lastSeen } = source
  // A source nobody has opened yet has no date to show
  if (lastSeen === undefined) {
    return { kind: 'not-opened', words: NOT_OPENED_WORDS }
  }
  const daysSinceSeen = utcDayNumberOf(today) - utcDayNumber(lastSeen)
  const seenOnWords = formatReaderDay(lastSeen)
  // Past the limit the date stays, with a note that it is old
  if (daysSinceSeen > STALE_AFTER_DAYS) {
    return {
      kind: 'stale',
      words: `Seen ${seenOnWords}, over ${STALE_AFTER_DAYS} days ago`,
      seenOn: lastSeen,
    }
  }
  return { kind: 'seen', words: `Seen ${seenOnWords}`, seenOn: lastSeen }
}
