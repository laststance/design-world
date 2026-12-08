import { useEffect, useRef, useState } from 'react'
import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import type { SpecimenProps } from '../specimen-state.ts'

import {
  BLOCK_CLASS,
  HEADLINE_CLASS,
  LEAD_CLASS,
  LANDING_PAGE_CLASS,
  TERM_PARAGRAPH_CLASS,
} from './class-names.ts'
import { StateKey } from './StateKey.tsx'
import { nextOpenId, termOf } from './tips.ts'
import { TOGGLETIP_PART, ToggleTerm } from './ToggleTerm.tsx'

/**
 * Toggletip, Tap a term for a tip: the landing page of a made-up library whose sentences hold terms with a dotted
 * underline. A press on a term opens a tip above it and a second press closes it; Escape and a press anywhere else close
 * it too, and opening another term closes the first. The tip is plain text in a live region that is on the page before
 * it, so it is read out when it opens, and the focus stays on the term. It is placed by script: centred above the term,
 * shifted along the edge to keep an 8 px gutter, flipped below when there is no room above, and its arrow keeps pointing
 * at the term. It fades in where motion is welcome. A key under the page names every state.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `toggletip--tap-term-arrow`. The
 * state a specimen starts in decides whether the first tip starts open.
 *
 * @param props - The state the specimen starts in.
 * @returns The fake application with its page, its terms and its key.
 *
 * @example
 * ```tsx
 * <TapTerm initialState="open" />
 * ```
 */
export default function TapTerm({ initialState }: SpecimenProps): ReactElement {
  const [openId, setOpenId] = useState<string | null>(
    initialState === 'open' ? 'anchor' : null,
  )
  const page = useRef<HTMLDivElement>(null)

  // Escape and a press anywhere but on a term or its tip close the tip that is open
  useEffect(() => {
    // With no tip open there is nothing to listen for
    if (openId === null) {
      return undefined
    }
    /**
     * Closes the tip on Escape.
     *
     * @param event - The key press.
     */
    function onKeyDown(event: KeyboardEvent): void {
      // Only Escape puts a tip away by the keyboard
      if (event.key === 'Escape') {
        setOpenId(null)
      }
    }
    /**
     * Closes the tip on a press outside the terms and the tip.
     *
     * @param event - The press.
     */
    function onPointerDown(event: PointerEvent): void {
      // A press on a term or on the tip is its own
      if (
        !(event.target instanceof Element) ||
        event.target.closest(`[${TOGGLETIP_PART}]`) === null
      ) {
        setOpenId(null)
      }
    }
    document.addEventListener('keydown', onKeyDown)
    document.addEventListener('pointerdown', onPointerDown)
    return (): void => {
      document.removeEventListener('keydown', onKeyDown)
      document.removeEventListener('pointerdown', onPointerDown)
    }
  }, [openId])

  /**
   * Draws one term of the page with the tip it opens.
   *
   * @param id - The term's id.
   * @param isStart - Whether the stage focuses it when the reader enters.
   * @returns The term.
   */
  function termFor(id: string, isStart = false): ReactElement {
    const term = termOf(id)
    return (
      <ToggleTerm
        containerRef={page}
        isOpen={openId === id}
        isStart={isStart}
        onToggle={() => {
          setOpenId((current) => nextOpenId(current, id))
        }}
        tip={term.tip}
        word={term.word}
      />
    )
  }

  return (
    <AppScreen>
      <div className={LANDING_PAGE_CLASS} ref={page}>
        <h1 className={HEADLINE_CLASS}>Skerry</h1>
        <p className={LEAD_CLASS}>
          A small library for setting one box next to another.
        </p>
        <p className={TERM_PARAGRAPH_CLASS}>
          A small library that sets a box beside its {termFor('anchor', true)}{' '}
          and keeps it on the screen.
        </p>
        <p className={TERM_PARAGRAPH_CLASS}>
          When a {termFor('collision')} would hide the box, it slides away from
          the edge.
        </p>
        <div className={BLOCK_CLASS}>
          <h2 className="text-base font-semibold text-neutral-50">
            Smart placement
          </h2>
          <p className={`mt-2 ${TERM_PARAGRAPH_CLASS}`}>
            The box keeps a {termFor('gutter')} from every edge, flips to the
            other side when it has no room, and never covers the term it
            explains.
          </p>
        </div>
        <StateKey />
      </div>
    </AppScreen>
  )
}
