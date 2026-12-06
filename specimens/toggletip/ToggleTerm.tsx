import { Button } from '@base-ui/react/button'
import { useEffect, useRef, useState } from 'react'
import type { ReactElement, RefObject } from 'react'

import {
  ARROW_CLASS,
  TERM_CLASS,
  TERM_WORDS_CLASS,
  TIP_CLASS,
} from './class-names.ts'
import { placeTip } from './tip-placement.ts'
import type { Box, TipPlacement } from './tip-placement.ts'

/** The room kept between a tip and the window's edges, in pixels. */
const GUTTER_PX = 8

/** The room between a tip and its term, which the arrow fills, in pixels. */
const GAP_PX = 10

/** How far the arrow's centre keeps from the tip's corners, in pixels. */
const ARROW_INSET_PX = 16

/** The width of the arrow's square, in pixels, which its left edge is taken from. */
const ARROW_SIZE_PX = 12

/** The attribute that marks the parts of a toggletip (the term and its tip), so that a press on either is not outside. */
export const TOGGLETIP_PART = 'data-toggletip-part'

/**
 * Turns the box a browser reports into the plain box the placement works with.
 *
 * @param rect - What `getBoundingClientRect` gave.
 * @returns The same box, with no more than the four numbers.
 */
function boxOf(rect: DOMRect): Box {
  return {
    left: rect.left,
    top: rect.top,
    width: rect.width,
    height: rect.height,
  }
}

/** What {@link Tip} needs. */
interface TipProps {
  /** The term the tip belongs to. */
  readonly triggerRef: RefObject<HTMLButtonElement | null>
  /** The positioned box the tip is drawn in. */
  readonly containerRef: RefObject<HTMLElement | null>
  /** The tip's words. */
  readonly words: string
}

/**
 * The open tip: it measures its term, its own size and the page's window, asks {@link placeTip} where it goes, and
 * draws itself there with an arrow that points at the term. It fades in once it is placed, where motion is welcome.
 *
 * {@link ToggleTerm} draws it inside the live region that follows its term, and only while the tip is open, so that it
 * starts afresh each time.
 *
 * @param props - The term, the positioned box and the words.
 * @returns The tip.
 */
function Tip({ triggerRef, containerRef, words }: TipProps): ReactElement {
  const tipRef = useRef<HTMLSpanElement>(null)
  const [placement, setPlacement] = useState<TipPlacement | null>(null)
  const [isEntered, setIsEntered] = useState(false)

  // The tip is measured and placed once every ref of the page is set, and again when the window changes size or the
  // faces of the page arrive; it stays at nothing until then, so that no picture of it is drawn unplaced
  useEffect(() => {
    /** Measures the boxes and places the tip. */
    function measure(): void {
      const trigger = triggerRef.current
      const container = containerRef.current
      const tip = tipRef.current
      const bounds = trigger?.closest('main')
      // Nothing to place without the four boxes
      if (!trigger || !container || !tip || !bounds) {
        return
      }
      const placed = placeTip({
        trigger: boxOf(trigger.getBoundingClientRect()),
        tip: { width: tip.offsetWidth, height: tip.offsetHeight },
        bounds: boxOf(bounds.getBoundingClientRect()),
        gutter: GUTTER_PX,
        gap: GAP_PX,
        arrowInset: ARROW_INSET_PX,
      })
      const origin = container.getBoundingClientRect()
      setPlacement({
        ...placed,
        left: placed.left - origin.left,
        top: placed.top - origin.top,
      })
    }
    measure()
    window.addEventListener('resize', measure)
    // The web faces arrive after the first paint and re-wrap the sentence, which moves the term: the tip is placed again
    // once they are in, so that it never stands where the term was (over the term's corner, on a phone)
    const fonts = 'fonts' in document ? document.fonts : null
    fonts?.addEventListener('loadingdone', measure)
    void fonts?.ready.then(measure)
    return (): void => {
      window.removeEventListener('resize', measure)
      fonts?.removeEventListener('loadingdone', measure)
    }
  }, [triggerRef, containerRef])

  // The fade needs one picture drawn at nothing before the one at full: two frames after the tip is placed
  const isPlaced = placement !== null
  useEffect(() => {
    // A tip that is not placed yet has no fade to start
    if (!isPlaced) {
      return undefined
    }
    let inner = 0
    const outer = requestAnimationFrame(() => {
      inner = requestAnimationFrame(() => {
        setIsEntered(true)
      })
    })
    return (): void => {
      cancelAnimationFrame(outer)
      cancelAnimationFrame(inner)
    }
  }, [isPlaced])

  return (
    <span
      className={TIP_CLASS}
      {...{ [TOGGLETIP_PART]: '' }}
      data-entered={isEntered ? '' : undefined}
      data-open=""
      data-side={placement?.side}
      data-specimen-overlay=""
      ref={tipRef}
      style={{ left: placement?.left ?? 0, top: placement?.top ?? 0 }}
    >
      {words}
      {/* The arrow stands on the tip's edge nearest the term, at the term's own place along it */}
      {placement === null ? null : (
        <span
          aria-hidden="true"
          className={ARROW_CLASS}
          style={{
            left: placement.arrowLeft - ARROW_SIZE_PX / 2,
            [placement.side === 'top' ? 'bottom' : 'top']:
              -ARROW_SIZE_PX / 2 + 2,
          }}
        />
      )}
    </span>
  )
}

/** What {@link ToggleTerm} draws. */
interface ToggleTermProps {
  /** The word as the sentence writes it. */
  readonly word: string
  /** The tip's words. */
  readonly tip: string
  /** Whether the tip is open. */
  readonly isOpen: boolean
  /** What a press on the term does. */
  readonly onToggle: () => void
  /** The positioned box the tip is drawn in. */
  readonly containerRef: RefObject<HTMLElement | null>
  /** Whether the stage focuses this term when the reader enters the specimen. */
  readonly isStart?: boolean
}

/**
 * One term inside a sentence, and the tip it opens: a button with a dotted underline that carries `aria-expanded`, and
 * after it a live region that is on the page before the tip is, so that the tip's words are read out when it opens. The
 * focus stays on the term.
 *
 * The toggletip specimen draws each of its terms with it.
 *
 * @param props - The word, the tip, whether it is open, what a press does and the positioned box.
 * @returns The term and its live region.
 *
 * @example
 * ```tsx
 * <ToggleTerm containerRef={page} isOpen={false} onToggle={toggle} tip="The anchor is…" word="anchor" />
 * ```
 */
export function ToggleTerm({
  word,
  tip,
  isOpen,
  onToggle,
  containerRef,
  isStart = false,
}: ToggleTermProps): ReactElement {
  const button = useRef<HTMLButtonElement>(null)
  return (
    <>
      <Button
        aria-expanded={isOpen}
        className={TERM_CLASS}
        {...{ [TOGGLETIP_PART]: '' }}
        data-specimen-start={isStart ? '' : undefined}
        onClick={onToggle}
        ref={button}
      >
        <span className={TERM_WORDS_CLASS}>{word}</span>
      </Button>
      <span role="status">
        {isOpen ? (
          <Tip containerRef={containerRef} triggerRef={button} words={tip} />
        ) : null}
      </span>
    </>
  )
}
