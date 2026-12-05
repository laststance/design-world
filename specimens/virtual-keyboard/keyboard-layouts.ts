/** The kind of value a field asks for: what the `inputmode` attribute of the field says, which picks the key set. */
export type InputMode = 'text' | 'email' | 'url' | 'numeric' | 'tel' | 'search'

/** What the return key says: the `enterkeyhint` attribute of the field. */
export type EnterKeyHint = 'enter' | 'next' | 'go' | 'done' | 'search' | 'send'

/** Which set of keys the keyboard shows: the letters, the numbers with the common marks, or the rarer symbols. */
export type Layer = 'letters' | 'numbers' | 'symbols'

/** The state of the shift key: off, on for one letter, or locked on (caps lock). */
export type ShiftState = 'off' | 'once' | 'caps'

/** The id of one field of the made-up contact card. */
export type FieldId = 'note' | 'email' | 'website' | 'phone' | 'pin' | 'search'

/** One field of the card: what it is called, and what it declares about the value it wants. */
export interface Field {
  /** The field's id. */
  readonly id: FieldId
  /** The words of its label. */
  readonly label: string
  /** The `inputmode` the real field carries: the kind of value, which the keyboard answers. */
  readonly inputMode: InputMode
  /** The `enterkeyhint` the real field carries: what the return key says. */
  readonly enterKeyHint: EnterKeyHint
  /** The grey words in the empty field. */
  readonly placeholder: string
  /** Whether the field is a box of several lines, where the return key adds a line. */
  readonly isMultiline: boolean
  /** The most characters the field holds, or `null` for no limit. */
  readonly maxLength: number | null
  /** The `type` of the real field. An email field stays `text` here: a browser gives no caret to an `email` field. */
  readonly inputType: 'text' | 'url' | 'tel' | 'search'
}

/** The six fields of the card, in the order the return key `next` goes through them. */
export const FIELDS: readonly Field[] = [
  {
    id: 'note',
    label: 'Note',
    inputMode: 'text',
    enterKeyHint: 'enter',
    placeholder: 'Write a note',
    isMultiline: true,
    maxLength: null,
    inputType: 'text',
  },
  {
    id: 'email',
    label: 'Email',
    inputMode: 'email',
    enterKeyHint: 'next',
    placeholder: 'name@example.test',
    isMultiline: false,
    maxLength: null,
    inputType: 'text',
  },
  {
    id: 'website',
    label: 'Website',
    inputMode: 'url',
    enterKeyHint: 'go',
    placeholder: 'example.test/page',
    isMultiline: false,
    maxLength: null,
    inputType: 'url',
  },
  {
    id: 'phone',
    label: 'Phone',
    inputMode: 'tel',
    enterKeyHint: 'next',
    placeholder: '555 0100',
    isMultiline: false,
    maxLength: null,
    inputType: 'tel',
  },
  {
    id: 'pin',
    label: 'PIN code',
    inputMode: 'numeric',
    enterKeyHint: 'done',
    placeholder: '6 digits',
    isMultiline: false,
    maxLength: 6,
    inputType: 'text',
  },
  {
    id: 'search',
    label: 'Search notes',
    inputMode: 'search',
    enterKeyHint: 'search',
    placeholder: 'Search',
    isMultiline: false,
    maxLength: null,
    inputType: 'search',
  },
]

/** What a key does when it is pressed. */
type KeyAction =
  | { readonly type: 'insert'; readonly text: string }
  | { readonly type: 'backspace' }
  | { readonly type: 'shift' }
  | { readonly type: 'layer'; readonly layer: Layer }
  | { readonly type: 'return' }

