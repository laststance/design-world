import { useEffect, useRef, useState } from 'react'
import type { ReactElement } from 'react'
import { flushSync } from 'react-dom'

import type { FirstScreenView, StageVariantView } from './first-screen-view.ts'
import { frameLayout } from './frame-layout.ts'
import { waitsForPlay } from './frame-readiness.ts'
import { useElementWidth, useMediaQuery } from './stage-hooks.ts'
import { StageBar } from './StageBar.tsx'
import { StageView } from './StageView.tsx'
import { useMoreBelow } from './use-more-below.ts'
import { useStageFrame } from './use-stage-frame.ts'
import { historyMovesSoFar } from './variant-address.ts'
import { switchDirection, switchVariant } from './variant-switch.ts'

/** What {@link Stage} shows. */
interface StageProps {
  readonly view: FirstScreenView
  /** The variant on the stage. */
  readonly selected: StageVariantView
  /** Shows another variant (the address and the page's CSS follow). */
  readonly onSelect: (variantId: string) => void
}

/**
 * The stage: a link to skip it, its bar (the variant switch, "Accessibility tree", "Open in a new tab") and its view
 * (the still, then the running specimen in a frame scaled to the stage's width). It has no caption: each variant's
 * credit and why it was kept are said once, in the Variants section ({@link EntryVariants}).
 *
 * {@link EntryStage} renders it when the entry has variants.
 *
 * @param props - The first screen's view, the variant on the stage and how to show another.
 * @returns The stage.
 *
 * @example
 * ```tsx
 * <Stage onSelect={select} selected={selected} view={view} />
 * ```
 */
export function Stage({ view, selected, onSelect }: StageProps): ReactElement {
  const [isTreeAsked, setIsTreeAsked] = useState(false)
  // Only a variant whose tree is recorded can show it: one without has no such tool, and shows its specimen
  const isTreeShown = isTreeAsked && selected.accessibilityTree !== null
  // "Play" is pressed for one variant: another one that moves by itself asks again
  const [playedVariantIds, setPlayedVariantIds] = useState<readonly string[]>(
    [],
  )
  const pointerIsFine = useMediaQuery('(pointer: fine)', true)
  const prefersReducedMotion = useMediaQuery(
    '(prefers-reduced-motion: reduce)',
    false,
  )
  const isWaitingForPlay = waitsForPlay({
    prefersReducedMotion,
    movesByItself: selected.movesByItself,
    playPressed: playedVariantIds.includes(selected.id),
  })
  const viewId = `${view.subjectId}-stage-view`
  const frameRef = useRef<HTMLIFrameElement>(null)
  const operateRef = useRef<HTMLButtonElement>(null)
  // The view's width, which the frame's scale follows: the frame is made only once it is known
  const [viewWidthPx, setViewWidthPx] = useState<number | null>(null)
  const frame = useStageFrame({
    variantId: selected.id,
    specimenAddress: selected.specimenAddress,
    isWaitingForPlay,
    isViewMeasured: viewWidthPx !== null,
    viewId,
    frameRef,
    operateRef,
  })
  // No observer of the page's sizes runs while the frame loads: Firefox lays a loading page of a frame out early on every
  // turn of one in the page around it (#542)
  const isFrameLoading = frame.state.phase === 'loading'
  const measureView = useElementWidth(isFrameLoading, setViewWidthPx)
  // The view is a part of the specimen while more of it lies below
  const hasMoreBelow = useMoreBelow(
    frameRef,
    frame.state.phase === 'ready',
    frame.address,
  )
  // Until the view is measured (on the server and while the island hydrates) the page's CSS draws the view alone
  const layout =
    viewWidthPx === null
      ? null
      : frameLayout({
          stageWidthPx: viewWidthPx,
          window: selected.window,
          pointerIsFine,
        })

  // The variant the reader asked for last. A switch shows it a moment later (the browser takes its picture of the
  // stage first), and a press made meanwhile starts from what they asked for, not from what is still on the stage
  const requestedId = useRef(selected.id)
  // How many times the reader had gone Back or Forward when they asked for it
  const movesAtRequest = useRef(historyMovesSoFar())
  useEffect(() => {
    requestedId.current = selected.id
  }, [selected.id])

  const select = (variantId: string): void => {
    // Back or Forward since the last press put its entry's own variant on the stage: the press starts from that one
    const fromId =
      movesAtRequest.current === historyMovesSoFar()
        ? requestedId.current
        : selected.id
    // The variant asked for is the one already asked for
    if (variantId === fromId) {
      return
    }
    requestedId.current = variantId
    movesAtRequest.current = historyMovesSoFar()
    const movesWhenAsked = movesAtRequest.current
    switchVariant(
      document,
      () => {
        // A press that came since has asked for another variant, or Back or Forward has put its entry's own variant on
        // the stage since: this one is not shown, and the entry keeps its address
        if (
          requestedId.current !== variantId ||
          historyMovesSoFar() !== movesWhenAsked
        ) {
          return
        }
        flushSync(() => {
          onSelect(variantId)
        })
      },
      !prefersReducedMotion,
      switchDirection(
        view.variants.map((variant) => variant.id),
        fromId,
        variantId,
      ),
    )
  }

  // "Play" and "Try again" go once they are pressed: the reader goes on from the stage's view, where they were
  const focusView = (): void => {
    document.getElementById(viewId)?.focus({ preventScroll: true })
  }

  return (
    <div
      aria-label={`${view.subjectTitle} running`}
      className="stage"
      role="region"
    >
      <a
        className="stage-skip pill"
        href={`#${view.subjectId}-first-screen-side`}
      >
        Skip the specimen
      </a>
      <StageBar
        isFrameLoading={isFrameLoading}
        isTreeShown={isTreeShown}
        onSelect={select}
        onToggleTree={() => {
          frame.leave()
          setIsTreeAsked((asked) => !asked)
        }}
        selected={selected}
        view={view}
      />
      <StageView
        frame={frame}
        frameRef={frameRef}
        hasMoreBelow={hasMoreBelow}
        isTreeShown={isTreeShown}
        isWaitingForPlay={isWaitingForPlay}
        layout={layout}
        measure={measureView}
        onPlay={() => {
          focusView()
          setPlayedVariantIds((played) => [...played, selected.id])
        }}
        onRetry={() => {
          focusView()
          frame.retry()
        }}
        operateRef={operateRef}
        selected={selected}
        view={view}
      />
    </div>
  )
}
