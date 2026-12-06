import type { ReactElement } from 'react'

import { COUNT_CLASS } from './class-names.ts'
import {
  PACK_INSPECTOR_CLASS,
  PACK_META_CLASS,
  PACK_NAME_CLASS,
  PACK_REMOVE_CLASS,
} from './pack-class-names.ts'
import { CrossIcon } from './pack-icons.tsx'
import { LINK_LABELS, packsIn, selectedPacks, SOURCES } from './pack-model.ts'
import type { PackState } from './pack-model.ts'
import { ClearButton, SelectionActions, sourceLabel } from './PackParts.tsx'
import type { PackDispatch } from './PackParts.tsx'

/** What {@link InspectorPanel} draws. */
interface InspectorPanelProps {
  /** The list's state: what is selected. */
  readonly state: PackState
  /** Moves the list on. */
  readonly dispatch: PackDispatch
}

/**
 * Says how many shelves the selected packs come from, in words.
 *
 * @param state - The list's state.
 * @returns `Across all shelves` when the selection reaches every shelf, `On one shelf` or `Across 2 shelves` otherwise.
 */
function shelvesSentence(state: PackState): string {
  const shelves = new Set(selectedPacks(state).map((pack) => pack.source))
  // Every shelf holds a selected pack
  if (shelves.size === SOURCES.length) {
    return 'Across all shelves'
  }
  return shelves.size === 1
    ? 'On one shelf'
    : `Across ${String(shelves.size)} shelves`
}

/**
 * The inspector beside the list: it says what the selection is and what can be done to it. With nothing selected it says
 * how to select. With one pack it shows that pack. With several it says how many, lists them each with a cross that takes
 * it out of the selection, and holds the actions, with a note of the locked packs that Delete will skip. Below 768 px
 * it is a sheet at the foot of the window, so that a tap on a pack shows its result where the finger is.
 *
 * The inspector variant renders it beside its list.
 *
 * @param props - The list's state and its dispatcher.
 * @returns The panel.
 *
 * @example
 * ```tsx
 * <InspectorPanel dispatch={dispatch} state={state} />
 * ```
 */
export function InspectorPanel({
  state,
  dispatch,
}: InspectorPanelProps): ReactElement {
  const chosen = selectedPacks(state)
  const [only] = chosen
  // Nothing selected: the panel says how to select
  if (only === undefined) {
    return (
      <section aria-label="Selection" className={PACK_INSPECTOR_CLASS}>
        <h2 className={PACK_NAME_CLASS}>Nothing selected</h2>
        <p className={PACK_META_CLASS}>
          Select a pack to see what it is. Hold Ctrl or Command, or Shift, to
          select more.
        </p>
      </section>
    )
  }
  return (
    <section aria-label="Selection" className={PACK_INSPECTOR_CLASS}>
      <h2 className={COUNT_CLASS}>
        {chosen.length === 1 ? only.name : `${packsIn(chosen.length)} selected`}
      </h2>
      {chosen.length === 1 ? (
        <p className={PACK_META_CLASS}>
          {sourceLabel(only)} · {LINK_LABELS[only.link]}
          {only.isLocked ? ' · Locked' : ''}
        </p>
      ) : (
        <>
          <p className={PACK_META_CLASS}>{shelvesSentence(state)}</p>
          <ul
            aria-label="Selected packs"
            className="flex flex-col md:max-h-56 md:overflow-y-auto"
          >
            {chosen.map((pack) => (
              <li
                className="flex items-center justify-between gap-2 py-1 text-sm text-neutral-100"
                key={pack.id}
              >
                {pack.name}
                <button
                  aria-label={`Remove ${pack.name} from the selection`}
                  className={PACK_REMOVE_CLASS}
                  onClick={() => {
                    dispatch({ type: 'toggle', id: pack.id })
                  }}
                  type="button"
                >
                  <CrossIcon className="size-3.5" />
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <SelectionActions dispatch={dispatch} state={state} />
        <ClearButton dispatch={dispatch} />
      </div>
    </section>
  )
}
