import { memo } from 'react'
import type { ReactElement } from 'react'

import { CheckIcon } from '../shared/popup-icons.tsx'
import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import {
  BAR_MARK_CLASS,
  BAR_WORDS_CLASS,
  PINNED_BUTTON_CLASS,
  SAMPLE_BAR_CLASS,
  SAMPLE_FACE_CLASS,
} from './save-class-names.ts'
import { BAR_LABEL } from './save-model.ts'

/** What {@link BarSample} draws. */
interface BarSampleProps {
  /** The words on the bar. */
  readonly label: string
  /** The pinned look of Reset. */
  readonly reset: string
  /** The pinned look of Save. */
  readonly save: string
}

/**
 * The bar held still in one state, in the flow of the key and not over the window. It is a picture, so it holds
 * nothing that takes focus.
 *
 * @param props - The words and the looks of the two buttons.
 * @returns The sample.
 *
 * @example
 * ```tsx
 * <BarSample label="Unsaved changes" reset={PINNED_BUTTON_CLASS.reset} save={PINNED_BUTTON_CLASS.save} />
 * ```
 */
function BarSample({ label, reset, save }: BarSampleProps): ReactElement {
  return (
    <div className={SAMPLE_BAR_CLASS}>
      <div className={SAMPLE_FACE_CLASS}>
        <span className={BAR_WORDS_CLASS}>
          <span className="size-2.5 shrink-0 rounded-full bg-amber-300" />
          <span>{label}</span>
        </span>
        <span className={reset}>Reset</span>
        <span className={save}>Save</span>
      </div>
    </div>
  )
}

/** The states of the bar, in the order a reader meets them. */
const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'clean',
    name: 'Clean',
    description:
      'Nothing differs from the last save, so no bar stands. Typing the saved value back brings this state again.',
    sample: (
      <p className="rounded-lg border border-dashed border-white/20 px-3 py-4 text-center text-sm text-neutral-300">
        No bar on the page
      </p>
    ),
  },
  {
    id: 'unsaved',
    name: 'Unsaved',
    description:
      'The first change raises the bar with a label, a red Reset and a green Save. A line that is a live region says it in words too.',
    sample: (
      <BarSample
        label={BAR_LABEL.unsaved}
        reset={PINNED_BUTTON_CLASS.reset}
        save={PINNED_BUTTON_CLASS.save}
      />
    ),
  },
  {
    id: 'focus',
    name: 'Focus',
    description:
      'A white ring stands off a button of the bar for the keyboard.',
    sample: (
      <BarSample
        label={BAR_LABEL.unsaved}
        reset={PINNED_BUTTON_CLASS.resetFocus}
        save={PINNED_BUTTON_CLASS.save}
      />
    ),
  },
  {
    id: 'press',
    name: 'Press',
    description: 'The button darkens and its words give a little while held.',
    sample: (
      <BarSample
        label={BAR_LABEL.unsaved}
        reset={PINNED_BUTTON_CLASS.resetPress}
        save={PINNED_BUTTON_CLASS.save}
      />
    ),
  },
  {
    id: 'blocked',
    name: 'Name needed',
    description:
      'With the name empty the bar stays, its label says what is missing, and Save is dimmed and takes no press.',
    sample: (
      <BarSample
        label={BAR_LABEL.blocked}
        reset={PINNED_BUTTON_CLASS.reset}
        save={PINNED_BUTTON_CLASS.dimmed}
      />
    ),
  },
  {
    id: 'saving',
    name: 'Saving',
    description:
      'Both buttons are dimmed and take no press, and the label says it is saving. The controls above are off.',
    sample: (
      <BarSample
        label={BAR_LABEL.saving}
        reset={PINNED_BUTTON_CLASS.resetDimmed}
        save={PINNED_BUTTON_CLASS.dimmed}
      />
    ),
  },
  {
    id: 'saved',
    name: 'Saved',
    description:
      'The same bar fades into a tick and the words that say the changes were saved, in the same place, and then leaves. The heading takes the new name at once.',
    sample: (
      <div className={SAMPLE_BAR_CLASS}>
        <div className={SAMPLE_FACE_CLASS}>
          <span className={BAR_WORDS_CLASS}>
            <CheckIcon className={`${BAR_MARK_CLASS} text-emerald-300`} />
            <span>{BAR_LABEL.saved}</span>
          </span>
        </div>
      </div>
    ),
  },
]

/**
 * The key of the bar's states, held still and named. The live bar is the real thing; this is the page naming what each
 * look is.
 *
 * The specimen draws it under its cards. It never changes, so it is memoised.
 *
 * @returns The key's section.
 *
 * @example
 * ```tsx
 * <SaveKey />
 * ```
 */
export const SaveKey = memo(function SaveKey(): ReactElement {
  return (
    <StateKeyList
      intro="Every look of the bar, held still and named. Change the name above to raise the live bar, then press Reset or Save."
      layout="stacked"
      states={NAMED_STATES}
    />
  )
})
