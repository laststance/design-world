import { Menu } from '@base-ui/react/menu'
import { useState } from 'react'
import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import {
  MENU_ITEM_CLASS,
  MENU_MARK_CLASS,
  MENU_POPUP_CLASS,
  MENU_SEPARATOR_CLASS,
} from '../shared/popup-class-names.ts'
import { CheckIcon } from '../shared/popup-icons.tsx'

import { currentImageOf } from './background-model.ts'
import { useWell } from './use-well.ts'
import { WELL_CHANGE_CLASS } from './well-class-names.ts'
import { QUICK_CHANGE_STATES } from './well-states.tsx'
import {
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
 * Image well, Quick change: the picture in use stands large as the image well, and a Change image button in its corner opens
 * a menu with the library (a check on the picture in use), Upload image… and Remove image. The menu keeps the choice
 * next to its result: the arrows move through it, Enter chooses, Escape closes it with the keyboard back on the button.
 * The well also takes a dropped or pasted picture. The image layout and the opacity stand under it, and the preview
 * follows each choice.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `image-well--quick-change`. The state
 * a specimen starts in makes no difference to the settings, so it takes no props.
 *
 * @returns The page with the settings, the preview and the key of states.
 *
 * @example
 * ```tsx
 * <QuickChange />
 * ```
 */
export default function QuickChange(): ReactElement {
  const { state, dispatch, intake, hintId } = useWell()
  // The element inside the main area that the menu is drawn into
  const [popupHost, setPopupHost] = useState<HTMLDivElement | null>(null)
  return (
    <AppScreen>
      <div className="contents" ref={setPopupHost}>
        <WellPage
          lead="Press Change image in the corner of the picture to choose another one without leaving it."
          preview={<PreviewWindow state={state} />}
          settings={
            <>
              <IntakeInput intake={intake} />
              <h2 className="text-base font-semibold text-neutral-50">
                Background image
              </h2>
              <div className="relative">
                <ImageWell
                  dispatch={dispatch}
                  hintId={hintId}
                  intake={intake}
                  size="large"
                  state={state}
                />
                <Menu.Root>
                  <Menu.Trigger className={WELL_CHANGE_CLASS}>
                    Change image
                  </Menu.Trigger>
                  <Menu.Portal container={popupHost}>
                    <Menu.Positioner align="end" sideOffset={6}>
                      <Menu.Popup
                        className={MENU_POPUP_CLASS}
                        data-specimen-overlay=""
                      >
                        <Menu.RadioGroup
                          aria-label="Your images"
                          onValueChange={(value) => {
                            dispatch({ type: 'choose', id: value })
                          }}
                          value={currentImageOf(state)?.id ?? ''}
                        >
                          {state.images.map((image) => (
                            <Menu.RadioItem
                              className={MENU_ITEM_CLASS}
                              key={image.id}
                              value={image.id}
                            >
                              <span className={MENU_MARK_CLASS}>
                                <Menu.RadioItemIndicator>
                                  <CheckIcon />
                                </Menu.RadioItemIndicator>
                              </span>
                              {image.name}
                            </Menu.RadioItem>
                          ))}
                        </Menu.RadioGroup>
                        <Menu.Separator className={MENU_SEPARATOR_CLASS} />
                        <Menu.Item
                          className={MENU_ITEM_CLASS}
                          onClick={intake.choose}
                        >
                          Upload image…
                        </Menu.Item>
                        <Menu.Item
                          className={MENU_ITEM_CLASS}
                          disabled={currentImageOf(state) === undefined}
                          onClick={() => {
                            dispatch({ type: 'remove' })
                          }}
                        >
                          Remove image
                        </Menu.Item>
                      </Menu.Popup>
                    </Menu.Positioner>
                  </Menu.Portal>
                </Menu.Root>
              </div>
              <WellHint id={hintId} />
              <LayoutRow dispatch={dispatch} state={state} />
              <OpacityRow dispatch={dispatch} state={state} />
              <WellStatus state={state} />
            </>
          }
          states={QUICK_CHANGE_STATES}
          title="Appearance"
        />
      </div>
    </AppScreen>
  )
}
