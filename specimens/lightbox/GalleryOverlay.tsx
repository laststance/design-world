import { Dialog } from '@base-ui/react/dialog'
import { useReducer, useState } from 'react'
import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import { RadioRow } from '../shared/RadioRow.tsx'
import type { SpecimenProps } from '../specimen-state.ts'

import {
  PICTURES,
  counterOf,
  initialViewerState,
  viewerReducer,
  zoomOf,
} from './gallery-model.ts'
import { GalleryStateKey } from './GalleryStateKey.tsx'
import { GalleryTiles } from './GalleryTiles.tsx'
import { ViewerPopup } from './ViewerPopup.tsx'

/** The two forms of the gallery: a grid of tiles, or one picture alone. */
type GalleryForm = 'tiles' | 'single'

/** The numbers of columns the grid can have, as the radio row's values. */
type ColumnCount = '2' | '4'

/** The choices of the form row. */
const FORM_CHOICES = [
  { value: 'tiles', label: 'Tiles' },
  { value: 'single', label: 'Single image' },
] as const satisfies readonly { value: GalleryForm; label: string }[]

/** The choices of the columns row. */
const COLUMN_CHOICES = [
  { value: '2', label: '2' },
  { value: '4', label: '4' },
] as const satisfies readonly { value: ColumnCount; label: string }[]

/**
 * Finds the id of the tile that holds a picture, which the viewer hands focus back to when it closes.
 *
 * @param index - The picture's place in the gallery.
 * @returns The tile's id.
 */
function tileIdOf(index: number): string {
  return `gallery-tile-${index}`
}

/**
 * Says what the viewer is doing, for the line under the gallery.
 *
 * @param isOpen - Whether the viewer is open.
 * @param title - The title of the picture it shows.
 * @param counter - The counter's words, or `null` in the single-image form.
 * @param zoom - How much larger than its own size the picture is drawn.
 * @returns The words.
 */
function viewerLine(
  isOpen: boolean,
  title: string,
  counter: string | null,
  zoom: number,
): string {
  // A closed viewer is named by one word
  if (!isOpen) {
    return 'closed'
  }
  const place = counter === null ? '' : `, ${counter}`
  return `open on ${title}${place}, zoom ${Math.round(zoom * 100)}%`
}

/**
 * Lightbox, Gallery overlay: a gallery of drawn tiles, each with its caption laid over its foot, and a viewer layered
 * above the page. The viewer shows one picture with Previous and Next (off at the first and the last picture), Zoom in
 * and Zoom out, a counter and a Close control; the arrow keys, Escape and a press on the dark area work too. The page
 * behind it is inert and does not scroll, and focus goes back to the tile of the picture last shown. The grid has two
 * columns or four, and a single-image form drops the counter and the arrows. A key under the page names each look.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `lightbox--gallery-overlay`.
 *
 * @param props - The state the specimen starts in: `open` draws the viewer open on the first picture.
 * @returns The fake application with its gallery and its viewer.
 *
 * @example
 * ```tsx
 * <GalleryOverlay initialState="closed" />
 * ```
 */
export default function GalleryOverlay({
  initialState,
}: SpecimenProps): ReactElement {
  const [form, setForm] = useState<GalleryForm>('tiles')
  const [columns, setColumns] = useState<ColumnCount>('4')
  const [viewer, dispatch] = useReducer(
    viewerReducer,
    undefined,
    (): ReturnType<typeof initialViewerState> => ({
      ...initialViewerState(PICTURES.length),
      isOpen: initialState === 'open',
    }),
  )
  const isSingle = form === 'single'
  const picture = PICTURES[viewer.index] ?? PICTURES[0]

  return (
    <Dialog.Root
      onOpenChange={(isOpen) => {
        // Escape, a press on the dark area and Close all arrive here as a change to closed
        if (!isOpen) {
          dispatch({ type: 'close' })
        }
      }}
      open={viewer.isOpen}
    >
      <AppScreen>
        <div className="flex flex-col gap-5 px-4 py-5 md:px-6">
          <h1 className="text-xl font-semibold text-neutral-50">
            Field photos
          </h1>
          <RadioRow
            choices={FORM_CHOICES}
            label="Gallery"
            onChange={(next) => {
              setForm(next)
              dispatch({
                type: 'set-total',
                total: next === 'single' ? 1 : PICTURES.length,
              })
            }}
            value={form}
          />
          {isSingle ? null : (
            <RadioRow
              choices={COLUMN_CHOICES}
              label="Columns"
              onChange={setColumns}
              value={columns}
            />
          )}
          <GalleryTiles
            columns={columns}
            onOpen={(index) => {
              dispatch({ type: 'open', index })
            }}
            pictures={isSingle ? PICTURES.slice(0, 1) : PICTURES}
            tileIdOf={tileIdOf}
          />
          <p className="text-sm text-neutral-300">
            Viewer:{' '}
            <strong className="text-neutral-50">
              {viewerLine(
                viewer.isOpen,
                picture?.title ?? '',
                counterOf(viewer),
                zoomOf(viewer),
              )}
            </strong>
          </p>
          <GalleryStateKey />
        </div>
      </AppScreen>
      <Dialog.Portal>
        {picture === undefined ? null : (
          <ViewerPopup
            dispatch={dispatch}
            isSingle={isSingle}
            picture={picture}
            tileIdOf={tileIdOf}
            viewer={viewer}
          />
        )}
      </Dialog.Portal>
    </Dialog.Root>
  )
}
