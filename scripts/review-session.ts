import { buildCatalog } from '../lib/catalog.ts'
import { withSourceSeen } from '../lib/page-source.ts'

import { itemName } from './review-items.ts'
import type {
  LinkItem,
  ProjectFiles,
  ReviewItem,
  VariantItem,
} from './review-items.ts'
import {
  CHECKED_VARIANTS_FILE,
  REVIEW_NOTES_FILE,
  reviewNotesOf,
  takeDownWrites,
  variantCheckedWrites,
  withReviewNote,
} from './review-writes.ts'
import type { FileWrite } from './review-writes.ts'

/**
 * What the review session needs of the world around it: the terminal, the browser, the running review build and the
 * project's files. The helper's entry point gives the real ones; a test gives its own.
 */
export interface ReviewPorts {
  /** Prints one line. */
  readonly say: (line: string) => void
  /** Prints a question and gives the line the owner types. */
  readonly ask: (question: string) => Promise<string>
  /** Opens an address in the owner's browser. */
  readonly open: (address: string) => void
  /** Runs the accessibility check on a variant as it runs, and gives the rules it breaks; none when it passes. */
  readonly accessibilityViolations: (
    item: VariantItem,
  ) => Promise<readonly string[]>
  /** Reads a file of the project by its path from the root; `null` when there is none. */
  readonly read: (file: string) => string | null
  /** Writes a file of the project. */
  readonly write: (file: string, text: string) => void
  /** The owner's day, written `YYYY-MM-DD`: what a yes writes into `lastSeen`. */
  readonly day: string
  /** Where the review build answers, as `http://127.0.0.1:8825`. */
  readonly origin: string
}

/** What the owner can answer to an item. */
type Answer = 'yes' | 'no' | 'skip' | 'quit'

/** What became of one item: the owner's answer, or the helper's refusal to ask. */
type ItemResult = Answer | 'refused'

/** How a session went: how many items got each answer, and whether the owner stopped before the last one. */
interface ReviewOutcome {
  readonly yes: number
  readonly no: number
  readonly skipped: number
  readonly refused: number
  readonly stoppedEarly: boolean
}

/** The letters and words the owner can answer with. */
const ANSWERS: Readonly<Record<string, Answer>> = {
  y: 'yes',
  yes: 'yes',
  n: 'no',
  no: 'no',
  s: 'skip',
  skip: 'skip',
  q: 'quit',
  quit: 'quit',
}

/** The choices, as each question ends. */
const CHOICES = '[y]es / [n]o / [s]kip / [q]uit'

/** Why an item waits, as the helper says it. */
const WAITS_WORDS = {
  new: 'Not reviewed yet.',
  changed:
    'Reviewed before, and changed since: it waits for your review again.',
  stale: 'Last seen over 180 days ago: it waits for your review again.',
} as const

/**
 * Asks a question until the owner gives one of the four answers.
 *
 * @param ports - The terminal.
 * @param question - The question, without its choices.
 * @returns The answer.
 */
async function askAnswer(
  ports: Pick<ReviewPorts, 'ask' | 'say'>,
  question: string,
): Promise<Answer> {
  // The question again until the line is an answer: a slip of the keyboard publishes nothing
  for (;;) {
    const line = await ports.ask(`${question} ${CHOICES} `)
    const answer = ANSWERS[line.trim().toLowerCase()]
    // One of the four ends the asking
    if (answer !== undefined) {
      return answer
    }
    ports.say('  Answer y, n, s or q.')
  }
}

/**
 * Reads a file the session is about to change.
 *
 * @param ports - The project's files.
 * @param file - The file's path.
 * @returns The file's text.
 * @throws When the file is gone since the session listed it.
 */
function textOf(ports: Pick<ReviewPorts, 'read'>, file: string): string {
  const text = ports.read(file)
  // A file the list was made from is there, unless something removed it meanwhile
  if (text === null) {
    throw new Error(
      `${file} is gone since the review started: nothing was written for it.`,
    )
  }
  return text
}

