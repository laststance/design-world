import { Dialog } from '@base-ui/react/dialog'
import { RadioGroup } from '@base-ui/react/radio-group'
import { useReducer, useRef } from 'react'
import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import { QUIET_BUTTON_CLASS } from '../shared/class-names.ts'
import { UiIcon } from '../shared/ui-icons.tsx'
import type { SpecimenProps } from '../specimen-state.ts'

import {
  BACKDROP_CLASS,
  BAR_CLASS,
  CLOSE_CLASS,
  DIALOG_BODY_CLASS,
  DIALOG_CLASS,
  DIALOG_FOOT_CLASS,
  DIALOG_HEAD_CLASS,
  DIALOG_TITLE_CLASS,
  GRID_CLASS,
  IN_FORCE_CLASS,
  OPEN_BUTTON_CLASS,
  PAGE_CLASS,
  PREVIEW_CLASS,
  PREVIEW_PHONE_CLASS,
  PREVIEW_SCALE_CLASS,
  PREVIEW_WIDE_CLASS,
  TITLE_CLASS,
  USE_BUTTON_CLASS,
} from './style-class-names.ts'
import {
  STYLES,
  initialPicker,
  labelOf,
  pickerReducer,
  styleOf,
} from './style-model.ts'
import { StyleCard } from './StyleCard.tsx'
import { StylePickerKey } from './StylePickerKey.tsx'
import { PhoneThumb, WideThumb } from './StyleThumbs.tsx'

/**
 * Choice cards, Style picker with previews: a modal dialog over a deck, whose grid of cards offers each style by its
 * result. Every card shows its name, its palette as six swatches and two thumbnails of the same sample content, a page
 * and a phone, so that the reader compares looks and not names; two styles share a name and differ in palette, and a
 * palette word parts them for a screen reader. The cards are one Base UI radio group, so the arrow keys move between them
 * and Tab stops once; the card under the pointer lifts to a lighter panel, and the chosen one has a border, a tint and a
 * drawn check. Use this style makes the choice the deck's; Cancel, Escape and Close forget it. The grid scrolls inside
 * the dialog and the head and foot stay in reach.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of
 * `choice-cards--style-picker-with-previews`. It starts with the dialog open, or shut.
 *
 * @param props - The state the specimen starts in.
 * @returns The page with the deck's preview, the dialog and the key of states.
 *
 * @example
 * ```tsx
 * <StylePicker initialState="open" />
 * ```
 */
export default function StylePicker({
  initialState,
}: SpecimenProps): ReactElement {
  const [state, dispatch] = useReducer(
    pickerReducer,
    initialState === 'open',
    initialPicker,
  )
  const applied = styleOf(state.appliedId)
  const openButtonRef = useRef<HTMLButtonElement>(null)
  return (
    <AppScreen inert={state.isOpen}>
      <div className={PAGE_CLASS}>
        <div className={BAR_CLASS}>
          <div>
            <h1 className={TITLE_CLASS}>Garden talk, a deck</h1>
            <p className={IN_FORCE_CLASS} role="status">
              Style in force: {labelOf(applied)}
            </p>
          </div>
          <button
            className={OPEN_BUTTON_CLASS}
            data-specimen-start=""
            onClick={() => {
              dispatch({ type: 'open' })
            }}
            ref={openButtonRef}
            type="button"
          >
            Choose a style
          </button>
        </div>
        <div className={PREVIEW_CLASS}>
          <span className={PREVIEW_WIDE_CLASS}>
            <span className={`${PREVIEW_SCALE_CLASS} block`}>
              <WideThumb colours={applied.colours} />
            </span>
          </span>
          <span className={PREVIEW_PHONE_CLASS}>
            <span className={`${PREVIEW_SCALE_CLASS} block`}>
              <PhoneThumb colours={applied.colours} />
            </span>
          </span>
        </div>
        <StylePickerKey />
      </div>
      <Dialog.Root
        onOpenChange={(open) => {
          // Any way of closing the dialog but Use this style forgets the choice
          if (!open) {
            dispatch({ type: 'cancel' })
          }
        }}
        open={state.isOpen}
      >
        <Dialog.Portal>
          <Dialog.Backdrop className={BACKDROP_CLASS} />
          <Dialog.Popup
            className={DIALOG_CLASS}
            data-specimen-overlay=""
            finalFocus={openButtonRef}
          >
            <div className={DIALOG_HEAD_CLASS}>
              <Dialog.Title className={DIALOG_TITLE_CLASS}>
                Choose a style
              </Dialog.Title>
              <Dialog.Close
                aria-label="Close the style picker"
                className={CLOSE_CLASS}
              >
                <UiIcon className="size-5" name="close" />
              </Dialog.Close>
            </div>
            <div className={DIALOG_BODY_CLASS}>
              <RadioGroup
                aria-label="Style"
                className={GRID_CLASS}
                onValueChange={(next) => {
                  dispatch({ type: 'pick', id: styleOf(String(next)).id })
                }}
                value={state.draftId}
              >
                {STYLES.map((style) => (
                  <StyleCard key={style.id} style={style} />
                ))}
              </RadioGroup>
            </div>
            <div className={DIALOG_FOOT_CLASS}>
              <button
                className={QUIET_BUTTON_CLASS}
                onClick={() => {
                  dispatch({ type: 'cancel' })
                }}
                type="button"
              >
                Cancel
              </button>
              <button
                className={USE_BUTTON_CLASS}
                onClick={() => {
                  dispatch({ type: 'apply' })
                }}
                type="button"
              >
                Use this style
              </button>
            </div>
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    </AppScreen>
  )
}
