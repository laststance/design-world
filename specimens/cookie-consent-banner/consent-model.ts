/**
 * The rules of a cookie notice, with no DOM and no storage in them: which purposes a made-up shop asks about, which
 * layer of the notice shows, what each answer stores, and the words that say what the reader answered. The
 * specimens' components draw what these functions return.
 */

/** The purposes a reader may refuse, in the order the notices list them. Necessary storage is no purpose to ask about. */
export const OPTIONAL_PURPOSE_IDS = [
  'preferences',
  'analytics',
  'marketing',
] as const

/** One purpose a reader may switch on or off. */
export type OptionalPurposeId = (typeof OPTIONAL_PURPOSE_IDS)[number]

/** A purpose of the shop's cookies: the optional ones and the necessary one. */
type PurposeId = 'necessary' | OptionalPurposeId

/** Which optional purposes the reader allowed: what an answer stores. */
export type Selection = Readonly<Record<OptionalPurposeId, boolean>>

/** One cookie of the shop, as the preference layer lists it under its purpose. */
interface Provider {
  /** What the cookie is called on the page. */
  readonly name: string
  /** How long the browser keeps it. */
  readonly lasts: string
}

/** One purpose with the words that explain it. */
export interface Purpose {
  /** Which purpose it is. */
  readonly id: PurposeId
  /** The purpose's name as the notices write it. */
  readonly name: string
  /** One sentence about what the purpose is for. */
  readonly summary: string
  /** The made-up cookies stored for the purpose. */
  readonly providers: readonly Provider[]
}

/**
 * Tells whether a purpose is one the reader may switch, which narrows its id.
 *
 * The preference rows ask it for each purpose they draw.
 *
 * @param id - A purpose's id.
 * @returns Whether it is an optional purpose.
 *
 * @example
 * ```ts
 * isOptionalPurpose('analytics') // => true
 * isOptionalPurpose('necessary') // => false
 * ```
 */
export function isOptionalPurpose(id: PurposeId): id is OptionalPurposeId {
  return id !== 'necessary'
}

/** The shop's purposes, necessary first. Every notice and the sample policy read this one list. */
export const PURPOSES: readonly Purpose[] = [
  {
    id: 'necessary',
    name: 'Necessary cookies',
    summary:
      'Keep the basket working and remember this answer. They cannot be switched off.',
    providers: [
      { name: 'Basket', lasts: 'This visit' },
      { name: 'Your answer', lasts: '6 months' },
    ],
  },
  {
    id: 'preferences',
    name: 'Preference cookies',
    summary: 'Remember the language and the size of text you chose.',
    providers: [
      { name: 'Language', lasts: '1 year' },
      { name: 'Text size', lasts: '1 year' },
    ],
  },
  {
    id: 'analytics',
    name: 'Analytics cookies',
    summary:
      'Count visits and show which pages are slow, so that we can fix them.',
    providers: [
      { name: 'Visit counter', lasts: '13 months' },
      { name: 'Speed report', lasts: 'This visit' },
    ],
  },
  {
    id: 'marketing',
    name: 'Marketing cookies',
    summary: 'Show our offers on other sites you visit.',
    providers: [{ name: 'Offers on other sites', lasts: '90 days' }],
  },
]

/** The answer that allows nothing optional: only necessary storage runs. */
export const NOTHING_OPTIONAL: Selection = {
  preferences: false,
  analytics: false,
  marketing: false,
}

/** The answer that allows every optional purpose. */
export const EVERYTHING_OPTIONAL: Selection = {
  preferences: true,
  analytics: true,
  marketing: true,
}

/** The layer of the notice a variant starts at: its first layer, or the preference layer itself. */
export type EntryLayer = 'first' | 'preferences'

/** Which layer of the notice shows: the first, the per-purpose one behind it, or none. */
type Layer = EntryLayer | 'none'

