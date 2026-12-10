import { z } from 'zod'

import { problemOf } from './content-problems.ts'
import { SPECIMEN_STATES } from './specimen-states.ts'

/**
 * The fourteen areas of the Atlas, in the order every list shows them. An entry's `area` is one of them, and the
 * entry's file lives in the folder of that name under `content/atlas/`.
 */
export const AREA_IDS = [
  'components',
  'patterns',
  'interactions',
  'layout',
  'typography',
  'color',
  'motion',
  'effects',
  'styles',
  'pages',
  'ux',
  'accessibility',
  'devices',
  'systems',
] as const

/** One area of the Atlas, by its id (the folder name and the last part of its address). */
export type AreaId = (typeof AREA_IDS)[number]

/** The name each area goes by on the site. */
export const AREA_LABELS: Readonly<Record<AreaId, string>> = {
  components: 'Components',
  patterns: 'Patterns',
  interactions: 'Interactions',
  layout: 'Layout',
  typography: 'Typography',
  color: 'Colour',
  motion: 'Motion',
  effects: 'Effects',
  styles: 'Styles',
  pages: 'Pages',
  ux: 'UX',
  accessibility: 'Accessibility',
  devices: 'Devices',
  systems: 'Systems',
}

/**
 * One sentence for each area, in the site's own words: what the area holds, with a few of the things in it. Every
 * list of areas (the home page's rows, the Atlas's tiles) shows it under the area's name, and so does the area's own
 * index page, whose `description` says the same sentence (`lib/area-descriptions.test.ts` fails when the two differ).
 * Written once here, because Blume reads a page's description from its frontmatter and never from this module.
 */
export const AREA_DESCRIPTIONS: Readonly<Record<AreaId, string>> = {
  components:
    'The parts an interface is built from, such as buttons, menus, dialogs and tables.',
  patterns:
    'Recurring solutions made of several parts, such as a command palette or an empty state.',
  interactions:
    'What happens at one moment of use: a hover, a press, a drag or a shortcut key.',
  layout:
    'How a page and its parts are arranged: grids, columns, containers and the space between them.',
  typography:
    'How text is set, sized and spaced: scale, weight, line length and the shapes of letters.',
  color:
    'How colour is chosen, named and combined, from contrast ratios to gradients.',
  motion:
    'How things move and how long they take: easing, durations and the animations built from them.',
  effects:
    'Visual effects drawn with CSS, such as shadows, blurs and rounded corners.',
  styles: 'The named looks of interfaces, from flat design to liquid glass.',
  pages:
    'The kinds of page and screen, such as a sign-in page, a product page or a checkout.',
  ux: 'The laws, principles and writing rules of user experience.',
  accessibility:
    'What makes an interface usable by everyone: names, focus, contrast and the tree a screen reader reads.',
  devices:
    'How an interface adapts to a device and its input: breakpoints, touch targets and layouts for a phone or a tablet.',
  systems: 'The design systems, one page for each.',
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

/** A variant's id: its entry's id, two hyphens, and a slug of its own (`drawer--overlay`). Addresses hold it, so it is not changed once the variant is on the site. */
export const VARIANT_ID = z
  .string()
  .regex(/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*--[a-z0-9]+(?:-[a-z0-9]+)*$/u, {
    error:
      'A variant id is the entry id, two hyphens and a slug of lowercase words joined by single hyphens.',
  })

/** An address on the web that a reader can open, carrying no embedded username or password. */
const WEB_ADDRESS = z
  .url({
    protocol: /^https?$/u,
    error: 'Give the full address, starting with https:// or http://.',
  })
  .refine(
    (address) => {
      // Let z.url report malformed URLs without throwing inside the refinement
      if (!URL.canParse(address)) {
        return true
      }
      const parsed = new URL(address)
      return parsed.username === '' && parsed.password === ''
    },
    {
      error:
        'Remove the username and password from the address: link a public page.',
    },
  )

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

/**
 * One source of a page, under Read or See: where it is, what it is called, who publishes it, what kind of thing it is,
 * and what to look for there. A page writes each of its sources whole; two pages that cite one address each say what
 * they look for in it.
 */
export const SOURCE = z.strictObject({
  title: TEXT,
  url: WEB_ADDRESS,
  publisher: TEXT,
  kind: TEXT,
  lookFor: TEXT,
})

/** One source as a page writes it and as the catalog hands it out. */
export type Source = z.infer<typeof SOURCE>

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
 * Declares a page's checks: sentences that can be judged true or false on the result. Each is written once: the page
 * knows each by its words.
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

/**
 * The most phrases an entry is described by. No page shows the phrases: they are the words the search matches, and a
 * person who does not know the name uses other words than the page does, so an entry holds up to twenty of each language.
 */
const DESCRIBED_AS_MAX = 20

/** What an entry with fewer or more phrases is told: the count, and what the phrases are. */
const DESCRIBED_AS_COUNT =
  'Write two to twenty phrases: the ways people describe the thing before they know its name.'

/** What a Japanese phrase holds at least one of: hiragana, katakana or a kanji. */
const JAPANESE_CHARACTER =
  /[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}]/u

