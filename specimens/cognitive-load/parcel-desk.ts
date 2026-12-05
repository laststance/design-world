/**
 * The made-up delivery app of the cognitive load specimen, as data: the four requirements of the task, the nine fields
 * of the order, the crowded form (one screen) and the staged flow (five screens), what a screen holds, how to count it
 * and how to check the reader's answers. Pure TypeScript with no DOM and no clock.
 *
 * The components draw FROM this data, so the count of what is on a screen is the count of what is drawn: every visible
 * string of a screen is one of the strings written here, and `ScreenView.test.tsx` proves that the words counted equal
 * the words that the rendered screen holds.
 */

/** Which of the two versions of the same order form the reader works in. */
export type Version = 'crowded' | 'staged'

/** The two versions, in the order the page lists them. */
export const VERSIONS: readonly Version[] = ['crowded', 'staged']

/** The words the page uses for each version. */
export const VERSION_NAMES: Readonly<Record<Version, string>> = {
  crowded: 'Crowded form',
  staged: 'Staged flow',
}

/** The nine questions of the order, by the id each one is answered under. */
type FieldId =
  | 'size'
  | 'speed'
  | 'signature'
  | 'updates'
  | 'insurance'
  | 'giftWrap'
  | 'promo'
  | 'note'
  | 'newsletter'

/** One option of a group of radio buttons or check boxes: its id, its name and what the page says beside the name. */
export interface Option {
  /** The id the answer is stored under. */
  readonly id: string
  /** The option's name. */
  readonly label: string
  /** The words beside the name (a weight, a day and a price), or `null` with none. */
  readonly detail: string | null
}

/** The properties every question has. */
interface FieldBase {
  /** The words above the question: a legend, or the label of a single box or text field. */
  readonly label: string
  /** The name of the question in the review list, which is shorter than a legend that asks a question. */
  readonly reviewLabel: string
}

/** One question of the order, by what kind of control answers it. */
export type Field =
  /** A group of radio buttons: exactly one option. */
  | (FieldBase & {
      readonly kind: 'single'
      readonly id: 'size' | 'speed'
      readonly help: string | null
      readonly options: readonly Option[]
    })
  /** A group of check boxes: any number of options. */
  | (FieldBase & {
      readonly kind: 'multiple'
      readonly id: 'updates'
      readonly help: string | null
      readonly options: readonly Option[]
    })
  /** One check box. */
  | (FieldBase & {
      readonly kind: 'toggle'
      readonly id: 'signature' | 'insurance' | 'giftWrap' | 'newsletter'
    })
  /** A text field of one line, or of several lines. */
  | (FieldBase & {
      readonly kind: 'text' | 'longText'
      readonly id: 'promo' | 'note'
      readonly help: string | null
    })

const SIZE_FIELD: Field = {
  kind: 'single',
  id: 'size',
  label: 'How big is the parcel?',
  reviewLabel: 'Parcel size',
  help: null,
  options: [
    { id: 'small', label: 'Small', detail: 'up to 1 kg' },
    { id: 'medium', label: 'Medium', detail: 'up to 5 kg' },
    { id: 'large', label: 'Large', detail: 'up to 15 kg' },
    { id: 'extraLarge', label: 'Extra large', detail: 'up to 30 kg' },
  ],
}

const SPEED_FIELD: Field = {
  kind: 'single',
  id: 'speed',
  label: 'How fast should it arrive?',
  reviewLabel: 'Delivery speed',
  help: 'Today is Tuesday.',
  options: [
    { id: 'courier', label: 'Courier now', detail: 'arrives today, $14.00' },
    { id: 'nextDay', label: 'Next day', detail: 'arrives Wed, $9.50' },
    { id: 'twoDays', label: 'Two days', detail: 'arrives Thu, $6.50' },
    { id: 'standard', label: 'Standard', detail: 'arrives Fri, $4.20' },
    { id: 'economy', label: 'Economy', detail: 'arrives next Mon, $2.10' },
  ],
}

const SIGNATURE_FIELD: Field = {
  kind: 'toggle',
  id: 'signature',
  label: 'Signature on delivery',
  reviewLabel: 'Signature on delivery',
}

