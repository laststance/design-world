import { Button } from '@base-ui/react/button'
import { Radio } from '@base-ui/react/radio'
import { RadioGroup } from '@base-ui/react/radio-group'
import { Toggle } from '@base-ui/react/toggle'
import { useReducer, useRef } from 'react'
import type { KeyboardEvent, ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'

import {
  CHAIN_CLIP_CLASS,
  CHAIN_FOLD_CLASS,
  CHAIN_ROW_CLASS,
  CHAINS_PANE_CLASS,
  CHEVRON_CLOSED_CLASS,
  CHEVRON_OPEN_CLASS,
  CODE_LINE_CLASS,
  CODE_NAME_CLASS,
  CODE_NUMBER_CLASS,
  CODE_SCROLLER_CLASS,
  HEADER_CLASS,
  LANE_COLOURS,
  LANE_HEADING_CLASS,
  LANE_HEADINGS_CLASS,
  LANE_RAIL_CLASS,
  LANES_GRID_CLASS,
  PAGE_CLASS,
  PANE_CHOICE_CLASS,
  PANE_CLASS,
  PANE_PICKER_CLASS,
  PANE_TITLE_CLASS,
  PANES_CLASS,
  ROWS_SUBJECT,
  SPAN_BOX_CLASS,
  SPAN_COUNT_CLASS,
  SPAN_FN_CLASS,
  SPAN_NAME_ROW_CLASS,
  SPAN_REF_CLASS,
  SPAN_ROW_CLASS,
  STATUS_CLASS,
  TITLE_CLASS,
  TOOL_BUTTON_CLASS,
} from './class-names.ts'
import { StateKey } from './StateKey.tsx'
import {
  CHAINS,
  CODE,
  describeRun,
  findSpan,
  initialTraceState,
  LANES,
  moveSelection,
  ROW_COUNT,
  ROW_HEIGHT_PX,
  SPANS,
  statusLine,
  traceReducer,
} from './trace-model.ts'
import type { Direction, Pane } from './trace-model.ts'

/** The keys that move the choice between boxes, and where each goes. */
const KEY_DIRECTIONS = new Map<string, Direction>([
  ['ArrowUp', 'up'],
  ['ArrowDown', 'down'],
  ['ArrowLeft', 'left'],
  ['ArrowRight', 'right'],
  ['Home', 'first'],
  ['End', 'last'],
])

/** The panes a narrow window can show, with the words of each choice. */
const PANE_CHOICES: readonly { readonly pane: Pane; readonly label: string }[] =
  [
    { pane: 'chains', label: 'Chains' },
    { pane: 'code', label: 'Source' },
    { pane: 'lanes', label: 'Lanes' },
  ]

/** The toggle of the zoom: the tool's look, white while the diagram is zoomed out. */
const ZOOM_TOGGLE_CLASS = `${TOOL_BUTTON_CLASS} data-pressed:border-white data-pressed:bg-white data-pressed:text-neutral-950`

/**
 * Async lanes beside the code: a made-up run of a shelf loader drawn as three panes. A tree lists the chains of calls,
 * the source stands in the middle, and lanes of named boxes stand at the right, each with a count of runs and a line
 * reference. The box resize is chosen at first. Choosing a box, by click, tap or Enter, rings it, boxes its name in the source and says the choice in
 * words in the status line; the arrow keys, Home and End move between the boxes, and the diagram is one Tab stop. A
 * tool zooms the rows out, and another puts the choice away. Below 768px one pane shows at a time behind three
 * labelled choices.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of
 * `trace-viewer--async-lanes`. The state a specimen starts in makes no difference to a diagram, so it takes no props.
 *
 * @returns The page with the three panes, the tools and the key of states.
 *
 * @example
 * ```tsx
 * <AsyncLanes />
 * ```
 */
export default function AsyncLanes(): ReactElement {
  const [state, dispatch] = useReducer(
    traceReducer,
    undefined,
    initialTraceState,
  )
  const boxes = useRef(new Map<string, HTMLElement>())
  const chosen = findSpan(state.selectedId)
  // The one Tab stop of the diagram is the chosen box, or the first one while nothing is chosen
  const stopId = chosen?.id ?? SPANS[0]?.id
  /**
   * Moves the choice and the focus to the box a key points at.
   *
   * @param event - The key down on a box.
   * @param spanId - The id of the box the key went down on.
   */
  const onBoxKeyDown = (
    event: KeyboardEvent<HTMLElement>,
    spanId: string,
  ): void => {
    const direction = KEY_DIRECTIONS.get(event.key)
    // A key that is no arrow, Home or End is left to the browser
    if (direction === undefined) {
      return
    }
    event.preventDefault()
    const nextId = moveSelection(spanId, direction)
    dispatch({ type: 'select', id: nextId })
    boxes.current.get(nextId)?.focus()
  }
  return (
    <AppScreen>
      <div className={PAGE_CLASS}>
        <div className={HEADER_CLASS}>
          <h1 className={TITLE_CLASS}>Shelf loader run</h1>
          <div aria-label="Diagram tools" className="flex gap-2" role="group">
            <Toggle
              className={ZOOM_TOGGLE_CLASS}
              onPressedChange={(isPressed) => {
                dispatch({ type: 'zoom', zoom: isPressed ? 'out' : 'in' })
              }}
              pressed={state.zoom === 'out'}
            >
              Zoom out
            </Toggle>
            <Button
              className={TOOL_BUTTON_CLASS}
              disabled={chosen === undefined}
              focusableWhenDisabled
              onClick={() => {
                dispatch({ type: 'select', id: null })
              }}
            >
              Clear choice
            </Button>
          </div>
        </div>
        <p className={STATUS_CLASS} role="status">
          {statusLine(state.selectedId)}
        </p>
        <RadioGroup
          aria-label="Pane to show"
          className={PANE_PICKER_CLASS}
          onValueChange={(next: Pane) => {
            dispatch({ type: 'pane', pane: next })
          }}
          value={state.pane}
        >
          {PANE_CHOICES.map((choice) => (
            <Radio.Root
              className={PANE_CHOICE_CLASS}
              key={choice.pane}
              value={choice.pane}
            >
              {choice.label}
            </Radio.Root>
          ))}
        </RadioGroup>
        <div className={PANES_CLASS}>
          <section
            aria-labelledby="chains-title"
            className={`${PANE_CLASS} ${CHAINS_PANE_CLASS}`}
            data-active={state.pane === 'chains'}
          >
            <h2 className={PANE_TITLE_CLASS} id="chains-title">
              Chains
            </h2>
            <ul className="flex flex-col gap-1">
              {CHAINS.map((chain) => {
                const isOpen = state.openChains.includes(chain.id)
                return (
                  <li key={chain.id}>
                    <Button
                      aria-controls={`chain-${chain.id}`}
                      aria-expanded={isOpen}
                      className={CHAIN_ROW_CLASS}
                      onClick={() => {
                        dispatch({ type: 'toggleChain', id: chain.id })
                      }}
                    >
                      <span
                        aria-hidden="true"
                        className={
                          isOpen ? CHEVRON_OPEN_CLASS : CHEVRON_CLOSED_CLASS
                        }
                      />
                      {chain.label} ({chain.spanIds.length})
                    </Button>
                    {/* The rows stay in the page and fold by height; a closed chain's rows are out of the tree and the Tab order */}
                    <div
                      className={CHAIN_FOLD_CLASS}
                      {...ROWS_SUBJECT}
                      data-open={isOpen}
                    >
                      <div className={CHAIN_CLIP_CLASS}>
                        <ul
                          aria-hidden={isOpen ? undefined : true}
                          className="py-0.5 pr-1"
                          id={`chain-${chain.id}`}
                          inert={!isOpen}
                        >
                          {chain.spanIds.map((spanId) => {
                            const span = findSpan(spanId)
                            // A chain names only spans that exist
                            if (span === undefined) {
                              return null
                            }
                            return (
                              <li key={span.id}>
                                <Button
                                  aria-pressed={state.selectedId === span.id}
                                  className={SPAN_ROW_CLASS}
                                  onClick={() => {
                                    dispatch({ type: 'select', id: span.id })
                                  }}
                                >
                                  {span.fn} · app.js:{span.line}
                                </Button>
                              </li>
                            )
                          })}
                        </ul>
                      </div>
                    </div>
                  </li>
                )
              })}
            </ul>
          </section>
          <section
            aria-labelledby="code-title"
            className={PANE_CLASS}
            data-active={state.pane === 'code'}
          >
            <h2 className={PANE_TITLE_CLASS} id="code-title">
              Source
            </h2>
            <div
              aria-label="Lines of app.js"
              className={CODE_SCROLLER_CLASS}
              role="region"
              tabIndex={0}
            >
              <ol>
                {CODE.map((segments, index) => {
                  const lineNumber = index + 1
                  const isChosenLine = chosen?.line === lineNumber
                  return (
                    <li
                      className={CODE_LINE_CLASS}
                      data-chosen={isChosenLine ? '' : undefined}
                      key={lineNumber}
                    >
                      <span className={CODE_NUMBER_CLASS}>{lineNumber}</span>
                      <span>
                        {segments.map((segment) => (
                          <span
                            className={CODE_NAME_CLASS}
                            data-boxed={
                              isChosenLine && segment.fn === chosen?.fn
                                ? ''
                                : undefined
                            }
                            key={`${String(lineNumber)}-${segment.text}`}
                          >
                            {segment.text}
                          </span>
                        ))}
                      </span>
                    </li>
                  )
                })}
              </ol>
            </div>
          </section>
          <section
            aria-labelledby="lanes-title"
            className={PANE_CLASS}
            data-active={state.pane === 'lanes'}
          >
            <h2 className={PANE_TITLE_CLASS} id="lanes-title">
              Lanes
            </h2>
            <div className={LANE_HEADINGS_CLASS}>
              {LANES.map((lane) => (
                <p className={LANE_HEADING_CLASS} key={lane.id}>
                  {lane.label}
                </p>
              ))}
            </div>
            <div
              aria-label="Boxes by lane and step. The arrow keys, Home and End move between them."
              className={LANES_GRID_CLASS}
              {...ROWS_SUBJECT}
              data-placed-by-hand="the boxes are the spans of a trace, set by hand in a lane and a row of their own, so that no row of them is a set of equal choices"
              data-zoom={state.zoom}
              role="group"
              style={{
                gridTemplateRows: `repeat(${String(ROW_COUNT)}, ${String(ROW_HEIGHT_PX[state.zoom])}px)`,
              }}
            >
              {LANES.map((lane) => (
                <span
                  aria-hidden="true"
                  className={LANE_RAIL_CLASS}
                  key={lane.id}
                  style={{
                    gridColumn: lane.id,
                    gridRow: `1 / ${String(ROW_COUNT + 1)}`,
                  }}
                />
              ))}
              {SPANS.map((span) => (
                <Button
                  aria-pressed={state.selectedId === span.id}
                  className={`${SPAN_BOX_CLASS} ${LANE_COLOURS[span.lane] ?? ''}`}
                  data-specimen-start={span.id === stopId ? '' : undefined}
                  key={span.id}
                  onClick={() => {
                    dispatch({ type: 'select', id: span.id })
                  }}
                  onKeyDown={(event) => {
                    onBoxKeyDown(event, span.id)
                  }}
                  ref={(node) => {
                    // React hands over the element when the box mounts and null when it goes
                    if (node === null) {
                      boxes.current.delete(span.id)
                    } else {
                      boxes.current.set(span.id, node)
                    }
                  }}
                  style={{ gridColumn: span.lane, gridRow: span.row + 1 }}
                  tabIndex={span.id === stopId ? 0 : -1}
                >
                  <span className={SPAN_NAME_ROW_CLASS}>
                    <span aria-hidden="true" className={SPAN_COUNT_CLASS}>
                      {span.runs}×
                    </span>
                    <span className={SPAN_FN_CLASS}>{span.fn}</span>
                  </span>
                  <span className={SPAN_REF_CLASS}>app.js:{span.line}</span>
                  <span className="sr-only">, {describeRun(span)}</span>
                </Button>
              ))}
            </div>
          </section>
        </div>
        <StateKey />
      </div>
    </AppScreen>
  )
}
