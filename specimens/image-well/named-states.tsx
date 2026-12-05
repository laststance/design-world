import type { ReactElement, ReactNode } from 'react'

import type { NamedState } from '../shared/StateKeyList.tsx'

import {
  CAPTION_CLASS,
  PINNED_WELL_CLASS,
  REFUSAL_CLASS,
  WELL_SHAPE_CLASS,
} from './class-names.ts'
import { makeSamplePicture } from './sample-picture.ts'
import { captionOf, checkFile } from './well-model.ts'
import type { WellPhase } from './well-model.ts'
import { WellFace } from './WellFace.tsx'

/** The picture every filled sample shows. */
const SAMPLE_PICTURE = makeSamplePicture(2)

/** What {@link WellSample} draws. */
interface WellSampleProps {
  /** What the well shows. */
  readonly phase: WellPhase
  /** The pinned look of the pointer or the keyboard on it: a key of {@link PINNED_WELL_CLASS}; none by default. */
  readonly pinned?: keyof typeof PINNED_WELL_CLASS
  /** Whether the well shows that a file was turned away: its edge turns rose. */
  readonly isRefused?: boolean
  /** Whether the picture of the sample is under the phase's face; only the phases that have one use it. */
  readonly hasPicture?: boolean
}

/**
 * A well pinned in one state: the same shape and the same face as the real well, with the pointer's and the keyboard's
 * looks held on by plain classes, and no file input in it, so that nothing takes focus.
 *
 * The state key draws one for each state of the well.
 *
 * @param props - The phase, the pinned look and whether a file was turned away.
 * @returns The sample, at a size that fits the key's column.
 *
 * @example
 * ```tsx
 * <WellSample phase="over" />
 * ```
 */
function WellSample({
  phase,
  pinned = 'rest',
  isRefused = false,
  hasPicture = phase !== 'empty',
}: WellSampleProps): ReactElement {
  return (
    <div
      className={`${WELL_SHAPE_CLASS} max-w-32 ${PINNED_WELL_CLASS[pinned]}`}
      data-filled={hasPicture ? '' : undefined}
      data-over={phase === 'over' ? '' : undefined}
      data-refused={isRefused ? '' : undefined}
    >
      <WellFace phase={phase} picture={hasPicture ? SAMPLE_PICTURE : null} />
    </div>
  )
}

/**
 * A line of words that the page writes under the well, pinned beside a sample.
 *
 * @param props - The words.
 * @returns The line, in the quiet caption style.
 *
 * @example
 * ```tsx
 * <Words>Picture removed. The well is empty.</Words>
 * ```
 */
function Words({ children }: { readonly children: ReactNode }): ReactElement {
  return <p className={CAPTION_CLASS}>{children}</p>
}

/**
 * The line of a file that was turned away, as the page writes it under the well.
 *
 * @param props - The words.
 * @returns The line, led by an exclamation mark.
 *
 * @example
 * ```tsx
 * <Refusal>notes.pdf is not a PNG, JPEG, WebP or GIF picture.</Refusal>
 * ```
 */
function Refusal({ children }: { readonly children: ReactNode }): ReactElement {
  return (
    <p className={REFUSAL_CLASS}>
      <span className="font-bold">!</span>
      {children}
    </p>
  )
}

/** The words the page writes when a file of the wrong kind is given. */
const TYPE_REFUSAL =
  checkFile({ name: 'notes.pdf', size: 3_000, type: 'application/pdf' }) ?? ''

/** The words the page writes when a picture over the limit is given. */
const SIZE_REFUSAL =
  checkFile({ name: 'poster.png', size: 3_200_000, type: 'image/png' }) ?? ''

/**
 * The states of the image well, named. The well above shows each of them as they are used; the key under it holds each
 * still beside its name and a sentence.
 */
