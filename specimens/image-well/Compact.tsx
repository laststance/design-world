import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'

import { useWell } from './use-well.ts'
import { COMPACT_STATES } from './well-states.tsx'
import {
  IntakeInput,
  LayoutRow,
  OpacityRow,
  PreviewWindow,
  ThumbnailRow,
  WellPage,
  WellStatus,
} from './WellParts.tsx'

/**
 * Image well, Compact: the smallest addition to a settings section. One row holds a thumbnail of the picture in use, which
 * is the image well (a press opens the file chooser, a picture dropped or pasted on it replaces the background, Delete
 * clears it), the picture's name, and Choose image… and Remove image buttons. Under it stand the image layout (Fill, Fit,
 * Tile) and the opacity of the panes, and a preview of the window beside the settings follows each change at once. A file
 * that is no PNG, JPEG or WebP picture, or is over 2 MB, is refused with the reason in words.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `image-well--compact`. The state a
 * specimen starts in makes no difference to the settings, so it takes no props.
 *
 * @returns The page with the settings, the preview and the key of states.
 *
 * @example
 * ```tsx
 * <Compact />
 * ```
 */
export default function Compact(): ReactElement {
  const { state, dispatch, intake, hintId } = useWell()
  return (
    <AppScreen>
      <WellPage
        lead="Press the thumbnail, drop a picture on it or paste one. The preview follows every change."
        preview={<PreviewWindow state={state} />}
        settings={
          <>
            <IntakeInput intake={intake} />
            <h2 className="text-base font-semibold text-neutral-50">
              Background image
            </h2>
            <ThumbnailRow
              dispatch={dispatch}
              hintId={hintId}
              intake={intake}
              state={state}
            />
            <LayoutRow dispatch={dispatch} state={state} />
            <OpacityRow dispatch={dispatch} state={state} />
            <WellStatus state={state} />
          </>
        }
        states={COMPACT_STATES}
        title="Appearance"
      />
    </AppScreen>
  )
}
