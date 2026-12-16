import { useEffect, useMemo, useReducer, useRef } from 'react'
import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'

import { BodyRow } from './BodyRow.tsx'
import {
  BODY_CLASS,
  EDGE_ANCHOR_CLASS,
  EDGE_FADE_CLASS,
  HEADER_GROUP_CLASS,
  SCROLLER_CLASS,
} from './class-names.ts'
import { ARIA_COLUMN_COUNT, ROW_HEIGHT_PX } from './columns.ts'
import type { ColumnDefinition } from './columns.ts'
import {
  columnLayoutOf,
  indexesToDraw,
  rowWindow,
  totalWidthOf,
} from './grid-geometry.ts'
import type { PinWait } from './grid-geometry.ts'
import { finishLoading } from './grid-layout.ts'
import { selectAllStateOf, selectionSentence } from './grid-selection.ts'
import {
  PHASE_NAMES,
  applyUpdate,
  initialGridState,
  phaseOf,
  rowIndexOf,
  shownColumnsOf,
} from './grid-state.ts'
import { HELP_ID, GridHeading } from './GridHeading.tsx'
import { GridToolbar } from './GridToolbar.tsx'
import { HeaderRow } from './HeaderRow.tsx'
import { KeyList } from './KeyList.tsx'
import { EmptyBody, SkeletonRows } from './Placeholders.tsx'
import { StateKey } from './StateKey.tsx'
import { useGridEvents } from './use-grid-events.ts'
import { useGridScroll } from './use-grid-scroll.ts'

/** How long the loading state lasts after Reload, in milliseconds: long enough to see, short enough not to be in the way. */
const LOADING_MS = 900

/** How many rows of placeholders the loading state draws. */
const SKELETON_ROWS = 8

/** The height of the body of an empty grid, in CSS pixels: the sentence has the room of four rows. */
const EMPTY_BODY_HEIGHT_PX = 176

/**
 * Data grid, Editable records: a grid of 240 made-up stockroom records in a fake application. It follows the grid
 * pattern of the WAI-ARIA Authoring Practices: the whole grid is one Tab stop, the arrow keys, Home, End, Page Up and
 * Page Down each take the focus from cell to cell, and Enter or F2 opens the editor of a cell (a text field, a number
 * field, a list or a check box), Enter saves, Escape cancels, and a value that is not allowed shows an error on the
 * cell. The columns sort from their headers, resize by a dragged handle or by Shift and the side arrows, hide and show
 * from a list, and the first stays pinned while the rest scroll sideways, at every width: on a phone the columns narrow
 * so that each still stands whole beside it. Rows are selected with check boxes, with
 * Shift for a range. Only the rows near the screen are drawn, so that the scroll stays smooth, and the header stays in
 * place. The right edge fades while columns lie past it. A finger taps a cell to focus it and double taps to edit it. A
 * key under the grid names every state.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `data-grid--editable-records`. The
 * state a specimen starts in makes no difference to the grid, so it takes no props.
 *
 * @returns The fake application with its grid.
 *
 * @example
 * ```tsx
 * <EditableRecords />
 * ```
 */
