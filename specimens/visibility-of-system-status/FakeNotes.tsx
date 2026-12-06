import type { ReactElement } from 'react'

import {
  DIALOG_BUTTON_CLASS,
  DIALOG_CLASS,
  FIELD_CLASS,
  FIELD_TONE,
  NOTES_CLASS,
  NOTES_LIST_CLASS,
  NOTE_CLASS,
  NOTE_TITLE_CLASS,
  SCRIM_CLASS,
  TEXT_BAR_CLASS,
} from './takeover-class-names.ts'
import type { PageFrame } from './takeover-model.ts'

/** What {@link FakeNotes} draws. */
interface FakeNotesProps {
  /** What the page shows at this moment of the job. */
  readonly frame: PageFrame
}

/**
 * The made-up notes app the assistant drives: a list of notes, the open note with its title, and, while the job is at
 * the rename step, a dialog whose field fills one letter at a time and whose Save button dims and says it is saving.
 *
 * It is a picture of a page: the take-over specimen hides it from assistive technology and makes it inert, so that no
 * part of it is a Tab stop, and says the same in words in the strip.
 *
 * @param props - The page's frame.
 * @returns The page.
 *
 * @example
 * ```tsx
 * <FakeNotes frame={frameOf(10)} />
 * ```
 */
export function FakeNotes({ frame }: FakeNotesProps): ReactElement {
  return (
    <div className={NOTES_CLASS}>
      <div className={NOTES_LIST_CLASS}>
        <span className={`${TEXT_BAR_CLASS} w-4/5`} />
        <span className={`${TEXT_BAR_CLASS} w-3/5`} />
        <span className={`${TEXT_BAR_CLASS} w-2/3`} />
        <span className={`${TEXT_BAR_CLASS} w-1/2`} />
      </div>
      <div className={NOTE_CLASS}>
        <p className={NOTE_TITLE_CLASS}>{frame.title}</p>
        <span className={`${TEXT_BAR_CLASS} w-full`} />
        <span className={`${TEXT_BAR_CLASS} w-5/6`} />
        <span className={`${TEXT_BAR_CLASS} w-2/3`} />
      </div>
      {/* The dialog stands over the page while the job is at the rename step */}
      {frame.isDialogOpen ? (
        <div className={SCRIM_CLASS}>
          <div className={DIALOG_CLASS}>
            <p className="text-base leading-6 font-semibold">Rename note</p>
            <div
              className={`${FIELD_CLASS} ${frame.step === 'type' ? FIELD_TONE.focused : FIELD_TONE.resting}`}
            >
              <span>{frame.typed}</span>
              {/* The caret stands where the next letter goes, while the assistant types */}
              {frame.step === 'type' ? (
                <span className="tk-caret ml-px inline-block h-5 w-0.5 bg-sky-300" />
              ) : null}
            </div>
            <div className="flex justify-end gap-2">
              <span className={`${DIALOG_BUTTON_CLASS} border border-white/20`}>
                Cancel
              </span>
              <span
                className={`${DIALOG_BUTTON_CLASS} ${frame.isSaving ? 'bg-emerald-900 text-emerald-100' : 'bg-emerald-600 text-white'}`}
              >
                {frame.isSaving ? 'Saving…' : 'Save'}
              </span>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}
