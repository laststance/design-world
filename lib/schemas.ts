import { z } from 'zod'

import { buildMomentOr } from './build-moment.ts'
import { problemOf } from './content-problems.ts'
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

/**
 * The ids of the variants the owner has checked, as `content/checked-variants.json` lists them: an id on the list
 * never changes afterwards.
 */
export const CHECKED_VARIANT_IDS = z.array(VARIANT_ID)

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
 * The `lastSeen` rule of {@link SOURCE_USE} calls it whenever a frontmatter is checked, with the build's moment, or the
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
  .superRefine((isoDay, context) => {
    const moment = buildMomentOr(process.env, new Date())
    // The owner cannot have opened the source on a day that has not come
    if (!isNotLaterThanTomorrow(isoDay, moment)) {
      context.addIssue({
        code: 'custom',
        message: `is "${isoDay}", a day later than tomorrow (UTC): write the day the source was last opened.`,
        params: problemOf('DW1105'),
      })
    }
  })

/**
 * The hash the review helper records with a review: the SHA-256 of what the owner reviewed (`lib/review-hash.ts`). The
 * catalog compares it with the item as it stands, and a review whose hash no longer matches counts for nothing.
 */
const REVIEW_HASH = z.string().regex(/^[0-9a-f]{64}$/u, {
  error:
    'Only the review helper writes this hash, 64 characters of 0-9 and a-f, as it records a review (`pnpm review`).',
})

/** The ids of the six kinds of site the owner named (2026-12-02), in the order the summaries list them. */
export const SITE_KIND_IDS = [
  'product-app',
  'marketing-site',
  'shop',
  'editorial',
  'portfolio',
  'documentation',
] as const

/** The id of one kind of site. */
export type SiteKindId = (typeof SITE_KIND_IDS)[number]

/** The name of each kind of site, as the owner gave it. */
export const SITE_KIND_LABELS: Readonly<Record<SiteKindId, string>> = {
  'product-app': 'Product app',
  'marketing-site': 'Marketing site',
  shop: 'Shop',
  editorial: 'Editorial',
  portfolio: 'Portfolio',
  documentation: 'Documentation',
}

/** The kinds of site an entry or a variant is for: any of the six, each once. */
const SITE_KINDS = z
  .array(z.enum(SITE_KIND_IDS))
  .superRefine((kinds, context) => {
    // A kind written again is reported where it stands again
    kinds.forEach((kind, index) => {
      // Only a kind that came before counts as the first
      if (kinds.indexOf(kind) !== index) {
        context.addIssue({
          code: 'custom',
          path: [index],
          message: `repeats the kind "${kind}": name each kind of site once.`,
        })
      }
    })
  })

/** A source's id: the name of its file under `content/sources/`, lowercase words and numbers joined by single hyphens. */
export const SOURCE_ID = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/u, {
  error:
    'A source id is the name of its file under content/sources/: lowercase words and numbers joined by single hyphens.',
})

/**
 * A source as its own file describes it, `content/sources/<id>.yaml`: where it is, what it is called, who publishes it
 * and what kind of thing it is. Every page that uses the source shares the file; what a page says of the source stays
 * with its use ({@link SOURCE_USE}).
 */
export const SOURCE_FILE = z.strictObject({
  title: TEXT,
  url: WEB_ADDRESS,
  publisher: TEXT,
  kind: TEXT,
})

/**
 * One use of a source, under Read or See on an entry page: the source by its id, what to look for there, and the day
 * the owner last opened it and found that.
 */
export const SOURCE_USE = z
  .strictObject({
    source: SOURCE_ID,
    lookFor: TEXT,
    lastSeen: LAST_SEEN.optional(),
    /** The hash of what the owner reviewed that day, which the review helper writes with the day. */
    reviewHash: REVIEW_HASH.optional(),
  })
  .superRefine((use, context) => {
    // The helper writes the day and the hash together: a hash alone vouches for no review
    if (use.reviewHash !== undefined && use.lastSeen === undefined) {
      context.addIssue({
        code: 'custom',
        path: ['reviewHash'],
        message:
          'is set, but the use has no lastSeen: the review helper writes the two together (`pnpm review`). Remove reviewHash.',
        params: problemOf('DW1110'),
      })
    }
    // A day alone was typed by hand: nothing says what was looked at that day
    if (use.lastSeen !== undefined && use.reviewHash === undefined) {
      context.addIssue({
        code: 'custom',
        path: ['lastSeen'],
        message:
          'is set, but the use has no reviewHash: only the review helper writes lastSeen, with the hash of what the owner looked at (`pnpm review`). Remove lastSeen.',
        params: problemOf('DW1110'),
      })
    }
  })

