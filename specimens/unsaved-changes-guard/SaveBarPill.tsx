import { Button } from '@base-ui/react/button'
import type { ReactElement } from 'react'

import { CheckIcon } from '../shared/popup-icons.tsx'

import {
  BAR_CLASS,
  BAR_FACE_CLASS,
  BAR_MARK_CLASS,
  BAR_ROOM_CLASS,
  BAR_WORDS_CLASS,
  BLUR_CLASS,
  RESET_BUTTON_CLASS,
  SAVE_BUTTON_CLASS,
} from './save-class-names.ts'
import { BAR_LABEL } from './save-model.ts'
import type { BarView } from './save-model.ts'

/** What {@link SaveBarPill} draws. */
interface SaveBarPillProps {
  /** What the bar shows. */
  readonly view: BarView
  /** Called when the reader presses Reset. */
  readonly onReset: () => void
  /** Called when the reader presses Save. */
  readonly onSave: () => void
}

/**
 * The floating bar: a dark pill at the bottom of the window with a status label, a red Reset and a green Save. It has
 * two faces that stand on one another in one place: the unsaved face (its label and the two buttons) and the saved
 * face (a tick and the words that say the save worked). On a save the first fades out and the second fades in without
 * the eye moving. While a save runs the buttons dim and take no press (`aria-disabled`, so that a screen reader still
 * finds them), and with no name Save is off. A strip behind the bar blurs the content under it.
 *
 * The bar is always in the page and is invisible while it is not up, so no keyboard and no screen reader reaches it
 * then. It is a region, not a dialog: it never takes the focus from the field being edited.
 *
 * The save bar specimen draws it once, after its cards.
 *
 * @param props - What the bar shows and what its two buttons do.
 * @returns The strip behind the bar and the bar.
 *
 * @example
 * ```tsx
 * <SaveBarPill onReset={reset} onSave={save} view="unsaved" />
 * ```
 */
export function SaveBarPill({
  view,
  onReset,
  onSave,
}: SaveBarPillProps): ReactElement {
  const isUp = view !== 'hidden'
  const isSaving = view === 'saving'
  return (
    <>
      <div
        aria-hidden="true"
        className={BLUR_CLASS}
        data-hidden={isUp ? undefined : ''}
      />
      <div className={BAR_ROOM_CLASS}>
        <div
          aria-label="Unsaved changes"
          className={BAR_CLASS}
          data-hidden={isUp ? undefined : ''}
          role="region"
        >
          <div
            className={BAR_FACE_CLASS}
            data-hidden={view === 'saved' || !isUp ? '' : undefined}
          >
            <span className={BAR_WORDS_CLASS}>
              <span
                aria-hidden="true"
                className="size-2.5 shrink-0 rounded-full bg-amber-300"
              />
              <span>
                {view === 'hidden' || view === 'saved'
                  ? BAR_LABEL.unsaved
                  : BAR_LABEL[view]}
              </span>
            </span>
            <Button
              className={RESET_BUTTON_CLASS}
              disabled={isSaving}
              focusableWhenDisabled
              onClick={onReset}
            >
              Reset
            </Button>
            <Button
              className={SAVE_BUTTON_CLASS}
              disabled={isSaving || view === 'blocked'}
              focusableWhenDisabled
              onClick={onSave}
            >
              Save
            </Button>
          </div>
          <div
            className={BAR_FACE_CLASS}
            data-hidden={view === 'saved' ? undefined : ''}
          >
            <span className={BAR_WORDS_CLASS}>
              <CheckIcon className={`${BAR_MARK_CLASS} text-emerald-300`} />
              <span>{BAR_LABEL.saved}</span>
            </span>
          </div>
        </div>
      </div>
    </>
  )
}
