import { useEffect, useReducer, useRef, useState } from 'react'
import type { KeyboardEvent, ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import { RadioRow } from '../shared/RadioRow.tsx'
import { useReducedMotion } from '../shared/use-reduced-motion.ts'
import type { SpecimenProps } from '../specimen-state.ts'

import {
  CENTRE_BUTTON_CLASS,
  GROUND_CLASS,
  ORIGIN_CLASS,
  PAGE_CLASS,
  STAGE_CLASS,
  STATUS_CLASS,
} from './wheel-class-names.ts'
import {
  actionForKey,
  initialWheelState,
  itemsOf,
  wheelReducer,
} from './wheel-model.ts'
import type { WheelArc } from './wheel-model.ts'
import { WheelMenu } from './WheelMenu.tsx'

/** The choices of the arc row. */
const ARC_CHOICES = [
  { value: 'full', label: 'Full circle' },
  { value: 'half', label: 'Half circle' },
  { value: 'quarter', label: 'Quarter circle' },
] as const satisfies readonly { value: WheelArc; label: string }[]

/**
 * Tells whether the items have left the centre yet: they start on it and move out one frame after the wheel opens, which
 * is what lets the browser draw the trip. Under reduced motion they are out at once, and a closed wheel has none out.
 *
 * The wheel calls it on every draw.
 *
 * @param isOpen - Whether the wheel is open.
 * @param isMotionReduced - Whether the person asked their system for less motion.
 * @returns Whether the items stand in their places.
 *
 * @example
 * ```tsx
 * const isOut = useItemsOut(state.isOpen, false)
 * ```
 */
function useItemsOut(isOpen: boolean, isMotionReduced: boolean): boolean {
  const [isOut, setIsOut] = useState(false)
  useEffect(() => {
    // Closing puts the items back, so that the next opening makes the trip again
    if (!isOpen) {
      setIsOut(false)
      return undefined
    }
    const frame = requestAnimationFrame(() => {
      setIsOut(true)
    })
    return (): void => {
      cancelAnimationFrame(frame)
    }
  }, [isOpen])
  return isMotionReduced ? isOpen : isOut
}

/**
 * Names the wheel's state in words, for the status line.
 *
 * @param isOpen - Whether the wheel is open.
 * @param arc - The arc.
 * @param count - How many items the arc holds.
 * @returns The words.
 *
 * @example
 * ```ts
 * wheelLine(true, 'half', 4) // => 'open, half circle, 4 items'
 * ```
 */
function wheelLine(isOpen: boolean, arc: WheelArc, count: number): string {
  // A closed wheel is named by one word
  if (!isOpen) {
    return 'closed'
  }
  return `open, ${arc} circle, ${count} items`
}

/**
 * Radial menu, Wheel: a round Tools button that opens its commands round it on a full, a half or a quarter circle.
 * Every item has its label in words and is 80 by 44 px. The Arrow keys go round the circle and back to the first item,
 * Home and End jump to the ends, Enter or Space chooses, and Escape closes the wheel and gives focus back to the button.
 * The items travel out from the button where motion is welcome and appear at once under reduced motion. The last
 * choice is named in a status line.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `radial-menu--wheel`.
 *
 * @param props - The state the specimen starts in: `open` draws the wheel open.
 * @returns The fake application with its wheel.
 *
 * @example
 * ```tsx
 * <Wheel initialState="closed" />
 * ```
 */
export default function Wheel({ initialState }: SpecimenProps): ReactElement {
  const [state, dispatch] = useReducer(wheelReducer, initialState, (start) =>
    initialWheelState(start === 'open'),
  )
  const isMotionReduced = useReducedMotion()
  const isOut = useItemsOut(state.isOpen, isMotionReduced)
  const centreRef = useRef<HTMLButtonElement>(null)
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([])
  const items = itemsOf(state.arc)
  const chosen = items.find((item) => item.id === state.chosenId)

  // While the wheel is open, focus follows the item the keys are on
  useEffect(() => {
    // A closed wheel leaves focus where it is
    if (state.isOpen) {
      itemRefs.current[state.active]?.focus()
    }
  }, [state.isOpen, state.active, state.arc])

  const onMenuKeyDown = (event: KeyboardEvent<HTMLElement>): void => {
    const action = actionForKey(event.key)
    // A key the wheel does not use is the page's
    if (action === null) {
      return
    }
    event.preventDefault()
    dispatch(action)
    // Closing by key hands focus back to the button that opened the wheel
    if (action.type === 'close') {
      centreRef.current?.focus()
    }
  }

  return (
    <AppScreen>
      <div className={PAGE_CLASS}>
        <h1 className="text-xl font-semibold text-neutral-50">Canvas tools</h1>
        <RadioRow
          choices={ARC_CHOICES}
          label="Arc"
          onChange={(arc) => {
            dispatch({ type: 'arc', arc })
          }}
          value={state.arc}
        />
        <div className={GROUND_CLASS}>
          <div className={STAGE_CLASS[state.arc]}>
            <div
              className={ORIGIN_CLASS[state.arc]}
              onBlur={(event) => {
                const isStillInside =
                  event.relatedTarget instanceof Node &&
                  event.currentTarget.contains(event.relatedTarget)
                // Focus leaving the wheel for the rest of the page closes it
                if (state.isOpen && !isStillInside) {
                  dispatch({ type: 'close' })
                }
              }}
            >
              <button
                aria-expanded={state.isOpen}
                aria-haspopup="menu"
                className={CENTRE_BUTTON_CLASS}
                data-specimen-start=""
                onClick={() => {
                  dispatch({ type: 'toggle' })
                }}
                ref={centreRef}
                type="button"
              >
                Tools
              </button>
              {state.isOpen ? (
                <WheelMenu
                  isOut={isOut}
                  itemRefs={itemRefs}
                  onChoose={(id) => {
                    dispatch({ type: 'choose', id })
                    centreRef.current?.focus()
                  }}
                  onKeyDown={onMenuKeyDown}
                  state={state}
                />
              ) : null}
            </div>
          </div>
        </div>
        <div className={STATUS_CLASS}>
          <p>
            Menu:{' '}
            <strong className="text-neutral-50">
              {wheelLine(state.isOpen, state.arc, items.length)}
            </strong>
          </p>
          <p aria-live="polite" role="status">
            {chosen === undefined
              ? 'Nothing chosen yet.'
              : `Chose ${chosen.label}.`}
          </p>
        </div>
      </div>
    </AppScreen>
  )
}
