import { Radio } from '@base-ui/react/radio'
import { RadioGroup } from '@base-ui/react/radio-group'
import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'

import { useWell } from './use-well.ts'
import {
  WELL_TILE_CLASS,
  WELL_TILE_THUMB_CLASS,
  WELL_TILES_CLASS,
} from './well-class-names.ts'
import { currentImageOf } from './background-model.ts'
import { GALLERY_STATES } from './well-states.tsx'
import {
  ChooseButtons,
  ImageWell,
  IntakeInput,
  LayoutRow,
  OpacityRow,
  PreviewWindow,
  WellHint,
  WellPage,
  WellStatus,
} from './WellParts.tsx'

/**
 * Image well, Gallery: the current picture stands at the top as the image well (a press, a drop or a paste takes a new
 * one), and under it a library of thumbnails, each with its name. The first tile is None, then the sample pictures and
 * every picture the reader added, and the last tile adds one: it opens the chooser and takes a dropped picture too. The
 * tiles are one radio group, so the arrow keys move between them and a press chooses one. The image layout and the
 * opacity stand under the library, and the preview follows each choice.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `image-well--gallery`. The state a
 * specimen starts in makes no difference to the settings, so it takes no props.
 *
 * @returns The page with the settings, the preview and the key of states.
 *
 * @example
 * ```tsx
 * <Gallery />
 * ```
 */
export default function Gallery(): ReactElement {
  const { state, dispatch, intake, hintId } = useWell()
  return (
    <AppScreen>
      <WellPage
        lead="Choose a picture from the library, or add one by pressing Add image or dropping a picture on it."
        preview={<PreviewWindow state={state} />}
        settings={
          <>
            <IntakeInput intake={intake} />
            <h2 className="text-base font-semibold text-neutral-50">
              Background image
            </h2>
            <ImageWell
              dispatch={dispatch}
              hintId={hintId}
              intake={intake}
              size="large"
              state={state}
            />
            <WellHint id={hintId} />
            <h3 className="text-sm font-medium text-neutral-100">
              Your images
            </h3>
            <div className={WELL_TILES_CLASS}>
              <RadioGroup
                aria-label="Your images"
                className="contents"
                onValueChange={(value) => {
                  dispatch({
                    type: 'choose',
                    id: value === 'none' ? null : value,
                  })
                }}
                value={currentImageOf(state)?.id ?? 'none'}
              >
                <Radio.Root className={WELL_TILE_CLASS} value="none">
                  <span className={`${WELL_TILE_THUMB_CLASS} bg-neutral-800`} />
                  None
                </Radio.Root>
                {state.images.map((image) => (
                  <Radio.Root
                    className={WELL_TILE_CLASS}
                    key={image.id}
                    value={image.id}
                  >
                    <span
                      className={WELL_TILE_THUMB_CLASS}
                      style={{
                        backgroundImage: image.css,
                        backgroundSize: 'cover',
                      }}
                    />
                    <span className="truncate">{image.name}</span>
                  </Radio.Root>
                ))}
              </RadioGroup>
              <button
                className={`${WELL_TILE_CLASS} border-dashed data-drag-over:border-solid data-drag-over:border-white`}
                data-drag-over={intake.isDragOver ? '' : undefined}
                onClick={intake.choose}
                type="button"
                {...intake.dropProps}
              >
                <span
                  aria-hidden="true"
                  className={`${WELL_TILE_THUMB_CLASS} bg-neutral-900 text-center text-xl leading-14`}
                >
                  +
                </span>
                Add image
              </button>
            </div>
            <ChooseButtons dispatch={dispatch} intake={intake} state={state} />
            <LayoutRow dispatch={dispatch} state={state} />
            <OpacityRow dispatch={dispatch} state={state} />
            <WellStatus state={state} />
          </>
        }
        states={GALLERY_STATES}
        title="Appearance"
      />
    </AppScreen>
  )
}
