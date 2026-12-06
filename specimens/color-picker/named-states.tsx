import type { ReactElement, ReactNode } from 'react'

import { ArrowIcon, CheckIcon } from '../shared/popup-icons.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import {
  CONTRAST_SAMPLE_SHAPE_CLASS,
  DISABLED_CLASS,
  FIELD_SHADE_GRADIENT,
  HUE_GRADIENT,
  KEY_CAP_CLASS,
  PINNED_INVALID_HEX_CLASS,
  PINNED_SWATCH_CLASS,
  PINNED_THUMB_CLASS,
  SAMPLE_HEX_CLASS,
  SAMPLE_THUMB_CLASS,
  SWATCH_CLASS,
} from './class-names.ts'

/** The colour every sample of the key is painted with: the one the picker starts on. */
const SAMPLE_COLOUR = '#2f7ed8'

/** What {@link ThumbSample} draws. */
interface ThumbSampleProps {
  /** The pinned look of the thumb: a key of {@link PINNED_THUMB_CLASS}. */
  readonly pinned: keyof typeof PINNED_THUMB_CLASS
  /** Whether the sample is the hue strip, not the field. */
  readonly isStrip?: boolean
}

/**
 * A small field or strip with its thumb pinned in one state: the same gradients and the same thumb as the real parts,
 * with the state held on by plain classes instead of by the pointer or the keyboard.
 *
 * The state key draws one for each state of the thumb.
 *
 * @param props - The pinned look and whether it is the strip.
 * @returns The sample.
 *
 * @example
 * ```tsx
 * <ThumbSample pinned="focus" />
 * ```
 */
function ThumbSample({
  pinned,
  isStrip = false,
}: ThumbSampleProps): ReactElement {
  return (
    <span
      className={`relative block rounded-lg border border-white/20 ${isStrip ? 'h-6 rounded-full' : 'h-20'}`}
      style={
        isStrip
          ? { backgroundImage: HUE_GRADIENT }
          : {
              backgroundColor: SAMPLE_COLOUR,
              backgroundImage: FIELD_SHADE_GRADIENT,
            }
      }
    >
      <span
        className={`${SAMPLE_THUMB_CLASS} ${PINNED_THUMB_CLASS[pinned]}`}
        style={{ backgroundColor: SAMPLE_COLOUR }}
      />
    </span>
  )
}

/**
 * A contrast sample: the letters on the colour, with the grade under them.
 *
 * @param props - The ink and the grade's words.
 * @returns The sample.
 *
 * @example
 * ```tsx
 * <GradeSample grade="Fails" ink="#ffffff" />
 * ```
 */
function GradeSample({
  ink,
  grade,
}: {
  readonly ink: string
  readonly grade: string
}): ReactElement {
  return (
    <span className="flex min-w-0 flex-col items-center gap-1 text-center text-xs text-neutral-200">
      <span
        className={`${CONTRAST_SAMPLE_SHAPE_CLASS} w-full`}
        style={{ backgroundColor: '#f0e442', color: ink }}
      >
        Aa
      </span>
      {grade}
    </span>
  )
}

/**
 * A key cap, drawn for the sample of the keyboard step.
 *
 * @param props - The key's words.
 * @returns The key cap.
 *
 * @example
 * ```tsx
 * <Key>Shift</Key>
 * ```
 */
function Key({ children }: { readonly children: ReactNode }): ReactElement {
  return <kbd className={KEY_CAP_CLASS}>{children}</kbd>
}

/**
 * The states of the colour picker, named. The picker above shows each of them as they are used; the key under it holds
 * each still beside its name and a sentence.
 */
