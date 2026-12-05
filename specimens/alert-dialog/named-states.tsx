import { DIALOG_NUDGE_TEXT } from '../shared/dialog-class-names.ts'
import { MiniDialogButton, MiniDialogCard } from '../shared/MiniDialogCard.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

/**
 * The states of the alert dialog, named. The dialogs above show each of them as they are used; the key under them holds
 * each still beside its name and a sentence.
 */
export const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'closed',
    name: 'Closed',
    description:
      'Until an opener is pressed the dialog is not in the page: Tab cannot reach it and a screen reader finds nothing.',
    sample: (
      <MiniDialogButton look="rest" tone="quiet">
        Close draft
      </MiniDialogButton>
    ),
  },
  {
    id: 'open-one',
    name: 'Open, one button',
    description:
      'An error the reader must acknowledge has one button, and focus lands on it. The title and the words are read when it opens.',
    sample: (
      <MiniDialogCard body="3 changes were not saved." title="Sync stopped">
        <MiniDialogButton look="focus" tone="strong">
          Got it
        </MiniDialogButton>
      </MiniDialogCard>
    ),
  },
  {
    id: 'open-two',
    name: 'Open, two buttons',
    description:
      'A question with a cost opens with focus on the safe answer, never on the one that cannot be taken back.',
    sample: (
      <MiniDialogCard body="214 unsaved words." title="Discard this draft?">
        <MiniDialogButton look="focus" tone="quiet">
          Keep editing
        </MiniDialogButton>
        <MiniDialogButton look="rest" tone="danger">
          Discard draft
        </MiniDialogButton>
      </MiniDialogCard>
    ),
  },
  {
    id: 'focus-danger',
    name: 'Focus on the danger button',
    description:
      'Tab moves to the second button, which gets the same white ring. Tab goes on round the dialog and never leaves it.',
    sample: (
      <MiniDialogCard title="Discard this draft?">
        <MiniDialogButton look="rest" tone="quiet">
          Keep editing
        </MiniDialogButton>
        <MiniDialogButton look="focus" tone="danger">
          Discard draft
        </MiniDialogButton>
      </MiniDialogCard>
    ),
  },
  {
    id: 'hover',
    name: 'Hover',
    description:
      'The pointer is over a button: its surface gets lighter. A touch screen has no hover.',
    sample: (
      <MiniDialogCard title="Discard this draft?">
        <MiniDialogButton look="rest" tone="quiet">
          Keep editing
        </MiniDialogButton>
        <MiniDialogButton look="hover" tone="danger">
          Discard draft
        </MiniDialogButton>
      </MiniDialogCard>
    ),
  },
  {
    id: 'press',
    name: 'Press',
    description:
      'A mouse button or a finger is down on a button: its surface is at its darkest until it is let go.',
    sample: (
      <MiniDialogCard title="Discard this draft?">
        <MiniDialogButton look="rest" tone="quiet">
          Keep editing
        </MiniDialogButton>
        <MiniDialogButton look="press" tone="danger">
          Discard draft
        </MiniDialogButton>
      </MiniDialogCard>
    ),
  },
  {
    id: 'working',
    name: 'Disabled while working',
    description:
      'After the danger answer both buttons go dashed and dim, and the label says what is happening. They keep the focus, so the keyboard does not lose its place.',
    sample: (
      <MiniDialogCard title="Discard this draft?">
        <MiniDialogButton look="disabled" tone="quiet">
          Keep editing
        </MiniDialogButton>
        <MiniDialogButton look="disabled" tone="danger">
          Discarding…
        </MiniDialogButton>
      </MiniDialogCard>
    ),
  },
  {
    id: 'outside-press',
    name: 'Press outside ignored',
    description:
      'A press on the dimmed page does not close an alert dialog. The card takes a ring and says so, because the question still needs an answer.',
    sample: (
      <MiniDialogCard nudge={DIALOG_NUDGE_TEXT} title="Discard this draft?">
        <MiniDialogButton look="rest" tone="quiet">
          Keep editing
        </MiniDialogButton>
      </MiniDialogCard>
    ),
  },
  {
    id: 'long-text',
    name: 'Long text',
    description:
      'A long title, a long file name and long labels wrap inside the card. The buttons stack on a narrow screen, and a long body scrolls above them.',
    sample: (
      <MiniDialogCard
        body="/imports/2026-12/team-handbook-final-copy-with-comments-v7.docx"
        title="The imported file differs from the one you have"
      >
        <MiniDialogButton look="rest" tone="quiet">
          Keep the original document
        </MiniDialogButton>
        <MiniDialogButton look="rest" tone="danger">
          Replace with the imported version
        </MiniDialogButton>
      </MiniDialogCard>
    ),
  },
]

/** The sentence under the States heading: what the key is of, and where the live thing is. */
export const STATES_INTRO =
  'Every state of the alert dialog, held still and named. Use the openers above to see each one as it happens.'
