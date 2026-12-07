import type { ReactElement } from 'react'

import type { NamedState } from '../shared/StateKeyList.tsx'

import { PINNED_FACE_CLASS, PREVIEW_CLASS } from './class-names.ts'

/** What {@link Face} draws. */
interface FaceProps {
  /** The pinned look: a key of {@link PINNED_FACE_CLASS}. */
  readonly look: keyof typeof PINNED_FACE_CLASS
  /** The words or mark on the key. */
  readonly children: string
  /** The width of the key's cell as a Tailwind class; a letter's by default. */
  readonly widthClass?: string
}

/**
 * A key pinned in one look: the same face as the real key, in a cell of the same height, held by plain classes instead
 * of by the pointer, the keyboard or the field.
 *
 * @param props - The look, the words and the width.
 * @returns The sample.
 */
function Face({
  look,
  children,
  widthClass = 'w-11',
}: FaceProps): ReactElement {
  return (
    <span className={`inline-flex h-12 p-0.5 ${widthClass}`}>
      <span className={PINNED_FACE_CLASS[look]}>{children}</span>
    </span>
  )
}

/** What {@link Strip} draws. */
interface StripProps {
  /** The keys of the strip, each with its look, its words and its width. */
  readonly keys: readonly {
    readonly look: keyof typeof PINNED_FACE_CLASS
    readonly text: string
    readonly widthClass: string
  }[]
}

/**
 * A short row of pinned keys, for the states that are about which keys a layout has. Its corner (12 px) is a key's (6 px)
 * plus the 6 px between their edges.
 *
 * @param props - The keys.
 * @returns The row.
 */
function Strip({ keys }: StripProps): ReactElement {
  return (
    <span className="inline-flex rounded-xl bg-neutral-800 p-1">
      {keys.map((key) => (
        <Face key={key.text} look={key.look} widthClass={key.widthClass}>
          {key.text}
        </Face>
      ))}
    </span>
  )
}

/**
 * The states of the keyboard, named. The keyboard above shows each of them as it is used; the key under it holds each
 * still beside its name and a sentence.
 */
