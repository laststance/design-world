import type { ReactElement } from 'react'

import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import {
  PINNED_TILE_CLASS,
  SAMPLE_BAND_CLASS,
  SAMPLE_BIG_TILE_CLASS,
  SAMPLE_CAPTION_CLASS,
  SAMPLE_CONTROLS_CLASS,
  SAMPLE_COUNTER_CLASS,
  SAMPLE_FRAME_CLASS,
  SAMPLE_OFF_BUTTON_CLASS,
  SAMPLE_PICTURE_FRAME_CLASS,
  SAMPLE_PIP_CLASS,
  SAMPLE_PRESSED_BUTTON_CLASS,
  SAMPLE_SCROLL_BAR_CLASS,
  SAMPLE_SCRIM_CLASS,
  SAMPLE_SMALL_TILE_CLASS,
  SAMPLE_TILE_LEFT_CLASS,
  SAMPLE_VIEWER_CLASS,
  TONE_CLASS,
} from './gallery-class-names.ts'
import type { PictureTone } from './gallery-model.ts'
import { ZoomIcon } from './ZoomIcon.tsx'

/** The looks of the four small tiles of the closed picture, left to right. */
const CLOSED_TONES: readonly PictureTone[] = ['ember', 'tide', 'moss', 'dusk']

/**
 * The viewer of the open pictures: a scrim, a panel, the picture in its frame and a row of three small controls. A
 * zoomed viewer draws the picture larger than its frame, which clips it and shows a bar that scrolls.
 *
 * @param props - Whether the picture is drawn larger than its frame.
 * @returns The scrim and the panel, to stand inside a frame.
 *
 * @example
 * ```tsx
 * <ViewerSample isZoomed />
 * ```
 */
function ViewerSample({
  isZoomed,
}: {
  readonly isZoomed: boolean
}): ReactElement {
  return (
    <>
      <span className={SAMPLE_SCRIM_CLASS} />
      <span className={SAMPLE_VIEWER_CLASS}>
        <span className={SAMPLE_PICTURE_FRAME_CLASS}>
          {isZoomed ? (
            <>
              <span
                className={`absolute -top-2 -left-4 h-16 w-24 ${TONE_CLASS.ember}`}
              />
              <span className={SAMPLE_SCROLL_BAR_CLASS} />
            </>
          ) : (
            <span className={`absolute inset-0 ${TONE_CLASS.ember}`} />
          )}
        </span>
        <span className={SAMPLE_CONTROLS_CLASS}>
          <span className={SAMPLE_PIP_CLASS} />
          <span className={SAMPLE_PIP_CLASS} />
          <span className={SAMPLE_PIP_CLASS} />
        </span>
      </span>
    </>
  )
}

/**
 * A tile at its own size, held in one look by plain classes, for the state key.
 *
 * @param props - The look to hold: a key of {@link PINNED_TILE_CLASS}.
 * @returns The sample.
 *
 * @example
 * ```tsx
 * <TileSample look="hover" />
 * ```
 */
function TileSample({
  look,
}: {
  readonly look: keyof typeof PINNED_TILE_CLASS
}): ReactElement {
  return (
    <div className={SAMPLE_FRAME_CLASS} data-sample={look}>
      <span
        className={`${SAMPLE_BIG_TILE_CLASS} ${PINNED_TILE_CLASS[look]} ${TONE_CLASS.tide}`}
      >
        <span className={SAMPLE_CAPTION_CLASS}>Tide</span>
      </span>
    </div>
  )
}

/** The states of the gallery and its viewer that a reader reaches only by acting, each held still. */
const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'closed',
    name: 'Closed',
    description:
      'The tiles stand on the page with their captions, nothing lies over them, and the status line says closed.',
    sample: (
      <div className={SAMPLE_FRAME_CLASS} data-sample="closed">
        {CLOSED_TONES.map((tone, index) => (
          <span
            className={`${SAMPLE_SMALL_TILE_CLASS} ${SAMPLE_TILE_LEFT_CLASS[index] ?? ''} ${TONE_CLASS[tone]}`}
            key={tone}
          >
            <span className={SAMPLE_BAND_CLASS} />
          </span>
        ))}
      </div>
    ),
  },
  {
    id: 'open',
    name: 'Open',
    description:
      'The viewer lies over the page on a dark scrim with one picture, its counter and its controls; the page behind is inert.',
    sample: (
      <div className={SAMPLE_FRAME_CLASS} data-sample="open">
        <ViewerSample isZoomed={false} />
      </div>
    ),
  },
  {
    id: 'zoomed',
    name: 'Zoomed',
    description:
      'The picture is larger than its frame, which scrolls with the Arrow keys and keeps the focus ring.',
    sample: (
      <div className={SAMPLE_FRAME_CLASS} data-sample="zoomed">
        <ViewerSample isZoomed />
      </div>
    ),
  },
  {
    id: 'first',
    name: 'First picture',
    description:
      'Previous is off: it is drawn dashed and dimmer, and it stays on the Tab path so that a press does not drop focus.',
    sample: (
      <div className={SAMPLE_FRAME_CLASS} data-sample="first">
        <span className={`${SAMPLE_OFF_BUTTON_CLASS} left-[30px] w-[90px]`}>
          Previous
        </span>
        <span className={SAMPLE_COUNTER_CLASS}>1 of 8</span>
      </div>
    ),
  },
  {
    id: 'last',
    name: 'Last picture',
    description:
      'Next is off in the same way; Zoom out and Zoom in are off at the ends of the zoom.',
    sample: (
      <div className={SAMPLE_FRAME_CLASS} data-sample="last">
        <span className={`${SAMPLE_OFF_BUTTON_CLASS} left-[43px] w-16`}>
          Next
        </span>
        <span className={SAMPLE_COUNTER_CLASS}>8 of 8</span>
      </div>
    ),
  },
  {
    id: 'hover',
    name: 'Hover',
    description:
      'The pointer is over a tile or a button: its border turns white or lighter. A touch screen has no hover.',
    sample: <TileSample look="hover" />,
  },
  {
    id: 'focus',
    name: 'Focus',
    description:
      'The keys are on a tile or a button: a white outline stands off it.',
    sample: <TileSample look="focus" />,
  },
  {
    id: 'press',
    name: 'Press',
    description:
      'A button under a finger or a pressed mouse button turns darker than it is at rest.',
    sample: (
      <div className={SAMPLE_FRAME_CLASS} data-sample="press">
        <span className={SAMPLE_PRESSED_BUTTON_CLASS}>
          <ZoomIcon direction="in" />
        </span>
      </div>
    ),
  },
]

/**
 * The key under the gallery: every look of the tiles and the viewer, held still and named.
 *
 * Drawn by {@link GalleryOverlay}.
 *
 * @returns The key's section.
 *
 * @example
 * ```tsx
 * <GalleryStateKey />
 * ```
 */
export function GalleryStateKey(): ReactElement {
  return (
    <StateKeyList
      intro="Every look of the gallery and its viewer, held still and named. Make each one happen with the tiles above."
      states={NAMED_STATES}
    />
  )
}
