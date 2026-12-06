import type { ReactElement } from 'react'

import { CheckIcon } from '../shared/popup-icons.tsx'
import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'
import { UiIcon } from '../shared/ui-icons.tsx'

import {
  CHIP_DRAFT_CLASS,
  NOTE_CLASS,
  ROW_NAME_CLASS,
  SAMPLE_APPLIED_CLASS,
  SAMPLE_APPLY_DIM_CLASS,
  SAMPLE_APPLY_PRESSED_CLASS,
  SAMPLE_APPLY_READY_CLASS,
  SAMPLE_CHOSEN_CLASS,
  SAMPLE_DASHED_CLASS,
  SAMPLE_MENU_CLASS,
  SAMPLE_MENU_ROW_CLASS,
  SAMPLE_MENU_ROW_ON_CLASS,
  SAMPLE_ROW_CLASS,
  SAMPLE_SEARCH_CLASS,
  SAMPLE_SELECT_CLASS,
  SAMPLE_SHARE_DIM_CLASS,
} from './overrides-class-names.ts'

/** What {@link SampleRow} draws: the button's look. */
interface SampleRowProps {
  /** How the override button looks: nothing set, chosen, or applied. */
  readonly button: 'dashed' | 'chosen' | 'applied'
}

/** The look of each override button, by the name a sample gives it. */
const BUTTON_CLASS_OF = {
  dashed: SAMPLE_DASHED_CLASS,
  chosen: SAMPLE_CHOSEN_CLASS,
  applied: SAMPLE_APPLIED_CLASS,
} as const

/**
 * Draws one flag row held still for the key. It is a picture, so it holds nothing that takes focus.
 *
 * @param props - How the override button looks.
 * @returns The sample.
 *
 * @example
 * ```tsx
 * <SampleRow button="chosen" />
 * ```
 */
function SampleRow({ button }: SampleRowProps): ReactElement {
  return (
    <div className={SAMPLE_ROW_CLASS}>
      <span className={ROW_NAME_CLASS}>new-sidebar</span>
      <span className={CHIP_DRAFT_CLASS}>Draft</span>
      <span className={`${BUTTON_CLASS_OF[button]} ml-auto`}>
        {button === 'dashed' ? (
          <UiIcon name="plus" />
        ) : (
          <CheckIcon className="size-4" />
        )}
      </span>
    </div>
  )
}

/** The states of the panel that a reader reaches only by acting, each held still and named. */
const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'search',
    name: 'Search focused',
    description:
      'The field takes the white ring and the list narrows as letters are typed. A line says how many flags show.',
    sample: <div className={SAMPLE_SEARCH_CLASS}>Search flags</div>,
  },
  {
    id: 'scope',
    name: 'Scope select',
    description:
      'The blue select names where the overrides apply. Each scope keeps overrides of its own.',
    sample: <div className={SAMPLE_SELECT_CLASS}>staging</div>,
  },
  {
    id: 'filter',
    name: 'Filter menu open',
    description:
      'The Filter button opens a menu of radio rows over the panel, with a check on the one in force.',
    sample: (
      <div className={SAMPLE_MENU_CLASS}>
        <div className={SAMPLE_MENU_ROW_ON_CLASS}>
          <CheckIcon className="size-4" />
          Drafts
        </div>
        <div className={SAMPLE_MENU_ROW_CLASS}>
          <span className="size-4" />
          Overridden
        </div>
      </div>
    ),
  },
  {
    id: 'added',
    name: 'Override added',
    description:
      'The dashed ring means nothing is set. A press turns it solid blue with a check; once applied it turns green.',
    sample: (
      <div className="grid gap-2">
        <SampleRow button="dashed" />
        <SampleRow button="chosen" />
        <SampleRow button="applied" />
      </div>
    ),
  },
  {
    id: 'apply',
    name: 'Apply dim, ready and pressed',
    description:
      'Apply stays dim, and says why when pressed, until a flag is chosen. Then it is the one light control; a press darkens it.',
    sample: (
      <div className="grid gap-2">
        <span className={SAMPLE_APPLY_DIM_CLASS}>Apply</span>
        <span className={SAMPLE_APPLY_READY_CLASS}>Apply</span>
        <span className={SAMPLE_APPLY_PRESSED_CLASS}>Apply</span>
      </div>
    ),
  },
  {
    id: 'share',
    name: 'Share dim, then a line of words',
    description:
      'Share is dim until something is applied. Every action leaves a sentence in the live line above the buttons.',
    sample: (
      <div>
        <p className={NOTE_CLASS}>
          Applied 1 override on main, for this tab only.
        </p>
        <span className={SAMPLE_SHARE_DIM_CLASS}>Share</span>
      </div>
    ),
  },
]

/**
 * The key of the Popover specimen with an overrides panel: each state a reader reaches only by acting, held still and
 * named. Each sample is a picture, with nothing in it that takes focus.
 *
 * Drawn under the stage by {@link OverridesPopover}.
 *
 * @returns The key's section.
 *
 * @example
 * ```tsx
 * <OverridesStateKey />
 * ```
 */
export function OverridesStateKey(): ReactElement {
  return (
    <StateKeyList
      intro="Each look the panel takes, held still. The live panel above is the real thing."
      states={NAMED_STATES}
    />
  )
}
