import { z } from 'zod'

import { withFrontmatterValue } from '../lib/page-source.ts'
import { ReviewError } from '../lib/review-errors.ts'

/** A file of the project with the text it gets: the review helper computes every text first, then writes each. */
export interface FileWrite {
  /** The file's path from the project root. */
  readonly file: string
  readonly text: string
}

/** The widest line Prettier leaves in this project (its default print width). */
const PRINT_WIDTH_CHARACTERS = 80

/** The line of a variant's file that holds its status, when the file is written one key to a line. */
const STATUS_LINE =
  /^(?<indent>[ \t]*)"status":[ \t]*"(?:draft|checked)"(?<comma>,?)[ \t]*$/mu

/** The hash of a review on a line of its own, with the break before it: between two keys, and as the last key. */
const REVIEW_HASH_LINES = [
  /\n[ \t]*"reviewHash":[ \t]*"[^"\n]*",(?=\r?\n)/u,
  /,\r?\n[ \t]*"reviewHash":[ \t]*"[^"\n]*"(?=\r?\n)/u,
]

/**
 * Says whether two JSON values hold the same keys and values, whatever the order of their keys.
 *
 * @param first - One value.
 * @param second - The other.
 * @returns Whether they are the same.
 */
function isSameJson(first: unknown, second: unknown): boolean {
  const sorted = (value: unknown): unknown =>
    // An object's keys in one order; a list's items and a plain value as they are
    typeof value === 'object' && value !== null && !Array.isArray(value)
      ? Object.fromEntries(
          Object.entries(value)
            .toSorted(([one], [other]) => one.localeCompare(other, 'en'))
            .map(([key, inner]) => [key, sorted(inner)]),
        )
      : value
  return JSON.stringify(sorted(first)) === JSON.stringify(sorted(second))
}

/**
 * Gives a variant's file with the state a review leaves it in: checked with the hash of what the owner looked at, or
 * a draft with no hash. Every other line stays as it is written; a file that is not written one key to a line is
 * written anew, two spaces deep.
 *
 * {@link variantCheckedWrites} and {@link takeDownWrites} call it; so does the sample of a partly published site.
 *
 * @param file - The variant's file, for the error.
 * @param text - The file's text.
 * @param reviewHash - The hash of the review for a checked variant; `null` for a draft.
 * @returns The file's new text.
 * @throws When the file is no JSON object, or does not say whether the variant is checked.
 *
 * @example
 * ```ts
 * withVariantReview('variants/drawer/drawer--push.json', '{\n  "status": "draft",\n  "position": 2\n}\n', '9be1…')
 * // => '{\n  "status": "checked",\n  "reviewHash": "9be1…",\n  "position": 2\n}\n'
 * withVariantReview('variants/drawer/drawer--push.json', '{\n  "status": "checked",\n  "reviewHash": "9be1…"\n}\n', null)
 * // => '{\n  "status": "draft"\n}\n'
 * ```
 */
export function withVariantReview(
  file: string,
  text: string,
  reviewHash: string | null,
): string {
  const variant: unknown = JSON.parse(text)
  // Every variant's file carries its status: one without it has nothing for a review to change
  if (
    typeof variant !== 'object' ||
    variant === null ||
    !('status' in variant)
  ) {
    throw new Error(`${file} has no "status".`)
  }
  const { reviewHash: hashOfAnEarlierReview, ...keys } = {
    reviewHash: undefined,
    ...variant,
  }
  const reviewed =
    reviewHash === null
      ? { ...keys, status: 'draft' }
      : { ...keys, status: 'checked', reviewHash }
  const withoutHash = REVIEW_HASH_LINES.reduce(
    (edited, line) => edited.replace(line, ''),
    text,
  )
  const statusLine = STATUS_LINE.exec(withoutHash)
  const { indent = '', comma = '' } = statusLine?.groups ?? {}
  // The hash stands right under the status it belongs to
  const lineOfTheReview =
    reviewHash === null
      ? `${indent}"status": "draft"${comma}`
      : `${indent}"status": "checked",\n${indent}"reviewHash": "${reviewHash}"${comma}`
  const edited =
    statusLine === null
      ? withoutHash
      : `${withoutHash.slice(0, statusLine.index)}${lineOfTheReview}${withoutHash.slice(statusLine.index + statusLine[0].length)}`
  // A file the edit of two lines did not bring to the state wanted is written anew
  return isEditOf(edited, reviewed)
    ? edited
    : `${JSON.stringify(orderedAsReviewed(reviewed), null, 2)}\n`
}

