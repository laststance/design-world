import type { ReactElement, Ref } from 'react'

import { savedEntryOf } from './autofill-model.ts'
import {
  SUGGESTION_DETAIL_CLASS,
  SUGGESTION_MENU_CLASS,
  SUGGESTION_NAME_CLASS,
  SUGGESTION_ROW_CLASS,
} from './class-names.ts'

/** What {@link SavedSuggestion} draws. */
interface SavedSuggestionProps {
  /** Called when the reader picks the saved entry, by a press or by Enter. */
  readonly onPick: () => void
  /** The ref of the entry's button, which the Down Arrow in the field moves the focus to. */
  readonly buttonRef?: Ref<HTMLButtonElement>
}

/**
 * The pretend browser's menu of saved details: one entry with a made-up name and the first line of its address,
 * drawn under the Given name field. Picking it fills the whole form.
 *
 * The button keeps the focus where it is on a mouse press (`onMouseDown` is cancelled), because a button that takes the
 * focus from the field would close the menu before the click lands in Firefox and Safari. The specimen draws it while
 * the menu is open.
 *
 * @param props - What to do on a pick, and the button's ref.
 * @returns The menu.
 *
 * @example
 * ```tsx
 * <SavedSuggestion onPick={fillTheForm} />
 * ```
 */
export function SavedSuggestion({
  onPick,
  buttonRef,
}: SavedSuggestionProps): ReactElement {
  const { name, firstLine } = savedEntryOf()
  return (
    <div
      aria-label="Saved details offered by the browser (simulated)"
      className={SUGGESTION_MENU_CLASS}
      data-suggestion=""
      role="group"
    >
      <button
        className={SUGGESTION_ROW_CLASS}
        onClick={onPick}
        onMouseDown={(event) => {
          // The field keeps the focus, so that the menu is still there when the click arrives
          event.preventDefault()
        }}
        ref={buttonRef}
        type="button"
      >
        <span className={SUGGESTION_NAME_CLASS}>{name}</span>
        <span className={SUGGESTION_DETAIL_CLASS}>
          {firstLine} · saved details (simulated)
        </span>
      </button>
    </div>
  )
}
