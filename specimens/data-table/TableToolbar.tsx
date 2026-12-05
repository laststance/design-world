import { Button } from '@base-ui/react/button'
import { Input } from '@base-ui/react/input'
import { Toggle } from '@base-ui/react/toggle'
import type { ReactElement, Ref } from 'react'

import {
  BUTTON_CLASS,
  CHIP_CLASS,
  CHIP_ROW_CLASS,
  SEARCH_FIELD_CLASS,
  SEARCH_INPUT_CLASS,
  TOOLBAR_CLASS,
  TOOLBAR_LABEL_CLASS,
} from './class-names.ts'
import { STATUSES } from './sample-records.ts'
import type { Status } from './sample-records.ts'
import { isFiltering } from './table-model.ts'
import type { TableState } from './table-model.ts'

/** The id the search box and its label share. */
const SEARCH_ID = 'table-search'

/** What {@link TableToolbar} draws. */
interface TableToolbarProps {
  readonly state: Pick<TableState, 'query' | 'status' | 'failNext'>
  /** The search box, so that the table can put the focus back in it. */
  readonly searchRef: Ref<HTMLInputElement>
  readonly onQuery: (query: string) => void
  readonly onStatus: (status: Status | null) => void
  readonly onClearFilters: () => void
  readonly onReload: () => void
  readonly onToggleFailNext: () => void
}

/**
 * The toolbar above the table: a search box over each file's name and kind, one chip for each status, "Clear filters",
 * and two controls that make the loading and the error state reachable (Reload, and "Next load fails").
 *
 * The search box is where the reader's work starts when the stage lets them into the specimen. "Clear filters" stays on
 * the screen and says it has nothing to clear with `aria-disabled`, so that pressing it never leaves the focus nowhere.
 *
 * The specimen draws it above the table.
 *
 * @param props - The filters, the search box's ref and the handlers.
 * @returns The toolbar.
 *
 * @example
 * ```tsx
 * <TableToolbar onClearFilters={() => {}} onQuery={() => {}} onReload={() => {}} onStatus={() => {}} onToggleFailNext={() => {}} searchRef={null} state={{ query: '', status: null, failNext: false }} />
 * ```
 */
export function TableToolbar({
  state,
  searchRef,
  onQuery,
  onStatus,
  onClearFilters,
  onReload,
  onToggleFailNext,
}: TableToolbarProps): ReactElement {
  const filtering = isFiltering(state)
  return (
    <div className={TOOLBAR_CLASS}>
      <div className={SEARCH_FIELD_CLASS}>
        <label className={TOOLBAR_LABEL_CLASS} htmlFor={SEARCH_ID}>
          Search files
        </label>
        <Input
          autoComplete="off"
          className={SEARCH_INPUT_CLASS}
          data-specimen-start=""
          id={SEARCH_ID}
          inputMode="search"
          onValueChange={onQuery}
          placeholder="Name or kind"
          ref={searchRef}
          value={state.query}
        />
      </div>
      <div
        aria-labelledby="table-status-label"
        className="flex flex-col gap-1"
        role="group"
      >
        <span className={TOOLBAR_LABEL_CLASS} id="table-status-label">
          Status
        </span>
        <div className={CHIP_ROW_CLASS}>
          <Toggle
            className={CHIP_CLASS}
            onPressedChange={() => {
              onStatus(null)
            }}
            pressed={state.status === null}
          >
            All
          </Toggle>
          {STATUSES.map((status) => (
            <Toggle
              className={CHIP_CLASS}
              key={status}
              onPressedChange={() => {
                // Pressing the chip that is on takes the status filter off
                onStatus(state.status === status ? null : status)
              }}
              pressed={state.status === status}
            >
              {status}
            </Toggle>
          ))}
          <Button
            aria-disabled={filtering ? undefined : true}
            className={BUTTON_CLASS}
            onClick={onClearFilters}
          >
            Clear filters
          </Button>
        </div>
      </div>
      <div
        aria-labelledby="table-load-label"
        className="flex flex-col gap-1"
        role="group"
      >
        <span className={TOOLBAR_LABEL_CLASS} id="table-load-label">
          Load
        </span>
        <div className={CHIP_ROW_CLASS}>
          <Button className={BUTTON_CLASS} onClick={onReload}>
            Reload
          </Button>
          <Button
            aria-pressed={state.failNext}
            className={BUTTON_CLASS}
            onClick={onToggleFailNext}
          >
            Next load fails
          </Button>
        </div>
      </div>
    </div>
  )
}