const UPDATES_FIELD: Field = {
  kind: 'multiple',
  id: 'updates',
  label: 'Send updates by',
  reviewLabel: 'Updates by',
  help: null,
  options: [
    { id: 'email', label: 'Email', detail: null },
    { id: 'text', label: 'Text message', detail: null },
    { id: 'app', label: 'App notification', detail: null },
  ],
}

const INSURANCE_FIELD: Field = {
  kind: 'toggle',
  id: 'insurance',
  label: 'Insure this parcel',
  reviewLabel: 'Insure this parcel',
}

const GIFT_WRAP_FIELD: Field = {
  kind: 'toggle',
  id: 'giftWrap',
  label: 'Gift wrap',
  reviewLabel: 'Gift wrap',
}

const PROMO_FIELD: Field = {
  kind: 'text',
  id: 'promo',
  label: 'Promo code',
  reviewLabel: 'Promo code',
  help: 'One code for each order.',
}

const NOTE_FIELD: Field = {
  kind: 'longText',
  id: 'note',
  label: 'Note for the courier',
  reviewLabel: 'Note for the courier',
  help: null,
}

const NEWSLETTER_FIELD: Field = {
  kind: 'toggle',
  id: 'newsletter',
  label: 'Send me the parcel newsletter',
  reviewLabel: 'Parcel newsletter',
}

/** The nine questions in the order the crowded form asks them, which is also the order of the review list. */
const ALL_FIELDS: readonly Field[] = [
  SIZE_FIELD,
  SPEED_FIELD,
  SIGNATURE_FIELD,
  UPDATES_FIELD,
  INSURANCE_FIELD,
  GIFT_WRAP_FIELD,
  PROMO_FIELD,
  NOTE_FIELD,
  NEWSLETTER_FIELD,
]

/** The four things the task asks for, by the id each is checked under. */
export type RequirementId = 'size' | 'speed' | 'signature' | 'textUpdates'

/** One thing the task asks for. */
interface Requirement {
  /** The id the result names it by. */
  readonly id: RequirementId
  /** The sentence of the task card that asks for it. */
  readonly sentence: string
  /** The words the page uses when the reader missed it, which follow `Missed:`. */
  readonly missedText: string
  /** The question whose answer decides whether it was met. */
  readonly fieldId: FieldId
}

/** The four requirements, in the order the task card says them. */
export const REQUIREMENTS: readonly Requirement[] = [
  {
    id: 'size',
    sentence: 'Send one small parcel.',
    missedText: 'a small parcel',
    fieldId: 'size',
  },
  {
    id: 'speed',
    sentence:
      'It has to arrive by Friday, and you want the cheapest option that does that.',
    missedText: 'the cheapest option that arrives by Friday',
    fieldId: 'speed',
  },
  {
    id: 'signature',
    sentence: 'Ask for a signature on delivery.',
    missedText: 'signature on delivery',
    fieldId: 'signature',
  },
  {
    id: 'textUpdates',
    sentence: 'Ask for updates by text message.',
    missedText: 'updates by text message',
    fieldId: 'updates',
  },
]

/** The task card's text, exactly as the page shows it. */
export const TASK_TEXT: string = REQUIREMENTS.map(
  (requirement) => requirement.sentence,
).join(' ')

/** The reader's answers to the nine questions. */
export interface Answers {
  /** The id of the size option that is chosen, or `null` before one is. */
  readonly size: string | null
  /** The id of the speed option that is chosen, or `null` before one is. */
  readonly speed: string | null
  /** Whether a signature is asked for. */
  readonly signature: boolean
  /** The ids of the update options that are ticked. */
  readonly updates: readonly string[]
  /** Whether the parcel is insured. */
  readonly insurance: boolean
  /** Whether the parcel is gift wrapped. */
  readonly giftWrap: boolean
  /** What is typed in the promo code field. */
  readonly promo: string
  /** What is typed in the note for the courier. */
  readonly note: string
  /** Whether the newsletter is ticked. */
  readonly newsletter: boolean
}

/** Nothing is chosen, ticked or typed: the state of every new order. */
export const EMPTY_ANSWERS: Answers = {
  size: null,
  speed: null,
  signature: false,
  updates: [],
  insurance: false,
  giftWrap: false,
  promo: '',
  note: '',
  newsletter: false,
}

