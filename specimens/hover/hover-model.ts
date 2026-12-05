import { canHover } from '../shared/pointer-kind.ts'

/** Whether an input can rest on an element: the two values of the `hover` and `any-hover` media features. */
type HoverAbility = 'hover' | 'none'

/** How exact a pointer is: the values of the `pointer` and `any-pointer` media features. */
type PointerAccuracy = 'fine' | 'coarse' | 'none'

/** What a device says about its inputs, as the four media features answer it. */
export interface InputCapabilities {
  /** The `hover` feature: whether the primary input can conveniently hover. */
  readonly hover: HoverAbility
  /** The `any-hover` feature: whether any input can hover. */
  readonly anyHover: HoverAbility
  /** The `pointer` feature: the accuracy of the primary pointing device. */
  readonly pointer: PointerAccuracy
  /** The `any-pointer` feature: the best accuracy among the pointing devices. */
  readonly anyPointer: PointerAccuracy
}

/** The queries the page asks, which the live hook listens to for a change. */
export const CAPABILITY_QUERIES: readonly string[] = [
  '(hover: hover)',
  '(any-hover: hover)',
  '(pointer: fine)',
  '(pointer: coarse)',
  '(any-pointer: fine)',
  '(any-pointer: coarse)',
]

/** What a page assumes before it can ask: a mouse on a desktop. */
export const DESKTOP_CAPABILITIES: InputCapabilities = {
  hover: 'hover',
  anyHover: 'hover',
  pointer: 'fine',
  anyPointer: 'fine',
}

/** The two ways the card is judged: with a pointer that can hover, or with a touch screen that cannot. */
type InputMode = 'pointer' | 'touch'

/** What the reader chose to preview: the device's own answer, or one of the two modes forced. */
export type PreviewChoice = 'device' | InputMode

/** The six states of the card, named for the page. */
export type CardState =
  'rest' | 'hover' | 'focus' | 'press' | 'touch' | 'disabled'

/** What the pointer and the keyboard are doing to the card right now. */
interface InteractionState {
  /** Whether a pointer that can hover (a mouse or a pen) rests on the card. */
  readonly isPointerOver: boolean
  /** Whether the keyboard has put the focus inside the card, so that the browser draws a focus ring. */
  readonly isFocusVisible: boolean
  /** Whether a press is down on the card. */
  readonly isPressed: boolean
}

/** What happens to the card. */
export type InteractionAction =
  | { readonly type: 'pointer-over'; readonly pointerType: string }
  | { readonly type: 'pointer-out' }
  | { readonly type: 'press-start' }
  | { readonly type: 'press-end' }
  | { readonly type: 'focus-in'; readonly isKeyboard: boolean }
  | { readonly type: 'focus-out' }

/** Why the card's details are on show. */
type RevealReason = 'hover' | 'focus' | 'no-hover'

/** The card at rest. */
export const REST_INTERACTION: InteractionState = {
  isPointerOver: false,
  isFocusVisible: false,
  isPressed: false,
}

/**
 * Reads what the device says about its inputs, from a function that answers a media query.
 *
 * The live hook calls it with `window.matchMedia(query).matches`; a test calls it with a plain function.
 *
 * @param matches - Answers whether a media query matches.
 * @returns The four features' values.
 *
 * @example
 * ```ts
 * capabilitiesFrom((query) => query === '(pointer: coarse)').pointer // => 'coarse'
 * ```
 */
export function capabilitiesFrom(
  matches: (query: string) => boolean,
): InputCapabilities {
  /** Picks the finest accuracy that the queries confirm. */
  const accuracyOf = (feature: 'pointer' | 'any-pointer'): PointerAccuracy => {
    // A fine pointer is the better of the two answers, so it is asked first
    if (matches(`(${feature}: fine)`)) {
      return 'fine'
    }
    return matches(`(${feature}: coarse)`) ? 'coarse' : 'none'
  }
  return {
    hover: matches('(hover: hover)') ? 'hover' : 'none',
    anyHover: matches('(any-hover: hover)') ? 'hover' : 'none',
    pointer: accuracyOf('pointer'),
    anyPointer: accuracyOf('any-pointer'),
  }
}

/**
 * Turns the capabilities into one string, so that a store can compare two readings by value.
 *
 * @param capabilities - The four features' values.
 * @returns The values joined with a bar, such as `hover|hover|fine|fine`.
 *
 * @example
 * ```ts
 * capabilitiesKey(DESKTOP_CAPABILITIES) // => 'hover|hover|fine|fine'
 * ```
 */
export function capabilitiesKey(capabilities: InputCapabilities): string {
  const { hover, anyHover, pointer, anyPointer } = capabilities
  return [hover, anyHover, pointer, anyPointer].join('|')
}