/** A plain phrase in Japanese, as a person describes the thing before they know its name. */
const JAPANESE_PHRASE = TEXT.regex(JAPANESE_CHARACTER, {
  error:
    'Write the phrase in Japanese: the way a person describes the thing in that language before they know its name.',
})

/** The most characters a Japanese name has: a name is a few words, never a sentence. */
const JAPANESE_NAME_CHARACTERS_MAX = 24

/** A mark that ends or breaks a sentence: a name holds none, whether it is written in Japanese or in English. */
const SENTENCE_MARK = /[。、，．！？!?,;]/u

/**
 * One Japanese name of an entry: a name that Japanese pages write for the thing (`ドロワー`, `パンくずリスト`), with the
 * address of a Japanese page that holds it. The search finds the entry by the name typed whole, first of all
 * (`lib/search-keywords.ts`). A name is never made up: the page at `url` holds it.
 */
const JAPANESE_NAME = z.strictObject({
  name: TEXT.superRefine((name, context) => {
    // A name is Japanese, or the search could not tell it from an English word
    if (!JAPANESE_CHARACTER.test(name)) {
      context.addIssue({
        code: 'custom',
        message: `"${name}" holds no hiragana, katakana or kanji: write the name as Japanese pages write it.`,
        params: problemOf('DW3401'),
      })
    }
    // A sentence is a description, which belongs in describedAsJa
    if (
      name.length > JAPANESE_NAME_CHARACTERS_MAX ||
      SENTENCE_MARK.test(name)
    ) {
      context.addIssue({
        code: 'custom',
        message: `"${name}" is no name: a name has at most ${JAPANESE_NAME_CHARACTERS_MAX} characters and no stop or comma. A description belongs in describedAsJa.`,
        params: problemOf('DW3401'),
      })
    }
  }),
  url: TEXT.superRefine((url, context) => {
    const parsed = URL.canParse(url) ? new URL(url) : null
    // The page that holds the name must be a public https address with no embedded credentials
    if (
      parsed === null ||
      parsed.protocol !== 'https:' ||
      parsed.username !== '' ||
      parsed.password !== ''
    ) {
      context.addIssue({
        code: 'custom',
        message: `"${url}" is no address of a Japanese page: give the full address, starting with https://, without a username or password.`,
        params: problemOf('DW3403'),
      })
    }
  }),
})

/** One Japanese name of an entry, as a page writes it and as the catalog hands it out. */
export type JapaneseName = z.infer<typeof JAPANESE_NAME>

/** What an entry runs on, or `any` for a thing that is the same everywhere. */
const ENTRY_PLATFORMS = ['any', 'web', 'desktop', 'mobile', 'terminal'] as const

/** How often a person meets the thing: 1 on most sites and apps, 2 common, 3 special. */
const TIERS = [1, 2, 3] as const

/** A near entry that readers confuse with this one, and the difference in a few words. */
const NOT_THE_SAME_AS = z.strictObject({
  entry: ENTRY_ID,
  difference: TEXT,
})

/** The fewest sentences an entry's Used for has. */
const USED_FOR_SENTENCES_MIN = 2

/** The most sentences an entry's Used for has. */
const USED_FOR_SENTENCES_MAX = 4

/** The fewest characters an entry's Used for has. */
const USED_FOR_CHARACTERS_MIN = 200

/** The most characters an entry's Used for has. */
const USED_FOR_CHARACTERS_MAX = 400

/** The word the site retired on 2026-12-05, found in any case and inside a longer word. */
const RETIRED_WORD = /prompt/iu

/** Splits a text into sentences by the rules of English, so that "e.g." and a decimal point end none. */
const SENTENCE_SEGMENTER = new Intl.Segmenter('en', {
  granularity: 'sentence',
})