export const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'rest',
    name: 'Rest',
    description:
      'The thumb is a ring in the colour it holds, on the point of the field that the colour is.',
    sample: <ThumbSample pinned="rest" />,
  },
  {
    id: 'hover',
    name: 'Hover',
    description:
      'The pointer is over the thumb: it grows a little. A touch screen has no hover.',
    sample: <ThumbSample pinned="hover" />,
  },
  {
    id: 'focus',
    name: 'Keyboard focus',
    description:
      'Tab onto the thumb: a white outline stands off its edge. The field and the strip each have one tab stop.',
    sample: <ThumbSample pinned="focus" />,
  },
  {
    id: 'dragging',
    name: 'Dragging',
    description:
      'A press anywhere on the field or the strip puts the thumb under the pointer, and it follows until the press ends, even outside the box. It grows while it is held.',
    sample: <ThumbSample pinned="dragging" />,
  },
  {
    id: 'strip',
    name: 'Hue strip',
    description:
      'The strip sets the hue only. Its thumb says its value in degrees and in the name of the hue, such as 212 degrees, blue.',
    sample: <ThumbSample isStrip pinned="rest" />,
  },
  {
    id: 'keys',
    name: 'Keyboard step',
    description:
      'An arrow moves the thumb by one, Shift with an arrow by ten. Page Up and Page Down move the brightness by ten, Home and End go to the ends.',
    sample: (
      <span className="flex flex-wrap items-center gap-1">
        <Key>Shift</Key>
        <span className="text-neutral-300">+</span>
        <Key>
          <ArrowIcon className="size-3.5" direction="right" />
        </Key>
      </span>
    ),
  },
  {
    id: 'valid',
    name: 'Hex value',
    description:
      'The box follows the colour. Type three or six hex digits, with or without the hash, and press Enter or leave the box.',
    sample: <span className={SAMPLE_HEX_CLASS}>#2f7ed8</span>,
  },
  {
    id: 'invalid',
    name: 'Invalid hex',
    description:
      'A text that is no colour gets a rose edge, an exclamation mark and a sentence that says what is wrong. The colour stays as it was, and Escape puts the box back.',
    sample: (
      <span className="flex flex-col gap-1">
        <span className={`${SAMPLE_HEX_CLASS} ${PINNED_INVALID_HEX_CLASS}`}>
          #zz12
        </span>
        <span className="text-xs text-rose-200">! Use 3 or 6 hex digits.</span>
      </span>
    ),
  },
  {
    id: 'copied',
    name: 'Copied',
    description:
      'The Copy button writes the hex to the clipboard, and the line at the bottom says so in words. Where copying is not allowed it says that instead.',
    sample: (
      <span className="text-sm text-neutral-200">
        Copied #2f7ed8 to the clipboard.
      </span>
    ),
  },
  {
    id: 'swatch',
    name: 'Swatch on',
    description:
      'The swatch that holds the colour shows a check mark and an outline, and says aria-pressed. Each swatch is named after its colour and its hex.',
    sample: (
      <span
        className={`${SWATCH_CLASS} ${PINNED_SWATCH_CLASS.pressed}`}
        style={{ backgroundColor: '#e69f00', color: '#000000' }}
      >
        <CheckIcon className="size-5" />
      </span>
    ),
  },
  {
    id: 'contrast',
    name: 'Contrast note',
    description:
      'White and black text are measured on the colour. Each line has the ratio and one of three grades, in words, so that the grade is never only a colour.',
    sample: (
      <span className="grid grid-cols-3 gap-1">
        <GradeSample grade="Passes AA" ink="#000000" />
        <GradeSample grade="Large text only" ink="#6b6b6b" />
        <GradeSample grade="Fails" ink="#ffffff" />
      </span>
    ),
  },
  {
    id: 'disabled',
    name: 'Disabled',
    description:
      'A picker that cannot be used now is dimmed, and its thumbs take no focus and no press.',
    sample: (
      <span className={DISABLED_CLASS}>
        <ThumbSample pinned="rest" />
      </span>
    ),
  },
  {
    id: 'touch',
    name: 'Touch',
    description:
      'On a touch screen the strip is 44 px tall, each thumb has a 44 px target, and so has every swatch and button. A finger on the field moves the thumb, not the page.',
    sample: (
      <span className="grid size-11 place-items-center rounded-md border border-dashed border-white/40 text-xs text-neutral-100">
        44
      </span>
    ),
  },
]

/** The sentence under the States heading: what the key is of, and where the live thing is. */
export const STATES_INTRO =
  'Every state of the picker, held still and named. Use the picker above to see each one as it happens.'