/**
 * Says whether a text is JSON that holds exactly the keys and values wanted.
 *
 * @param text - The text.
 * @param wanted - The keys and values.
 * @returns Whether the text holds them, and nothing else.
 */
function isEditOf(text: string, wanted: unknown): boolean {
  try {
    return isSameJson(JSON.parse(text), wanted)
  } catch {
    // An edit that left no JSON is none
    return false
  }
}

/**
 * Gives a reviewed variant's keys with the hash right after the status, as the line edit leaves them.
 *
 * @param reviewed - The variant's keys and values.
 * @returns The same, in the order they are written in.
 */
function orderedAsReviewed(
  reviewed: Readonly<Record<string, unknown>>,
): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(reviewed)
      .filter(([key]) => key !== 'reviewHash')
      .flatMap(([key, value]) =>
        // The hash follows the status when the variant has one
        key === 'status' && 'reviewHash' in reviewed
          ? [
              [key, value],
              ['reviewHash', reviewed.reviewHash],
            ]
          : [[key, value]],
      ),
  )
}

/** The list of checked variants as its file holds it: the ids. */
const CHECKED_IDS = z.array(z.string())

/**
 * Gives the list of checked variants with one id more, as Prettier writes a list: on one line while it fits, else one
 * id to a line. A list that holds the id already stays as it is, to the letter.
 *
 * {@link variantCheckedWrites} calls it: a variant's id is kept from the moment it is checked.
 *
 * @param text - The text of `content/checked-variants.json`.
 * @param variantId - The id of the variant the owner checked.
 * @returns The list's new text.
 * @throws When the text is no JSON list of ids.
 *
 * @example
 * ```ts
 * withCheckedVariant('[]\n', 'drawer--push') // => '["drawer--push"]\n'
 * withCheckedVariant('["drawer--push"]\n', 'drawer--push') // => '["drawer--push"]\n'
 * ```
 */
export function withCheckedVariant(text: string, variantId: string): string {
  const ids = CHECKED_IDS.parse(JSON.parse(text))
  // An id the list holds is kept already
  if (ids.includes(variantId)) {
    return text
  }
  const quoted = [...ids, variantId].map((id) => JSON.stringify(id))
  const onOneLine = `[${quoted.join(', ')}]`
  return onOneLine.length <= PRINT_WIDTH_CHARACTERS
    ? `${onOneLine}\n`
    : `[\n${quoted.map((id) => `  ${id}`).join(',\n')}\n]\n`
}

/** The file that lists the variants the owner has checked, from the project root. */
export const CHECKED_VARIANTS_FILE = 'content/checked-variants.json'

/**
 * Gives what the owner's yes to a variant writes: the variant's file, checked with the hash of what was looked at, and
 * the list of checked variants with its id.
 *
 * The review session calls it on a yes; the sample of a partly published site calls it for the variant it checks.
 *
 * @param input - The variant's file with its text, its id, the hash of the review and the list's text.
 * @returns The two files with their new texts.
 * @throws When the variant's file has no status, or the list is no list of ids.
 *
 * @example
 * ```ts
 * variantCheckedWrites({ file: 'variants/drawer/drawer--push.json', text: '{\n  "status": "draft"\n}\n', id: 'drawer--push', reviewHash: '9be1…', checkedList: '[]\n' })
 * // => [{ file: 'variants/drawer/drawer--push.json', text: '{\n  "status": "checked",\n  "reviewHash": "9be1…"\n}\n' },
 * //     { file: 'content/checked-variants.json', text: '["drawer--push"]\n' }]
 * ```
 */
export function variantCheckedWrites(input: {
  readonly file: string
  readonly text: string
  readonly id: string
  readonly reviewHash: string
  readonly checkedList: string
}): FileWrite[] {
  return [
    {
      file: input.file,
      text: withVariantReview(input.file, input.text, input.reviewHash),
    },
    {
      file: CHECKED_VARIANTS_FILE,
      text: withCheckedVariant(input.checkedList, input.id),
    },
  ]
}

/** What the take-down of a variant needs to know of the project: the variant's file, and the decisions that name it. */
interface TakeDownInput {
  /** The id the owner gave. */
  readonly variantId: string
  /** The variant's file and text, or `null` when no variant has the id. */
  readonly variant: { readonly file: string; readonly text: string } | null
  /** Every decision that compares the variant, with its file's text and whether it is a draft already. */
  readonly decisions: readonly {
    readonly file: string
    readonly text: string
    readonly draft: boolean
  }[]
}