/**
 * Counts the sentences of a text.
 *
 * {@link USED_FOR} calls it to judge the length of an entry's Used for in sentences.
 *
 * @param text - The text.
 * @returns How many sentences {@link SENTENCE_SEGMENTER} finds, empty ones left out.
 *
 * @example
 * ```ts
 * countSentences('Used in a header. It names the page.') // => 2
 * ```
 */
function countSentences(text: string): number {
  return [...SENTENCE_SEGMENTER.segment(text)].filter(
    ({ segment }) => segment.trim() !== '',
  ).length
}

/**
 * Escapes regex special characters in a literal text so it matches as plain characters.
 *
 * @param text - The literal text.
 * @returns The escaped pattern text.
 */
function escapeRegExp(text: string): string {
  return text.replaceAll(/[.*+?^${}()|[\]\\]/gu, '\\$&')
}

/**
 * Finds the first occurrence of {@link RETIRED_WORD} in a Used for text that does not stand inside one of the entry's
 * own names (its `title`, `otherNames` or `kinds`, matched case-insensitively as whole words, singular or plural).
 *
 * {@link TERM_PAGE} calls it so that an entry whose real UI name contains the word ("Prompt input", "Rating prompt")
 * can name itself while every other occurrence of the word is still refused.
 *
 * @param text - The entry's `usedFor` text.
 * @param ownNames - The entry's `title`, `otherNames` and `kinds`.
 * @returns The disallowed word as the text writes it, or `undefined` when every occurrence stands inside an own name.
 */
function retiredWordOutsideNames(
  text: string,
  ownNames: readonly string[],
): string | undefined {
  const allowedNames = ownNames
    .filter((name) => RETIRED_WORD.test(name))
    .toSorted((first, second) => second.length - first.length)
  let remaining = text
  // Blank each occurrence of an own name (longest first) before checking for any stray retired word
  for (const name of allowedNames) {
    const pattern = new RegExp(
      `(?<![\\p{L}\\p{N}])${escapeRegExp(name)}(?:e?s)?(?![\\p{L}\\p{N}])`,
      'giu',
    )
    remaining = remaining.replaceAll(pattern, (match) =>
      ' '.repeat(match.length),
    )
  }
  return RETIRED_WORD.exec(remaining)?.[0]
}

/**
 * An entry's Used for: where the thing is usually used and the job it does there, in 2 to 4 sentences of 200 to 400
 * characters, written in the site's own words. {@link TERM_PAGE} also refuses the word the site retired on 2026-12-05
 * ({@link RETIRED_WORD}) everywhere outside the entry's own `title`, `otherNames` and `kinds`.
 *
 * {@link TERM_KEYS} declares it as `usedFor`. A text that breaks the rule reports `DW1112`, once for each part it breaks,
 * each saying what is wrong and what to do.
 */
const USED_FOR = TEXT.superRefine((text, context) => {
  const sentences = countSentences(text)
  // Fewer than two sentences is a label, and more than four is an essay
  if (
    sentences < USED_FOR_SENTENCES_MIN ||
    sentences > USED_FOR_SENTENCES_MAX
  ) {
    context.addIssue({
      code: 'custom',
      message: `has ${sentences} ${sentences === 1 ? 'sentence' : 'sentences'}: write ${USED_FOR_SENTENCES_MIN} to ${USED_FOR_SENTENCES_MAX}.`,
      params: problemOf('DW1112'),
    })
  }
  // A text outside its length either says too little of the job or runs on
  if (
    text.length < USED_FOR_CHARACTERS_MIN ||
    text.length > USED_FOR_CHARACTERS_MAX
  ) {
    context.addIssue({
      code: 'custom',
      message: `has ${text.length} characters: write ${USED_FOR_CHARACTERS_MIN} to ${USED_FOR_CHARACTERS_MAX}.`,
      params: problemOf('DW1112'),
    })
  }
})

/**
 * The keys an entry (`type: term`) carries besides Blume's own. `blume.config.ts` hands them to Blume as the
 * frontmatter of the `term` type, so that a missing or unknown key fails the build at the file; the catalog parses
 * every entry again with {@link TERM_PAGE}, which is made of the same schemas.
 */
