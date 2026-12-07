import type { ReactElement, ReactNode } from 'react'

import { CheckIcon } from '../shared/popup-icons.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import {
  backdropStyleOf,
  initialWellState,
  PRESETS,
} from './background-model.ts'
import type { FitMode } from './background-model.ts'
import { SAMPLE_IMAGES } from './sample-images.ts'
import {
  SAMPLE_PRESET_CHOSEN_CLASS,
  SAMPLE_PRESET_CLASS,
  WELL_CHIP_CLASS,
  WELL_EMPTY_CLASS,
  WELL_ERROR_CLASS,
  WELL_PRESET_THUMB_CLASS,
  WELL_TILE_THUMB_CLASS,
} from './well-class-names.ts'

/** The sentence under the States heading of the five image-well variants. */
export const WELL_STATES_INTRO =
  'Every state of the well and its settings, held still and named. Use the settings above to see each one as it happens.'

/** How big a variant draws its well: a whole row (the gallery, the quick change), or a thumbnail (the other three). */
type WellSize = 'large' | 'small'

/**
 * The frame of a well in a sample: the same box as the real one, by size, with its state held on by plain classes. The
 * large well is a whole row; the small one is the 96 by 64px thumbnail of the compact, preview and presets variants.
 */
const SAMPLE_WELL_CLASS: Readonly<Record<WellSize, string>> = {
  large:
    'relative flex h-20 w-full items-end overflow-hidden rounded-[11px] border bg-neutral-900 text-sm text-neutral-100',
  small:
    'relative flex h-16 w-24 shrink-0 items-end overflow-hidden rounded-lg border bg-neutral-900 text-sm text-neutral-100',
}

/** The dunes picture, as a sample's backdrop. */
const SAMPLE_DUNES = SAMPLE_IMAGES[0]?.css ?? ''

/** What {@link SampleWell} draws. */
interface SampleWellProps {
  /** The size of the variant's well. */
  readonly size: WellSize
  /** The classes of the border and the fill, which carry the state. */
  readonly look: string
  /** Whether the well holds the sample picture. */
  readonly hasPicture: boolean
  /** What stands in it: a chip with the picture's name, or the words of an empty well; none in a small well that holds a picture. */
  readonly children?: ReactNode
}

/**
 * A well pinned in one state, for the state key. A small well stands beside the name of its picture, as the compact row
 * draws it, and has no chip: its name is read by assistive technology and shown beside it.
 *
 * @param props - The size, the classes of the state, whether it holds a picture and its words.
 * @returns The sample well.
 */