/** A source as its own file describes it. */
export type SourceData = z.infer<typeof SOURCE_FILE>

/** One use of a source as a page writes it. */
export type SourceUse = z.infer<typeof SOURCE_USE>

/** One source as the catalog hands it out to a page: its own file joined with what the page says of it. */
export type Source = SourceData &
  Omit<SourceUse, 'source' | 'reviewHash'> & {
    /**
     * Set when the owner once opened the source for this use, and its address or what to look for there has changed
     * since: the day no longer counts, and the use waits for the owner's review again.
     */
    readonly changedSinceReview?: true
  }

/** The fewest checks an entry has. */
const ENTRY_CHECKS_MIN = 3

/** The fewest checks a decision has (the design document's first milestone). */
const DECISION_CHECKS_MIN = 5

/** The fewest sources a decision names (the design document's first milestone). */
const DECISION_SOURCES_MIN = 4

/** The fewest and the most variants a decision compares. */
const DECISION_VARIANTS_MIN = 2
const DECISION_VARIANTS_MAX = 3

/**
 * Declares a page's checks: sentences that can be judged true or false on the result. Each is written once: the copied
 * Prompt lists every check, and the page knows each by its words.
 *
 * The entry's and the decision's keys call it, each with its own fewest.
 *
 * @param fewest - How many checks a page of the kind has at least.
 * @returns The schema of the list.
 *
 * @example
 * ```ts
 * checksOf(3).safeParse(['Escape closes it.', 'Focus returns.']).success // => false
 * ```
 */
function checksOf(fewest: number): z.ZodArray<typeof TEXT> {
  return z
    .array(TEXT)
    .min(fewest)
    .superRefine((checks, context) => {
      // A check written again is reported where it stands again, so that the file names the line to remove
      checks.forEach((check, index) => {
        // Only a check that came before counts as the first
        if (checks.indexOf(check) !== index) {
          context.addIssue({
            code: 'custom',
            path: [index],
            message: `repeats the check "${check}": write each check once.`,
            params: problemOf('DW1104'),
          })
        }
      })
    })
}

/** The fewest phrases an entry is described by. */
const DESCRIBED_AS_MIN = 2

/** The most phrases an entry is described by. */
const DESCRIBED_AS_MAX = 5