export const TERM_KEYS = {
  /** The area the entry belongs to; its file lives in the folder of that name. */
  area: AREA,
  /**
   * Other names the pattern goes by, each a name a source gives the whole thing; never a part of it, a use, a way to make
   * it, a related term or a kind (`kinds`). They show as plain text under "Also called", except a name that is only the
   * title written another way ("Menus" of Menu, "Tool tip" of Tooltip), which stays a search keyword alone.
   */
  otherNames: z.array(TEXT),
  /**
   * The kinds or values of the thing that its sources name ("Multiply" and "Screen" of Blend mode, "Ordered list" of
   * List): each names some of the things the entry is about and never all, so none is another name of it. They show as
   * plain text under "Kinds", are search keywords and point to the entry in the A to Z index; none where no source names
   * one.
   */
  kinds: z.array(TEXT).default([]),
  /**
   * The names that Japanese pages write for the thing, each with the page that holds it ("ドロワー" for a drawer): the
   * search puts the entry first for a name typed whole. None where no Japanese page holds a name, or where Japanese
   * writes the name in Latin letters. No page shows them.
   */
  namesJa: z
    .array(JAPANESE_NAME)
    .superRefine((names, context) => {
      // A name written again is reported where it stands again, so that the file names the line to remove
      names.forEach(({ name }, index) => {
        // Only a name that came before counts as the first
        if (names.findIndex((other) => other.name === name) !== index) {
          context.addIssue({
            code: 'custom',
            path: [index, 'name'],
            message: `repeats the name "${name}": write each name once.`,
            params: problemOf('DW3402'),
          })
        }
      })
    })
    .default([]),
  /** Plain phrases people use before they know the name ("panel that slides in from the right"). */
  describedAs: z
    .array(TEXT)
    .min(DESCRIBED_AS_MIN, { error: DESCRIBED_AS_COUNT })
    .max(DESCRIBED_AS_MAX, { error: DESCRIBED_AS_COUNT }),
  /** The same in Japanese ("右から出てくるパネル"): the search finds an entry by them too. */
  describedAsJa: z
    .array(JAPANESE_PHRASE)
    .min(DESCRIBED_AS_MIN, { error: DESCRIBED_AS_COUNT })
    .max(DESCRIBED_AS_MAX, { error: DESCRIBED_AS_COUNT }),
  /** The near entries readers confuse with this one; none where it is confused with nothing. */
  notTheSameAs: z.array(NOT_THE_SAME_AS).default([]),
  /** Where the thing is usually used and the job it does there, in 2 to 4 sentences ({@link USED_FOR}). */
  usedFor: USED_FOR,
  /**
   * Sentences that can be judged true or false on the result; they hold for every variant. Each is written once: the
   * page knows each by its words.
   */
  checks: checksOf(ENTRY_CHECKS_MIN),
  /** Sources to read, each written whole. */
  read: z.array(SOURCE),
  /** Places to look at the pattern in use, each written whole; none where the page names none. */
  see: z.array(SOURCE).default([]),
  /** The kinds of site the pattern is for; none while nobody has said. */
  siteKinds: SITE_KINDS.optional(),
  /** What the thing runs on; left out, it counts as the same everywhere. */
  platform: z.enum(ENTRY_PLATFORMS).optional(),
  /** How often a person meets the thing (1 on most sites and apps, 2 common, 3 special); the lists put 1 first. */
  tier: z.union(TIERS.map((tier) => z.literal(tier))).optional(),
}

/**
 * An entry's whole frontmatter as the catalog reads it: {@link TERM_KEYS} plus the Blume keys the catalog uses.
 * The title is the entry's name and the description its one-sentence definition; both are required for an entry,
 * although Blume leaves them optional on other pages. Other Blume keys (`type`, `mode`, ...) pass through.
 */
export const TERM_PAGE = z
  .looseObject({
    title: TEXT,
    description: TEXT,
    search: z
      .looseObject({ keywords: z.array(z.string()).default([]) })
      .default({ keywords: [] }),
    ...TERM_KEYS,
  })
  .superRefine((page, context) => {
    const retiredWord = retiredWordOutsideNames(page.usedFor, [
      page.title,
      ...page.otherNames,
      ...page.kinds,
    ])
    // The retired word may not come back outside the entry's own title or other names
    if (retiredWord !== undefined) {
      context.addIssue({
        code: 'custom',
        path: ['usedFor'],
        message: `holds the retired word "${retiredWord}": say where the thing is usually used and what job it does there.`,
        params: problemOf('DW1112'),
      })
    }
  })

/** Where a variant came from: found in the wild, kept from a trial, or made for this site. */
export const ORIGINS = ['found', 'trial', 'original'] as const

/** What a variant runs on. */
export const PLATFORMS = ['web', 'desktop', 'mobile', 'terminal'] as const

/** The characters of a day in `YYYY-MM-DD` form, the start of a date's ISO text. */
const ISO_DAY_LENGTH = 10