/**
 * Says the owner's earlier no to an item, when the notes keep one.
 *
 * @param ports - The terminal and the notes' file.
 * @param item - The item.
 */
function sayEarlierNote(ports: ReviewPorts, item: ReviewItem): void {
  const note = reviewNotesOf(ports.read(REVIEW_NOTES_FILE))[item.reviewHash]
  // An item nobody said no to has no note
  if (note !== undefined) {
    ports.say(
      `  Your answer on ${note.day} was no${note.why === '' ? '.' : `: ${note.why}`}`,
    )
  }
}

/**
 * Keeps the owner's no with its reason, and writes nothing else: the item stays a draft.
 *
 * @param ports - The terminal and the notes' file.
 * @param item - The item the owner said no to.
 */
async function keepNo(ports: ReviewPorts, item: ReviewItem): Promise<void> {
  const why = await ports.ask('  Why not? (Enter to give no reason) ')
  ports.write(
    REVIEW_NOTES_FILE,
    withReviewNote(ports.read(REVIEW_NOTES_FILE), item.reviewHash, {
      item: itemName(item),
      day: ports.day,
      why: why.trim(),
    }),
  )
  ports.say(
    `  It stays a draft: nothing was written to ${item.file}. Your answer is kept in ${REVIEW_NOTES_FILE}.`,
  )
}

/**
 * Writes what a yes writes, each file as it is computed, and takes the item's earlier no out of the notes.
 *
 * @param ports - The project's files.
 * @param item - The item the owner said yes to.
 * @param writes - The files of the yes, with their new texts.
 */
function writeYes(
  ports: ReviewPorts,
  item: ReviewItem,
  writes: readonly FileWrite[],
): void {
  // Each file of the answer, at once: a session stopped later keeps it
  for (const { file, text } of writes) {
    ports.write(file, text)
  }
  const notes = ports.read(REVIEW_NOTES_FILE)
  // A no the owner gave before holds no longer
  if (reviewNotesOf(notes)[item.reviewHash] !== undefined) {
    ports.write(REVIEW_NOTES_FILE, withReviewNote(notes, item.reviewHash, null))
  }
}

/**
 * Reviews one link: shows where it is and what to look for, opens it, and on the owner's yes writes today's date and
 * the hash of what was looked at into the page.
 *
 * @param item - The link.
 * @param ports - The terminal, the browser and the project's files.
 * @returns The owner's answer.
 */
async function reviewLink(item: LinkItem, ports: ReviewPorts): Promise<Answer> {
  ports.say(`Link on "${item.page}" (${itemName(item)})`)
  ports.say(`  ${item.source.title}, ${item.source.publisher}`)
  ports.say(`  ${item.source.url}`)
  ports.say(`  Look for: ${item.source.lookFor}`)
  ports.say(`  ${WAITS_WORDS[item.waits]}`)
  sayEarlierNote(ports, item)
  ports.open(item.source.url)
  const answer = await askAnswer(ports, 'Did you find it there?')
  // Only a yes writes into the page
  if (answer === 'yes') {
    writeYes(ports, item, [
      {
        file: item.file,
        text: withSourceSeen(item.file, textOf(ports, item.file), {
          list: item.list,
          index: item.index,
          day: ports.day,
          reviewHash: item.reviewHash,
        }),
      },
    ])
    ports.say(`  Written: lastSeen '${ports.day}' in ${item.file}.`)
  }
  return answer
}

/**
 * Asks the owner about one variant: of a rebuild first whether it still shows what the design was kept for, then of
 * every variant whether it runs as it says.
 *
 * @param item - The variant.
 * @param ports - The terminal.
 * @returns The owner's answer: a yes only when every question got one.
 */
