import { MiniDialogButton, MiniDialogCard } from '../shared/MiniDialogCard.tsx'
import { CheckIcon } from '../shared/popup-icons.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import {
  SAMPLE_FIELD_CLASS,
  SAMPLE_FIELD_MATCHED_CLASS,
  SAMPLE_RESULT_CLASS,
} from './class-names.ts'

/**
 * The states of the confirmation dialog, named. The dialogs above show each of them as they are used; the key under
 * them holds each still beside its name and a sentence.
 */
export const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'closed',
    name: 'Closed',
    description:
      'Until its button is pressed the confirmation is not in the page, and the action has not started.',
    sample: (
      <MiniDialogButton look="rest" tone="quiet">
        Delete project
      </MiniDialogButton>
    ),
  },
  {
    id: 'open-plain',
    name: 'Open, plain confirm',
    description:
      'A change that can be undone by the new owner asks with a light confirm button named for the action. Focus starts on Cancel.',
    sample: (
      <MiniDialogCard
        body="Alex Sample becomes the owner."
        title="Transfer ownership of Ploverpip Notes?"
      >
        <MiniDialogButton look="focus" tone="quiet">
          Cancel
        </MiniDialogButton>
        <MiniDialogButton look="rest" tone="strong">
          Transfer ownership
        </MiniDialogButton>
      </MiniDialogCard>
    ),
  },
  {
    id: 'open-danger',
    name: 'Open, danger confirm',
    description:
      'A change that cannot be taken back turns the confirm button rose and names the safe answer for what it is: Keep project.',
    sample: (
      <MiniDialogCard
        body="48 notes are removed for good."
        title="Delete Ploverpip Notes?"
      >
        <MiniDialogButton look="rest" tone="quiet">
          Keep project
        </MiniDialogButton>
        <MiniDialogButton look="rest" tone="danger">
          Delete project
        </MiniDialogButton>
      </MiniDialogCard>
    ),
  },
  {
    id: 'gate-off',
    name: 'Confirm off, name not typed',
    description:
      'The confirm is dashed and dim, and a line says what turns it on. It stays focusable and presses nothing.',
    sample: (
      <MiniDialogCard title="Delete Ploverpip Notes?">
        <span className={SAMPLE_FIELD_CLASS}>ploverpip</span>
        <MiniDialogButton look="disabled" tone="danger">
          Delete project
        </MiniDialogButton>
      </MiniDialogCard>
    ),
  },
  {
    id: 'gate-on',
    name: 'Confirm on, name matches',
    description:
      'When the typed name matches the field turns green, a line says so, and the confirm takes its colour and its press.',
    sample: (
      <MiniDialogCard title="Delete Ploverpip Notes?">
        <span className={SAMPLE_FIELD_MATCHED_CLASS}>ploverpip-notes</span>
        <MiniDialogButton look="rest" tone="danger">
          Delete project
        </MiniDialogButton>
      </MiniDialogCard>
    ),
  },
  {
    id: 'tick',
    name: 'Box ticked',
    description:
      'A box can be the gate instead of a name: its whole row is the target, and ticking it turns the confirm on.',
    sample: (
      <MiniDialogCard title="Remove 6 members?">
        <span className="flex items-center gap-1.5 text-xs text-neutral-100">
          <span className="inline-flex size-4 items-center justify-center rounded-sm bg-white text-neutral-950">
            <CheckIcon className="size-3" />
          </span>
          I understand.
        </span>
        <MiniDialogButton look="rest" tone="danger">
          Remove 6 members
        </MiniDialogButton>
      </MiniDialogCard>
    ),
  },
  {
    id: 'hover',
    name: 'Hover',
    description:
      'The pointer is over the confirm button: its surface gets lighter. A touch screen has no hover.',
    sample: (
      <MiniDialogCard title="Delete Ploverpip Notes?">
        <MiniDialogButton look="hover" tone="danger">
          Delete project
        </MiniDialogButton>
      </MiniDialogCard>
    ),
  },
  {
    id: 'focus',
    name: 'Keyboard focus',
    description:
      'Tab onto the confirm button: a white ring stands off its edge. Enter or Space presses it, and so does Enter in the name field.',
    sample: (
      <MiniDialogCard title="Delete Ploverpip Notes?">
        <MiniDialogButton look="focus" tone="danger">
          Delete project
        </MiniDialogButton>
      </MiniDialogCard>
    ),
  },
  {
    id: 'press',
    name: 'Press',
    description:
      'A mouse button or a finger is down on the confirm button: its surface is at its darkest until it is let go.',
    sample: (
      <MiniDialogCard title="Delete Ploverpip Notes?">
        <MiniDialogButton look="press" tone="danger">
          Delete project
        </MiniDialogButton>
      </MiniDialogCard>
    ),
  },
  {
    id: 'loading',
    name: 'Loading',
    description:
      'After the confirm press both buttons go dim and dashed, the confirm says what is happening, and a second press does nothing.',
    sample: (
      <MiniDialogCard title="Delete Ploverpip Notes?">
        <MiniDialogButton look="disabled" tone="quiet">
          Keep project
        </MiniDialogButton>
        <MiniDialogButton look="disabled" tone="danger">
          Deleting…
        </MiniDialogButton>
      </MiniDialogCard>
    ),
  },
  {
    id: 'result',
    name: 'Result line',
    description:
      'The dialog closes, focus goes back to its opener, and a live region under the settings says what changed.',
    sample: <p className={SAMPLE_RESULT_CLASS}>Ploverpip Notes was deleted.</p>,
  },
  {
    id: 'cancelled',
    name: 'Cancelled',
    description:
      'Cancel, Escape and the safe button leave everything as it was, and the same line says nothing changed.',
    sample: (
      <p className={SAMPLE_RESULT_CLASS}>
        Nothing changed: Ploverpip Notes was kept.
      </p>
    ),
  },
]

/** The sentence under the States heading: what the key is of, and where the live thing is. */
export const STATES_INTRO =
  'Every state of the confirmation dialog, held still and named. Use the buttons above to see each one as it happens.'