/** Everything the notice's rules know. */
export interface ConsentState {
  /** The layer the notice starts at and the "Cookie settings" control brings back. */
  readonly entry: EntryLayer
  /** The layer that shows now. */
  readonly layer: Layer
  /** The layer the preference layer gives way to when it closes without an answer. */
  readonly returnTo: 'first' | 'none'
  /** What the reader answered; `null` before any answer, when nothing optional is stored. */
  readonly answer: Selection | null
  /** The switches of the preference layer as the reader sets them, before they are saved. */
  readonly draft: Selection
}

/** What can happen to the notice. */
export type ConsentAction =
  | { readonly type: 'accept' }
  | { readonly type: 'reject' }
  | { readonly type: 'openPreferences' }
  | { readonly type: 'closePreferences' }
  | {
      readonly type: 'setPurpose'
      readonly id: OptionalPurposeId
      readonly isOn: boolean
    }
  | { readonly type: 'save' }
  | { readonly type: 'reopen' }

/**
 * Builds the state a notice starts in. An answer that the tab already holds means there is nothing to ask, and a
 * specimen opened closed starts with no layer showing.
 *
 * The consent hook calls it once, when the specimen mounts.
 *
 * @param entry - The layer the variant starts at.
 * @param stored - The answer the tab holds, or `null` when it holds none.
 * @param isOpen - Whether the specimen starts in its open state.
 * @returns The first state.
 *
 * @example
 * ```ts
 * initialConsentState('first', null, true).layer // => 'first'
 * initialConsentState('first', EVERYTHING_OPTIONAL, true).layer // => 'none'
 * ```
 */
export function initialConsentState(
  entry: EntryLayer,
  stored: Selection | null,
  isOpen: boolean,
): ConsentState {
  return {
    entry,
    layer: stored === null && isOpen ? entry : 'none',
    returnTo: 'none',
    answer: stored,
    draft: stored ?? NOTHING_OPTIONAL,
  }
}

/**
 * Applies one event to the notice. A refusal and an acceptance both end the notice and keep what they allow; the
 * preference layer keeps its switches as a draft until Save, and closing it without saving changes no answer.
 *
 * The consent hook runs it as the reducer of the notice.
 *
 * @param state - The state before the event.
 * @param action - What happened.
 * @returns The state after it.
 *
 * @example
 * ```ts
 * consentReducer(initialConsentState('first', null, true), { type: 'reject' }).answer // => NOTHING_OPTIONAL
 * ```
 */
export function consentReducer(
  state: ConsentState,
  action: ConsentAction,
): ConsentState {
  // Each event has one case, and the compiler checks that none is left out
  switch (action.type) {
    // Accepting allows every optional purpose and ends the notice
    case 'accept':
      return {
        ...state,
        layer: 'none',
        answer: EVERYTHING_OPTIONAL,
        draft: EVERYTHING_OPTIONAL,
      }
    // Refusing allows nothing optional and ends the notice
    case 'reject':
      return {
        ...state,
        layer: 'none',
        answer: NOTHING_OPTIONAL,
        draft: NOTHING_OPTIONAL,
      }
    // The preference layer opens on the answer given so far, or on every switch off
    case 'openPreferences':
      return {
        ...state,
        layer: 'preferences',
        returnTo: state.layer === 'first' ? 'first' : 'none',
        draft: state.answer ?? NOTHING_OPTIONAL,
      }
    // Closing without saving gives way to the layer the reader came from and keeps the answer as it was
    case 'closePreferences':
      return { ...state, layer: state.returnTo }
    // A switch changes the draft only
    case 'setPurpose':
      return { ...state, draft: { ...state.draft, [action.id]: action.isOn } }
    // Saving stores the switches as they stand
    case 'save':
      return { ...state, layer: 'none', answer: state.draft }
    // "Cookie settings" brings the variant's own first layer back, with the answer given so far
    case 'reopen':
      return {
        ...state,
        layer: state.entry,
        returnTo: 'none',
        draft: state.answer ?? NOTHING_OPTIONAL,
      }
  }
}

