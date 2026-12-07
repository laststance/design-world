import type { ReactElement, ReactNode } from 'react'

import { CheckIcon } from '../shared/popup-icons.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import { backdropStyleOf, initialWellState } from './background-model.ts'
import type { FitMode } from './background-model.ts'
import { SAMPLE_IMAGES } from './sample-images.ts'
import {
  WELL_CHIP_CLASS,
  WELL_EMPTY_CLASS,
  WELL_ERROR_CLASS,
} from './well-class-names.ts'

/** The sentence under the States heading of the five image-well variants. */
export const WELL_STATES_INTRO =
  'Every state of the well and its settings, held still and named. Use the settings above to see each one as it happens.'

/** The frame of a well in a sample: the same box as the real one, with its state held on by plain classes. */
const SAMPLE_WELL_CLASS =
  'relative flex h-20 w-full items-end overflow-hidden rounded-lg border bg-neutral-900 text-sm text-neutral-100'

/** The dunes picture, as a sample's backdrop. */
const SAMPLE_DUNES = SAMPLE_IMAGES[0]?.css ?? ''

/** What {@link SampleWell} draws. */
interface SampleWellProps {
  /** The classes of the border and the fill, which carry the state. */
  readonly look: string
  /** Whether the well holds the sample picture. */
  readonly hasPicture: boolean
  /** What stands in it: a chip with the picture's name, or the words of an empty well. */
  readonly children: ReactNode
}

/**
 * A well pinned in one state, for the state key.
 *
 * @param props - The classes of the state, whether it holds a picture and its words.
 * @returns The sample well.
 */
function SampleWell({
  look,
  hasPicture,
  children,
}: SampleWellProps): ReactElement {
  return (
    <div className={`${SAMPLE_WELL_CLASS} ${look}`}>
      {hasPicture ? (
        <span
          className="absolute inset-0 bg-cover bg-center"
          style={{ backgroundImage: SAMPLE_DUNES }}
        />
      ) : null}
      {children}
    </div>
  )
}

/** What {@link LayoutSwatch} draws. */
interface LayoutSwatchProps {
  /** The layout the swatch shows. */
  readonly fit: FitMode
}

/**
 * A small box with the sample picture laid one way, for the layouts of the state key.
 *
 * @param props - The layout.
 * @returns The swatch.
 */
function LayoutSwatch({ fit }: LayoutSwatchProps): ReactElement {
  return (
    <div
      className="h-16 w-28 rounded-lg border border-white/20"
      style={backdropStyleOf({ ...initialWellState(), fit })}
    />
  )
}