/**
 * A calendar day as a page or a variant file writes it, `2026-12-05`, and as the site keeps it: that text. YAML reads
 * an unquoted day as a date (a decision's `date`), which is taken too and turned back into the same text. A file that
 * names no day is told to add one (`DW1101`).
 */
const DAY = z.union(
  [
    z.iso.date(),
    z.date().transform((day) => day.toISOString().slice(0, ISO_DAY_LENGTH)),
  ],
  {
    error: (issue) =>
      // A key that is not there is missing, not written wrong
      issue.input === undefined
        ? 'is missing: add the day as YYYY-MM-DD, such as 2026-12-05.'
        : 'Write the day as YYYY-MM-DD, such as 2026-12-05.',
  },
)

/**
 * A variant's specimen: the path of its file under `specimens/`, a folder or more and a file name. A React component
 * (`.tsx`) runs with behaviour; a fragment of markup (`.html`) needs none.
 */
const SPECIMEN_PATH = z
  .string()
  .regex(/^(?:[a-z0-9][a-z0-9-]*\/)+[A-Za-z0-9][A-Za-z0-9-]*\.(?:tsx|html)$/u, {
    error:
      'Write the path of the specimen file under specimens/, such as "drawer/Overlay.tsx" or "badge/dot.html": lowercase folders, then a .tsx or .html file.',
  })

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
    /**
     * The day the variant was added: the day its file first entered `main`. The Variants index lists the newest first,
     * so every variant names its day.
     */
    added: DAY,
    keptBecause: ONE_LINE,
    platform: z.enum(PLATFORMS),
    movesByItself: z.boolean(),
    /** The state the variant's still shows, and its specimen starts in. */
    stillState: z.enum(SPECIMEN_STATES, {
      error: `names no state a specimen can start in: write "${SPECIMEN_STATES.join('" or "')}".`,
    }),
    /** The file under `specimens/` that runs the variant: a React component or a fragment of markup. */
    specimen: SPECIMEN_PATH,
    /**
     * Where the variant comes among its entry's: 1 is first, and the first one is the one the stage opens on.
     * Optional: variants without it follow those that have it, by title.
     */
    position: z.int().min(1).optional(),
    /** For a variant kept from a trial: whether it was the one chosen. */
    chosen: z.boolean().optional(),
    /**
     * Whether the variant's still stands for its area on the Atlas index: `true` marks the cover, the picture of the
     * area's tile, which the Atlas shows as the part of the still that `areaCrop` boxes (`DESIGN.md`, "A still in a
     * tile"). One variant of an area carries it, and the mark is chosen by looking at the stills; where none is marked
     * the Atlas takes the first still of the entry with the most variants, whole ({@link coverOf}).
     * `lib/area-covers.test.ts` holds the marks of the real catalog: one for each live area, on a published variant of
     * that area that has a still.
     */
    areaCover: z.boolean().optional(),
    /**
     * For a cover: the box of the still that the Atlas's tile shows, in the still's own pixels, from its top left
     * corner (`x`, `y`) and as wide as `width`, which is a multiple of 16 so that its 16:9 height is whole. The box is
     * a part of the still that stands between things: its four edges cross no word, shape or border. Chosen by looking;
     * `features/indexes/area-cover-crops.test.ts` reads each still and fails on a box that is outside it or whose edge crosses anything.
     * A cover with none is shown whole.
     */
    areaCrop: z
      .strictObject({
        x: z.int().min(0),
        y: z.int().min(0),
        width: z.int().min(16).multipleOf(16),
      })
      .optional(),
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
    /** The kinds of site the variant is for; none while nobody has said. */
    siteKinds: SITE_KINDS.optional(),
  })
  .superRefine((variant, context) => {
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
  /** Sources to read, each written whole. */
  read: z.array(SOURCE).min(DECISION_SOURCES_MIN),
  /** Sentences that can be judged true or false on the result, whichever variant is chosen. */
  checks: checksOf(DECISION_CHECKS_MIN),
}

/**
 * A decision's whole frontmatter as the catalog reads it: {@link DECISION_KEYS} plus the Blume keys the catalog uses.
 * The title and the description are Blume's, and both are required, as on an entry.
 */
export const DECISION_PAGE = z.looseObject({
  title: TEXT,
  description: TEXT,
  /**
   * The day the decision was published: Blume's own `date` key, which is why it is no part of {@link DECISION_KEYS}.
   * The Decisions index lists the newest first, so every decision names its day.
   */
  date: DAY,
  ...DECISION_KEYS,
})

/**
 * A gallery's id: lowercase words and digits joined by single hyphens (`mobbin`, `21st-dev`). Unlike an entry's id it
 * may start with a digit, since no file is named after it: a gallery is one line of the Galleries page.
 */
const GALLERY_ID = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/u, {
  error: 'A gallery id is lowercase words and digits joined by single hyphens.',
})

