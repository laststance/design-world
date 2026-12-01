/** Milliseconds in one day of the UTC calendar, which has no daylight-saving shifts. */
const MS_PER_DAY = 86_400_000

/** A calendar day written the ISO way, `YYYY-MM-DD`. */
const ISO_DAY = /^(?<year>\d{4})-(?<month>\d{2})-(?<day>\d{2})$/u

/** How a day is written for readers: "Nov 24, 2026". Fixed to UTC so that a build gives the same words anywhere. */
const READER_DAY_FORMAT = new Intl.DateTimeFormat('en-US', {
  timeZone: 'UTC',
  month: 'short',
  day: 'numeric',
  year: 'numeric',
})

/**
 * Counts the UTC days from 1970-01-01 to a calendar day, so that two days can be compared and subtracted as numbers.
 *
 * The rule on `lastSeen` and {@link linkState} call it on the days that sources carry; they get the day of "now"
 * from {@link utcDayNumberOf}.
 *
 * @param isoDay - A day written `YYYY-MM-DD`.
 * @returns The number of whole days since 1970-01-01 (UTC); 0 for 1970-01-01 itself.
 * @throws When `isoDay` is not written `YYYY-MM-DD`; the message quotes it.
 *
 * @example
 * ```ts
 * utcDayNumber('1970-01-02') // => 1
 * utcDayNumber('2026-11-30') // => 20787
 * ```
 */
export function utcDayNumber(isoDay: string): number {
  const parts = ISO_DAY.exec(isoDay)?.groups
  // Only the ISO form is read: anything else would be guessed at by Date.parse
  if (!parts?.year || !parts.month || !parts.day) {
    throw new Error(`"${isoDay}" is not a day written YYYY-MM-DD.`)
  }
  return (
    Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day)) /
    MS_PER_DAY
  )
}

/**
 * Counts the UTC days from 1970-01-01 to the day an instant falls on, so that "today" can be compared with a day.
 *
 * Callers pass the instant in (a build passes the one moment it took for all its pages, {@link takeBuildMoment});
 * nothing here reads the clock.
 *
 * @param instant - Any moment; only its UTC calendar day counts.
 * @returns The number of whole UTC days since 1970-01-01.
 *
 * @example
 * ```ts
 * utcDayNumberOf(new Date('2026-11-30T23:59:59Z')) // => 20787
 * utcDayNumberOf(new Date('2026-12-01T00:00:00Z')) // => 20788
 * ```
 */
export function utcDayNumberOf(instant: Date): number {
  return Math.floor(instant.getTime() / MS_PER_DAY)
}

/**
 * Writes a calendar day the way pages show it to readers.
 *
 * {@link linkState} calls it for the words of a source's state.
 *
 * @param isoDay - A day written `YYYY-MM-DD`.
 * @returns The day as "Mon D, YYYY" in English.
 * @throws When `isoDay` is not written `YYYY-MM-DD`.
 *
 * @example
 * ```ts
 * formatReaderDay('2026-11-24') // => 'Nov 24, 2026'
 * ```
 */
export function formatReaderDay(isoDay: string): string {
  return READER_DAY_FORMAT.format(utcDayNumber(isoDay) * MS_PER_DAY)
}
