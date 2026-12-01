import { z } from 'zod'

import { buildMomentOr } from './build-moment.ts'
import { SPECIMEN_STATES } from './specimen-states.ts'
import { utcDayNumber, utcDayNumberOf } from './utc-day.ts'

/**
 * The twelve areas of the Atlas, in the order every list shows them. An entry's `area` is one of them, and the
 * entry's file lives in the folder of that name under `content/atlas/`.
 */
export const AREA_IDS = [
  'components',
  'patterns',
  'layout',
  'typography',
  'color',
  'motion',
  'effects',
  'styles',
  'pages',
  'ux',
  'accessibility',
  'systems',
] as const

/** One area of the Atlas, by its id (the folder name and the last part of its address). */
export type AreaId = (typeof AREA_IDS)[number]

/** The name each area goes by on the site. */
export const AREA_LABELS: Readonly<Record<AreaId, string>> = {
  components: 'Components',
  patterns: 'Patterns',
  layout: 'Layout',
  typography: 'Typography',
  color: 'Color',
  motion: 'Motion',
  effects: 'Effects',
  styles: 'Styles',
  pages: 'Pages',
  ux: 'UX',
  accessibility: 'Accessibility',
  systems: 'Systems',
}

/** An area id, as an entry's `area` key and the area index's `<AreaEntries area="...">` give it. */
export const AREA = z.enum(AREA_IDS)

/** Words a reader sees: never empty, never only spaces. */
const TEXT = z.string().trim().min(1)

/** Text that has to fit on one line, such as the reason a variant was kept. */
const ONE_LINE = TEXT.regex(/^[^\r\n]+$/u, {
  error: 'Keep it to one line.',
})

/**
 * An entry's id: its file name, lowercase words joined by single hyphens, starting with a letter. A leading
 * digit is refused because Blume would read it as an ordering prefix and drop it from the page's address.
 */
export const ENTRY_ID = z.string().regex(/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/u, {
  error:
    'An entry id is lowercase words joined by single hyphens, starting with a letter.',
})

/** A variant's id: its entry's id, two hyphens, and a slug of its own (`drawer--overlay`). It never changes once published. */
export const VARIANT_ID = z
  .string()
  .regex(/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*--[a-z0-9]+(?:-[a-z0-9]+)*$/u, {
    error:
      'A variant id is the entry id, two hyphens and a slug of lowercase words joined by single hyphens.',
  })

/** An address on the web that a reader can open. */
const WEB_ADDRESS = z.url({
  protocol: /^https?$/u,
  error: 'Give the full address, starting with https:// or http://.',
})

/** Days by which a `lastSeen` may run ahead of the build's UTC day: the owner's clock is nine hours ahead of CI. */
const LAST_SEEN_LEEWAY_DAYS = 1

/**
 * Tells whether a day is no later than tomorrow in UTC, which is the latest day the owner can have opened a source
 * on when a build runs: the owner's clock is up to a day ahead of the build machine's.
 *
 * The `lastSeen` rule of {@link SOURCE} calls it whenever a frontmatter is checked, with the build's moment, or the
 * clock's outside a build and in the dev server, which takes no moment unless it is given one ({@link buildMomentOr});
 * tests pass fixed moments.
 *
 * @param isoDay - The day to judge, written `YYYY-MM-DD`.
 * @param now - The moment the check judges from; only its UTC day counts.
 * @returns
 * - `true` for any day up to and including tomorrow (UTC)
 * - `false` for the day after tomorrow and later
 * @throws When `isoDay` is not written `YYYY-MM-DD`.
 *
 * @example
 * ```ts
 * isNotLaterThanTomorrow('2026-12-01', new Date('2026-11-30T12:00:00Z')) // => true
 * isNotLaterThanTomorrow('2026-12-02', new Date('2026-11-30T12:00:00Z')) // => false
 * ```
 */
export function isNotLaterThanTomorrow(isoDay: string, now: Date): boolean {
  return utcDayNumber(isoDay) <= utcDayNumberOf(now) + LAST_SEEN_LEEWAY_DAYS
}

/**
 * The day the owner last opened a source and checked that it still matches what the entry claims. Only the owner
 * writes it, quoted, because YAML would turn an unquoted date into a date object. It is judged from the moment the
 * build judges its sources from, so that a build pinned at a moment (`DESIGN_WORLD_BUILD_MOMENT`) passes or fails the
 * same on any day; the dev server, which goes on for days, judges it from the clock as each page renders.
 */
const LAST_SEEN = z.iso
  // A text that is no date ends here: the rule below works with a date only
  .date({ error: 'Write lastSeen as a quoted YYYY-MM-DD day.', abort: true })
  .refine(
    (isoDay) =>
      isNotLaterThanTomorrow(isoDay, buildMomentOr(process.env, new Date())),
    { error: 'lastSeen is later than tomorrow (UTC).' },
  )

/** One thing to read or to look at, under Read or See on an entry page. */
export const SOURCE = z.strictObject({
  title: TEXT,
  url: WEB_ADDRESS,
  publisher: TEXT,
  kind: TEXT,
  lookFor: TEXT,
  lastSeen: LAST_SEEN.optional(),
})