/**
 * The kinds of gallery the Galleries page filters by, in the order its row of filters reads: where a reader goes for a
 * whole screen or flow, a landing page, motion, one component, a template to run, or a visual idea.
 */
const GALLERY_CATEGORY_IDS = [
  'screens-and-flows',
  'landing-pages',
  'motion',
  'components',
  'templates',
  'visual-ideas',
] as const

/** The id of one kind of gallery. */
export type GalleryCategoryId = (typeof GALLERY_CATEGORY_IDS)[number]

/** The name of each kind of gallery, as the Galleries page's filter reads it. */
export const GALLERY_CATEGORY_LABELS: Readonly<
  Record<GalleryCategoryId, string>
> = {
  'screens-and-flows': 'Screens and flows',
  'landing-pages': 'Landing pages',
  motion: 'Motion',
  components: 'Components',
  templates: 'Templates',
  'visual-ideas': 'Visual ideas',
}

/**
 * One gallery: a place on the web that holds examples of interfaces. The site holds a link to it and its own words
 * about it, never a screenshot, a logo or a sentence of the gallery's.
 */
const GALLERY = z.strictObject({
  id: GALLERY_ID,
  /** The gallery's name as it names itself. */
  name: TEXT,
  /** The gallery's own address: where "open it" leads. */
  url: WEB_ADDRESS,
  /** What the gallery holds, in a few words, on one line. */
  kind: ONE_LINE,
  /** The kind of gallery it is, one of a fixed list, which the Galleries page filters the galleries by. */
  category: z.enum(GALLERY_CATEGORY_IDS),
  /** What the gallery is good for, in the site's own words. */
  goodFor: TEXT,
  /** When to open it, in the site's own words. */
  openWhen: TEXT,
})

/** One gallery after {@link GALLERY} has parsed it. */
export type GalleryData = z.infer<typeof GALLERY>

/**
 * The keys of the Galleries page (`content/galleries/index.mdx`, `type: galleries`) beyond Blume's own: the galleries,
 * in the order the page lists them.
 *
 * `blume.config.ts` gives them to Blume for the page type `galleries`, which checks them on every such page; the
 * catalog parses them again through {@link GALLERIES_PAGE}.
 */
export const GALLERIES_KEYS = {
  /** The galleries the site points to; at least one, or the page would list nothing. */
  galleries: z.array(GALLERY).min(1),
}

/** The Galleries page's whole frontmatter as the catalog reads it: {@link GALLERIES_KEYS} plus Blume's title and description. */
export const GALLERIES_PAGE = z.looseObject({
  title: TEXT,
  description: TEXT,
  ...GALLERIES_KEYS,
})

/** The fewest and the most things a pick says to look for. */
const PICK_LOOK_FOR_MIN = 3
const PICK_LOOK_FOR_MAX = 6

/** The fewest places a pick sends the reader to. */
const PICK_FIND_IN_MIN = 2

/** The fewest part names a pick gives. */
const PICK_PARTS_MIN = 2

/** One thing to look for in a kind of screen: a few words that name it, and a sentence or two on what to see. */
const PICK_LOOK_FOR = z.strictObject({
  title: ONE_LINE,
  text: TEXT,
})

/**
 * One place a reader finds examples of a pick: a gallery by its id, the address of the gallery or of one of its
 * category pages, what the address is called, and what to look at there.
 */
const PICK_FIND_IN = z.strictObject({
  /** The id of the gallery on the Galleries page; the address has to be on that gallery's site. */
  gallery: GALLERY_ID,
  /** What the address is: the gallery's page for this kind of screen, in a few words. */
  title: ONE_LINE,
  url: WEB_ADDRESS,
  /** What to look at on that page, in the site's own words. */
  lookFor: TEXT,
})

/** One place a pick sends the reader to, after {@link PICK_FIND_IN} has parsed it. */
export type PickFindInData = z.infer<typeof PICK_FIND_IN>

/**
 * The keys of a pick (`content/galleries/picks/<slug>.mdx`, `type: pick`) beyond Blume's own: what to look for in that
 * kind of screen, where to find examples, and the names of its parts, which the catalog turns into the entries of
 * the Atlas that carry them.
 *
 * `blume.config.ts` gives them to Blume for the page type `pick`, which checks them on every such page; the catalog
 * parses them again through {@link PICK_PAGE}.
 */