/**
 * Gives what a take-down writes: the variant a draft again, with no hash of a review, and every published decision
 * that compares it a draft too, in one step, so that the build that follows passes and the public site loses both.
 *
 * The helper's take-down action calls it once the owner has confirmed.
 *
 * @param input - The variant and the decisions that name it.
 * @returns Each file with its new text: the variant's first, then the decisions'.
 * @throws {@link ReviewError} when no variant has the id (DW2003), or its file says it is a draft (DW2004).
 *
 * @example
 * ```ts
 * takeDownWrites({ variantId: 'drawer--push', variant: { file: 'variants/drawer/drawer--push.json', text: '{\n  "status": "checked",\n  "reviewHash": "9be1…"\n}\n' }, decisions: [] })
 * // => [{ file: 'variants/drawer/drawer--push.json', text: '{\n  "status": "draft"\n}\n' }]
 * ```
 */
export function takeDownWrites(input: TakeDownInput): FileWrite[] {
  const { variantId, variant, decisions } = input
  // An id no variant has names nothing to take down
  if (variant === null) {
    throw new ReviewError(
      'DW2003',
      `no variant "${variantId}" exists: a variant id is the name of its file under variants/<entry-id>/. Nothing was changed.`,
    )
  }
  // A draft is not on the public site: there is nothing to take down
  if (!/"status":\s*"checked"/u.test(variant.text)) {
    throw new ReviewError(
      'DW2004',
      `${variant.file} is a draft already: only a checked variant is on the public site. Nothing was changed.`,
    )
  }
  return [
    {
      file: variant.file,
      text: withVariantReview(variant.file, variant.text, null),
    },
    ...decisions
      .filter((decision) => !decision.draft)
      .map((decision) => ({
        file: decision.file,
        text: withFrontmatterValue(decision.file, decision.text, 'draft', true),
      })),
  ]
}

/** One answer the owner gave that left an item a draft, with the reason given. */
const REVIEW_NOTE = z.strictObject({
  /** The item, as the helper names it: the file and the place in it. */
  item: z.string(),
  /** The day of the answer, written `YYYY-MM-DD`. */
  day: z.string(),
  /** Why the item stays a draft, in the owner's words; empty when none was given. */
  why: z.string(),
})

/** One note of the owner's on an item that stays a draft. */
type ReviewNote = z.infer<typeof REVIEW_NOTE>

/** The owner's notes, each by the hash of what was looked at: a note holds only for the item as it was then. */
const REVIEW_NOTES = z.record(z.string(), REVIEW_NOTE)

/** The file that keeps why an item stays a draft, from the project root. */
export const REVIEW_NOTES_FILE = 'content/review-notes.json'

/**
 * Reads the owner's notes from their file's text.
 *
 * The review session calls it to show an earlier note with its item, and before it writes a new one.
 *
 * @param text - The text of `content/review-notes.json`, or `null` while the project has none.
 * @returns Each note by the hash of the item it is about; none without a file.
 * @throws When the text is no JSON of notes.
 *
 * @example
 * ```ts
 * reviewNotesOf(null) // => {}
 * ```
 */
export function reviewNotesOf(text: string | null): Record<string, ReviewNote> {
  return text === null ? {} : REVIEW_NOTES.parse(JSON.parse(text))
}

/**
 * Gives the text of the notes' file with a note on one item, or without one (`null`): an item the owner said no to
 * keeps the reason, and one the owner said yes to keeps none.
 *
 * The review session calls it on a no, and on a yes to an item that had a note.
 *
 * @param text - The text of `content/review-notes.json`, or `null` while the project has none.
 * @param reviewHash - The hash of the item as it stands.
 * @param note - The note, or `null` to take the item's note away.
 * @returns The file's new text, its notes in the order of their hashes.
 * @throws When the text is no JSON of notes.
 *
 * @example
 * ```ts
 * withReviewNote(null, '9be1…', { item: 'content/atlas/components/drawer.mdx, read[0]', day: '2026-12-03', why: 'The page asks to sign in.' })
 * // => '{\n  "9be1…": {\n    "item": "content/atlas/components/drawer.mdx, read[0]",\n    "day": "2026-12-03",\n    "why": "The page asks to sign in."\n  }\n}\n'
 * ```
 */
export function withReviewNote(
  text: string | null,
  reviewHash: string,
  note: ReviewNote | null,
): string {
  const { [reviewHash]: earlierNote, ...others } = reviewNotesOf(text)
  const notes = note === null ? others : { ...others, [reviewHash]: note }
  const inOrder = Object.fromEntries(
    Object.entries(notes).toSorted(([one], [other]) =>
      one.localeCompare(other, 'en'),
    ),
  )
  return `${JSON.stringify(inOrder, null, 2)}\n`
}
