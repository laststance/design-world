import { useEffect, useReducer, useRef } from 'react'
import type { ReactElement } from 'react'
import { flushSync } from 'react-dom'

import { AppScreen } from '../shared/AppScreen.tsx'
import { EffectStatus } from '../shared/EffectStatus.tsx'
import { RadioRow } from '../shared/RadioRow.tsx'
import { useReducedMotion } from '../shared/use-reduced-motion.ts'

import {
  FACTS_CLASS,
  GALLERY_STATUS_PANEL_CLASS,
  PAGE_CLASS,
  SETTINGS_CLASS,
  VIEW_TRANSITION_STYLES,
} from './class-names.ts'
import { POSTCARDS, postcardById } from './postcards.ts'
import { DetailView, GalleryGrid } from './PostcardViews.tsx'
import { StateKey } from './StateKey.tsx'
import { hasViewTransitions, swapView } from './swap-dom.ts'
import {
  PHASE_NAMES,
  choosePath,
  describePath,
  initialViewTransitionState,
  phaseOf,
  viewTransitionReducer,
} from './view-transition-model.ts'
import type { Simulation, ViewName } from './view-transition-model.ts'

/** What the reader can pretend, in the order the row shows it. */
const SIMULATION_CHOICES: readonly {
  readonly value: Simulation
  readonly label: string
}[] = [
  { value: 'none', label: 'This browser' },
  { value: 'no-api', label: 'No startViewTransition' },
  { value: 'reduced', label: 'Reduced motion' },
]

/**
 * View transition: a made-up gallery of six postcards. Pressing a card opens it, and the tile of the card seems to travel
 * and grow into the picture at the top of the detail view, because both tiles carry one `view-transition-name` and the
 * browser animates between the two states with `document.startViewTransition`. Back does the same the other way. A browser
 * without the method, and a reader who asked for less motion, get a plain swap, and a row of choices lets any browser
 * pretend to be either. A panel names the state (List, Detail or Transition running) and says which path the last change took.
 * A key under the gallery names every state.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `view-transition--gallery`. The state
 * a specimen starts in makes no difference here, so it takes no props.
 *
 * @returns The fake application with the status, the settings, the gallery and the key.
 *
 * @example
 * ```tsx
 * <ViewTransition />
 * ```
 */
export default function ViewTransition(): ReactElement {
  const isMotionReduced = useReducedMotion()
  const [state, dispatch] = useReducer(
    viewTransitionReducer,
    undefined,
    initialViewTransitionState,
  )
  const backRef = useRef<HTMLButtonElement>(null)
  const cardRefs = useRef(new Map<string, HTMLButtonElement>())
  const hasApi = hasViewTransitions(document)

  // The focus follows the view: Back when the detail view opens, the card that was opened when the list comes back
  useEffect(() => {
    // Nothing has changed yet, so the reader's focus is where they left it
    if (state.changeId === 0) {
      return
    }
    // Focus goes to Back in the detail view, and to the shared card on the way back
    if (state.view === 'detail') {
      backRef.current?.focus()
    } else if (state.sharedId !== null) {
      cardRefs.current.get(state.sharedId)?.focus()
    }
  }, [state.changeId, state.view, state.sharedId])

  /**
   * Changes the view by the path the facts allow. The new view is rendered in the same turn as the update, so that the
   * browser's second picture shows it.
   *
   * @param to - The view to go to.
   * @param id - The postcard the change is about.
   */
  function change(to: ViewName, id: string): void {
    const path = choosePath({
      hasApi,
      isMotionReduced,
      simulation: state.simulation,
    })
    const changeId = state.changeId + 1
    // The tile that is pressed takes the shared name before the browser takes the picture of the old view
    if (path === 'view-transition' && to === 'detail') {
      flushSync(() => {
        dispatch({ type: 'share', id })
      })
    }
    void swapView(
      document,
      path,
      () => {
        flushSync(() => {
          dispatch({ type: 'go', to, id, path })
        })
      },
      to === 'detail' ? 'open' : 'back',
    ).then(() => {
      // A transition that has ended lets the cards and Back take presses again
      if (path === 'view-transition') {
        dispatch({ type: 'finished', changeId })
      }
    })
  }

  const openPostcard = state.openId === null ? null : postcardById(state.openId)

  return (
    <AppScreen>
      <style>{VIEW_TRANSITION_STYLES}</style>
      <div
        className={PAGE_CLASS}
        data-vt-path={state.lastPath ?? 'none'}
        data-vt-running={state.isRunning ? 'true' : 'false'}
        data-vt-view={state.view}
      >
        <header className="flex flex-col gap-1" data-specimen-head="">
          <h1 className="text-xl font-semibold text-neutral-50">
            View transition
          </h1>
          <p data-specimen-intro className="text-sm text-neutral-300">
            Press a postcard. Its tile moves and grows into the detail view
            where the browser can animate it, and the page says which path ran.
          </p>
        </header>
        <EffectStatus
          detail={`Last change: ${describePath(state.lastPath)}`}
          message={state.message}
          panelClassName={GALLERY_STATUS_PANEL_CLASS}
          phaseName={PHASE_NAMES[phaseOf(state)]}
        />
        <div className={SETTINGS_CLASS}>
          <RadioRow
            choices={SIMULATION_CHOICES}
            label="Test as"
            onChange={(simulation) => {
              dispatch({ type: 'simulate', simulation })
            }}
            value={state.simulation}
          />
          <p className={FACTS_CLASS} data-vt-facts="">
            This browser: startViewTransition {hasApi ? 'present' : 'missing'}
            {' · '}
            reduced motion {isMotionReduced ? 'asked for' : 'not asked for'}
          </p>
        </div>
        {/* One view at a time: both views hold the shared name, and two elements with one name cancel the transition */}
        {openPostcard === null ? (
          <GalleryGrid
            cardRefs={cardRefs}
            isRunning={state.isRunning}
            onOpen={(id) => {
              change('detail', id)
            }}
            postcards={POSTCARDS}
            sharedId={state.sharedId}
          />
        ) : (
          <DetailView
            backRef={backRef}
            isRunning={state.isRunning}
            onBack={() => {
              change('list', openPostcard.id)
            }}
            postcard={openPostcard}
          />
        )}
        <StateKey />
      </div>
    </AppScreen>
  )
}