export const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'empty',
    name: 'Empty',
    description:
      'A dashed edge, a picture icon and the three ways in: drop, paste, or press Enter. A well that needs a picture shows a default again when it is emptied.',
    sample: <WellSample phase="empty" />,
  },
  {
    id: 'hover',
    name: 'Hover',
    description:
      'The pointer is over the well: its edge gets lighter. A press anywhere on it opens the file picker.',
    sample: <WellSample phase="empty" pinned="hover" />,
  },
  {
    id: 'focus',
    name: 'Keyboard focus',
    description:
      'Tab onto the well: a white outline stands off its edge. Enter or Space opens the picker, Delete takes the picture away.',
    sample: <WellSample phase="filled" pinned="focus" />,
  },
  {
    id: 'drop-target',
    name: 'Drop target',
    description:
      'A drag of files is over the well: the edge turns solid white, and a sheet says Drop to use this picture. A drag of text or a link does not light it.',
    sample: <WellSample phase="over" />,
  },
  {
    id: 'loading',
    name: 'Loading',
    description:
      'The file is read on this device, with a sheet that says so. The spinner turns only for a reader who allows motion, and nothing is uploaded.',
    sample: <WellSample phase="loading" />,
  },
  {
    id: 'dropped',
    name: 'Dropped',
    description:
      'The picture fills the well, cropped to the square and never stretched. The line under it says how it arrived, its name, its size and its weight.',
    sample: (
      <div className="flex flex-col gap-2">
        <WellSample phase="filled" />
        <Words>
          {captionOf({
            ...SAMPLE_PICTURE,
            name: 'sunrise.png',
            source: 'drop',
            width: 640,
            height: 640,
            bytes: 38_400,
          })}
        </Words>
      </div>
    ),
  },
  {
    id: 'pasted',
    name: 'Pasted',
    description:
      'Ctrl or Cmd with V puts an image from the clipboard in the well, wherever the focus is on the page. A paste of text is left alone.',
    sample: (
      <Words>
        {captionOf({
          ...SAMPLE_PICTURE,
          name: 'image.png',
          source: 'paste',
          width: 480,
          height: 480,
          bytes: 120_000,
        })}
      </Words>
    ),
  },
  {
    id: 'replaced',
    name: 'Replaced',
    description:
      'A new picture takes the place of the old one, and the live region says that it replaced one, so that a screen reader hears the change.',
    sample: (
      <Words>Dropped sunrise.png, replacing the picture that was there.</Words>
    ),
  },
  {
    id: 'wrong-type',
    name: 'Wrong kind of file',
    description:
      'A file that is no PNG, JPEG, WebP or GIF is turned away in words, with its name. The edge turns rose and the picture that was there stays.',
    sample: (
      <div className="flex flex-col gap-2">
        <WellSample isRefused phase="filled" />
        <Refusal>{TYPE_REFUSAL}</Refusal>
      </div>
    ),
  },
  {
    id: 'too-large',
    name: 'Too large',
    description:
      'A picture over two megabytes is turned away with its size and the limit, so that the reader knows how much to cut.',
    sample: (
      <div className="flex flex-col gap-2">
        <WellSample isRefused phase="empty" />
        <Refusal>{SIZE_REFUSAL}</Refusal>
      </div>
    ),
  },
  {
    id: 'removed',
    name: 'Removed',
    description:
      'Delete on the well, or the Remove button, takes the picture away and says so; the well goes back to empty and the focus stays on it.',
    sample: (
      <div className="flex flex-col gap-2">
        <WellSample phase="empty" />
        <Words>Picture removed. The well is empty.</Words>
      </div>
    ),
  },
  {
    id: 'off',
    name: 'Remove is off',
    description:
      'With no picture there is nothing to remove, so the Remove button is dimmed with a dashed edge and takes no focus.',
    sample: (
      <span className="inline-flex h-11 items-center rounded-md border border-dashed border-white/15 px-3 text-sm font-medium text-neutral-400">
        Remove picture
      </span>
    ),
  },
  {
    id: 'touch',
    name: 'Touch',
    description:
      'On a touch screen a tap on the well opens the picker, and every button is at least 44 px tall. A touch screen has no hover and no drag from a file manager, so the picker and the sample button are the ways in.',
    sample: (
      <span className="grid size-11 place-items-center rounded-md border border-dashed border-white/40 text-xs text-neutral-100">
        44
      </span>
    ),
  },
]

/** The sentence under the States heading: what the key is of, and where the live thing is. */
export const STATES_INTRO =
  'Every state of the well, held still and named. Use the well above to see each one as it happens.'