async function askAboutVariant(
  item: VariantItem,
  ports: ReviewPorts,
): Promise<Answer> {
  // A rebuild was corrected to the accessibility floor: what it was kept for must have survived that
  if (item.isRebuild) {
    const isFaithful = await askAnswer(
      ports,
      'It rebuilds a design you liked, corrected to the accessibility floor. Does it still show what it was kept for, and does its credit say what differs from the original?',
    )
    // Anything but a yes ends the review of this variant with that answer
    if (isFaithful !== 'yes') {
      return isFaithful
    }
  }
  return askAnswer(ports, 'Does it run as its Prompt and its checks say?')
}

/**
 * Reviews one variant: refuses it when its accessibility check fails, else shows what it promises, opens it as it
 * runs, and on the owner's yes marks it checked with the hash of what was looked at.
 *
 * @param item - The variant.
 * @param ports - The terminal, the browser, the running build and the project's files.
 * @returns The owner's answer, or the refusal.
 */
async function reviewVariant(
  item: VariantItem,
  ports: ReviewPorts,
): Promise<ItemResult> {
  ports.say(`Variant "${item.title}" of "${item.entry}" (${item.file})`)
  const violations = await ports.accessibilityViolations(item)
  // A variant below the accessibility floor is not published: the owner is not asked
  if (violations.length > 0) {
    ports.say(
      `  Refused: its accessibility check fails (${violations.join(', ')}). Nothing was written: correct the variant, then review it.`,
    )
    return 'refused'
  }
  ports.say(`  Prompt: ${item.prompt}`)
  ports.say(`  Kept because: ${item.keptBecause}`)
  ports.say(`  Credit: ${item.credit}`)
  ports.say('  Check:')
  // Each check of the variant's entry, to hold the running variant against
  for (const check of item.checks) {
    ports.say(`    - ${check}`)
  }
  ports.say(`  ${WAITS_WORDS[item.waits]}`)
  sayEarlierNote(ports, item)
  ports.open(`${ports.origin}${item.address}`)
  const answer = await askAboutVariant(item, ports)
  // Only a yes writes into the variant's file
  if (answer === 'yes') {
    writeYes(
      ports,
      item,
      variantCheckedWrites({
        file: item.file,
        text: textOf(ports, item.file),
        id: item.id,
        reviewHash: item.reviewHash,
        checkedList: ports.read(CHECKED_VARIANTS_FILE) ?? '[]\n',
      }),
    )
    ports.say(`  Written: "checked" in ${item.file}.`)
  }
  return answer
}

/**
 * Walks the owner through what waits, one item at a time: each link is opened with what to look for, each variant is
 * opened as it runs, and each answer is written as it is given. A no keeps its reason and writes nothing to the item;
 * a skip writes nothing at all; a quit stops, and what was answered stays written.
 *
 * The helper's entry point calls it once the summary is printed.
 *
 * @param items - What waits, in the order it is shown.
 * @param ports - The terminal, the browser, the running build and the project's files.
 * @returns How many items got each answer, and whether the owner stopped early.
 * @throws When a file the session is about to change is gone.
 *
 * @example
 * ```ts
 * await runReview(waitingItems(files, new Date()), ports)
 * // => { yes: 4, no: 1, skipped: 2, refused: 0, stoppedEarly: false }
 * ```
 */
export async function runReview(
  items: readonly ReviewItem[],
  ports: ReviewPorts,
): Promise<ReviewOutcome> {
  const counts = { yes: 0, no: 0, skip: 0, refused: 0 }
  // One item at a time, in the list's order
  for (const [index, item] of items.entries()) {
    ports.say('')
    ports.say(`${index + 1} of ${items.length}`)
    const result =
      item.kind === 'link'
        ? await reviewLink(item, ports)
        : await reviewVariant(item, ports)
    // The owner stops here: every answer so far is on disk already
    if (result === 'quit') {
      ports.say('Stopped. Every answer given so far is written.')
      return { ...outcomeOf(counts), stoppedEarly: true }
    }
    // A no keeps its reason; a skip keeps nothing
    if (result === 'no') {
      await keepNo(ports, item)
    }
    // A skip says that it left everything as it was
    if (result === 'skip') {
      ports.say('  Skipped: nothing was written.')
    }
    counts[result] += 1
  }
  return { ...outcomeOf(counts), stoppedEarly: false }
}