export const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'rest',
    name: 'Rest',
    description:
      'A character key is a mid-grey block with its letter. Function keys (shift, delete, the layers, return) are darker, so the two kinds are told apart.',
    sample: <Face look="rest">q</Face>,
  },
  {
    id: 'hover',
    name: 'Hover',
    description:
      'The pointer is over the key: its face lightens. A touch screen has no hover.',
    sample: <Face look="hover">q</Face>,
  },
  {
    id: 'focus',
    name: 'Keyboard focus',
    description:
      'Tab onto the keys, then the arrow keys, Home and End move between them: a white outline lies inside the key. Enter or Space presses it.',
    sample: <Face look="focus">q</Face>,
  },
  {
    id: 'press',
    name: 'Press, with the key magnified',
    description:
      'A finger, a mouse button, Enter or Space holds the key down: its face lightens and a larger copy of the letter stands above it, so that the letter is read under the finger that hides the key.',
    sample: (
      <span className="relative mt-14 inline-flex">
        <span aria-hidden="true" className={PREVIEW_CLASS}>
          q
        </span>
        <Face look="press">q</Face>
      </span>
    ),
  },
  {
    id: 'shift-once',
    name: 'Shift for one letter',
    description:
      'Pressing shift once makes the next letter a capital and then lets go. The key is light and says aria-pressed. A note also starts with a capital by itself.',
    sample: (
      <Face look="on" widthClass="w-16">
        ⇧
      </Face>
    ),
  },
  {
    id: 'caps',
    name: 'Caps lock',
    description:
      'Pressing shift twice locks it: every letter is a capital until shift is pressed again. The key changes its mark and its name to Caps lock.',
    sample: (
      <Face look="on" widthClass="w-16">
        ⇪
      </Face>
    ),
  },
  {
    id: 'disabled',
    name: 'Return key that is off',
    description:
      'A return key that goes, searches or sends does nothing on an empty field, so it is dim and takes no focus until a character is typed.',
    sample: (
      <Face look="disabled" widthClass="w-20">
        search
      </Face>
    ),
  },
  {
    id: 'return-words',
    name: 'Return key words',
    description:
      "The field's enterkeyhint chooses the word on the return key: return, next, go, done or search. It changes the key and nothing the field accepts.",
    sample: (
      <Strip
        keys={[
          { look: 'function', text: 'next', widthClass: 'w-14' },
          { look: 'function', text: 'go', widthClass: 'w-10' },
          { look: 'function', text: 'done', widthClass: 'w-14' },
        ]}
      />
    ),
  },
  {
    id: 'layers',
    name: 'Layers',
    description:
      'The letters have two more sets of keys behind a layer key: 123 for the digits and everyday marks, then #+= for the rarer symbols. ABC goes back.',
    sample: (
      <Strip
        keys={[
          { look: 'function', text: 'ABC', widthClass: 'w-12' },
          { look: 'function', text: '123', widthClass: 'w-12' },
          { look: 'function', text: '#+=', widthClass: 'w-12' },
        ]}
      />
    ),
  },
  {
    id: 'email',
    name: 'Email layout',
    description:
      'An inputmode of email puts an at sign and a full stop beside the space bar, where a reader of an address needs them.',
    sample: (
      <Strip
        keys={[
          { look: 'rest', text: '@', widthClass: 'w-9' },
          { look: 'function', text: 'space', widthClass: 'w-16' },
          { look: 'rest', text: '.', widthClass: 'w-9' },
        ]}
      />
    ),
  },
  {
    id: 'url',
    name: 'Web address layout',
    description:
      'An inputmode of url drops the space bar for a full stop, a slash and a whole .com key.',
    sample: (
      <Strip
        keys={[
          { look: 'rest', text: '.', widthClass: 'w-9' },
          { look: 'rest', text: '/', widthClass: 'w-9' },
          { look: 'rest', text: '.com', widthClass: 'w-14' },
        ]}
      />
    ),
  },
  {
    id: 'numeric',
    name: 'Number pad',
    description:
      'An inputmode of numeric or tel swaps the whole keyboard for a pad of digits, with keys more than 90\u00a0px wide on a phone. The phone pad adds star, pound and plus.',
    sample: (
      <Strip
        keys={[
          { look: 'rest', text: '1', widthClass: 'w-9' },
          { look: 'rest', text: '2', widthClass: 'w-9' },
          { look: 'rest', text: '3', widthClass: 'w-9' },
        ]}
      />
    ),
  },
  {
    id: 'hidden',
    name: 'Keyboard put away',
    description:
      'With no field focused, or after Hide keyboard or a done key, the keyboard is gone and its place says so, so that the fields do not jump.',
    sample: (
      <span className="inline-grid h-16 w-36 place-items-center rounded-lg border border-dashed border-white/30 text-xs text-neutral-300">
        Keyboard hidden
      </span>
    ),
  },
  {
    id: 'small-target',
    name: 'Smallest honest size',
    description:
      'On a 390\u00a0px phone ten letter keys share the width: each target is about 32\u00a0px wide and 48\u00a0px tall. The keys touch, so that no press falls between two of them.',
    sample: (
      <span className="inline-flex items-center gap-3 text-[13px] text-neutral-300">
        {/* The box is the size itself, 32 by 48 px, and its words stand beside it, since no words fit inside 32 px */}
        <span className="h-12 w-8 shrink-0 rounded-sm border border-dashed border-white/40" />
        <span className="whitespace-nowrap">32&nbsp;×&nbsp;48&nbsp;px</span>
      </span>
    ),
  },
]

/** The sentence under the States heading: what the key is of, and where the live thing is. */
export const STATES_INTRO =
  'Every state of the keyboard, held still and named. Focus a field above to raise the keyboard and see each one as it happens.'
