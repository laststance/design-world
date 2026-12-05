import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'

import { useWell } from './use-well.ts'
import { PREVIEW_STATES } from './well-states.tsx'
import {
  IntakeInput,
  LayoutRow,
  OpacityRow,
  PositionRow,
  PreviewWindow,
  ThumbnailRow,
  WellPage,
  WellStatus,
} from './WellParts.tsx'

/**
 * Image well, Preview: the settings stand beside a live preview of the window that stays as large as the page allows,
 * for the reader who composes the picture by eye. The picture is the image well (a press, a drop or a paste takes a new
 * one), and the settings are the image layout (Fill, Fit, Tile), the image position (Left, Center, Right, Top, Bottom)
 * and the opacity of the panes; each one moves the preview as it changes. On a phone the settings go under the preview.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `image-well--preview`. The state a
 * specimen starts in makes no difference to the settings, so it takes no props.
 *
 * @returns The page with the preview, the settings and the key of states.
 *
 * @example
 * ```tsx
 * <Preview />
 * ```
 */
export default function Preview(): ReactElement {
  const { state, dispatch, intake, hintId } = useWell()
  return (
    <AppScreen>
      <WellPage
        isPreviewFirst
        lead="Compose the background by eye: choose a layout, push the picture to a side, and lower the opacity until the picture shows through."
        preview={<PreviewWindow state={state} />}
        settings={
          <>
            <IntakeInput intake={intake} />
            <h2 className="text-base font-semibold text-neutral-50">
              Compose your background
            </h2>
            <ThumbnailRow
              dispatch={dispatch}
              hintId={hintId}
              intake={intake}
              state={state}
            />
            <LayoutRow dispatch={dispatch} state={state} />
            <PositionRow dispatch={dispatch} state={state} />
            <OpacityRow dispatch={dispatch} state={state} />
            <WellStatus state={state} />
          </>
        }
        states={PREVIEW_STATES}
        title="Appearance"
      />
    </AppScreen>
  )
}