function SampleWell({
  size,
  look,
  hasPicture,
  children,
}: SampleWellProps): ReactElement {
  const well = (
    <div className={`${SAMPLE_WELL_CLASS[size]} ${look}`}>
      {hasPicture ? (
        <span
          className="absolute inset-0 bg-cover bg-center"
          style={{ backgroundImage: SAMPLE_DUNES }}
        />
      ) : null}
      {children}
    </div>
  )
  // A whole-row well stands alone
  if (size === 'large') {
    return well
  }
  return (
    <div className="flex items-center gap-3">
      {well}
      <p className="truncate text-sm font-medium text-neutral-50">
        {hasPicture ? 'Dunes' : 'No picture'}
      </p>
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
  const backdrop = backdropStyleOf({ ...initialWellState(), fit })
  return (
    <div
      className="h-16 w-28 rounded-lg border border-white/20"
      // A tile is 120px in a preview window of about 540px, a fifth of its width: in a 112px swatch it is 25px, so that the picture repeats as it does there
      style={
        fit === 'tile' ? { ...backdrop, backgroundSize: '25px' } : backdrop
      }
    />
  )
}

/**
 * The states of the well and of the file it refuses, drawn as the variant's own well is: a whole row with a chip (the
 * gallery and the quick change), or a thumbnail beside its name with no chip (the compact row, the preview and the
 * presets).
 *
 * @param size - The size of the variant's well.
 * @returns The named states.
 */
function wellStatesOf(size: WellSize): readonly NamedState[] {
  const isLarge = size === 'large'
  return [
    {
      id: 'well-empty',
      name: 'Empty well',
      description: isLarge
        ? 'No picture is in use: a dashed box says in words that an image can be dropped here or the box pressed.'
        : 'No picture is in use: a small dashed box and the name beside it say so in words, and a drop or a press gives it one.',
      sample: (
        <SampleWell
          hasPicture={false}
          look="border-dashed border-white/30"
          size={size}
        >
          <span className={WELL_EMPTY_CLASS}>
            {isLarge ? 'Drop an image here, or press to choose' : 'No picture'}
          </span>
        </SampleWell>
      ),
    },
    {
      id: 'well-filled',
      name: 'Well with a picture',
      description: isLarge
        ? 'The well shows the picture in use, with its name on a solid chip so that it reads over any picture.'
        : 'The well shows the picture in use as a thumbnail, and its name stands beside it.',
      sample: (
        <SampleWell hasPicture look="border-dashed border-white/30" size={size}>
          {isLarge ? <span className={WELL_CHIP_CLASS}>Dunes</span> : null}
        </SampleWell>
      ),
    },
    {
      id: 'well-hover',
      name: 'Well hover',
      description:
        'The pointer is over the well: its border turns white. A touch screen has no hover.',
      sample: (
        <SampleWell hasPicture look="border-dashed border-white" size={size}>
          {isLarge ? <span className={WELL_CHIP_CLASS}>Dunes</span> : null}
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
          size={size}
        >
          {isLarge ? <span className={WELL_CHIP_CLASS}>Dunes</span> : null}
        </SampleWell>
      ),
    },
    {
      id: 'well-drop',
      name: 'Drop target',
      description: isLarge
        ? 'A picture is being dragged over the well: its border turns solid white, its fill lightens and the chip says Drop to use this image.'
        : 'A picture is being dragged over the well: its border turns solid white and its fill lightens.',
      sample: (
        <SampleWell
          hasPicture
          look="border-solid border-white bg-white/10"
          size={size}
        >
          {isLarge ? (
            <span className={WELL_CHIP_CLASS}>Drop to use this image</span>
          ) : null}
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
  ]
}

/** The three layouts, which every one of the five variants has. */
const LAYOUT_STATES: readonly NamedState[] = [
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

/** The states every variant with a whole-row well has: the well, the file that is refused and the three layouts. */
const LARGE_WELL_STATES: readonly NamedState[] = [
  ...wellStatesOf('large'),
  ...LAYOUT_STATES,
]

/** The states every variant with a thumbnail well has: the thumbnail, the file that is refused and the three layouts. */
const SMALL_WELL_STATES: readonly NamedState[] = [
  ...wellStatesOf('small'),
  ...LAYOUT_STATES,
]

/** The states of the compact row: the shared ones only, since the row adds a thumbnail and two buttons. */
export const COMPACT_STATES: readonly NamedState[] = SMALL_WELL_STATES

/** The states of the gallery: the shared ones and the tiles. */
export const GALLERY_STATES: readonly NamedState[] = [
  {
    id: 'tile-rest',
    name: 'Tile at rest',
    description:
      'A thumbnail over its name, in a thin outlined box; a tile is a radio choice, so the arrow keys move between tiles.',
    sample: (
      <div className="flex w-24 flex-col gap-1 rounded-[11px] border border-white/15 bg-neutral-950 p-1.5 text-xs text-neutral-100">
        <span
          className={WELL_TILE_THUMB_CLASS}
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
      <div className="flex w-24 flex-col gap-1 rounded-[11px] border border-white bg-white/10 p-1.5 text-xs text-neutral-100">
        <span
          className={WELL_TILE_THUMB_CLASS}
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
      <div className="flex w-24 flex-col gap-1 rounded-[11px] border border-white/15 bg-neutral-950 p-1.5 text-xs text-neutral-100">
        <span className={`${WELL_TILE_THUMB_CLASS} bg-neutral-800`} />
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
      <div className="flex w-24 flex-col gap-1 rounded-[11px] border border-dashed border-white/30 bg-neutral-950 p-1.5 text-xs text-neutral-100">
        <span
          className={`${WELL_TILE_THUMB_CLASS} bg-neutral-900 text-center text-xl leading-14`}
        >
          +
        </span>
        Add image
      </div>
    ),
  },
  ...LARGE_WELL_STATES,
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
  ...SMALL_WELL_STATES,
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
  ...LARGE_WELL_STATES,
]

/** The first preset, Dusk: its picture is the harbour at night, and it sets dark panes at 60 per cent. */
const DUSK = PRESETS[0]

/** What {@link PresetCard} draws. */
interface PresetCardProps {
  /** Whether the card is the one in use: white edge and a lighter fill. */
  readonly isChosen: boolean
  /** The card's name. */
  readonly name: string
  /** The line under the name. */
  readonly words: string
  /** The CSS `background-image` of the thumbnail. */
  readonly picture: string
}

/**
 * A card of the presets held still: the thumbnail, the name and what it sets, in the live card's box.
 *
 * The three preset samples of the presets key draw it.
 *
 * @param props - Whether it is in use, its words and its picture.
 * @returns The sample card.
 *
 * @example
 * ```tsx
 * <PresetCard isChosen={false} name="Dusk" picture="none" words="Dark · 60% opacity" />
 * ```
 */
function PresetCard({
  isChosen,
  name,
  words,
  picture,
}: PresetCardProps): ReactElement {
  return (
    <div
      className={isChosen ? SAMPLE_PRESET_CHOSEN_CLASS : SAMPLE_PRESET_CLASS}
    >
      <span
        className={WELL_PRESET_THUMB_CLASS}
        style={{ backgroundImage: picture, backgroundSize: 'cover' }}
      />
      <span className="flex flex-col">
        <span className="font-medium">{name}</span>
        <span className="text-xs text-neutral-300">{words}</span>
      </span>
    </div>
  )
}

/** The picture of a preset, found in the library the variants start with: the live card draws the same one. */
function pictureOf(imageId: string | undefined): string {
  return SAMPLE_IMAGES.find((image) => image.id === imageId)?.css ?? ''
}

/** The line under a preset's name, as the live card writes it: the theme and the opacity. */
const DUSK_WORDS = `${DUSK?.theme === 'dark' ? 'Dark' : 'Light'} · ${String(DUSK?.opacity)}% opacity`

/** The states of the presets: the preset cards, the custom look and the thumbnail well, the file that is refused and the layouts. */
export const PRESETS_STATES: readonly NamedState[] = [
  {
    id: 'preset-rest',
    name: 'Preset at rest',
    description:
      'A card with a thumbnail, a name and what it sets: the colours and the opacity. A preset is a radio choice.',
    sample: (
      <PresetCard
        isChosen={false}
        name={DUSK?.name ?? 'Dusk'}
        picture={pictureOf(DUSK?.imageId)}
        words={DUSK_WORDS}
      />
    ),
  },
  {
    id: 'preset-chosen',
    name: 'Preset in use',
    description:
      'The preset whose picture, colours and opacity all match the settings has a white border and a lighter fill.',
    sample: (
      <PresetCard
        isChosen
        name={DUSK?.name ?? 'Dusk'}
        picture={pictureOf(DUSK?.imageId)}
        words={DUSK_WORDS}
      />
    ),
  },
  {
    id: 'preset-custom',
    name: 'Custom look',
    description:
      'The fourth card. Changing the picture or the opacity by hand leaves no preset in use, and this card takes the white border and the picture in use; while a preset is in use it is dashed and empty. It is never pressed.',
    sample: (
      <PresetCard
        isChosen
        name="Custom look"
        picture={SAMPLE_DUNES}
        words="Made by the settings below"
      />
    ),
  },
  ...SMALL_WELL_STATES,
]
