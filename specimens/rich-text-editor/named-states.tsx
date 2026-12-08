import type { ReactElement, ReactNode } from 'react'

import type { NamedState } from '../shared/StateKeyList.tsx'

import {
  FORMAT_BUTTON_SAMPLE_CLASS,
  KEY_CAP_CLASS,
  PINNED_FORMAT_BUTTON_CLASS,
  PINNED_REGION_CLASS,
  REGION_SHAPE_CLASS,
  TOOLBAR_CLASS,
} from './class-names.ts'
import { PLACEHOLDER } from './EditorSurface.tsx'

/** What {@link RegionSample} draws. */
interface RegionSampleProps {
  /** What the sample region holds. */
  readonly children?: ReactNode
  /** The pinned look of the keyboard on it: a key of {@link PINNED_REGION_CLASS}; none by default. */
  readonly pinned?: keyof typeof PINNED_REGION_CLASS
  /** Whether the region is empty, so that its placeholder shows. */
  readonly isEmpty?: boolean
  /** Whether the region is read only. */
  readonly isReadOnly?: boolean
}

/**
 * A region pinned in one state: the same shape and words as the real editing region, with the keyboard's ring held on by
 * plain classes. It is no `contenteditable`, so that nothing in the key takes focus or a caret.
 *
 * The state key draws one for each state of the region.
 *
 * @param props - What it holds and the state held on.
 * @returns The sample.
 *
 * @example
 * ```tsx
 * <RegionSample isEmpty />
 * ```
 */
function RegionSample({
  children,
  pinned = 'rest',
  isEmpty = false,
  isReadOnly = false,
}: RegionSampleProps): ReactElement {
  return (
    <div
      aria-readonly={isReadOnly ? true : undefined}
      className={`${REGION_SHAPE_CLASS} min-h-20 rounded-t-lg border-t ${PINNED_REGION_CLASS[pinned]}`}
      data-empty={isEmpty ? '' : undefined}
      data-placeholder={PLACEHOLDER}
    >
      {children}
    </div>
  )
}

/** What {@link ButtonSample} draws. */
interface ButtonSampleProps {
  /** The glyph on the button. */
  readonly glyph: ReactNode
  /** The pinned look of the pointer or the keyboard on it: a key of {@link PINNED_FORMAT_BUTTON_CLASS}. */
  readonly pinned?: keyof typeof PINNED_FORMAT_BUTTON_CLASS
  /** Whether the format is on at the caret. */
  readonly isPressed?: boolean
  /** Whether the toolbar is off. */
  readonly isDisabled?: boolean
}

/**
 * A toolbar button pinned in one state, with the same `data-` attributes that the real button carries.
 *
 * @param props - The glyph and the state held on.
 * @returns The sample.
 *
 * @example
 * ```tsx
 * <ButtonSample glyph="B" isPressed />
 * ```
 */
function ButtonSample({
  glyph,
  pinned = 'rest',
  isPressed = false,
  isDisabled = false,
}: ButtonSampleProps): ReactElement {
  return (
    <span
      className={`${FORMAT_BUTTON_SAMPLE_CLASS} ${PINNED_FORMAT_BUTTON_CLASS[pinned]}`}
      data-disabled={isDisabled ? '' : undefined}
      data-pressed={isPressed ? '' : undefined}
    >
      {glyph}
    </span>
  )
}

/**
 * A key cap, drawn for the sample of the shortcuts.
 *
 * @param props - The key's words.
 * @returns The key cap.
 *
 * @example
 * ```tsx
 * <Key>Ctrl</Key>
 * ```
 */
function Key({ children }: { readonly children: ReactNode }): ReactElement {
  return <kbd className={KEY_CAP_CLASS}>{children}</kbd>
}

/**
 * The states of the rich text editor, named. The editor above shows each of them as they are used; the key under it
 * holds each still beside its name and a sentence.
 */
