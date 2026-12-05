import type { ReactElement } from 'react'

import {
  MENU_ITEM_CLASS,
  MENU_MARK_CLASS,
  PINNED_MENU_POPUP_CLASS,
} from '../shared/popup-class-names.ts'
import { CheckIcon } from '../shared/popup-icons.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import {
  BAR_TRIGGER_SHAPE_CLASS,
  PINNED_BAR_TRIGGER_CLASS,
  SAMPLE_BAR_CLASS,
} from './class-names.ts'

/** What {@link BarSample} draws. */
interface BarSampleProps {
  /** The pinned look of the File trigger: a key of {@link PINNED_BAR_TRIGGER_CLASS}. */
  readonly pinned: keyof typeof PINNED_BAR_TRIGGER_CLASS
  /** The pinned look of the Edit trigger, which the pointer may be over while File is open. */
  readonly neighbour?: keyof typeof PINNED_BAR_TRIGGER_CLASS
}

/** The three words of the bar, in order. */
const BAR_WORDS = ['File', 'Edit', 'View'] as const

/**
 * The menu bar pinned in one state: three top-level words with the state held on the first (and on the second where the
 * state is about a neighbour) by plain classes instead of by the pointer, the keyboard or an open menu.
 *
 * @param props - The pinned look of File and, optionally, of Edit.
 * @returns The sample.
 */
function BarSample({
  pinned,
  neighbour = 'rest',
}: BarSampleProps): ReactElement {
  const looks = [pinned, neighbour, 'rest'] as const
  return (
    <div className={SAMPLE_BAR_CLASS}>
      {BAR_WORDS.map((word, index) => (
        <span
          className={`${BAR_TRIGGER_SHAPE_CLASS} ${PINNED_BAR_TRIGGER_CLASS[looks[index] ?? 'rest']}`}
          key={word}
        >
          {word}
        </span>
      ))}
    </div>
  )
}

/** The look a pinned item of a menu is held in. */
type ItemKind = 'highlighted' | 'disabled' | 'ticked'

/** The data attributes that hold a pinned item in its look: the same ones Base UI puts on the real item. */
const ITEM_ATTRIBUTES: Readonly<Record<ItemKind, Record<string, string>>> = {
  highlighted: { 'data-highlighted': '' },
  disabled: { 'aria-disabled': 'true', 'data-disabled': '' },
  ticked: { 'data-checked': '' },
}

/** The words of the pinned item of each look. */
const ITEM_WORDS: Readonly<Record<ItemKind, string>> = {
  highlighted: 'Save',
  disabled: 'Undo',
  ticked: 'Show ruler',
}

/** What {@link ItemSample} draws. */
interface ItemSampleProps {
  /** The look of the first item: highlighted, switched off or ticked. */
  readonly kind: ItemKind
}

/**
 * A menu's popup held still in the state key: two items, the first in a look. A look that a Base UI part marks with a
 * data attribute is held on by the same attribute here, so the sample and the real item cannot drift apart.
 *
 * @param props - The look of the first item.
 * @returns The sample.
 */
function ItemSample({ kind }: ItemSampleProps): ReactElement {
  const hasMarks = kind === 'ticked'
  return (
    <div className={PINNED_MENU_POPUP_CLASS}>
      <div className={MENU_ITEM_CLASS} {...ITEM_ATTRIBUTES[kind]}>
        {/* A ticked item draws its tick in the mark box, where the others leave it out */}
        {hasMarks ? (
          <span className={MENU_MARK_CLASS}>
            <CheckIcon />
          </span>
        ) : null}
        {ITEM_WORDS[kind]}
      </div>
      <div className={MENU_ITEM_CLASS}>
        {hasMarks ? <span className={MENU_MARK_CLASS} /> : null}
        Close note
      </div>
    </div>
  )
}

/**
 * The states of the menu bar, named. The bar above shows each of them as it is used; the key under it holds each still
 * beside its name and a sentence.
 */
export const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'resting',
    name: 'Resting',
    description:
      'Every menu is closed and only the top-level words show. The bar holds no command itself, it only leads to them.',
    sample: <BarSample pinned="rest" />,
  },
  {
    id: 'hover',
    name: 'Hover',
    description:
      'The pointer is over one word, and its surface gets lighter. A touch screen has no hover.',
    sample: <BarSample pinned="hover" />,
  },
  {
    id: 'focus',
    name: 'Keyboard focus',
    description:
      'Tab puts one ring on the bar. The Left and Right arrows then move between the words, and the Down arrow opens a menu.',
    sample: <BarSample pinned="focus" />,
  },
  {
    id: 'open',
    name: 'Menu open',
    description:
      'The word stays lit while its menu is open, and the first item has the focus.',
    sample: <BarSample pinned="open" />,
  },
  {
    id: 'neighbour',
    name: 'Neighbour hovered',
    description:
      'While one menu is open, moving the pointer to the next word, or pressing the Right arrow, switches to the menu of that word without another click.',
    sample: <BarSample neighbour="open" pinned="hover" />,
  },
  {
    id: 'highlighted',
    name: 'Item highlighted',
    description:
      'The arrow keys, a typed letter or the pointer move the highlight. It lightens the row and draws an outline inside it.',
    sample: <ItemSample kind="highlighted" />,
  },
  {
    id: 'disabled',
    name: 'Item disabled',
    description:
      'An item that cannot be used yet is dim and cannot be chosen. The arrow keys still stop on it, so a keyboard reader learns that it exists and is off.',
    sample: <ItemSample kind="disabled" />,
  },
  {
    id: 'checked',
    name: 'Item ticked',
    description:
      'A checkbox or a radio item shows a mark and keeps the menu open, so that several settings can be changed in one visit.',
    sample: <ItemSample kind="ticked" />,
  },
  {
    id: 'after-choice',
    name: 'After a choice',
    description:
      'The menu closes and the focus returns to its word on the bar. The status line says what was chosen.',
    sample: <BarSample pinned="focus" />,
  },
]

/** The sentence under the States heading: what the key is of, and where the live thing is. */
export const STATES_INTRO =
  'Every state of the menu bar, held still and named. Use the bar above to see each one as it happens.'
