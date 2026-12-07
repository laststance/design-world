import { Radio } from '@base-ui/react/radio'
import { RadioGroup } from '@base-ui/react/radio-group'
import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'

import { activePresetIdOf, PRESETS } from './background-model.ts'
import { useWell } from './use-well.ts'
import {
  WELL_CUSTOM_LOOK_CLASS,
  WELL_CUSTOM_LOOK_EMPTY_THUMB_CLASS,
  WELL_PRESET_CLASS,
  WELL_PRESET_THUMB_CLASS,
} from './well-class-names.ts'
import { PRESETS_STATES } from './well-states.tsx'
import {
  IntakeInput,
  LayoutRow,
  OpacityRow,
  PreviewWindow,
  ThumbnailRow,
  WellPage,
  WellStatus,
} from './WellParts.tsx'

/** The value of the fourth card of the looks: the one that the settings below make, which no press chooses. */
const CUSTOM_LOOK_ID = 'custom'

/**
 * Image well, Presets: three looks, each a card with a thumbnail, a name and what it sets (the colours and the opacity of
 * the panes). One press changes the picture, the colours and the opacity together, and the preview follows. The cards are
 * one radio group, and the one whose picture, colours and opacity all match the settings is the one in use; changing the
 * picture or the opacity by hand leaves the look custom, which a fourth card, "Custom look", says: it is dashed and empty
 * while a preset is in use, and solid and checked, with the picture in use, once the settings match none. It is never
 * pressed, so it is off for the keyboard and the pointer. Under the four cards, in Customise, stand the image well (a
 * press, a drop or a paste takes a new picture), Choose image…, Remove image, the image layout and the opacity.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `image-well--presets`. The state a
 * specimen starts in makes no difference to the settings, so it takes no props.
 *
 * @returns The page with the settings, the preview and the key of states.
 *
 * @example
 * ```tsx
 * <Presets />
 * ```
 */
export default function Presets(): ReactElement {
  const { state, dispatch, intake, hintId } = useWell()
  const activeId = activePresetIdOf(state)
  const imageInUse = state.images.find((image) => image.id === state.imageId)
  return (
    <AppScreen>
      <WellPage
        lead="Press a look: it sets the picture, the colours and the opacity together. Then change any of them by hand."
        preview={<PreviewWindow state={state} />}
        settings={
          <>
            <IntakeInput intake={intake} />
            <h2 className="text-base font-semibold text-neutral-50">
              Make yourself at home
            </h2>
            <RadioGroup
              aria-label="Looks"
              className="flex flex-col gap-2"
              onValueChange={(id) => {
                dispatch({ type: 'preset', id })
              }}
              value={activeId ?? CUSTOM_LOOK_ID}
            >
              {PRESETS.map((preset) => (
                <Radio.Root
                  className={WELL_PRESET_CLASS}
                  key={preset.id}
                  value={preset.id}
                >
                  <span
                    className={WELL_PRESET_THUMB_CLASS}
                    style={{
                      backgroundImage:
                        state.images.find(
                          (image) => image.id === preset.imageId,
                        )?.css ?? 'none',
                      backgroundSize: 'cover',
                    }}
                  />
                  <span className="flex flex-col">
                    <span className="font-medium">{preset.name}</span>
                    <span className="text-xs text-neutral-300">
                      {preset.theme === 'dark' ? 'Dark' : 'Light'} ·{' '}
                      {preset.opacity}% opacity
                    </span>
                  </span>
                </Radio.Root>
              ))}
              <Radio.Root
                className={WELL_CUSTOM_LOOK_CLASS}
                disabled
                value={CUSTOM_LOOK_ID}
              >
                <span
                  className={
                    activeId === null
                      ? WELL_PRESET_THUMB_CLASS
                      : WELL_CUSTOM_LOOK_EMPTY_THUMB_CLASS
                  }
                  style={
                    activeId === null
                      ? {
                          backgroundImage: imageInUse?.css ?? 'none',
                          backgroundSize: 'cover',
                        }
                      : undefined
                  }
                />
                <span className="flex flex-col">
                  <span className="font-medium">Custom look</span>
                  <span className="text-xs text-neutral-300">
                    {activeId === null
                      ? 'Made by the settings below'
                      : 'Change a setting below'}
                  </span>
                </span>
              </Radio.Root>
            </RadioGroup>
            <h3 className="text-sm font-medium text-neutral-100">Customise</h3>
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
        states={PRESETS_STATES}
        title="Appearance"
      />
    </AppScreen>
  )
}
