import { useRef } from 'react'
import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import { useReducedMotion } from '../shared/use-reduced-motion.ts'

import { BLOCKS, BLOCK_IDS } from './blocks.ts'
import {
  BLOCK_LIST_CLASS,
  PAGE_TITLE_CLASS,
  SCROLLER_CLASS,
} from './class-names.ts'
import { PHASE_NAMES, blockStateOf, countsOf, phaseOf } from './reveal-model.ts'
import { RevealBlock } from './RevealBlock.tsx'
import { RevealControls } from './RevealControls.tsx'
import { StateKey } from './StateKey.tsx'
import { useReveal } from './use-reveal.ts'

/**
 * Scroll reveal: a made-up trail guide of eight blocks in a scroll container. The blocks below the fold wait, invisible
 * and 24 px low; as the page is scrolled and each crosses a line near the bottom of the container, it fades up into its
 * place, the blocks that arrive together one after another. A switch chooses between revealing once and every time a
 * block comes in, Replay makes every block wait again and goes back to the top, and a panel counts the blocks in each
 * state. The page is shown whole until the script has run, and with less motion asked for every block is shown at once.
 * A key under the page names every state.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `scroll-reveal--trail-guide`. The
 * state a specimen starts in makes no difference here, so it takes no props.
 *
 * @returns The fake application with its controls, its page and its key.
 *
 * @example
 * ```tsx
 * <ScrollReveal />
 * ```
 */
export default function ScrollReveal(): ReactElement {
  const isMotionReduced = useReducedMotion()
  const scrollerRef = useRef<HTMLDivElement>(null)
  const [state, dispatch] = useReveal(scrollerRef, BLOCK_IDS, isMotionReduced)

  return (
    <AppScreen>
      <div className="flex flex-col gap-5 px-4 py-5 md:px-6">
        <header className="flex flex-col gap-1" data-specimen-head="">
          <h1 className="text-xl font-semibold text-neutral-50">
            Scroll reveal
          </h1>
          <p data-specimen-intro className="text-sm text-neutral-300">
            Scroll the page below: each block fades up about 24 px as it comes
            in. Focus the page and press Page Down, or use Replay.
          </p>
        </header>
        <RevealControls
          counts={countsOf(state)}
          isOnce={state.isOnce}
          message={state.message}
          onOnceChange={(isOnce) => {
            dispatch({ type: 'once', isOnce })
          }}
          onReplay={() => {
            dispatch({ type: 'replay' })
          }}
          phaseName={PHASE_NAMES[phaseOf(state)]}
        />
        {/* The page is a named region with a tab stop, so the keyboard can scroll it */}
        <div
          aria-label="Trail guide page, scrolls"
          className={SCROLLER_CLASS}
          data-specimen-start=""
          ref={scrollerRef}
          role="region"
          tabIndex={0}
        >
          <div className={BLOCK_LIST_CLASS}>
            <h2 className={PAGE_TITLE_CLASS}>Trail guide</h2>
            {BLOCKS.map((block) => (
              <RevealBlock
                block={block}
                key={block.id}
                onSettle={(id) => {
                  dispatch({ type: 'settle', id })
                }}
                state={blockStateOf(state, block.id)}
              />
            ))}
          </div>
        </div>
        <StateKey />
      </div>
    </AppScreen>
  )
}