/**
 * Names the session's counts as its outcome does.
 *
 * @param counts - How many items got each answer.
 * @returns The same counts.
 */
function outcomeOf(counts: {
  readonly yes: number
  readonly no: number
  readonly skip: number
  readonly refused: number
}): Omit<ReviewOutcome, 'stoppedEarly'> {
  return {
    yes: counts.yes,
    no: counts.no,
    skipped: counts.skip,
    refused: counts.refused,
  }
}

/**
 * Takes a published variant down once the owner confirms: the variant and every published decision that compares it
 * become drafts in one step, so that the build that follows passes and the public site loses them together.
 *
 * The helper's entry point calls it for `pnpm review --take-down <variant-id>`.
 *
 * @param files - The project's files, as the catalog's reader gives them.
 * @param variantId - The id of the variant to take down.
 * @param ports - The terminal and the project's files.
 * @returns The files written; none when the owner said no.
 * @throws {@link ReviewError} when no variant has the id, or it is a draft already; nothing is written then.
 *
 * @example
 * ```ts
 * await runTakeDown(readCatalogFiles(process.cwd()), 'drawer--push', ports)
 * // => ['variants/drawer/drawer--push.json', 'content/decisions/drawer-over-or-beside.mdx']
 * ```
 */
export async function runTakeDown(
  files: ProjectFiles,
  variantId: string,
  ports: Pick<ReviewPorts, 'ask' | 'read' | 'say' | 'write'>,
): Promise<string[]> {
  const catalog = buildCatalog({ ...files, showDrafts: true })
  const variant = catalog.variants.find(({ id }) => id === variantId)
  const writes = takeDownWrites({
    variantId,
    variant:
      variant === undefined
        ? null
        : { file: variant.file, text: textOf(ports, variant.file) },
    decisions: catalog.decisions
      .filter((decision) =>
        decision.variants.some(({ id }) => id === variantId),
      )
      .map((decision) => ({
        file: decision.file,
        text: textOf(ports, decision.file),
        draft: decision.draft,
      })),
  })
  ports.say(`Taking ${variantId} down makes these drafts again:`)
  // Each file the take-down changes, before anything is written
  for (const { file } of writes) {
    ports.say(`  ${file}`)
  }
  const answer = await askAnswer(ports, 'Take it down?')
  // Anything but a yes leaves every file as it is
  if (answer !== 'yes') {
    ports.say('Nothing was changed.')
    return []
  }
  // Every file at once: the variant and the decisions that compare it go together
  for (const { file, text } of writes) {
    ports.write(file, text)
  }
  ports.say(
    'Written. Commit and merge it: the public site loses the variant with the next production build.',
  )
  return writes.map(({ file }) => file)
}

/**
 * Writes how a session went, and what to do with what it wrote.
 *
 * The helper's entry point prints the lines when the session ends.
 *
 * @param outcome - How many items got each answer, and whether the owner stopped early.
 * @returns The lines.
 *
 * @example
 * ```ts
 * outcomeLines({ yes: 3, no: 1, skipped: 2, refused: 0, stoppedEarly: false })
 * // => ['', 'Done: 3 yes, 1 no, 2 skipped, 0 refused.', 'Look at what was written (git diff), then commit it: a merge to main publishes it.']
 * ```
 */
export function outcomeLines(outcome: ReviewOutcome): string[] {
  const { yes, no, skipped, refused } = outcome
  return [
    '',
    `${outcome.stoppedEarly ? 'Stopped' : 'Done'}: ${yes} yes, ${no} no, ${skipped} skipped, ${refused} refused.`,
    yes === 0
      ? 'Nothing was published.'
      : 'Look at what was written (git diff), then commit it: a merge to main publishes it.',
  ]
}