/** One change of an answer: which question, and what the reader did to it. */
export type AnswerChange =
  /** A radio option was chosen. */
  | { readonly field: 'size' | 'speed'; readonly value: string }
  /** A single check box was ticked or cleared. */
  | {
      readonly field: 'signature' | 'insurance' | 'giftWrap' | 'newsletter'
      readonly value: boolean
    }
  /** A text field was typed in. */
  | { readonly field: 'promo' | 'note'; readonly value: string }
  /** One box of the updates group was ticked or cleared. */
  | {
      readonly field: 'updates'
      readonly option: string
      readonly value: boolean
    }

/**
 * Applies one change of one answer.
 *
 * The reducer calls it for every `answer` action while the reader works.
 *
 * @param answers - The answers before.
 * @param change - What the reader did to one question.
 * @returns The answers after.
 *
 * @example
 * ```ts
 * applyAnswer(EMPTY_ANSWERS, { field: 'size', value: 'small' }).size // => 'small'
 * ```
 */
export function applyAnswer(answers: Answers, change: AnswerChange): Answers {
  // One box of the updates group: a box that is ticked once stays in the list once, and a cleared box leaves it
  if (change.field === 'updates') {
    const others = answers.updates.filter((id) => id !== change.option)
    return {
      ...answers,
      updates: change.value ? [...others, change.option] : others,
    }
  }
  // Every other question stores its one value under its own id
  return { ...answers, [change.field]: change.value }
}

/**
 * Checks the reader's answers against the four requirements of the task.
 *
 * The reducer calls it once, when the reader presses Place order.
 *
 * @param answers - The answers at the moment of Place order.
 * @returns The ids of the requirements that were not met, in the task card's order; empty when every one was met.
 *
 * @example
 * ```ts
 * checkAnswers(EMPTY_ANSWERS) // => ['size', 'speed', 'signature', 'textUpdates']
 * ```
 */
export function checkAnswers(answers: Answers): readonly RequirementId[] {
  // The cheapest option that arrives by Friday on a Tuesday is Standard: Economy is cheaper but arrives the Monday after
  const wasMet: Readonly<Record<RequirementId, boolean>> = {
    size: answers.size === 'small',
    speed: answers.speed === 'standard',
    signature: answers.signature,
    textUpdates: answers.updates.includes('text'),
  }
  return REQUIREMENTS.filter((requirement) => !wasMet[requirement.id]).map(
    (requirement) => requirement.id,
  )
}

/** One thing a screen holds. */
export type ScreenItem =
  /** A question. */
  | { readonly kind: 'field'; readonly field: Field }
  /** The promo banner. */
  | { readonly kind: 'banner'; readonly text: string }
  /** The fine print. */
  | { readonly kind: 'finePrint'; readonly text: string }
  /** The list of the answers so far. */
  | { readonly kind: 'review' }

/** The buttons a screen can hold. */
export type ActionKey = 'back' | 'next' | 'skip' | 'placeOrder'

/** One button of a screen. */
interface ScreenAction {
  /** What it does. */
  readonly key: ActionKey
  /** The words on it. */
  readonly label: string
  /** Whether it does anything here: Back on the first screen does not, and still stands there, dashed and dim. */
  readonly available: boolean
}

/** One screen: a title, the things it holds, and its buttons. */
export interface Screen {
  /** The words of the screen's heading. */
  readonly title: string
  /** The step line (`Step 2 of 5`) of a screen in the staged flow, or `null` on the crowded form. */
  readonly stepLine: string | null
  /** What the screen holds, from the top. */
  readonly items: readonly ScreenItem[]
  /** The buttons, in the order they stand. */
  readonly actions: readonly ScreenAction[]
}

/** The promo banner's words. */
const BANNER_TEXT = 'Spring sale: free bubble wrap on every order this week'

/** The fine print's words: delivery windows and refunds. */
export const FINE_PRINT_TEXT =
  'Delivery windows run from 8 in the morning to 6 in the evening, Monday to Saturday. A parcel that misses its window moves to the next day. Refunds for late parcels go back to the original payment within ten working days.'

/** The words on each button. */
const ACTION_LABELS: Readonly<Record<ActionKey, string>> = {
  back: 'Back',
  next: 'Next',
  skip: 'Skip',
  placeOrder: 'Place order',
}