/** What an entry with fewer or more phrases is told: the count, and what the phrases are. */
const DESCRIBED_AS_COUNT =
  'Write two to five phrases: the ways people describe the thing before they know its name.'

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
  describedAs: z
    .array(TEXT)
    .min(DESCRIBED_AS_MIN, { error: DESCRIBED_AS_COUNT })
    .max(DESCRIBED_AS_MAX, { error: DESCRIBED_AS_COUNT }),
  /** One to three near entries readers confuse with this one. */
  notTheSameAs: z.array(NOT_THE_SAME_AS).min(1).max(3),
  /** The entry's own Prompt: the behaviour to ask a coding agent for, naming no library. */
  prompt: TEXT,
  /**
   * Sentences that can be judged true or false on the result; they hold for every variant. Each is written once: the
   * copied Prompt lists every check, and the page knows each by its words.
   */
  checks: checksOf(ENTRY_CHECKS_MIN),
  /** Sources to read, each by its id. */
  read: z.array(SOURCE_USE),
  /** Places to look at the pattern in use, each by its id. */
  see: z.array(SOURCE_USE),
  /** The kinds of site the pattern is for; none while nobody has said. */
  siteKinds: SITE_KINDS.optional(),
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
    /**
     * For a find or a trial: the SHA-256 of the capture or the session it came from, which is kept outside the
     * repository. The hash names it without a file name, a path or anything taken from it.
     */
    sourceHash: z
      .string()
      .regex(/^[0-9a-f]{64}$/u, {
        error:
          'Write the SHA-256 of the capture or the session, 64 characters of 0-9 and a-f: never its name or its path.',
      })
      .optional(),
    /** The hash of what the owner reviewed, which the review helper writes as it marks the variant checked. */
    reviewHash: REVIEW_HASH.optional(),
    /** The kinds of site the variant is for; none while nobody has said. */
    siteKinds: SITE_KINDS.optional(),
  })
  .superRefine((variant, context) => {
    // A draft has no review to vouch for: the helper takes the hash away with the status
    if (variant.reviewHash !== undefined && variant.status !== 'checked') {
      context.addIssue({
        code: 'custom',
        path: ['reviewHash'],
        message:
          'is set, but the variant is a draft: the review helper writes it as it marks a variant checked, and takes it away with a take-down (`pnpm review`). Remove reviewHash.',
        params: problemOf('DW1111'),
      })
    }
    // A status alone was typed by hand: nothing says what the owner looked at
    if (variant.status === 'checked' && variant.reviewHash === undefined) {
      context.addIssue({
        code: 'custom',
        path: ['status'],
        message:
          'is "checked", but the variant has no reviewHash: only the review helper marks a variant checked, with the hash of what the owner looked at (`pnpm review`). Write "draft".',
        params: problemOf('DW1111'),
      })
    }
    // Only a trial chooses among its variants
    if (variant.chosen !== undefined && variant.origin !== 'trial') {
      context.addIssue({
        code: 'custom',
        path: ['chosen'],
        message: `is set, but the variant's origin is "${variant.origin}": only a variant from a trial says whether it was chosen. Remove chosen.`,
        params: problemOf('DW1107'),
      })
    }
    const cameFromASource = variant.origin !== 'original'
    // A find or a trial came from a capture or a session, which its hash names
    if (cameFromASource && variant.sourceHash === undefined) {
      context.addIssue({
        code: 'custom',
        path: ['sourceHash'],
        message: `is missing, and the variant's origin is "${variant.origin}": a find or a trial names the capture or the session it came from by its SHA-256, 64 characters of 0-9 and a-f.`,
        params: problemOf('DW1108'),
      })
    }
    // What is made for this site came from none
    if (!cameFromASource && variant.sourceHash !== undefined) {
      context.addIssue({
        code: 'custom',
        path: ['sourceHash'],
        message: `is set, but the variant's origin is "${variant.origin}": only a find or a trial came from a source to name. Remove sourceHash.`,
        params: problemOf('DW1109'),
      })
    }
    // The message quotes both values: either the id or the entry may be the one that is wrong
    if (!variant.id.startsWith(`${variant.entry}--`)) {
      context.addIssue({
        code: 'custom',
        path: ['id'],
        message: `is "${variant.id}", but its entry is "${variant.entry}": a variant id is its entry id, two hyphens and a slug.`,
        params: problemOf('DW1106'),
      })
    }
  })

/** A variant's data after {@link VARIANT} has parsed it. */
export type VariantData = z.infer<typeof VARIANT>

/**
 * One variant a decision compares: the variant by its id, and the condition that favours it. It holds nothing else: a
 * decision's article is written once, with no text of a variant's own.
 */
const DECISION_VARIANT = z.strictObject({
  id: VARIANT_ID,
  chooseWhen: TEXT,
})

/**
 * The keys of a decision's frontmatter beyond Blume's own (`content/decisions/<slug>.mdx`, `type: decision`): the one
 * property being decided as a question, the two or three variants it compares, each with when to choose it, the sources
 * to read and the checks that hold whichever variant is chosen.
 *
 * `blume.config.ts` gives them to Blume for the page type `decision`, which checks them on every such page; the
 * catalog parses them again through {@link DECISION_PAGE}.
 */
export const DECISION_KEYS = {
  /** The one property being decided. */
  question: TEXT,
  /** The variants compared, in the order the page shows them. */
  variants: z
    .array(DECISION_VARIANT)
    .min(DECISION_VARIANTS_MIN)
    .max(DECISION_VARIANTS_MAX),
  /** Sources to read, each by its id. */
  read: z.array(SOURCE_USE).min(DECISION_SOURCES_MIN),
  /** Sentences that can be judged true or false on the result, whichever variant is chosen. */
  checks: checksOf(DECISION_CHECKS_MIN),
}

/**
 * A decision's whole frontmatter as the catalog reads it: {@link DECISION_KEYS} plus the Blume keys the catalog uses.
 * The title and the description are Blume's, and `draft` is required, as on an entry.
 */
export const DECISION_PAGE = z.looseObject({
  title: TEXT,
  description: TEXT,
  // Required, although Blume takes a page without it for a published one: a decision that forgot it must not be published
  draft: z.boolean({
    error:
      'does not say whether the decision is published: write `draft: true`. Only the owner publishes a decision, by writing `draft: false`.',
  }),
  ...DECISION_KEYS,
})