/**
 * Turns a string made by {@link capabilitiesKey} back into the capabilities.
 *
 * @param key - The joined values.
 * @returns The capabilities. A part the key lacks falls back to a desktop's answer.
 *
 * @example
 * ```ts
 * capabilitiesFromKey('none|none|coarse|coarse').hover // => 'none'
 * ```
 */
export function capabilitiesFromKey(key: string): InputCapabilities {
  const [hover, anyHover, pointer, anyPointer] = key.split('|')
  return {
    hover: hover === 'none' ? 'none' : 'hover',
    anyHover: anyHover === 'none' ? 'none' : 'hover',
    pointer: pointer === 'coarse' || pointer === 'none' ? pointer : 'fine',
    anyPointer:
      anyPointer === 'coarse' || anyPointer === 'none' ? anyPointer : 'fine',
  }
}

/**
 * Decides which way the card is judged: a device whose primary input can hover is judged as a pointer, any other as touch.
 *
 * @param capabilities - What the device says.
 * @returns `pointer` or `touch`.
 *
 * @example
 * ```ts
 * inputModeOf({ ...DESKTOP_CAPABILITIES, hover: 'none' }) // => 'touch'
 * ```
 */
export function inputModeOf(capabilities: InputCapabilities): InputMode {
  return capabilities.hover === 'hover' ? 'pointer' : 'touch'
}

/**
 * Settles the mode the card runs in: the reader's forced choice, or the device's own answer.
 *
 * @param choice - What the reader chose to preview.
 * @param capabilities - What the device says.
 * @returns `pointer` or `touch`.
 *
 * @example
 * ```ts
 * modeFor('touch', DESKTOP_CAPABILITIES) // => 'touch'
 * modeFor('device', DESKTOP_CAPABILITIES) // => 'pointer'
 * ```
 */
export function modeFor(
  choice: PreviewChoice,
  capabilities: InputCapabilities,
): InputMode {
  return choice === 'device' ? inputModeOf(capabilities) : choice
}

/** One line of the report of what the device says. */
interface CapabilityLine {
  /** The media feature as CSS writes it, such as `(hover: hover)`. */
  readonly query: string
  /** The value the device gave. */
  readonly value: string
  /** What that value means, in a few words. */
  readonly meaning: string
}

/**
 * Lists what the device says, one line for each feature, with what the value means.
 *
 * @param capabilities - What the device says.
 * @returns Four lines, in the order `hover`, `any-hover`, `pointer`, `any-pointer`.
 *
 * @example
 * ```ts
 * describeCapabilities(DESKTOP_CAPABILITIES)[0] // => { query: '(hover: hover)', value: 'hover', meaning: 'The main input can hover' }
 * ```
 */
export function describeCapabilities(
  capabilities: InputCapabilities,
): CapabilityLine[] {
  const hoverMeaning = (value: HoverAbility, main: boolean): string => {
    const input = main ? 'The main input' : 'At least one input'
    return value === 'hover' ? `${input} can hover` : `${input} cannot hover`
  }
  const accuracyMeaning = (value: PointerAccuracy, main: boolean): string => {
    const input = main ? 'The main pointer' : 'The best pointer'
    const meanings: Readonly<Record<PointerAccuracy, string>> = {
      fine: `${input} is precise, like a mouse`,
      coarse: `${input} is blunt, like a finger`,
      none: `${input} is missing`,
    }
    return meanings[value]
  }
  return [
    {
      query: '(hover: hover)',
      value: capabilities.hover,
      meaning: hoverMeaning(capabilities.hover, true),
    },
    {
      query: '(any-hover: hover)',
      value: capabilities.anyHover,
      meaning: hoverMeaning(capabilities.anyHover, false),
    },
    {
      query: '(pointer: fine)',
      value: capabilities.pointer,
      meaning: accuracyMeaning(capabilities.pointer, true),
    },
    {
      query: '(any-pointer: fine)',
      value: capabilities.anyPointer,
      meaning: accuracyMeaning(capabilities.anyPointer, false),
    },
  ]
}

/**
 * Says in one sentence what the report means for a design.
 *
 * @param capabilities - What the device says.
 * @returns The sentence.
 *
 * @example
 * ```ts
 * verdictOf(DESKTOP_CAPABILITIES) // => 'This device can hover, so hover styles will show. Give keyboard focus the same look.'
 * ```
 */
export function verdictOf(capabilities: InputCapabilities): string {
  // The main input decides: a hybrid with a touch screen and a mouse is judged by the one in use
  if (inputModeOf(capabilities) === 'pointer') {
    return 'This device can hover, so hover styles will show. Give keyboard focus the same look.'
  }
  // Another input may still hover, which a design must not count on
  return capabilities.anyHover === 'hover'
    ? 'The main input cannot hover, but another can. Do not hide anything behind hover.'
    : 'This device cannot hover. Anything a hover would reveal must already be on the page.'
}