/**
 * Tells whether the first layer of the notice is on the screen. It stays under the preference layer that opened from
 * it, so that closing that layer without a choice leaves the notice where it was.
 *
 * The specimen shell asks it to decide whether to draw the variant's notice.
 *
 * @param state - The notice's state.
 * @returns Whether the first layer shows.
 *
 * @example
 * ```ts
 * isFirstLayerShown(consentReducer(initialConsentState('first', null, true), { type: 'openPreferences' })) // => true
 * ```
 */
export function isFirstLayerShown(state: ConsentState): boolean {
  return (
    state.layer === 'first' ||
    (state.layer === 'preferences' && state.returnTo === 'first')
  )
}

/**
 * Names what an answer allows, in the words of the status line.
 *
 * @param answer - What the reader answered, or `null` before any answer.
 * @returns `none yet`, `all cookies`, `necessary only`, or `necessary plus` the purposes that are on.
 *
 * @example
 * ```ts
 * describeSelection({ preferences: false, analytics: true, marketing: false }) // => 'necessary plus analytics'
 * describeSelection(null) // => 'none yet'
 * ```
 */
export function describeSelection(answer: Selection | null): string {
  // Before an answer nothing optional runs
  if (answer === null) {
    return 'none yet'
  }
  const allowed = OPTIONAL_PURPOSE_IDS.filter((id) => answer[id])
  // Every purpose on, or none
  if (allowed.length === OPTIONAL_PURPOSE_IDS.length) {
    return 'all cookies'
  }
  // No purpose on means only necessary storage runs
  if (allowed.length === 0) {
    return 'necessary only'
  }
  return `necessary plus ${allowed.join(' and ')}`
}

/** The status line's words for one answer: the answer itself, set apart, and the sentence's rest. */
interface AnswerLine {
  /** What the answer allows ({@link describeSelection}). */
  readonly answer: string
  /** The rest of the sentence, from its first mark. */
  readonly rest: string
}

/**
 * Gives the status line's words for an answer, or for no answer yet.
 *
 * The shop's sample bar shows them, and {@link everyAnswerLine} lists them all for the room the line keeps.
 *
 * @param answer - What the reader answered, or `null` before any answer.
 * @returns The answer's words and the sentence's rest.
 *
 * @example
 * ```ts
 * answerLineOf(null) // => { answer: 'none yet', rest: '. Only necessary storage runs.' }
 * ```
 */
export function answerLineOf(answer: Selection | null): AnswerLine {
  return {
    answer: describeSelection(answer),
    rest:
      answer === null
        ? '. Only necessary storage runs.'
        : '. Kept in this tab, as a real shop keeps it for months.',
  }
}

/**
 * Lists every line the status line can say: no answer yet, and each set of the optional purposes a reader can allow.
 * The line keeps the room of the longest from the start, so that an answer that writes a second line moves nothing
 * under the reader's finger (the shop dropped 18px on a phone; `DESIGN.md`, "A line that a press writes, and a row that
 * a press moves, keep their room from the start"; issue #657).
 *
 * The shop's sample bar lays them out, unseen, under the line it shows.
 *
 * @returns The lines, each once.
 *
 * @example
 * ```ts
 * everyAnswerLine().map((line) => line.answer) // => ['none yet', 'necessary only', 'necessary plus marketing', …]
 * ```
 */
export function everyAnswerLine(): AnswerLine[] {
  const both = [false, true]
  const selections = both.flatMap((preferences) =>
    both.flatMap((analytics) =>
      both.map((marketing): Selection => ({
        preferences,
        analytics,
        marketing,
      })),
    ),
  )
  const lines = [null, ...selections].map(answerLineOf)
  return lines.filter(
    (line, index) =>
      lines.findIndex((other) => other.answer === line.answer) === index,
  )
}