/** The states every one of the five variants has: the well, the file that is refused, and the three layouts. */
const SHARED_STATES: readonly NamedState[] = [
  {
    id: 'well-empty',
    name: 'Empty well',
    description:
      'No picture is in use: a dashed box says in words that an image can be dropped here or the box pressed.',
    sample: (
      <SampleWell hasPicture={false} look="border-dashed border-white/30">
        <span className={WELL_EMPTY_CLASS}>
          Drop an image here, or press to choose
        </span>
      </SampleWell>
    ),
  },
  {
    id: 'well-filled',
    name: 'Well with a picture',
    description:
      'The well shows the picture in use, with its name on a solid chip so that it reads over any picture.',
    sample: (
      <SampleWell hasPicture look="border-dashed border-white/30">
        <span className={WELL_CHIP_CLASS}>Dunes</span>
      </SampleWell>
    ),
  },
  {
    id: 'well-hover',
    name: 'Well hover',
    description:
      'The pointer is over the well: its border turns white. A touch screen has no hover.',
    sample: (
      <SampleWell hasPicture look="border-dashed border-white">
        <span className={WELL_CHIP_CLASS}>Dunes</span>
      </SampleWell>
    ),
  },
  {
    id: 'well-focus',
    name: 'Well focus',
    description:
      'The keyboard is on the well: a white outline stands off it. Enter or Space opens the chooser, Delete clears it, and a paste replaces it.',
    sample: (
      <SampleWell
        hasPicture
        look="border-dashed border-white/30 outline-2 outline-offset-2 outline-white"
      >
        <span className={WELL_CHIP_CLASS}>Dunes</span>
      </SampleWell>
    ),
  },
  {
    id: 'well-drop',
    name: 'Drop target',
    description:
      'A picture is being dragged over the well: its border turns solid white, its fill lightens and the chip says Drop to use this image.',
    sample: (
      <SampleWell hasPicture look="border-solid border-white bg-white/10">
        <span className={WELL_CHIP_CLASS}>Drop to use this image</span>
      </SampleWell>
    ),
  },
  {
    id: 'well-error',
    name: 'File refused',
    description:
      'A file that is no PNG, JPEG or WebP picture, or is over 2 MB, is refused with the reason in a dashed amber box, and the background stays as it was.',
    sample: (
      <p className={WELL_ERROR_CLASS}>
        That file is not a PNG, JPEG or WebP image.
      </p>
    ),
  },
  {
    id: 'layout-fill',
    name: 'Layout Fill',
    description:
      'The picture is cropped to cover the whole window, so that no part of the window is bare.',
    sample: <LayoutSwatch fit="fill" />,
  },
  {
    id: 'layout-fit',
    name: 'Layout Fit',
    description:
      'The picture is shown whole, and the rest of the window stays plain.',
    sample: <LayoutSwatch fit="fit" />,
  },
  {
    id: 'layout-tile',
    name: 'Layout Tile',
    description:
      'The picture is repeated small, side by side, to cover the window.',
    sample: <LayoutSwatch fit="tile" />,
  },
]

/** The states of the compact row: the shared ones only, since the row adds a thumbnail and two buttons. */
export const COMPACT_STATES: readonly NamedState[] = SHARED_STATES

/** The states of the gallery: the shared ones and the tiles. */
export const GALLERY_STATES: readonly NamedState[] = [
  {
    id: 'tile-rest',
    name: 'Tile at rest',
    description:
      'A thumbnail over its name, in a thin outlined box; a tile is a radio choice, so the arrow keys move between tiles.',
    sample: (
      <div className="flex w-24 flex-col gap-1 rounded-lg border border-white/15 bg-neutral-950 p-1.5 text-xs text-neutral-100">
        <span
          className="block h-12 rounded"
          style={{ backgroundImage: SAMPLE_DUNES, backgroundSize: 'cover' }}
        />
        Dunes
      </div>
    ),
  },
  {
    id: 'tile-chosen',
    name: 'Tile in use',
    description:
      'The picture in use has a white border and a lighter fill, and the radio group says which one it is.',
    sample: (
      <div className="flex w-24 flex-col gap-1 rounded-lg border border-white bg-white/10 p-1.5 text-xs text-neutral-100">
        <span
          className="block h-12 rounded"
          style={{ backgroundImage: SAMPLE_DUNES, backgroundSize: 'cover' }}
        />
        Dunes
      </div>
    ),
  },
  {
    id: 'tile-none',
    name: 'None tile',
    description:
      'The first tile is None, which takes the background picture away; it is a choice of its own, never a missing tile.',
    sample: (
      <div className="flex w-24 flex-col gap-1 rounded-lg border border-white/15 bg-neutral-950 p-1.5 text-xs text-neutral-100">
        <span className="block h-12 rounded bg-neutral-800" />
        None
      </div>
    ),
  },
  {
    id: 'tile-add',
    name: 'Add image tile',
    description:
      'The last tile is a button that opens the chooser, and it takes a dropped picture too; a new picture joins the library and becomes the background.',
    sample: (
      <div className="flex w-24 flex-col gap-1 rounded-lg border border-dashed border-white/30 bg-neutral-950 p-1.5 text-xs text-neutral-100">
        <span className="block h-12 rounded bg-neutral-900 text-center text-lg leading-[3rem]">
          +
        </span>
        Add image
      </div>
    ),
  },
  ...SHARED_STATES,
]