export default function EditableRecords(): ReactElement {
  const [state, update] = useReducer(applyUpdate, undefined, initialGridState)
  const gridRef = useRef<HTMLDivElement>(null)
  const columns = useMemo(() => shownColumnsOf(state.hidden), [state.hidden])
  const { viewport, onScroll } = useGridScroll(state, columns, gridRef)
  const events = useGridEvents(state, update, gridRef)

  // On a phone the columns narrow so that the pinned first column leaves each other one whole beside it
  const { widths, canPin, isFirstPinned, pinWait } = columnLayoutOf(
    viewport.widthPx,
    columns,
    state.readerWidths,
    state.isFirstPinned,
  )
  const totalWidthPx = totalWidthOf(columns, widths)
  const isEmpty = state.order.length === 0 && !state.isLoading
  const focusIndex = rowIndexOf(state, state.focus.rowId)
  const drawn = indexesToDraw(
    rowWindow(
      viewport.topRow * ROW_HEIGHT_PX,
      viewport.heightPx,
      state.order.length,
    ),
    [focusIndex - 1],
  )

  // The records come back a moment after Reload, and the timer stops if the page goes first
  useEffect(() => {
    // Nothing is loading, so there is no timer to start
    if (!state.isLoading) {
      return undefined
    }
    const timer = setTimeout(() => {
      update(finishLoading)
    }, LOADING_MS)
    return (): void => {
      clearTimeout(timer)
    }
  }, [state.isLoading])

  return (
    <AppScreen>
      <div className="flex min-w-0 flex-col gap-5 px-4 py-5 md:px-6">
        <GridHeading
          isRefusal={state.message.startsWith('Not saved.')}
          message={state.message}
          phaseName={PHASE_NAMES[phaseOf(state)]}
          pinReason={pinReasonOf(pinWait, columns[0])}
          selection={selectionSentence(state)}
        />
        <GridToolbar
          filter={state.filter}
          canPin={canPin}
          hidden={state.hidden}
          isFirstPinned={state.isFirstPinned}
          selectedCount={state.selected.size}
          update={update}
        />
        {/* While an editor is open the grid takes Escape: the stage's frame must not read it as "leave". The scroller
            itself takes no Tab (`tabIndex={-1}`): Firefox makes a scroller a stop of its own, and the grid is one stop,
            the cell that holds the roving tabindex. */}
        <div
          aria-busy={state.isLoading}
          aria-colcount={ARIA_COLUMN_COUNT}
          aria-describedby={HELP_ID}
          aria-label="Stockroom records"
          aria-multiselectable="true"
          aria-rowcount={state.order.length + 1}
          className={SCROLLER_CLASS}
          data-open={state.editing === null ? undefined : ''}
          data-specimen-overlay=""
          onDoubleClick={events.onDoubleClick}
          onFocus={events.onFocus}
          onKeyDown={events.onKeyDown}
          onPointerUp={events.onPointerUp}
          onScroll={onScroll}
          ref={gridRef}
          role="grid"
          tabIndex={-1}
        >
          <div
            className={HEADER_GROUP_CLASS}
            role="rowgroup"
            style={{ width: totalWidthPx }}
          >
            {/* The fade at the right edge, while columns lie past it: it sticks there with the header, as tall as the
                scroller shows */}
            <span aria-hidden="true" className={EDGE_ANCHOR_CLASS}>
              <span
                className={EDGE_FADE_CLASS}
                data-edge-fade=""
                data-shown={viewport.hasMoreRight ? '' : undefined}
                style={{ height: viewport.heightPx }}
              />
            </span>
            <HeaderRow
              columns={columns}
              isFirstPinned={isFirstPinned}
              resizing={state.resizing}
              selectAll={selectAllStateOf(state)}
              sort={state.sort}
              tabStop={state.focus.rowId === null ? state.focus.columnId : null}
              totalWidthPx={totalWidthPx}
              update={update}
              widths={widths}
            />
          </div>
          <div
            className={BODY_CLASS}
            role="rowgroup"
            style={{
              height: bodyHeightOf(
                state.order.length,
                state.isLoading,
                isEmpty,
              ),
              width: isEmpty ? undefined : totalWidthPx,
            }}
          >
            {state.isLoading ? (
              <SkeletonRows count={SKELETON_ROWS} widthPx={totalWidthPx} />
            ) : null}
            {isEmpty ? (
              <div aria-rowindex={2} role="row">
                <div
                  aria-colindex={1}
                  aria-colspan={columns.length + 1}
                  role="gridcell"
                >
                  <EmptyBody filter={state.filter} />
                </div>
              </div>
            ) : null}
            {state.isLoading
              ? null
              : drawn.map((index) => {
                  const record = state.byId.get(state.order[index] ?? '')
                  // An index past the last record is a mistake of the window, which the arithmetic rules out
                  if (record === undefined) {
                    return null
                  }
                  return (
                    <BodyRow
                      columns={columns}
                      editing={
                        state.editing?.rowId === record.id
                          ? state.editing
                          : null
                      }
                      isFirstPinned={isFirstPinned}
                      isSelected={state.selected.has(record.id)}
                      key={record.id}
                      record={record}
                      rowIndex={index}
                      tabColumn={
                        state.focus.rowId === record.id
                          ? state.focus.columnId
                          : null
                      }
                      totalWidthPx={totalWidthPx}
                      update={update}
                      widths={widths}
                    />
                  )
                })}
          </div>
        </div>
        <KeyList />
        <StateKey />
      </div>
    </AppScreen>
  )
}

/**
 * Gives the height of the grid's body: as tall as all the rows, or the room of the placeholders or the sentence.
 *
 * @param rowCount - How many records are shown.
 * @param isLoading - Whether the records are on their way.
 * @param isEmpty - Whether no record is shown.
 * @returns The height in CSS pixels.
 */
function bodyHeightOf(
  rowCount: number,
  isLoading: boolean,
  isEmpty: boolean,
): number {
  // Placeholders, the empty sentence and the rows each have the height of their own
  if (isLoading) {
    return SKELETON_ROWS * ROW_HEIGHT_PX
  }
  return isEmpty ? EMPTY_BODY_HEIGHT_PX : rowCount * ROW_HEIGHT_PX
}

/**
 * Gives the sentence that says why the pin waits: the column too wide to stand whole beside the first one, the first
 * column the reader widened past the room it may take, or a window too narrow for any column beside it.
 *
 * @param pinWait - Why the pin waits, or `undefined` where it holds.
 * @param first - The first shown column, which the pin holds in place.
 * @returns The sentence, or `null` where nothing waits.
 */
function pinReasonOf(
  pinWait: PinWait | undefined,
  first: ColumnDefinition | undefined,
): string | null {
  // Only a pin that waits has a reason to say
  if (pinWait === undefined || first === undefined) {
    return null
  }
  // Each kind of wait says what would bring the pin back
  switch (pinWait.kind) {
    case 'column':
      return `Pin first column waits until ${pinWait.column.title} fits beside ${first.title}.`
    case 'first':
      return `Pin first column waits until ${pinWait.column.title} is narrower.`
    case 'window':
      return 'Pin first column waits for a wider window.'
  }
}
