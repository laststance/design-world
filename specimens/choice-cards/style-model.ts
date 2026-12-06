/** The six colours of a style: its ground, its text, its quiet text, its accent, its soft panels and its lines. */
export interface StyleColours {
  /** The page's ground. */
  readonly ground: string
  /** The text. */
  readonly ink: string
  /** The quiet text. */
  readonly quiet: string
  /** The accent: buttons and marks. */
  readonly accent: string
  /** The soft panels. */
  readonly soft: string
  /** The lines. */
  readonly line: string
}

/** One style of the picker: its name, the word that parts it from a style of the same name, and its colours. */
export interface StyleOption {
  /** The style's id, unique in the list. */
  readonly id: string
  /** The style's name, which two styles may share. */
  readonly name: string
  /** What parts two styles of one name: the palette's own word. */
  readonly variant: string
  /** The style's colours. */
  readonly colours: StyleColours
}

/** The style the page falls back to, and the first of the list. */
const DEFAULT_STYLE: StyleOption = {
  id: 'chalk-plain',
  name: 'Chalk',
  variant: 'Plain',
  colours: {
    ground: '#ffffff',
    ink: '#181818',
    quiet: '#6a6a6a',
    accent: '#5b45d6',
    soft: '#efeefb',
    line: '#dcdcdc',
  },
}

/** The styles of the picker, in the order of their names: made up for this site, with colours of their own. */
export const STYLES: readonly StyleOption[] = [
  DEFAULT_STYLE,
  {
    id: 'chalk-rose',
    name: 'Chalk',
    variant: 'Rose',
    colours: {
      ground: '#fff6f6',
      ink: '#2a1518',
      quiet: '#8a6a6e',
      accent: '#cc3d63',
      soft: '#fbe3e8',
      line: '#efcfd5',
    },
  },
  {
    id: 'embers-night',
    name: 'Embers',
    variant: 'Night',
    colours: {
      ground: '#1a1310',
      ink: '#f7ece3',
      quiet: '#b39b8c',
      accent: '#ea7a3e',
      soft: '#2d201a',
      line: '#44322a',
    },
  },
  {
    id: 'harbour-day',
    name: 'Harbour',
    variant: 'Day',
    colours: {
      ground: '#f3f7f9',
      ink: '#0f2430',
      quiet: '#5b7381',
      accent: '#1b78a6',
      soft: '#d6e7ef',
      line: '#c2d3dc',
    },
  },
  {
    id: 'harbour-dusk',
    name: 'Harbour',
    variant: 'Dusk',
    colours: {
      ground: '#0f1a22',
      ink: '#e6f0f5',
      quiet: '#86a0ae',
      accent: '#4fb4e2',
      soft: '#1b2c38',
      line: '#2b4050',
    },
  },
  {
    id: 'marsh-sage',
    name: 'Marsh',
    variant: 'Sage',
    colours: {
      ground: '#f1f4ec',
      ink: '#1d2a1a',
      quiet: '#66795f',
      accent: '#4a7c38',
      soft: '#dce6cf',
      line: '#c6d3b8',
    },
  },
  {
    id: 'orchard-warm',
    name: 'Orchard',
    variant: 'Warm',
    colours: {
      ground: '#fbf2e4',
      ink: '#38220f',
      quiet: '#85694f',
      accent: '#c1532a',
      soft: '#f3dfc3',
      line: '#e3cba8',
    },
  },
  {
    id: 'plum-evening',
    name: 'Plum',
    variant: 'Evening',
    colours: {
      ground: '#1c1325',
      ink: '#f0e8f7',
      quiet: '#a592b7',
      accent: '#c27be8',
      soft: '#2b1e38',
      line: '#41305a',
    },
  },
  {
    id: 'slate-mist',
    name: 'Slate',
    variant: 'Mist',
    colours: {
      ground: '#eef1f5',
      ink: '#1c2330',
      quiet: '#627088',
      accent: '#3e63dd',
      soft: '#d9e1f3',
      line: '#c5cfe2',
    },
  },
]

/**
 * Finds a style by its id.
 *
 * @param id - The style's id.
 * @returns The style; the first one when no style has that id, so that a stale id never leaves the page without a style.
 *
 * @example
 * ```ts
 * styleOf('marsh-sage').name // => 'Marsh'
 * ```
 */
export function styleOf(id: string): StyleOption {
  return STYLES.find((style) => style.id === id) ?? DEFAULT_STYLE
}

/**
 * Names a style in words: its name and the word that parts it from a style of the same name, which is what a screen
 * reader hears for a card and what the page says is in force.
 *
 * @param style - The style.
 * @returns The words.
 *
 * @example
 * ```ts
 * labelOf(styleOf('harbour-dusk')) // => 'Harbour, Dusk'
 * ```
 */
export function labelOf(style: StyleOption): string {
  return `${style.name}, ${style.variant}`
}

/**
 * Lists a style's six colours in the order its swatches show them.
 *
 * @param style - The style.
 * @returns The six colours: ground, text, quiet text, accent, soft panels, lines.
 *
 * @example
 * ```ts
 * swatchesOf(styleOf('chalk-plain'))[0] // => '#ffffff'
 * ```
 */
export function swatchesOf(style: StyleOption): readonly string[] {
  const { ground, ink, quiet, accent, soft, line } = style.colours
  return [ground, ink, quiet, accent, soft, line]
}

/** What the picker remembers: the style in force, the style the dialog has chosen so far, and whether the dialog is open. */
interface PickerState {
  /** The style the page wears. */
  readonly appliedId: string
  /** The style whose card is chosen in the dialog; it becomes the applied one only on Use this style. */
  readonly draftId: string
  /** Whether the dialog is open. */
  readonly isOpen: boolean
}

/** What can happen to the picker, as the reducer {@link pickerReducer} takes it. */
type PickerEvent =
  | { readonly type: 'open' }
  | { readonly type: 'pick'; readonly id: string }
  | { readonly type: 'apply' }
  | { readonly type: 'cancel' }

/**
 * Gives the state the picker starts in.
 *
 * @param isOpen - Whether the dialog starts open, as the still shows it.
 * @returns The state, with the Harbour Day style in force.
 *
 * @example
 * ```ts
 * initialPicker(true) // => { appliedId: 'harbour-day', draftId: 'harbour-day', isOpen: true }
 * ```
 */
export function initialPicker(isOpen: boolean): PickerState {
  return { appliedId: 'harbour-day', draftId: 'harbour-day', isOpen }
}

/**
 * Works out the state after something happens to the picker. A press on a card chooses it and changes nothing else; Use
 * this style makes the choice the page's and shuts the dialog; Cancel, Escape and Close shut the dialog and forget the
 * choice, so that the next time it opens it shows the style in force.
 *
 * The page calls it for every press and for the dialog's own closing.
 *
 * @param state - The state before.
 * @param event - What happened.
 * @returns The state after.
 *
 * @example
 * ```ts
 * pickerReducer(initialPicker(true), { type: 'pick', id: 'marsh-sage' }).draftId // => 'marsh-sage'
 * ```
 */
export function pickerReducer(
  state: PickerState,
  event: PickerEvent,
): PickerState {
  // Each kind of event has its own rule
  switch (event.type) {
    case 'open':
      return { ...state, draftId: state.appliedId, isOpen: true }
    case 'pick':
      return { ...state, draftId: styleOf(event.id).id }
    case 'apply':
      return { ...state, appliedId: state.draftId, isOpen: false }
    case 'cancel':
      return { ...state, draftId: state.appliedId, isOpen: false }
  }
}