/**
 * Makes one button of a screen.
 *
 * @param key - What the button does.
 * @param available - Whether it does anything on this screen.
 * @returns The button.
 */
function action(key: ActionKey, available = true): ScreenAction {
  return { key, label: ACTION_LABELS[key], available }
}

/** What a field is, as a screen item. */
function fieldItem(field: Field): ScreenItem {
  return { kind: 'field', field }
}

/** The crowded form: every question, the banner, the fine print and Place order on one screen. */
const CROWDED_SCREEN: Screen = {
  title: 'Send a parcel',
  stepLine: null,
  items: [
    { kind: 'banner', text: BANNER_TEXT },
    ...ALL_FIELDS.map(fieldItem),
    { kind: 'finePrint', text: FINE_PRINT_TEXT },
  ],
  actions: [action('placeOrder')],
}

/** The titles of the five screens of the staged flow, in order. */
const STAGED_TITLES: readonly string[] = [
  'Parcel size',
  'Delivery speed',
  'Updates and signature',
  'Extras',
  'Review',
]

/** The items of each screen of the staged flow: the same questions, banner and fine print, spread over five screens. */
const STAGED_ITEMS: readonly (readonly ScreenItem[])[] = [
  [fieldItem(SIZE_FIELD)],
  [fieldItem(SPEED_FIELD)],
  [fieldItem(SIGNATURE_FIELD), fieldItem(UPDATES_FIELD)],
  [
    { kind: 'banner', text: BANNER_TEXT },
    fieldItem(INSURANCE_FIELD),
    fieldItem(GIFT_WRAP_FIELD),
    fieldItem(PROMO_FIELD),
    fieldItem(NOTE_FIELD),
    fieldItem(NEWSLETTER_FIELD),
  ],
  [{ kind: 'review' }, { kind: 'finePrint', text: FINE_PRINT_TEXT }],
]

/**
 * Makes the buttons of one screen of the staged flow: Back and Next, with Skip on the extras and Place order in Next's
 * place on the review.
 *
 * @param index - The screen's place in the flow, from 0.
 * @returns The buttons.
 */
function stagedActions(index: number): readonly ScreenAction[] {
  const isFirst = index === 0
  const isLast = index === STAGED_TITLES.length - 1
  // The review ends the flow: Place order stands where Next stood
  if (isLast) {
    return [action('back'), action('placeOrder')]
  }
  // The extras are optional, so they alone offer Skip
  if (STAGED_TITLES[index] === 'Extras') {
    return [action('back'), action('skip'), action('next')]
  }
  return [action('back', !isFirst), action('next')]
}

/** The five screens of the staged flow. */
const STAGED_SCREENS: readonly Screen[] = STAGED_TITLES.map(
  (title, index): Screen => ({
    title,
    stepLine: `Step ${index + 1} of ${STAGED_TITLES.length}`,
    items: STAGED_ITEMS.at(index) ?? [],
    actions: stagedActions(index),
  }),
)

/** The screens of each version, in the order the reader meets them: one for the crowded form, five for the staged flow. */
export const SCREENS: Readonly<Record<Version, readonly Screen[]>> = {
  crowded: [CROWDED_SCREEN],
  staged: STAGED_SCREENS,
}

/**
 * Finds a screen of a version.
 *
 * The reducer and the components call it with the index the run holds, which is always inside the version's screens.
 *
 * @param version - The version the reader works in.
 * @param index - The screen's place, from 0.
 * @returns The screen; the crowded form's for an index outside the version (it never happens).
 *
 * @example
 * ```ts
 * screenAt('staged', 1).title // => 'Delivery speed'
 * ```
 */
export function screenAt(version: Version, index: number): Screen {
  return SCREENS[version].at(index) ?? CROWDED_SCREEN
}

/** One line of the review list: a question's name and the answer given. */
interface ReviewLine {
  /** The question's name. */
  readonly label: string
  /** What the reader answered, in words. */
  readonly answer: string
}

/**
 * Writes the answer to a group of radio buttons in words.
 *
 * @param options - The group's options.
 * @param chosenId - The id of the option that is chosen, or `null`.
 * @returns The chosen option's name and detail, or `Not chosen`.
 */