/** One source as the catalog hands it out. */
export type Source = z.infer<typeof SOURCE>

/** A near entry that readers confuse with this one, and the difference in a few words. */
const NOT_THE_SAME_AS = z.strictObject({
  entry: ENTRY_ID,
  difference: TEXT,
})

/**
 * The keys an entry (`type: term`) carries besides Blume's own. `blume.config.ts` hands them to Blume as the
 * frontmatter of the `term` type, so that a missing or unknown key fails the build at the file; the catalog parses
 * every entry again with {@link TERM_PAGE}, which is made of the same schemas.
 */
export const TERM_KEYS = {
  /** The area the entry belongs to; its file lives in the folder of that name. */
  area: AREA,
  /** Other names the pattern goes by. They show as plain text under "Also called". */
  otherNames: z.array(TEXT),
  /** Plain phrases people use before they know the name ("panel that slides in from the right"). */
  describedAs: z.array(TEXT).min(1),
  /** One to three near entries readers confuse with this one. */
  notTheSameAs: z.array(NOT_THE_SAME_AS).min(1).max(3),
  /** The entry's own Prompt: the behaviour to ask a coding agent for, naming no library. */
  prompt: TEXT,
  /**
   * Sentences that can be judged true or false on the result; they hold for every variant. Each is written once: the
   * copied Prompt lists every check, and the page knows each by its words.
   */
  checks: z
    .array(TEXT)
    .min(3)
    .superRefine((checks, context) => {
      // A check written again is reported where it stands again, so that the file names the line to remove
      checks.forEach((check, index) => {
        // Only a check that came before counts as the first
        if (checks.indexOf(check) !== index) {
          context.addIssue({
            code: 'custom',
            path: [index],
            message: `repeats the check "${check}": write each check once.`,
          })
        }
      })
    }),
  /** Sources to read. */
  read: z.array(SOURCE),
  /** Places to look at the pattern in use. */
  see: z.array(SOURCE),
}

/**
 * An entry's whole frontmatter as the catalog reads it: {@link TERM_KEYS} plus the Blume keys the catalog uses.
 * The title is the entry's name and the description its one-sentence definition; both are required for an entry, and
 * so is `draft`, although Blume leaves them optional on other pages. Other Blume keys (`type`, `mode`, ...) pass through.
 */
export const TERM_PAGE = z.looseObject({
  title: TEXT,
  description: TEXT,
  // Required, although Blume takes a page without it for a published one: an entry that forgot it must not be published
  draft: z.boolean({
    error:
      'does not say whether the entry is published: write `draft: true`. Only the owner publishes an entry, by writing `draft: false`.',
  }),
  search: z
    .looseObject({ keywords: z.array(z.string()).default([]) })
    .default({ keywords: [] }),
  ...TERM_KEYS,
})

/** Where a variant came from: found in the wild, kept from a trial, or made for this site. */
const ORIGINS = ['found', 'trial', 'original'] as const

/** What a variant runs on. */
const PLATFORMS = ['web', 'desktop', 'mobile', 'terminal'] as const

/** A variant is a draft until the owner's review marks it checked. */
const VARIANT_STATUSES = ['draft', 'checked'] as const

/**
 * One variant of an entry: a version of the pattern that runs. Each lives in a JSON file of its own,
 * `variants/<entry-id>/<variant-id>.json`, which the catalog reads and checks with this schema.
 */
export const VARIANT = z
  .strictObject({
    id: VARIANT_ID,
    entry: ENTRY_ID,
    title: TEXT,
    origin: z.enum(ORIGINS),
    credit: TEXT,
    keptBecause: ONE_LINE,
    prompt: TEXT,
    platform: z.enum(PLATFORMS),
    movesByItself: z.boolean(),
    /** The state the variant's still shows, and its specimen starts in. */
    stillState: z.enum(SPECIMEN_STATES, {
      error: `names no state a specimen can start in: write "${SPECIMEN_STATES.join('" or "')}".`,
    }),
    status: z.enum(VARIANT_STATUSES),
    /**
     * Where the variant comes among its entry's: 1 is first, and the first one a build shows is the one the stage
     * opens on. Optional: variants without it follow those that have it, by title. It is in the variant's own file
     * because an entry's frontmatter is published whole, in the page's Markdown copy, and must name no draft.
     */
    position: z.int().min(1).optional(),
    /** For a variant kept from a trial: whether it was the one chosen. */
    chosen: z.boolean().optional(),
  })
  .refine(
    (variant) => variant.chosen === undefined || variant.origin === 'trial',
    { path: ['chosen'], error: 'Only a variant from a trial has chosen.' },
  )
  .superRefine((variant, context) => {
    // The message quotes both values: either the id or the entry may be the one that is wrong
    if (!variant.id.startsWith(`${variant.entry}--`)) {
      context.addIssue({
        code: 'custom',
        path: ['id'],
        message: `is "${variant.id}", but its entry is "${variant.entry}": a variant id is its entry id, two hyphens and a slug.`,
      })
    }
  })

/** A variant's data after {@link VARIANT} has parsed it. */
export type VariantData = z.infer<typeof VARIANT>