export const PICK_KEYS = {
  /** What to look for in that kind of screen, three to six things, each named. */
  lookFor: z.array(PICK_LOOK_FOR).min(PICK_LOOK_FOR_MIN).max(PICK_LOOK_FOR_MAX),
  /** Where a reader finds examples: the galleries, each with the address of its page for this kind of screen. */
  findIn: z.array(PICK_FIND_IN).min(PICK_FIND_IN_MIN),
  /**
   * The names of the parts the screen is made of, as an entry of the Atlas is titled or also called. The page lists
   * the entries that carry them: a name no entry carries yet shows nothing, and a new entry that carries one shows at
   * the next build.
   */
  parts: z.array(TEXT).min(PICK_PARTS_MIN),
}

/** A pick's whole frontmatter as the catalog reads it: {@link PICK_KEYS} plus Blume's title and description. */
export const PICK_PAGE = z.looseObject({
  title: TEXT,
  description: TEXT,
  ...PICK_KEYS,
})

/** The fewest sources an exhibition names (the rules it keeps and the names it uses each come from one). */
const EXHIBITION_SOURCES_MIN = 3

/** The kinds an exhibition is of, in the order a list of them reads. */
const EXHIBITION_KIND_IDS = [
  'materials',
  'motion',
  'type',
  'layout',
  'colour',
  'accessibility',
  'components',
] as const

/** The id of one kind of exhibition. */
export type ExhibitionKindId = (typeof EXHIBITION_KIND_IDS)[number]

/** The name of each kind of exhibition, as a tile's meta line reads it. */
export const EXHIBITION_KIND_LABELS: Readonly<
  Record<ExhibitionKindId, string>
> = {
  materials: 'Materials',
  motion: 'Motion',
  type: 'Type',
  layout: 'Layout',
  colour: 'Colour',
  accessibility: 'Accessibility',
  components: 'Components',
}

/** The drawings a tile's key art can be: each is a schematic of its exhibition's subject, made for the site. */
const EXHIBITION_ART_IDS = ['glass', 'curves', 'waiting'] as const

/** The id of one key art drawing. */
export type ExhibitionArtId = (typeof EXHIBITION_ART_IDS)[number]

/**
 * A piece's id: its exhibition's slug, two hyphens and a slug of its own (`five-ways-to-wait--five`). The page
 * addresses a piece by it, and the exhibition's body places it with `<ExhibitionPiece id="…" />`.
 */
const PIECE_ID = z
  .string()
  .regex(/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*--[a-z0-9]+(?:-[a-z0-9]+)*$/u, {
    error:
      'A piece id is the exhibition slug, two hyphens and a slug of lowercase words joined by single hyphens.',
  })

/**
 * A piece's specimen: the path of its React file under `specimens/`, in the `exhibitions/` folder, in a folder of the
 * exhibition's own and named in capitals (`exhibitions/easing/Curves.tsx`).
 */
const PIECE_SPECIMEN_PATH = z
  .string()
  .regex(/^exhibitions\/[a-z0-9][a-z0-9-]*\/[A-Z][A-Za-z0-9]*\.tsx$/u, {
    error:
      'Write the path of the piece\'s React file under specimens/, such as "exhibitions/easing/Curves.tsx": the exhibitions folder, a folder of the exhibition\'s own, then a .tsx file named in capitals.',
  })

/**
 * One piece of an exhibition: a live demonstration that stands in the article, run by a specimen of its own. The
 * body of the exhibition places it with `<ExhibitionPiece id="…" />`.
 */
const EXHIBITION_PIECE = z.strictObject({
  id: PIECE_ID,
  title: TEXT,
  /** The React file under `specimens/` that runs the piece on the page. */
  specimen: PIECE_SPECIMEN_PATH,
  /** What the piece shows, in a sentence: the words for a reader without scripts and for the Markdown copy. */
  summary: TEXT,
  /** What to do with the piece, in a sentence that begins with a verb. */
  tryThis: TEXT,
})

/** One piece as an exhibition writes it and as the catalog hands it out. */
export type ExhibitionPieceData = z.infer<typeof EXHIBITION_PIECE>

/**
 * The keys of an exhibition's frontmatter beyond Blume's own (`content/exhibitions/<slug>.mdx`,
 * `type: exhibition`): its kind, the day it was published, the drawing for its tile, the pieces that run in its
 * article, the entries of the Atlas it touches and the sources of its rules and names.
 *
 * `blume.config.ts` gives them to Blume for the page type `exhibition`, which checks them on every such page; the
 * catalog parses them again through {@link EXHIBITION_PAGE}.
 */
