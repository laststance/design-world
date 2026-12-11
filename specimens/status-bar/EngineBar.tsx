import { Button } from '@base-ui/react/button'
import { Field } from '@base-ui/react/field'
import { Switch } from '@base-ui/react/switch'
import { useEffect, useReducer } from 'react'
import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'

import {
  BAR_CLASS,
  BAR_ENGINE_CLASS,
  BAR_FIGURES_CLASS,
  BAR_VERSION_CLASS,
  BUTTON_CLASS,
  BUTTON_WORDS_CLASS,
  CELL_CLASS,
  CONTROLS_CLASS,
  DOT_OFF_CLASS,
  DOT_ON_CLASS,
  DOT_STARTING_CLASS,
  EMPTY_CLASS,
  EMPTY_ROW_HEIGHT,
  FIGURE_CLASS,
  FIGURE_NAME_CLASS,
  HEAD_CELL_CLASS,
  HELD_ROWS_CLASS,
  HIGH_CLASS,
  HIGH_MARK_CLASS,
  NOTE_CLASS,
  PAGE_CLASS,
  ROW_CLASS,
  STATUS_CELL_CLASS,
  SWITCH_LABEL_CLASS,
  SWITCH_THUMB_CLASS,
  SWITCH_TRACK_CLASS,
  TABLE_CLASS,
  TITLE_CLASS,
  WIDE_CELL_CLASS,
} from './class-names.ts'
import {
  engineReducer,
  engineWords,
  figuresOf,
  initialEngineState,
  isRunning,
  START_DELAY_MS,
  VERSION_LABEL,
  visibleServices,
} from './engine-model.ts'
import type { EnginePhase } from './engine-model.ts'
import { StateKey } from './StateKey.tsx'

/** The dot of each phase of the engine: filled while it runs, a ring with a light centre while it starts, a plain ring while it is stopped. */
const DOT_CLASS: Record<EnginePhase, string> = {
  running: DOT_ON_CLASS,
  starting: DOT_STARTING_CLASS,
  stopped: DOT_OFF_CLASS,
}

/** The words of the engine button for each phase: it stops a running engine and starts a stopped one. */
/** What the page says under its controls while the engine is stopped. */
const STOPPED_NOTE = 'The engine is not running, so no service can be switched.'

/**
 * Gives the height of the room the page keeps at its foot for the rows the switch leaves out.
 *
 * @param heldRows - How many rows the switch leaves out.
 * @param isEmptyShown - Whether the row that says no service is running stands in their place.
 * @returns A CSS length.
 */
function heldRowsHeight(heldRows: number, isEmptyShown: boolean): string {
  // The row that says no service is running takes part of the room it stands in
  return isEmptyShown
    ? `calc(${String(heldRows)} * var(--row-height) - ${EMPTY_ROW_HEIGHT})`
    : `calc(${String(heldRows)} * var(--row-height))`
}

const ENGINE_BUTTON_WORDS: Record<EnginePhase, string> = {
  running: 'Stop engine',
  starting: 'Starting',
  stopped: 'Start engine',
}

/**
 * Engine and resource status bar: a made-up engine with four services in a table, and a thin bar at the foot of the
 * window that only reports. The bar holds an engine dot with its words at the left, the memory, processor and disk
 * figures in the middle and the version at the far end. A button above the table stops and starts the engine, which takes
 * a moment to come up; a Start or Stop button on a row changes the figures as the service joins or leaves; a switch lists
 * only the running services. Only the engine's words are a status that a screen reader announces, so the figures do not
 * speak at every change. The bar wraps to two lines on a phone.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of
 * `status-bar--engine-and-resource-status-bar`. The state a specimen starts in makes no difference to the engine, so it
 * takes no props.
 *
 * @returns The page with the controls, the table, the key of states and the bar.
 *
 * @example
 * ```tsx
 * <EngineBar />
 * ```
 */