/** One key of the keyboard: its face, its name for a screen reader, what it does and how wide it is. */
export interface Key {
  /** The words or mark on the key's face. */
  readonly label: string
  /** The name a screen reader says for the key. */
  readonly name: string
  /** What pressing the key does. */
  readonly action: KeyAction
  /** The key's width as a share of its row: a letter is 1, a space bar is more. */
  readonly weight: number
  /** Whether the key is a function key (shift, delete, layer, return), which has a darker face than a character. */
  readonly isFunction: boolean
  /** Whether the key cannot be pressed now (the return key of a field that needs text and has none). */
  readonly isDisabled: boolean
  /** Whether a press shows a magnified copy of the key above it: a character key does, the space bar does not. */
  readonly showsPreview: boolean
  /** Whether the key is a toggle that is on (`true`), off (`false`), or no toggle (`null`). */
  readonly isToggled: boolean | null
}

/** The rows of a keyboard, top to bottom. */
export type Layout = readonly (readonly Key[])[]

/** What {@link layoutFor} needs to know to build the keys. */
interface LayoutSpec {
  /** The kind of value the field asks for. */
  readonly inputMode: InputMode
  /** Which set of keys to show (the number and phone pads ignore it). */
  readonly layer: Layer
  /** The state of the shift key. */
  readonly shift: ShiftState
  /** What the return key says. */
  readonly enterKeyHint: EnterKeyHint
  /** Whether the field holds any text, which the return key of a search or a send waits for. */
  readonly hasText: boolean
}

/** What the return key shows for each `enterkeyhint`. */
const RETURN_LABELS: Readonly<Record<EnterKeyHint, string>> = {
  enter: 'return',
  next: 'next',
  go: 'go',
  done: 'done',
  search: 'search',
  send: 'send',
}

/** The hints whose return key does nothing for an empty field, so that it is off until a letter is typed. */
const HINTS_THAT_NEED_TEXT: readonly EnterKeyHint[] = ['go', 'search', 'send']

/** What a screen reader says for a mark that has no good name of its own. */
const MARK_NAMES: Readonly<Record<string, string>> = {
  '.': 'period',
  ',': 'comma',
  '?': 'question mark',
  '!': 'exclamation mark',
  "'": 'apostrophe',
  '"': 'quotation mark',
  '-': 'hyphen',
  '/': 'slash',
  ':': 'colon',
  ';': 'semicolon',
  '(': 'left parenthesis',
  ')': 'right parenthesis',
  $: 'dollar sign',
  '&': 'ampersand',
  '@': 'at sign',
  '[': 'left bracket',
  ']': 'right bracket',
  '{': 'left brace',
  '}': 'right brace',
  '#': 'number sign',
  '%': 'percent sign',
  '^': 'caret',
  '*': 'asterisk',
  '+': 'plus',
  '=': 'equals',
  _: 'underscore',
  '\\': 'backslash',
  '|': 'vertical bar',
  '~': 'tilde',
  '<': 'less than',
  '>': 'greater than',
  '€': 'euro sign',
  '£': 'pound sign',
  '¥': 'yen sign',
  '•': 'bullet',
  '.com': 'dot com',
}

/**
 * Builds a character key: its face is its text and a press adds that text.
 *
 * @param text - The text the key adds.
 * @param weight - The key's width share; 1 by default.
 * @returns The key.
 */
function characterKey(text: string, weight = 1): Key {
  return {
    label: text,
    name: MARK_NAMES[text] ?? text,
    action: { type: 'insert', text },
    weight,
    isFunction: false,
    isDisabled: false,
    showsPreview: true,
    isToggled: null,
  }
}

/**
 * Builds a function key: a key with a word or mark that does something other than add a character.
 *
 * @param key - The key's parts, except what every function key shares.
 * @returns The key.
 */
function functionKey(
  key: Pick<Key, 'label' | 'name' | 'action' | 'weight'> &
    Partial<Pick<Key, 'isDisabled' | 'isToggled'>>,
): Key {
  return {
    ...key,
    isFunction: true,
    isDisabled: key.isDisabled ?? false,
    showsPreview: false,
    isToggled: key.isToggled ?? null,
  }
}

/**
 * Builds the keys of a string of characters, each one a character key.
 *
 * @param characters - The characters, in order.
 * @param shift - The state of the shift key: any state but off makes a letter a capital.
 * @returns The keys.
 */
