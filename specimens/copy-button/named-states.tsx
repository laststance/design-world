import type { ReactElement } from 'react'

import type { NamedState } from '../shared/StateKeyList.tsx'

import { PINNED_COPY_CLASS, SAMPLE_COPY_CLASS } from './class-names.ts'
import { PhaseIcon } from './copy-icons.tsx'
import type { CopyPhase } from './copy-model.ts'

/** What {@link CopySample} draws. */
interface CopySampleProps {
  /** The pinned look: a key of {@link PINNED_COPY_CLASS}. */
  readonly look: keyof typeof PINNED_COPY_CLASS
  /** The glyph's phase. */
  readonly phase: CopyPhase
  /** The words beside the glyph. */
  readonly words: string
}

/**
 * A copy button pinned in one state: the same glyph, words and surface as the real button, with the state held on by
 * plain classes instead of by the pointer, the keyboard or the clipboard. It is a picture, so it takes no focus.
 *
 * @param props - The look, the glyph's phase and the words.
 * @returns The sample.
 */
function CopySample({ look, phase, words }: CopySampleProps): ReactElement {
  return (
    <span className={`${SAMPLE_COPY_CLASS} ${PINNED_COPY_CLASS[look]}`}>
      <PhaseIcon phase={phase} />
      {words}
    </span>
  )
}

/**
 * The states of the copy button, named. The buttons above show each of them as they are used; the key under them holds
 * each still beside its name and a sentence.
 */
export const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'rest',
    name: 'Rest',
    description:
      'The copy glyph on a faint surface. The name says what is copied, so that the button still makes sense when it is read out of its row.',
    sample: <CopySample look="rest" phase="idle" words="Copy" />,
  },
  {
    id: 'hover',
    name: 'Hover',
    description:
      'The pointer is over the idle button: its surface gets lighter. A touch screen has no hover.',
    sample: <CopySample look="hover" phase="idle" words="Copy" />,
  },
  {
    id: 'focus',
    name: 'Keyboard focus',
    description:
      'Tab onto the button: a white outline stands off its edge. Space or Enter presses it, and the focus stays on the button after the press.',
    sample: <CopySample look="focus" phase="idle" words="Copy" />,
  },
  {
    id: 'press',
    name: 'Press',
    description:
      'A mouse button or a finger is down on the button: its surface is at its lightest until it is let go.',
    sample: <CopySample look="press" phase="idle" words="Copy" />,
  },
  {
    id: 'copying',
    name: 'Copying',
    description:
      'The text is on its way to the clipboard. A ring turns, the button says it is busy, and a second press is ignored. With reduced motion the ring stands still.',
    sample: <CopySample look="copying" phase="copying" words="Copying…" />,
  },
  {
    id: 'copied',
    name: 'Copied',
    description:
      'A tick and the word Copied on a green surface, and a polite live region says it once. After about two seconds the button goes back to rest by itself.',
    sample: <CopySample look="copied" phase="copied" words="Copied" />,
  },
  {
    id: 'failed',
    name: 'Failed',
    description:
      'The browser refused the clipboard. The button turns rose with a warning glyph, the text is selected, and the line under it says how to copy by hand: Ctrl+C or Command+C with a keyboard, a touch and hold with a finger.',
    sample: <CopySample look="failed" phase="failed" words="Copy failed" />,
  },
  {
    id: 'disabled',
    name: 'Disabled',
    description:
      'With nothing to copy yet the button is dashed and dim, and takes no focus. The words beside it say why.',
    sample: <CopySample look="disabled" phase="idle" words="Copy" />,
  },
]

/** The sentence under the States heading: what the key is of, and where the live thing is. */
export const STATES_INTRO =
  'Every state of the copy button, held still and named. Use the buttons above to see each one as it happens.'
