import type { ReactElement, RefObject } from 'react'

import {
  BUTTON_CLASS,
  ERROR_CLASS,
  KIND_TAG_CLASS,
  LIST_CLASS,
  ROW_CLASS,
  ROW_TITLE_CLASS,
  SKELETON_ROW_CLASS,
  TAIL_CLASS,
} from './class-names.ts'
import {
  BATCH_SIZE,
  endOfListSentence,
  hasMore,
  matchesOf,
  visibleItems,
} from './list-model.ts'
import type { ListState } from './list-model.ts'

/** What {@link ListBody} draws and calls. */
interface ListBodyProps {
  /** The list's state. */
  readonly state: ListState
  /** The empty element after the last row, which the observer watches. */
  readonly sentinelRef: RefObject<HTMLDivElement | null>
  /** Called when the reader presses Load more or Try again. */
  readonly onLoadByButton: () => void
  /** Called when the reader clears the search from the empty result. */
  readonly onClearSearch: () => void
}

/**
 * The inside of the scroller: the notes, then whatever stands at the list's end. With no match it says so and offers
 * Clear search. While a load is on its way it shows placeholder rows that keep the room. After a failed load it names
 * what failed and offers Try again. At rest with more to load it shows the Load more button, which is the keyboard's way
 * and the fallback for the observer. With nothing left it says the results end.
 *
 * Drawn by the specimen's main component on every change of the list.
 *
 * @param props - The state, the sentinel and the two callbacks.
 * @returns The list and its end.
 *
 * @example
 * ```tsx
 * <ListBody onClearSearch={clear} onLoadByButton={load} sentinelRef={ref} state={state} />
 * ```
 */
export function ListBody({
  state,
  sentinelRef,
  onLoadByButton,
  onClearSearch,
}: ListBodyProps): ReactElement {
  const total = matchesOf(state.query).length
  // A search that matches nothing replaces the list
  if (total === 0) {
    return (
      <div className={TAIL_CLASS} data-state="empty">
        <p>No items match "{state.query.trim()}".</p>
        <button className={BUTTON_CLASS} onClick={onClearSearch} type="button">
          Clear search
        </button>
      </div>
    )
  }
  return (
    <>
      <ul aria-busy={state.phase === 'loading'} className={LIST_CLASS}>
        {visibleItems(state).map((item) => (
          <li
            className={ROW_CLASS}
            data-item-id={item.id}
            key={item.id}
            tabIndex={-1}
          >
            <span className={ROW_TITLE_CLASS}>{item.title}</span>
            <span className={KIND_TAG_CLASS}>{item.kind}</span>
          </li>
        ))}
      </ul>
      <ListTail onLoadByButton={onLoadByButton} state={state} total={total} />
      <div aria-hidden="true" className="h-px" ref={sentinelRef} />
    </>
  )
}

/** What {@link ListTail} draws. */
interface ListTailProps {
  /** The list's state. */
  readonly state: ListState
  /** How many notes match the search. */
  readonly total: number
  /** Called when the reader presses Load more or Try again. */
  readonly onLoadByButton: () => void
}

/**
 * What stands under the last note: placeholder rows while loading, an error with Try again, the Load more button, or
 * the line that says the results end.
 *
 * @param props - The state, the number of matches and the load callback.
 * @returns The end of the list.
 */
function ListTail({
  state,
  total,
  onLoadByButton,
}: ListTailProps): ReactElement {
  // While a load is on its way, the end shows placeholder rows that keep the room
  if (state.phase === 'loading') {
    return (
      // A box of its own (flow-root), so that the first row's margin stays inside it and the tail starts where Load more stood
      <div className="flow-root" data-state="loading">
        <div className={SKELETON_ROW_CLASS} />
        <div className={SKELETON_ROW_CLASS} />
        <p className="px-3 pb-3 text-center text-sm text-neutral-200">
          Loading {BATCH_SIZE} more items…
        </p>
      </div>
    )
  }
  // A failed load names what failed and offers Try again
  if (state.phase === 'error') {
    return (
      <div className={ERROR_CLASS} data-state="error">
        <p>The next {BATCH_SIZE} items did not load.</p>
        <button className={BUTTON_CLASS} onClick={onLoadByButton} type="button">
          Try again
        </button>
      </div>
    )
  }
  // At rest with more to load, the end is the Load more button
  if (hasMore(state)) {
    return (
      <div className={TAIL_CLASS} data-state="ready">
        <button className={BUTTON_CLASS} onClick={onLoadByButton} type="button">
          Load more
        </button>
      </div>
    )
  }
  return (
    <p className={TAIL_CLASS} data-state="end">
      {endOfListSentence(total)}
    </p>
  )
}
