import type { ReactElement } from 'react'

import type { NamedState } from '../shared/StateKeyList.tsx'

import {
  PINNED_ROW_CLASS,
  SAMPLE_BACKDROP_CLASS,
  SAMPLE_GROUP_CLASS,
  SAMPLE_OPENER_CLASS,
  SAMPLE_ROW_CLASS,
  SAMPLE_WIDE_FRAME_CLASS,
  SAMPLE_WIDE_SHEET_CLASS,
} from './class-names.ts'

/** One row of a sample sheet: its words and the look the pointer, the keyboard or the choice holds it in. */
interface MiniRow {
  /** The row's words. */
  readonly label: string
  /** The look it is held in: a key of {@link PINNED_ROW_CLASS}. */
  readonly look: keyof typeof PINNED_ROW_CLASS
}

/** What {@link MiniSheet} draws. */
interface MiniSheetProps {
  /** The title line above the choices; none for a sheet whose opener is its title. */
  readonly title?: string
  /** The choices, top to bottom. */
  readonly rows: readonly MiniRow[]
  /** The look the Cancel row is held in; at rest by default. */
  readonly cancelLook?: keyof typeof PINNED_ROW_CLASS
}

/**
 * A sheet drawn small and held still for the key of states: the choices in one rounded group and Cancel in a group of
 * its own, each row held in its look by plain classes. Nothing in it takes focus, because the key's samples are hidden
 * from assistive technology.
 *
 * @param props - The title, the rows and the look of Cancel.
 * @returns The sample sheet.
 */
function MiniSheet({
  title,
  rows,
  cancelLook = 'rest',
}: MiniSheetProps): ReactElement {
  return (
    <div className="flex w-full max-w-60 flex-col gap-1">
      <div className={SAMPLE_GROUP_CLASS}>
        {/* A sheet whose opener is its title leaves the title line out */}
        {title === undefined ? null : (
          <p className="px-2 py-1 text-center text-[13px] text-neutral-300">
            {title}
          </p>
        )}
        {rows.map((row) => (
          <div
            className={`${SAMPLE_ROW_CLASS} ${PINNED_ROW_CLASS[row.look]}`}
            key={row.label}
          >
            {row.label}
          </div>
        ))}
      </div>
      <div className={SAMPLE_GROUP_CLASS}>
        <div
          className={`${SAMPLE_ROW_CLASS} font-semibold ${PINNED_ROW_CLASS[cancelLook]}`}
        >
          Cancel
        </div>
      </div>
    </div>
  )
}

/**
 * The states of the action sheet, named. The sheets above show each of them as they are used; the key under them
 * holds each still beside its name and a sentence.
 */
export const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'closed',
    name: 'Closed',
    description:
      'Until its button is pressed the sheet is not in the page. The button that raises it stands where the thumb is.',
    sample: <span className={SAMPLE_OPENER_CLASS}>More</span>,
  },
  {
    id: 'open-plain',
    name: 'Open, no title',
    description:
      'The common sheet has only rows: the button just pressed is its title. Focus lands on the first row that does no harm.',
    sample: (
      <MiniSheet
        rows={[
          { label: 'Share link', look: 'focus' },
          { label: 'Duplicate', look: 'rest' },
        ]}
      />
    ),
  },
  {
    id: 'open-titled',
    name: 'Open, title and message',
    description:
      'When the choices need explaining the sheet grows a short title and a message, with the destructive row at the top.',
    sample: (
      <MiniSheet
        rows={[
          { label: 'Delete draft', look: 'destructive' },
          { label: 'Save draft', look: 'focus' },
        ]}
        title="Unsaved changes"
      />
    ),
  },
  {
    id: 'hover',
    name: 'Hover',
    description:
      'The pointer is over a row: its surface gets lighter. A touch screen has no hover.',
    sample: (
      <MiniSheet
        rows={[
          { label: 'Share link', look: 'rest' },
          { label: 'Duplicate', look: 'hover' },
        ]}
      />
    ),
  },
  {
    id: 'focus',
    name: 'Keyboard focus',
    description:
      'The Up and Down arrows, Home and End move between the rows, Cancel included. The row takes a white outline inside its edge.',
    sample: (
      <MiniSheet
        rows={[
          { label: 'Share link', look: 'rest' },
          { label: 'Duplicate', look: 'focus' },
        ]}
      />
    ),
  },
  {
    id: 'press',
    name: 'Press',
    description:
      'A mouse button or a finger is down on a row: its surface is at its lightest until it is let go.',
    sample: (
      <MiniSheet
        rows={[
          { label: 'Share link', look: 'rest' },
          { label: 'Duplicate', look: 'press' },
        ]}
      />
    ),
  },
  {
    id: 'destructive',
    name: 'Destructive row',
    description:
      'The choice that destroys something has rose words and stands first, as far from Cancel as a row can be.',
    sample: (
      <MiniSheet
        rows={[
          { label: 'Delete draft', look: 'destructive' },
          { label: 'Save draft', look: 'rest' },
        ]}
      />
    ),
  },
  {
    id: 'disabled',
    name: 'Disabled row',
    description:
      'A row that cannot be used now is dim and says why. It stays in the list and keeps its place for the arrow keys, and pressing it does nothing.',
    sample: (
      <MiniSheet
        rows={[
          { label: 'Share link', look: 'rest' },
          { label: 'Move to folder', look: 'disabled' },
        ]}
      />
    ),
  },
  {
    id: 'cancel',
    name: 'Cancel row',
    description:
      'Cancel is a card of its own at the bottom, in heavier type, so that it is never read as one more choice.',
    sample: (
      <MiniSheet
        cancelLook="focus"
        rows={[{ label: 'Share link', look: 'rest' }]}
      />
    ),
  },
  {
    id: 'backdrop',
    name: 'Backdrop press',
    description:
      'A press on the dimmed page cancels the sheet, as Escape and the Cancel row do, and the status line says which way it was.',
    sample: (
      <div className={SAMPLE_BACKDROP_CLASS}>
        <span>Press here</span>
        <span className="text-neutral-300">Cancelled. Nothing changed.</span>
      </div>
    ),
  },
  {
    id: 'long-label',
    name: 'Long label',
    description:
      'A long label wraps inside its row, and the row grows to hold it. The sheet never scrolls sideways.',
    sample: (
      <MiniSheet
        rows={[
          {
            label: 'Export as PDF with comments and tracked changes',
            look: 'rest',
          },
        ]}
      />
    ),
  },
  {
    id: 'wide',
    name: 'Wide window',
    description:
      'On a wide window the sheet keeps the width of a phone and sits near the bottom edge, so that its rows never stretch across the screen.',
    sample: (
      <div className={SAMPLE_WIDE_FRAME_CLASS}>
        <div className={SAMPLE_WIDE_SHEET_CLASS}>
          <span>Share link</span>
          <span>Duplicate</span>
          <span className="font-semibold">Cancel</span>
        </div>
      </div>
    ),
  },
]

/** The sentence under the States heading: what the key is of, and where the live thing is. */
export const STATES_INTRO =
  'Every state of the action sheet, held still and named. Use the buttons above to see each one as it happens.'