function characterKeys(characters: string, shift: ShiftState): Key[] {
  return Array.from(characters).map((character) =>
    characterKey(shift === 'off' ? character : character.toUpperCase()),
  )
}

/**
 * Builds the shift key.
 *
 * @param shift - The state of the shift key.
 * @returns The key, named Caps lock while it is locked.
 */
function shiftKey(shift: ShiftState): Key {
  return functionKey({
    label: shift === 'caps' ? '⇪' : '⇧',
    name: shift === 'caps' ? 'Caps lock' : 'Shift',
    action: { type: 'shift' },
    weight: 1.5,
    isToggled: shift !== 'off',
  })
}

/**
 * Builds the delete key.
 *
 * @param weight - The key's width share.
 * @returns The key.
 */
function backspaceKey(weight: number): Key {
  return functionKey({
    label: '⌫',
    name: 'Delete',
    action: { type: 'backspace' },
    weight,
  })
}

/**
 * Builds the key that switches to another layer.
 *
 * @param layer - The layer to show after a press.
 * @param weight - The key's width share.
 * @returns The key.
 */
function layerKey(layer: Layer, weight: number): Key {
  const faces: Readonly<Record<Layer, { label: string; name: string }>> = {
    letters: { label: 'ABC', name: 'ABC letters' },
    numbers: { label: '123', name: '123 numbers' },
    symbols: { label: '#+=', name: '#+= symbols' },
  }
  return functionKey({
    ...faces[layer],
    action: { type: 'layer', layer },
    weight,
  })
}

/**
 * Builds the space bar.
 *
 * @param weight - The key's width share.
 * @returns The key.
 */
function spaceKey(weight: number): Key {
  return {
    ...characterKey(' ', weight),
    label: 'space',
    name: 'Space',
    showsPreview: false,
  }
}

/**
 * Builds the return key: its word is the field's `enterkeyhint`, and a hint that acts on text waits for some.
 *
 * @param enterKeyHint - What the return key says.
 * @param hasText - Whether the field holds any text.
 * @param weight - The key's width share.
 * @returns The key.
 */
function returnKey(
  enterKeyHint: EnterKeyHint,
  hasText: boolean,
  weight: number,
): Key {
  const label = RETURN_LABELS[enterKeyHint]
  return functionKey({
    label,
    name: `${label.charAt(0).toUpperCase()}${label.slice(1)}`,
    action: { type: 'return' },
    weight,
    isDisabled: HINTS_THAT_NEED_TEXT.includes(enterKeyHint) && !hasText,
  })
}

/**
 * Builds the bottom row of a typing layout, which is where a field's kind shows most: an email field has an at sign and a
 * full stop beside the space bar, a URL field has a slash and a `.com` key and no space bar.
 *
 * @param spec - What the layout is for.
 * @returns The bottom row.
 */
function bottomRow(spec: LayoutSpec): readonly Key[] {
  const switchKey = layerKey(
    spec.layer === 'letters' ? 'numbers' : 'letters',
    1.4,
  )
  const returnButton = returnKey(spec.enterKeyHint, spec.hasText, 2)
  // An email field adds the at sign and the full stop beside the space bar
  if (spec.inputMode === 'email') {
    return [
      switchKey,
      characterKey('@'),
      spaceKey(3.4),
      characterKey('.'),
      returnButton,
    ]
  }
  // A URL field has no space bar: it adds a slash and a whole `.com`
  if (spec.inputMode === 'url') {
    return [
      switchKey,
      characterKey('.'),
      characterKey('/'),
      characterKey('.com', 1.8),
      returnButton,
    ]
  }
  return [switchKey, spaceKey(5), returnButton]
}

/** The marks the third row of the number and symbol layers shares. */
const COMMON_MARKS = ".,?!'"

/**
 * Builds the rows of a typing layout: the letters, the numbers with the common marks, or the rarer symbols.
 *
 * @param spec - What the layout is for.
 * @returns The four rows.
 */