export const EXHIBITION_KEYS = {
  /** What the exhibition is about, as a tile's meta line names it. */
  kind: z.enum(EXHIBITION_KIND_IDS),
  /** The day it was published, as `YYYY-MM-DD` in quotes (an unquoted date is read as a date, not as text). */
  published: z.iso.date(),
  /** The drawing of its tile on the exhibitions' index. */
  art: z.enum(EXHIBITION_ART_IDS),
  /** The live demonstrations in the article, in the order the article places them. */
  pieces: z.array(EXHIBITION_PIECE).min(1),
  /** The entries of the Atlas the exhibition touches, by id; the page links each through the catalog. */
  entries: z.array(ENTRY_ID).min(1),
  /** Sources of the rules and the names the exhibition uses, each written whole. */
  read: z.array(SOURCE).min(EXHIBITION_SOURCES_MIN),
}

/**
 * An exhibition's whole frontmatter as the catalog reads it: {@link EXHIBITION_KEYS} plus the Blume keys the catalog
 * uses. The title and the description (the exhibition in one sentence) are Blume's, and both are required.
 */
export const EXHIBITION_PAGE = z.looseObject({
  title: TEXT,
  description: TEXT,
  ...EXHIBITION_KEYS,
})

/** The fewest principles a system's page names. */
const SYSTEM_PRINCIPLES_MIN = 3

/** The fewest token families a system's page names. */
const SYSTEM_TOKENS_MIN = 3

/** The fewest sources a system's page names, each an official page that a link check can open. */
const SYSTEM_SOURCES_MIN = 2

/**
 * A word a source holds and what it means in the site's own words: one principle or one token family of a system.
 * The name is written as the system's documents write it, never renamed or made up; `says` is never a sentence of
 * theirs.
 */
const NAMED_IDEA = z.strictObject({
  name: TEXT,
  says: TEXT,
})

/** A name a system's documents give one of their own parts, with the address of the page that holds it. */
const PAGE_NAME = z.strictObject({
  name: TEXT,
  url: WEB_ADDRESS,
})

/**
 * The keys of a system's frontmatter beyond Blume's own (`content/systems/<slug>.mdx`, `type: system`): who makes it,
 * what it is and whom it serves in the site's own words, its principles and its tokens, the names it has for parts of
 * an interface, and the official pages to read.
 *
 * `blume.config.ts` gives them to Blume for the page type `system`, which checks them on every such page; the catalog
 * parses them again through {@link SYSTEM_PAGE}.
 */
export const SYSTEM_KEYS = {
  /** Who publishes the system, as its own documents say. */
  maker: TEXT,
  /** What the system is and covers, in the site's own words. */
  whatItIs: TEXT,
  /** Whom the system serves, in the site's own words. */
  servesWhom: TEXT,
  /** The main principles, each named as the system's documents name it. */
  principles: z.array(NAMED_IDEA).min(SYSTEM_PRINCIPLES_MIN),
  /** The main token families (or what plays that role), each named as the system's documents name it. */
  tokens: z.array(NAMED_IDEA).min(SYSTEM_TOKENS_MIN),
  /**
   * The id of the source in `lib/inventory.json` that lists this system's own names for the parts of an interface;
   * left out for a system the inventory has no source of.
   */
  inventorySource: z
    .string()
    .regex(/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/u, {
      error:
        'An inventory source id is lowercase words joined by single hyphens.',
    })
    .optional(),
  /**
   * Names the system gives its own parts, each with the page that holds it, for a system the inventory has no source
   * of. The page finds the Atlas entries that go by these names; it stores none.
   */
  names: z.array(PAGE_NAME).default([]),
  /**
   * What the page could not source, said plainly: a part of the system that no page opened for it covers, or a page
   * that did not answer. Left out when every part is sourced.
   */
  limits: TEXT.optional(),
  /** Official pages to read, each written whole. */
  read: z.array(SOURCE).min(SYSTEM_SOURCES_MIN),
}

/**
 * A system's whole frontmatter as the catalog reads it: {@link SYSTEM_KEYS} plus the Blume keys the catalog uses. The
 * title is the system's name and the description what it is in one sentence; both are required, as on an entry.
 */
export const SYSTEM_PAGE = z.looseObject({
  title: TEXT,
  description: TEXT,
  ...SYSTEM_KEYS,
})
