import { useRef, useState } from 'react'
import type { ReactElement } from 'react'
import { flushSync } from 'react-dom'

import type { FirstScreenView, StageVariantView } from './first-screen-view.ts'
import { frameLayout } from './frame-layout.ts'
import { waitsForPlay } from './frame-readiness.ts'
import { useElementWidth, useMediaQuery } from './stage-hooks.ts'
import { StageBar } from './StageBar.tsx'
import { StageView } from './StageView.tsx'
import { useStageFrame } from './use-stage-frame.ts'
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
 * The stage: a link to skip it, its bar (the variant switch, "Accessibility tree", "Open in a new tab"), its view
 * (the still, then the running specimen in a frame scaled to the stage's width) and, under it, the variant's credit
 * and why it was kept.
 *
 * {@link EntryStage} renders it when the build shows the entry's variants.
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
  const [isTreeShown, setIsTreeShown] = useState(false)
  // "Play" is pressed for one variant: another one that moves by itself asks again
  const [playedVariantIds, setPlayedVariantIds] = useState<readonly string[]>(
    [],
  )
  const [measureView, viewWidthPx] = useElementWidth()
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
  const frameRef = useRef<HTMLIFrameElement>(null)
  const operateRef = useRef<HTMLButtonElement>(null)
  const frame = useStageFrame({
    variantId: selected.id,
    specimenAddress: selected.specimenAddress,
    isWaitingForPlay,
    frameRef,
    operateRef,
  })
  // Until the view is measured (on the server and while the island hydrates) the page's CSS draws the view alone
  const layout =
    viewWidthPx === null
      ? null
      : frameLayout({
          stageWidthPx: viewWidthPx,
          window: selected.window,
          pointerIsFine,
        })

  const select = (variantId: string): void => {
    // The variant on the stage is already shown
    if (variantId === selected.id) {
      return
    }
    switchVariant(
      document,
      () => {
        flushSync(() => {
          onSelect(variantId)
        })
      },
      !prefersReducedMotion,
      switchDirection(
        view.variants.map((variant) => variant.id),
        selected.id,
        variantId,
      ),
    )
  }

  return (
    <div
      aria-label={`${view.entryTitle} running`}
      className="stage"
      role="region"
    >
      <a className="stage-skip" href={`#${view.entryId}-first-screen-prompt`}>
        Skip the specimen
      </a>
      <StageBar
        isTreeShown={isTreeShown}
        onSelect={select}
        onToggleTree={() => {
          frame.leave()
          setIsTreeShown((shown) => !shown)
        }}
        selected={selected}
        view={view}
      />
      <StageView
        frame={frame}
        frameRef={frameRef}
        isTreeShown={isTreeShown}
        isWaitingForPlay={isWaitingForPlay}
        layout={layout}
        measure={measureView}
        onPlay={() => {
          setPlayedVariantIds((played) => [...played, selected.id])
        }}
        operateRef={operateRef}
        selected={selected}
        view={view}
      />
      {view.variants.map((variant) => (
        <p
          className="stage-caption"
          data-variant-part={variant.id}
          key={variant.id}
        >
          {variant.credit} ·{' '}
          <span className="stage-kept-label">Kept because:</span>{' '}
          {variant.keptBecause}
        </p>
      ))}
    </div>
  )
}