/**
 * The reducer of what the pointer and the keyboard do to the card.
 *
 * `useReducer` in the specimen calls it for every pointer and focus event of the card.
 *
 * @param state - What the card is being done to.
 * @param action - The event.
 * @returns The new state. A finger's arrival is not a resting pointer, so it changes nothing.
 *
 * @example
 * ```ts
 * interactionReducer(REST_INTERACTION, { type: 'pointer-over', pointerType: 'mouse' }).isPointerOver // => true
 * ```
 */
export function interactionReducer(
  state: InteractionState,
  action: InteractionAction,
): InteractionState {
  // One branch for each event of the pointer and the keyboard
  switch (action.type) {
    case 'pointer-over':
      // A finger's tap cannot rest, so only a mouse or a pen counts
      return canHover(action.pointerType)
        ? { ...state, isPointerOver: true }
        : state
    case 'pointer-out':
      return { ...state, isPointerOver: false, isPressed: false }
    case 'press-start':
      return { ...state, isPressed: true }
    case 'press-end':
      return { ...state, isPressed: false }
    case 'focus-in':
      // A mouse press focuses a button too, and has no ring: only the keyboard's arrival counts
      return { ...state, isFocusVisible: action.isKeyboard }
    case 'focus-out':
      return { ...state, isFocusVisible: false }
  }
}

/**
 * Names the state the card is in.
 *
 * @param mode - Whether the card is judged as a pointer or as touch.
 * @param interaction - What the pointer and the keyboard are doing.
 * @param isDisabled - Whether the card is disabled.
 * @returns
 * - `disabled` for a disabled card, whatever else happens
 * - `press` while a press is down
 * - `focus` while the keyboard's focus ring is on
 * - `hover` while a pointer rests on a card judged as a pointer
 * - `touch` for a card judged as touch with nothing happening, which has no hover to show
 * - `rest` otherwise
 *
 * @example
 * ```ts
 * cardStateOf('pointer', { ...REST_INTERACTION, isPointerOver: true }, false) // => 'hover'
 * ```
 */
export function cardStateOf(
  mode: InputMode,
  interaction: InteractionState,
  isDisabled: boolean,
): CardState {
  // A disabled card is disabled whatever else happens
  if (isDisabled) {
    return 'disabled'
  }
  // A press that is down outranks the focus and the hover
  if (interaction.isPressed) {
    return 'press'
  }
  // The keyboard's ring outranks the hover
  if (interaction.isFocusVisible) {
    return 'focus'
  }
  // A card judged as touch has no hover to answer, whatever a mouse does over it
  if (mode === 'pointer' && interaction.isPointerOver) {
    return 'hover'
  }
  return mode === 'touch' ? 'touch' : 'rest'
}

/**
 * Says why the card's details are on show, if they are. The details are never behind hover alone: the keyboard's focus
 * shows them, and a device that cannot hover shows them all the time.
 *
 * @param mode - Whether the card is judged as a pointer or as touch.
 * @param interaction - What the pointer and the keyboard are doing.
 * @returns
 * - `no-hover` on a card judged as touch, where nothing can be revealed by resting on it
 * - `focus` while the keyboard's focus ring is inside
 * - `hover` while a pointer rests on a card judged as a pointer
 * - `null` when the details stay folded
 *
 * @example
 * ```ts
 * revealReasonOf('touch', REST_INTERACTION) // => 'no-hover'
 * revealReasonOf('pointer', REST_INTERACTION) // => null
 * ```
 */
export function revealReasonOf(
  mode: InputMode,
  interaction: InteractionState,
): RevealReason | null {
  // A device that cannot hover has the details on show all the time
  if (mode === 'touch') {
    return 'no-hover'
  }
  // The keyboard's focus shows what a hover shows
  if (interaction.isFocusVisible) {
    return 'focus'
  }
  return interaction.isPointerOver ? 'hover' : null
}

/** The words of each reason the details are on show. */
export const REVEAL_WORDS: Readonly<Record<RevealReason | 'folded', string>> = {
  hover: 'a pointer rests on the card',
  focus: 'the keyboard focus is on the card',
  'no-hover': 'this card is judged as touch, which cannot hover',
  folded: 'nothing yet: hover, focus or touch the card',
}

/** The name of each card state, as the page writes it. */
export const CARD_STATE_NAMES: Readonly<Record<CardState, string>> = {
  rest: 'Rest',
  hover: 'Hover',
  focus: 'Focus',
  press: 'Press',
  touch: 'Touch, no hover',
  disabled: 'Disabled',
}