function singleAnswerText(
  options: readonly Option[],
  chosenId: string | null,
): string {
  const chosen = options.find((option) => option.id === chosenId)
  // No radio option is chosen yet
  if (chosen === undefined) {
    return 'Not chosen'
  }
  return chosen.detail === null
    ? chosen.label
    : `${chosen.label}, ${chosen.detail}`
}

/**
 * Writes the answer to a group of check boxes in words.
 *
 * @param options - The group's options.
 * @param tickedIds - The ids of the boxes that are ticked.
 * @returns The names of the ticked options, or `None`.
 */
function multipleAnswerText(
  options: readonly Option[],
  tickedIds: readonly string[],
): string {
  const ticked = options
    .filter((option) => tickedIds.includes(option.id))
    .map((option) => option.label)
  return ticked.length === 0 ? 'None' : ticked.join(', ')
}

/**
 * Writes the answer to one question in words, as the review list shows it.
 *
 * @param field - The question.
 * @param answers - The reader's answers.
 * @returns The answer; `Not chosen`, `None`, `Yes` or `No` where there is nothing to say.
 */
function answerText(field: Field, answers: Answers): string {
  // Each kind of field writes its answer its own way
  switch (field.kind) {
    case 'single':
      return singleAnswerText(field.options, answers[field.id])
    case 'multiple':
      return multipleAnswerText(field.options, answers[field.id])
    case 'toggle':
      return answers[field.id] ? 'Yes' : 'No'
    case 'text':
    case 'longText': {
      const typed = answers[field.id].trim()
      return typed === '' ? 'None' : typed
    }
  }
}

/**
 * Writes the review list: one line for each of the nine questions.
 *
 * The review screen draws it, and {@link countScreen} counts its words.
 *
 * @param answers - The reader's answers so far.
 * @returns Nine lines, in the order of the crowded form.
 *
 * @example
 * ```ts
 * reviewLines(EMPTY_ANSWERS)[0] // => { label: 'Parcel size', answer: 'Not chosen' }
 * ```
 */
export function reviewLines(answers: Answers): readonly ReviewLine[] {
  return ALL_FIELDS.map((field) => ({
    label: field.reviewLabel,
    answer: answerText(field, answers),
  }))
}

/** What is on a screen, counted. */
export interface ScreenCounts {
  /** Questions: a group of radio buttons or of check boxes counts once. */
  readonly fields: number
  /** Options of the groups, and single check boxes. */
  readonly choices: number
  /** Words of everything the screen shows. */
  readonly words: number
  /** How many of the task's four requirements need an answer on this screen. */
  readonly requirementsNeeded: number
}

/**
 * Counts the words of a text the way a reader would: runs of letters between spaces.
 *
 * @param text - A string the screen shows.
 * @returns How many words it holds; 0 for an empty or blank string.
 *
 * @example
 * ```ts
 * countWords('Spring sale: free bubble wrap') // => 5
 * ```
 */
export function countWords(text: string): number {
  const trimmed = text.trim()
  return trimmed === '' ? 0 : trimmed.split(/\s+/).length
}

/**
 * Lists the strings one question shows: its label, its help, and the name and detail of each option.
 *
 * @param field - The question.
 * @returns The strings, in the order they are drawn.
 */
function fieldTexts(field: Field): readonly string[] {
  // A single check box has a label and nothing else
  if (field.kind === 'toggle') {
    return [field.label]
  }
  const options = 'options' in field ? field.options : []
  return [
    field.label,
    ...(field.help === null ? [] : [field.help]),
    ...options.flatMap((option) =>
      option.detail === null ? [option.label] : [option.label, option.detail],
    ),
  ]
}

/**
 * Lists the strings one item of a screen shows.
 *
 * @param item - The item.
 * @param answers - The reader's answers, which the review list shows.
 * @returns The strings, in the order they are drawn.
 */
function itemTexts(item: ScreenItem, answers: Answers): readonly string[] {
  // Each kind of item lists its own strings
  switch (item.kind) {
    case 'field':
      return fieldTexts(item.field)
    case 'banner':
    case 'finePrint':
      return [item.text]
    case 'review':
      return reviewLines(answers).flatMap((line) => [line.label, line.answer])
  }
}