export const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'empty',
    name: 'Empty with placeholder',
    description:
      'With no text and no list the region says what to write, in quiet text that is no label and goes away on the first letter. Clear note shows it.',
    sample: <RegionSample isEmpty />,
  },
  {
    id: 'focus',
    name: 'Focus',
    description:
      'The region takes the keyboard like any text box, and a white ring is drawn inside its edge. Tab leaves it, and the toolbar is one tab stop of its own.',
    sample: (
      <RegionSample pinned="focus">
        <p>Leave by nine on Saturday.</p>
      </RegionSample>
    ),
  },
  {
    id: 'formatted',
    name: 'Formatted',
    description:
      'Bold, italic and underlined text and lists are drawn as they will be read. The text under the editor shows the document the region keeps.',
    sample: (
      <RegionSample>
        <p>
          <strong>Packing list</strong> for the <em>lake</em> and a{' '}
          <u>paper map</u>.
        </p>
      </RegionSample>
    ),
  },
  {
    id: 'rest',
    name: 'Button at rest',
    description:
      'A toolbar button is a small square with a letter or a list drawn on it. The five buttons are one tab stop, and the arrow keys move between them.',
    sample: <ButtonSample glyph={<span className="font-bold">B</span>} />,
  },
  {
    id: 'hover',
    name: 'Button hover',
    description:
      'The pointer is over a button: its surface gets lighter. A press does not take the selection out of the text.',
    sample: (
      <ButtonSample
        glyph={<span className="font-bold">B</span>}
        pinned="hover"
      />
    ),
  },
  {
    id: 'button-focus',
    name: 'Button focus',
    description:
      'A button that has the keyboard shows a white outline off its edge. Enter or Space switches the format.',
    sample: (
      <ButtonSample glyph={<span className="italic">I</span>} pinned="focus" />
    ),
  },
  {
    id: 'pressed',
    name: 'On at the caret',
    description:
      'The caret in bold text lights Bold: the button fills light with a bar under its glyph and says aria-pressed. Moving the caret out of the bold text turns it off again.',
    sample: (
      <span className={`${TOOLBAR_CLASS} inline-flex`}>
        <ButtonSample glyph={<span className="font-bold">B</span>} isPressed />
        <ButtonSample glyph={<span className="italic">I</span>} />
        <ButtonSample glyph={<u>U</u>} />
      </span>
    ),
  },
  {
    id: 'shortcuts',
    name: 'Shortcuts',
    description:
      'Ctrl or Cmd with B, I and U format the text the same way in all three browsers. With nothing selected they set the style of the next letters typed.',
    sample: (
      <span className="flex flex-wrap items-center gap-1">
        <Key>Ctrl</Key>
        <span className="text-neutral-300">or</span>
        <Key>Cmd</Key>
        <span className="text-neutral-300">+</span>
        <Key>B</Key>
      </span>
    ),
  },
  {
    id: 'paste',
    name: 'Pasted as plain text',
    description:
      'A paste keeps the words and drops the formatting, the links and the colours it came with, and the line below says how many characters came in.',
    sample: (
      <span className="text-sm text-neutral-200">
        Pasted as plain text, 41 characters.
      </span>
    ),
  },
  {
    id: 'read-only',
    name: 'Read only',
    description:
      'The text can be read, selected and copied, and cannot be changed. The region says aria-readonly, and the toolbar buttons are dimmed and do nothing.',
    sample: (
      <div className="flex flex-col">
        <span className={`${TOOLBAR_CLASS} inline-flex`}>
          <ButtonSample
            glyph={<span className="font-bold">B</span>}
            isDisabled
          />
        </span>
        <RegionSample isReadOnly>
          <p>Leave by nine on Saturday.</p>
        </RegionSample>
      </div>
    ),
  },
  {
    id: 'off',
    name: 'Clear note is off',
    description:
      'Buttons that cannot do anything now are dimmed with a dashed edge and take no focus, as Clear note is while the region is read only.',
    sample: (
      <span className="relative inline-flex h-10 shrink-0 any-pointer-coarse:h-11 items-center justify-center rounded-md border border-dashed border-white/15 bg-transparent px-3 text-sm font-medium text-neutral-400">
        Clear note
      </span>
    ),
  },
  {
    id: 'touch',
    name: 'Touch',
    description:
      'On a touch screen every toolbar button is 44 px square, and a tap on one keeps the caret in the text. A touch screen has no hover and no keyboard shortcuts unless a keyboard is attached.',
    sample: (
      <span className="grid size-11 place-items-center rounded-md border border-dashed border-white/40 text-xs text-neutral-100">
        44
      </span>
    ),
  },
]

/** The sentence under the States heading: what the key is of, and where the live thing is. */
export const STATES_INTRO =
  'Every state of the editor, held still and named. Use the editor above to see each one as it happens.'