function typingLayout(spec: LayoutSpec): Layout {
  // The letters layer has the three rows of letters, with shift and delete at the ends of the third
  if (spec.layer === 'letters') {
    return [
      characterKeys('qwertyuiop', spec.shift),
      characterKeys('asdfghjkl', spec.shift),
      [
        shiftKey(spec.shift),
        ...characterKeys('zxcvbnm', spec.shift),
        backspaceKey(1.5),
      ],
      bottomRow(spec),
    ]
  }
  // The numbers layer holds the digits and the marks of everyday writing, and a key to the rarer symbols
  if (spec.layer === 'numbers') {
    return [
      characterKeys('1234567890', 'off'),
      characterKeys('-/:;()$&@"', 'off'),
      [
        layerKey('symbols', 1.5),
        ...characterKeys(COMMON_MARKS, 'off'),
        backspaceKey(1.5),
      ],
      bottomRow(spec),
    ]
  }
  return [
    characterKeys('[]{}#%^*+=', 'off'),
    characterKeys('_\\|~<>€£¥•', 'off'),
    [
      layerKey('numbers', 1.5),
      ...characterKeys(COMMON_MARKS, 'off'),
      backspaceKey(1.5),
    ],
    bottomRow(spec),
  ]
}

/**
 * Builds the keys of the number pad of a numeric field: three columns of digits, a wide zero, delete and return.
 *
 * @param spec - What the layout is for.
 * @returns The five rows.
 */
function numericPad(spec: LayoutSpec): Layout {
  return [
    characterKeys('123', 'off'),
    characterKeys('456', 'off'),
    characterKeys('789', 'off'),
    [characterKey('0', 2), backspaceKey(1)],
    [returnKey(spec.enterKeyHint, spec.hasText, 3)],
  ]
}

/**
 * Builds the keys of the telephone pad: the digits, the star and the pound key, a plus, delete and return.
 *
 * @param spec - What the layout is for.
 * @returns The five rows.
 */
function phonePad(spec: LayoutSpec): Layout {
  return [
    characterKeys('123', 'off'),
    characterKeys('456', 'off'),
    characterKeys('789', 'off'),
    characterKeys('*0#', 'off'),
    [
      characterKey('+'),
      backspaceKey(1),
      returnKey(spec.enterKeyHint, spec.hasText, 1),
    ],
  ]
}

/**
 * Builds the keyboard a field gets, from the kind of value it declares: the number pad for `numeric`, the telephone pad
 * for `tel`, and for every other kind the typing keyboard, whose bottom row follows the kind.
 *
 * The specimen calls it on every render, so that focusing another field changes the keys a reader sees.
 *
 * @param spec - The field's input mode, the layer, the shift state, the return key's word and whether the field has text.
 * @returns The rows of keys.
 *
 * @example
 * ```ts
 * layoutFor({ inputMode: 'numeric', layer: 'letters', shift: 'off', enterKeyHint: 'done', hasText: false }).length // => 5
 * ```
 */
export function layoutFor(spec: LayoutSpec): Layout {
  // The kinds that want digits get a pad, and the layer does not apply
  if (spec.inputMode === 'numeric') {
    return numericPad(spec)
  }
  // The telephone pad adds star, pound and plus to the digits
  if (spec.inputMode === 'tel') {
    return phonePad(spec)
  }
  return typingLayout(spec)
}

/**
 * Finds a field by its id.
 *
 * @param id - The field's id.
 * @returns The field.
 * @throws When the list holds no field with the id, which a typed id cannot be.
 *
 * @example
 * ```ts
 * fieldOf('email').inputMode // => 'email'
 * ```
 */
export function fieldOf(id: FieldId): Field {
  const found = FIELDS.find((field) => field.id === id)
  // An id the list does not hold is a mistake of the code, not of the reader
  if (found === undefined) {
    throw new Error(`The card has no field ${id}.`)
  }
  return found
}