/**
 * Lists every string a screen shows: the step line, the title, what each item shows and the buttons' words.
 *
 * @param screen - The screen.
 * @param answers - The reader's answers, which the review list shows.
 * @returns The strings.
 */
function visibleTexts(screen: Screen, answers: Answers): readonly string[] {
  return [
    ...(screen.stepLine === null ? [] : [screen.stepLine]),
    screen.title,
    ...screen.items.flatMap((item) => itemTexts(item, answers)),
    ...screen.actions.map((screenAction) => screenAction.label),
  ]
}

/**
 * Lists the questions a screen asks.
 *
 * @param screen - The screen.
 * @returns Its fields, from the top.
 */
function fieldsOf(screen: Screen): readonly Field[] {
  return screen.items.flatMap((item) =>
    item.kind === 'field' ? [item.field] : [],
  )
}

/**
 * Counts the choices of one question: the options of a group, one for a single check box, none for a text field.
 *
 * @param field - The question.
 * @returns How many choices it holds.
 */
function choicesOf(field: Field): number {
  // A single check box is one choice
  if (field.kind === 'toggle') {
    return 1
  }
  return 'options' in field ? field.options.length : 0
}

/**
 * Counts what is on a screen: its questions, its choices, its words, and how many of the task's requirements it asks
 * the reader to answer. It invents no score: every number is a count of something drawn.
 *
 * The page's "On screen now" panel calls it for the screen the reader looks at, and the reducer calls it for the largest
 * screen of a run.
 *
 * @param screen - The screen.
 * @param answers - The reader's answers: the review list's words depend on them.
 * @returns The four counts.
 *
 * @example
 * ```ts
 * countScreen(screenAt('staged', 1), EMPTY_ANSWERS) // => { fields: 1, choices: 5, words: 40, requirementsNeeded: 1 }
 * ```
 */
export function countScreen(screen: Screen, answers: Answers): ScreenCounts {
  const fields = fieldsOf(screen)
  return {
    fields: fields.length,
    choices: fields.reduce((sum, field) => sum + choicesOf(field), 0),
    words: visibleTexts(screen, answers).reduce(
      (sum, text) => sum + countWords(text),
      0,
    ),
    requirementsNeeded: REQUIREMENTS.filter((requirement) =>
      fields.some((field) => field.id === requirement.fieldId),
    ).length,
  }
}

/**
 * Adds the counts of every screen of a version: what the version holds in all.
 *
 * The comparison sentence calls it to say that both versions hold the same fields and choices.
 *
 * @param version - The version.
 * @returns The sums; `requirementsNeeded` is the four of the task, each asked once.
 *
 * @example
 * ```ts
 * totalCounts('crowded').choices // => 16
 * ```
 */
export function totalCounts(version: Version): ScreenCounts {
  return SCREENS[version]
    .map((screen) => countScreen(screen, EMPTY_ANSWERS))
    .reduce((sum, counts) => ({
      fields: sum.fields + counts.fields,
      choices: sum.choices + counts.choices,
      words: sum.words + counts.words,
      requirementsNeeded: sum.requirementsNeeded + counts.requirementsNeeded,
    }))
}

/**
 * Finds the screen of a version that asks the most at once: the most questions, then the most choices, then the most
 * words. It is a ranking by what is on the screen, not a score.
 *
 * The reducer calls it when a run ends, to record the counts of the busiest screen the reader met.
 *
 * @param version - The version.
 * @returns The busiest screen and its counts (the review list empty: it holds no question, so it never leads).
 *
 * @example
 * ```ts
 * largestScreen('staged').screen.title // => 'Extras'
 * ```
 */
export function largestScreen(version: Version): {
  readonly screen: Screen
  readonly counts: ScreenCounts
} {
  const ranked = SCREENS[version].map((screen) => ({
    screen,
    counts: countScreen(screen, EMPTY_ANSWERS),
  }))
  return ranked.reduce((best, candidate) => {
    // Most questions first, then most choices, then most words
    const gaps = [
      candidate.counts.fields - best.counts.fields,
      candidate.counts.choices - best.counts.choices,
      candidate.counts.words - best.counts.words,
    ]
    const firstGap = gaps.find((gap) => gap !== 0) ?? 0
    return firstGap > 0 ? candidate : best
  })
}