export default function EngineBar(): ReactElement {
  const [state, dispatch] = useReducer(
    engineReducer,
    undefined,
    initialEngineState,
  )
  // The engine takes a moment to come up: a starting engine waits for its clock and then runs
  useEffect(() => {
    // Only a starting engine has a clock to wait on
    if (state.phase !== 'starting') {
      return undefined
    }
    const timer = window.setTimeout(() => {
      dispatch({ type: 'engineStarted' })
    }, START_DELAY_MS)
    return (): void => {
      window.clearTimeout(timer)
    }
  }, [state.phase])
  const figures = figuresOf(state)
  const services = visibleServices(state)
  const isUp = state.phase === 'running'
  return (
    <AppScreen>
      <div className={PAGE_CLASS}>
        <h1 className={TITLE_CLASS}>Services</h1>
        <div className={CONTROLS_CLASS}>
          <Button
            className={BUTTON_CLASS}
            data-specimen-start=""
            disabled={state.phase === 'starting'}
            focusableWhenDisabled
            onClick={() => {
              dispatch({
                type: isUp ? 'stopEngine' : 'startEngine',
              })
            }}
          >
            <span className={BUTTON_WORDS_CLASS}>
              {ENGINE_BUTTON_WORDS[state.phase]}
            </span>
          </Button>
          <Field.Root>
            <Field.Label className={SWITCH_LABEL_CLASS}>
              <Switch.Root
                checked={state.onlyRunning}
                className={SWITCH_TRACK_CLASS}
                onCheckedChange={(isOn) => {
                  dispatch({ type: 'onlyRunning', value: isOn })
                }}
              >
                <Switch.Thumb className={SWITCH_THUMB_CLASS} />
              </Switch.Root>
              Only show running
            </Field.Label>
          </Field.Root>
        </div>
        {isUp ? null : <p className={NOTE_CLASS}>{STOPPED_NOTE}</p>}
        <table className={TABLE_CLASS}>
          <caption className="sr-only">Services of the engine</caption>
          <thead>
            <tr>
              <th className={HEAD_CELL_CLASS} scope="col">
                Name
              </th>
              <th className={HEAD_CELL_CLASS} scope="col">
                Status
              </th>
              <th
                className={`${HEAD_CELL_CLASS} ${WIDE_CELL_CLASS}`}
                scope="col"
              >
                Port
              </th>
              <th
                className={`${HEAD_CELL_CLASS} ${WIDE_CELL_CLASS}`}
                scope="col"
              >
                CPU
              </th>
              <th className={HEAD_CELL_CLASS} scope="col">
                <span className="sr-only">Action</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {services.length === 0 ? (
              <tr>
                <td className={EMPTY_CLASS} colSpan={5}>
                  No service is running.
                </td>
              </tr>
            ) : (
              services.map((service) => {
                const isOn = isRunning(state, service)
                return (
                  <tr className={ROW_CLASS} key={service.id}>
                    <th className={`${CELL_CLASS} font-medium`} scope="row">
                      {service.name}
                    </th>
                    <td className={CELL_CLASS}>
                      <span className={STATUS_CELL_CLASS}>
                        <span
                          aria-hidden="true"
                          className={isOn ? DOT_ON_CLASS : DOT_OFF_CLASS}
                        />
                        {isOn ? 'Running' : 'Stopped'}
                      </span>
                    </td>
                    <td
                      className={`${CELL_CLASS} ${WIDE_CELL_CLASS} ${FIGURE_CLASS}`}
                    >
                      {service.port}
                    </td>
                    <td
                      className={`${CELL_CLASS} ${WIDE_CELL_CLASS} ${FIGURE_CLASS}`}
                    >
                      {isOn ? `${service.cpuPercent.toFixed(1)}%` : '--'}
                    </td>
                    <td className={`${CELL_CLASS} text-right`}>
                      <Button
                        aria-label={`${service.isOn ? 'Stop' : 'Start'} ${service.name}`}
                        className={BUTTON_CLASS}
                        disabled={!isUp}
                        focusableWhenDisabled
                        onClick={() => {
                          dispatch({ type: 'toggleService', id: service.id })
                        }}
                      >
                        <span className={BUTTON_WORDS_CLASS}>
                          {service.isOn ? 'Stop' : 'Start'}
                        </span>
                      </Button>
                    </td>
                  </tr>
                )
              })
            )}
          </tbody>
        </table>
        <StateKey />
        {/* The page keeps its height at its foot: the note a stopped engine shows and the rows the switch leaves out stand
            here, unseen, while they are away, so that a reader at the page's end is not pulled up under the press */}
        <div aria-hidden="true" className="invisible -mt-4">
          {isUp ? (
            <p
              className={`mt-4 ${NOTE_CLASS} before:content-[attr(data-sentence)]`}
              data-sentence={STOPPED_NOTE}
            />
          ) : null}
          <div
            className={HELD_ROWS_CLASS}
            style={{
              height: heldRowsHeight(
                state.services.length - services.length,
                services.length === 0,
              ),
            }}
          />
        </div>
      </div>
      <div aria-label="Engine status" className={BAR_CLASS} role="group">
        <p className={BAR_ENGINE_CLASS} role="status">
          <span aria-hidden="true" className={DOT_CLASS[state.phase]} />
          {engineWords(state.phase)}
        </p>
        <ul aria-label="Resource use" className={BAR_FIGURES_CLASS}>
          <li>
            <span className={FIGURE_NAME_CLASS}>Memory</span>{' '}
            <span className={FIGURE_CLASS}>{figures.memory}</span>
            {figures.isMemoryHigh ? (
              <span className={HIGH_CLASS}>
                {' '}
                <span aria-hidden="true" className={HIGH_MARK_CLASS} />
                High
              </span>
            ) : null}
          </li>
          <li>
            <span className={FIGURE_NAME_CLASS}>CPU</span>{' '}
            <span className={FIGURE_CLASS}>{figures.cpu}</span>
          </li>
          <li>
            <span className={FIGURE_NAME_CLASS}>Disk</span>{' '}
            <span className={FIGURE_CLASS}>{figures.disk}</span>
          </li>
        </ul>
        <p className={BAR_VERSION_CLASS}>{VERSION_LABEL}</p>
      </div>
    </AppScreen>
  )
}
