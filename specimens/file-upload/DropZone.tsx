import type { ChangeEvent, ReactElement, ReactNode } from 'react'

import {
  CHOOSE_BASE_CLASS,
  CHOOSE_CLASS,
  ZONE_CLASS,
  ZONE_HINT_CLASS,
  ZONE_TITLE_CLASS,
} from './class-names.ts'
import { FILE_INPUT_ATTRIBUTE } from './upload-dom.ts'
import { MAX_FILE_BYTES, MAX_FILES, formatSize } from './upload-model.ts'
import type { UploadPhase } from './upload-model.ts'
import { DROP_ZONE_ATTRIBUTE } from './use-file-intake.ts'
import type { ZoneHandlers } from './use-file-intake.ts'

/** The id of the real file input, which the Choose files label points at. */
const INPUT_ID = 'file-input'

/** The id of the zone's title, which names the zone as a group. */
const TITLE_ID = 'zone-title'

/** The id of the zone's hint, which the file input takes as its description. */
const HINT_ID = 'zone-hint'

/** What the zone says in large type for each phase of the specimen. */
const ZONE_TITLES: Readonly<Record<UploadPhase, string>> = {
  empty: 'Drop files here',
  rest: 'Drop more files here',
  uploading: 'Drop more files here',
  'drag-over': 'Release to add the files',
  disabled: 'The list is full',
}

/** What the zone's small print says while the list takes more files. */
const HINT_OPEN = `Images, PDFs and text files, up to ${formatSize(MAX_FILE_BYTES)} each, ${String(MAX_FILES)} files at most. You can also paste with Ctrl+V or Command+V.`

/** What the zone's small print says while the list is full. */
const HINT_FULL = 'Remove a file from the list to add another.'

/** What {@link ZoneFace} draws. */
interface ZoneFaceProps {
  /** What the zone is doing: it sets the title, the lit look and the dimmed look. */
  readonly phase: UploadPhase
  /** The Choose files control: the real input and its label, or a sample of the label. */
  readonly choose: ReactNode
  /** Whether the face carries the ids the real input points at; a sample leaves them out, so that no id repeats. */
  readonly hasIds: boolean
}

/**
 * The inside of the zone: its title, the word "or", the Choose files control and the small print. The real zone and
 * the samples of the state key both draw it.
 *
 * @param props - The phase and the control.
 * @returns The zone's content.
 */
function ZoneFace({ phase, choose, hasIds }: ZoneFaceProps): ReactElement {
  return (
    <>
      <p className={ZONE_TITLE_CLASS} id={hasIds ? TITLE_ID : undefined}>
        {ZONE_TITLES[phase]}
      </p>
      <p className="text-sm text-neutral-300">or</p>
      {choose}
      <p className={ZONE_HINT_CLASS} id={hasIds ? HINT_ID : undefined}>
        {phase === 'disabled' ? HINT_FULL : HINT_OPEN}
      </p>
    </>
  )
}

/** What {@link DropZone} takes. */
interface DropZoneProps {
  /** What the zone is doing. */
  readonly phase: UploadPhase
  /** The four drag handlers from {@link useFileIntake}. */
  readonly handlers: ZoneHandlers
  /** Called with the files the picker returned. */
  readonly onChoose: (event: ChangeEvent<HTMLInputElement>) => void
}

/**
 * The drop zone: a real `<input type="file" multiple>` that stays in the tab order and in the accessibility tree, with a
 * label drawn as the Choose files button, and the area that takes dropped files. The input is invisible and fills the
 * button's box, so that a browser scrolls to the button when the input takes focus, and a screen magnifier follows it. A full list disables the input
 * and dims the zone. Pointer and keyboard open the picker by the input; paste works anywhere on the page
 * ({@link useFileIntake}).
 *
 * The specimen draws it under its title.
 *
 * @param props - The phase, the drag handlers and the change handler.
 * @returns The zone.
 *
 * @example
 * ```tsx
 * <DropZone handlers={handlers} onChoose={onChoose} phase="empty" />
 * ```
 */
export function DropZone({
  phase,
  handlers,
  onChoose,
}: DropZoneProps): ReactElement {
  const isDisabled = phase === 'disabled'
  return (
    <div
      {...{ [DROP_ZONE_ATTRIBUTE]: '' }}
      {...handlers}
      aria-labelledby={TITLE_ID}
      className={ZONE_CLASS}
      data-disabled={isDisabled ? '' : undefined}
      data-drag-over={phase === 'drag-over' ? '' : undefined}
      role="group"
    >
      <ZoneFace
        choose={
          <span className="relative inline-flex">
            <input
              {...{ [FILE_INPUT_ATTRIBUTE]: '' }}
              aria-describedby={HINT_ID}
              className="peer pointer-events-none absolute inset-0 size-full opacity-0"
              disabled={isDisabled}
              id={INPUT_ID}
              multiple
              onChange={onChoose}
              type="file"
            />
            <label
              className={`${CHOOSE_BASE_CLASS} ${CHOOSE_CLASS}`}
              data-disabled={isDisabled ? '' : undefined}
              htmlFor={INPUT_ID}
            >
              Choose files
            </label>
          </span>
        }
        hasIds
        phase={phase}
      />
    </div>
  )
}

/** What {@link SampleZone} draws. */
interface SampleZoneProps {
  /** The id the sample carries as `data-sample`, which the end-to-end spec finds it by. */
  readonly id: string
  /** The phase the sample is pinned in. */
  readonly phase: UploadPhase
  /** The class list of the Choose files sample inside it. */
  readonly chooseClass: string
}

/**
 * A zone pinned in one phase, for the state key: the same face as the real zone with a stand-in for the control, which
 * holds no input and takes no focus.
 *
 * @param props - The sample's id, the phase and the control's class list.
 * @returns The sample zone.
 *
 * @example
 * ```tsx
 * <SampleZone chooseClass={PINNED_CHOOSE_CLASS.rest} id="drag-over" phase="drag-over" />
 * ```
 */
export function SampleZone({
  id,
  phase,
  chooseClass,
}: SampleZoneProps): ReactElement {
  return (
    <div
      className={ZONE_CLASS}
      data-sample={id}
      data-disabled={phase === 'disabled' ? '' : undefined}
      data-drag-over={phase === 'drag-over' ? '' : undefined}
    >
      <ZoneFace
        choose={
          <span
            className={`${CHOOSE_BASE_CLASS} ${chooseClass}`}
            data-disabled={phase === 'disabled' ? '' : undefined}
          >
            Choose files
          </span>
        }
        hasIds={false}
        phase={phase}
      />
    </div>
  )
}