/** The states of the preview variant: the shared ones and the position. */
export const PREVIEW_STATES: readonly NamedState[] = [
  {
    id: 'position-left',
    name: 'Position Left',
    description:
      'The picture is pushed to the left edge of its box; Right, Top and Bottom push it to the other edges and Centre puts it in the middle.',
    sample: (
      <div
        className="h-16 w-28 rounded-lg border border-white/20"
        style={backdropStyleOf({
          ...initialWellState(),
          fit: 'fit',
          position: 'left',
        })}
      />
    ),
  },
  ...SHARED_STATES,
]

/** The states of the quick-change variant: the shared ones and the menu. */
export const QUICK_CHANGE_STATES: readonly NamedState[] = [
  {
    id: 'change-button',
    name: 'Change image button',
    description:
      'A button in the corner of the preview opens the menu; it is a step lighter while the menu is open.',
    sample: (
      <span className="inline-flex h-9 items-center rounded-md border border-white/30 bg-neutral-950 px-3 text-sm font-medium text-neutral-50">
        Change image
      </span>
    ),
  },
  {
    id: 'menu-open',
    name: 'Menu open',
    description:
      'The menu lists the library with a check on the picture in use, then Upload image… and Remove image; Escape closes it and gives the keyboard back to the button.',
    sample: (
      <div className="flex w-full flex-col rounded-xl border border-white/10 bg-neutral-900 p-1 text-sm text-neutral-100">
        <span className="flex items-center gap-1.5 px-3 py-1.5">
          <CheckIcon className="size-3.5" />
          Dunes
        </span>
        <span className="px-3 py-1.5">Harbour</span>
        <span className="px-3 py-1.5">Upload image…</span>
      </div>
    ),
  },
  ...SHARED_STATES,
]

/** The states of the presets: the shared ones and the preset cards. */
export const PRESETS_STATES: readonly NamedState[] = [
  {
    id: 'preset-rest',
    name: 'Preset at rest',
    description:
      'A card with a thumbnail, a name and what it sets: the colours and the opacity. A preset is a radio choice.',
    sample: (
      <div className="flex w-full items-center gap-3 rounded-lg border border-white/15 bg-neutral-950 p-2 text-sm text-neutral-100">
        <span
          className="block h-12 w-16 rounded ring-1 ring-white/10 ring-inset"
          style={{ backgroundImage: SAMPLE_DUNES, backgroundSize: 'cover' }}
        />
        <span>
          Dusk
          <br />
          Dark · 60% opacity
        </span>
      </div>
    ),
  },
  {
    id: 'preset-chosen',
    name: 'Preset in use',
    description:
      'The preset whose picture, colours and opacity all match the settings has a white border and a lighter fill.',
    sample: (
      <div className="flex w-full items-center gap-3 rounded-lg border border-white bg-white/10 p-2 text-sm text-neutral-100">
        <span
          className="block h-12 w-16 rounded ring-1 ring-white/10 ring-inset"
          style={{ backgroundImage: SAMPLE_DUNES, backgroundSize: 'cover' }}
        />
        <span>
          Dusk
          <br />
          Dark · 60% opacity
        </span>
      </div>
    ),
  },
  {
    id: 'preset-custom',
    name: 'Custom look',
    description:
      'The fourth card. Changing the picture or the opacity by hand leaves no preset in use, and this card takes the white border and the picture in use; while a preset is in use it is dashed and empty. It is never pressed.',
    sample: (
      <div className="flex w-full items-center gap-3 rounded-lg border border-white bg-white/10 p-2 text-sm text-neutral-100">
        <span
          className="block h-12 w-16 rounded ring-1 ring-white/10 ring-inset"
          style={{ backgroundImage: SAMPLE_DUNES, backgroundSize: 'cover' }}
        />
        <span>
          Custom look
          <br />
          Made by the settings below
        </span>
      </div>
    ),
  },
  ...SHARED_STATES,
]
