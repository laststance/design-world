import type { ReactElement } from 'react'

import {
  BANNER_ACTION_CLASS,
  BANNER_CLASS,
  BUTTON_CLASS,
  EMPTY_PANEL_CLASS,
  END_LINE_CLASS,
  ERROR_PANEL_CLASS,
  LOAD_ROW_CLASS,
  NEW_ITEMS_SLOT_CLASS,
  QUIET_LINE_CLASS,
  SKELETON_BAR_CLASS,
  SKELETON_PULSE_CLASS,
  SKELETON_ROW_CLASS,
} from './class-names.ts'
import { countOf } from './feed-model.ts'
import type { LoadKind } from './feed-model.ts'

/** What {@link SkeletonRows} draws. */
interface SkeletonRowsProps {
  /** Whether the placeholders pulse. The live skeleton does, under no-preference motion; the state key's sample does not. */
  readonly isPulsing: boolean
  /** How many rows to draw: the first page's size for the live skeleton, fewer for the state key. */
  readonly rows: number
}

/**
 * The loading skeleton: rows with the shape of real ones and the paint of placeholders, so that the page keeps its
 * height while the events come. It is a picture, hidden from assistive technology, which hears the live region instead.
 *
 * @param props - Whether the rows pulse, and how many there are.
 * @returns The placeholder rows.
 *
 * @example
 * ```tsx
 * <SkeletonRows isPulsing rows={6} />
 * ```
 */
export function SkeletonRows({
  isPulsing,
  rows,
}: SkeletonRowsProps): ReactElement {
  const rowClass = isPulsing
    ? `${SKELETON_ROW_CLASS} ${SKELETON_PULSE_CLASS}`
    : SKELETON_ROW_CLASS
  return (
    <div aria-hidden="true" className="flex flex-col gap-2" data-skeleton="">
      {Array.from({ length: rows }, (_, index) => (
        <div className={rowClass} key={index}>
          <span className="size-9 shrink-0 rounded-full bg-white/15" />
          <span className="flex min-w-0 flex-1 flex-col gap-2 pt-1">
            <span className={`${SKELETON_BAR_CLASS} w-4/5`} />
            <span className={`${SKELETON_BAR_CLASS} w-2/5`} />
          </span>
        </div>
      ))}
    </div>
  )
}

/** What {@link FilteredEmpty} draws. */
interface FilteredEmptyProps {
  /** The sentence that says what the filter looked in and what to do next. */
  readonly text: string
}

/**
 * The panel a filter that matches nothing leaves: a sentence that says what it looked in, and what the reader can do.
 *
 * @param props - The sentence.
 * @returns The panel.
 *
 * @example
 * ```tsx
 * <FilteredEmpty text="No mentions in the 6 events loaded so far." />
 * ```
 */
export function FilteredEmpty({ text }: FilteredEmptyProps): ReactElement {
  return (
    <p className={EMPTY_PANEL_CLASS} data-filtered-empty="">
      {text}
    </p>
  )
}

/** What {@link ErrorPanel} draws. */
interface ErrorPanelProps {
  /** What failed: the feed's first load, or the page of older events. */
  readonly kind: LoadKind
  /** Called when Try again is pressed. */
  readonly onRetry: () => void
}

/**
 * The panel of a failed load: it names what failed, says what is still on the page, and offers Try again.
 *
 * @param props - What failed and the handler of the button.
 * @returns The panel.
 *
 * @example
 * ```tsx
 * <ErrorPanel kind="earlier" onRetry={retry} />
 * ```
 */
export function ErrorPanel({ kind, onRetry }: ErrorPanelProps): ReactElement {
  return (
    <div className={ERROR_PANEL_CLASS} data-error-panel="">
      <p>
        {kind === 'reload'
          ? 'The feed could not be loaded.'
          : 'Earlier events could not be loaded. The events above are still here.'}
      </p>
      <button className={BUTTON_CLASS} onClick={onRetry} type="button">
        Try again
      </button>
    </div>
  )
}

/** What {@link NewItemsSlot} draws. */
interface NewItemsSlotProps {
  /** How many new events wait. */
  readonly count: number
  /** Whether a load is on its way: the banner keeps its place and waits for it. */
  readonly isLoading: boolean
  /** Called when the banner is pressed. */
  readonly onShow: () => void
}

/**
 * The slot above the list that holds the place of the banner of new events. While nothing waits it holds a quiet dashed
 * line that says "Up to date". When events wait it holds one button that says how many, and puts them at the top only
 * when it is pressed, so that the row the reader is on does not move under their finger. Both fill one box of one
 * height, so the list stands still whether the line or the banner is in it, and while a load is on its way the banner
 * stays in the slot, dimmed, and waits for the load.
 *
 * The slot's words are no part of the live region: that one says what each press did.
 *
 * @param props - The count, whether a load is on its way, and the handler.
 * @returns The slot with the line or the banner in it.
 *
 * @example
 * ```tsx
 * <NewItemsSlot count={2} isLoading={false} onShow={show} />
 * ```
 */
export function NewItemsSlot({
  count,
  isLoading,
  onShow,
}: NewItemsSlotProps): ReactElement {
  return (
    <div className={NEW_ITEMS_SLOT_CLASS} data-new-items-slot="">
      {/* Nothing waits: the line holds the place the banner will take */}
      {count === 0 ? (
        <p className={QUIET_LINE_CLASS}>Up to date</p>
      ) : (
        <button
          aria-disabled={isLoading}
          className={BANNER_CLASS}
          data-new-items-banner=""
          onClick={onShow}
          type="button"
        >
          {countOf(count, 'new item')}
          <span className={BANNER_ACTION_CLASS}>· Show</span>
        </button>
      )}
    </div>
  )
}

/** What {@link LoadEarlier} draws. */
interface LoadEarlierProps {
  /** Whether a page of older events is on its way. */
  readonly isLoading: boolean
  /** Called when the button is pressed. */
  readonly onLoad: () => void
}

/**
 * The Load earlier button at the foot of the list. While a page is on its way it says so and goes dashed, and it keeps
 * the keyboard, because it is the place the page of older events will be added above.
 *
 * @param props - Whether it is loading, and the handler.
 * @returns The row that holds the button.
 *
 * @example
 * ```tsx
 * <LoadEarlier isLoading={false} onLoad={load} />
 * ```
 */
export function LoadEarlier({
  isLoading,
  onLoad,
}: LoadEarlierProps): ReactElement {
  return (
    <div className={LOAD_ROW_CLASS}>
      <button
        aria-disabled={isLoading}
        className={BUTTON_CLASS}
        data-focus-anchor="load-more"
        onClick={onLoad}
        type="button"
      >
        {isLoading ? 'Loading earlier events…' : 'Load earlier events'}
      </button>
    </div>
  )
}

/**
 * The line at the start of the history: it says in words that there is nothing older, so that the reader does not wait
 * for a button that will not come.
 *
 * @returns The line.
 *
 * @example
 * ```tsx
 * <EndOfFeed />
 * ```
 */
export function EndOfFeed(): ReactElement {
  return (
    <p className={END_LINE_CLASS} data-end-of-feed="">
      You have reached the start of this workspace&apos;s history.
    </p>
  )
}
