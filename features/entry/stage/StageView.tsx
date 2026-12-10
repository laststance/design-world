import { useSyncExternalStore } from 'react'
import type { ReactElement, RefObject } from 'react'

import type { FirstScreenView, StageVariantView } from './first-screen-view.ts'
import { frameNameOf, giveFrameItsAddress } from './frame-address.ts'
import type { FrameLayout } from './frame-layout.ts'
import type { SpecimenReach } from './specimen-reach.ts'
import { treeLinesOf } from './tree-lines.ts'
import type { useStageFrame } from './use-stage-frame.ts'

/** What {@link StageView} shows. */
interface StageViewProps {
  readonly view: FirstScreenView
  readonly selected: StageVariantView
  readonly frame: ReturnType<typeof useStageFrame>
  /** The ref to attach to the frame. */
  readonly frameRef: RefObject<HTMLIFrameElement | null>
  /** The ref to attach to "Operate the specimen". */
  readonly operateRef: RefObject<HTMLButtonElement | null>
  /** How the window is shown, or `null` until the view is measured (the page's CSS draws it until then). */
  readonly layout: FrameLayout | null
  /** Whether more of the running specimen lies below what the view shows: the view fades at its lower edge. */
  readonly hasMoreBelow: boolean
  readonly isTreeShown: boolean
  readonly isWaitingForPlay: boolean
  /** Attach to the view, so that the stage follows its width. */
  readonly measure: (element: HTMLElement | null) => void
  readonly onPlay: () => void
  readonly onRetry: () => void
}

/**
 * The stage's view, the tab panel of the variant switch: every variant's still (the page's CSS shows the one on the
 * stage), then the running specimen in a frame that replaces the still once it is ready, the notice when it could not
 * load, the notice when the stage's own script could not start (which the page's CSS shows), "Play" for a variant that
 * moves by itself shown to a reader who asked for reduced motion, the button that lets the reader into the frame (to
 * operate it, or to scroll it where nothing in it takes the focus) or the words that say there is nothing to operate
 * and, once they are in, the control that lets them out, and the variant's accessibility tree when the lens is on.
 *
 * {@link Stage} renders it.
 *
 * @param props - The view, the variant on the stage, its frame, its layout and the lens.
 * @returns The view.
 *
 * @example
 * ```tsx
 * <StageView frame={frame} isTreeShown={false} isWaitingForPlay={false} layout={layout} measure={measure} onPlay={play} selected={selected} view={view} />
 * ```
 */
export function StageView({
  view,
  selected,
  frame,
  frameRef,
  operateRef,
  layout,
  hasMoreBelow,
  isTreeShown,
  isWaitingForPlay,
  measure,
  onPlay,
  onRetry,
}: StageViewProps): ReactElement {
  const moreBelowId = `${view.subjectId}-stage-more`
  const parts = partsOverThePicture(frame, isTreeShown, isWaitingForPlay)
  return (
    <div
      aria-labelledby={`${view.subjectId}-stage-tab-${selected.id}`}
      className="stage-view"
      data-entered={frame.entered ? '' : undefined}
      data-layout={layout?.mode}
      data-more-below={hasMoreBelow ? '' : undefined}
      data-phase={frame.state.phase}
      data-tree={isTreeShown ? '' : undefined}
      id={`${view.subjectId}-stage-view`}
      ref={measure}
      role={view.variants.length > 1 ? 'tabpanel' : 'group'}
      // The inline head line names the view after the address's tab before this renders in the browser
      suppressHydrationWarning
      // Where focus goes when a button on the view has done its work and is gone (Play, Try again)
      tabIndex={-1}
    >
      {view.variants.map((variant) => (
        <StageStill
          isSelected={variant.id === selected.id}
          key={variant.id}
          variant={variant}
        />
      ))}
      <StageFrame
        address={frame.address}
        entered={frame.entered}
        frameRef={frameRef}
        layout={layout}
        selected={selected}
      />
      <StageNotice
        isShown={parts.notice}
        onRetry={onRetry}
        selected={selected}
      />
      <StageScriptNotice />
      <PlayButton isShown={parts.play} onPlay={onPlay} />
      <OperateButton
        describedById={moreBelowId}
        isDescribed={hasMoreBelow}
        isShown={parts.operate}
        onEnter={frame.enter}
        operateRef={operateRef}
        reach={frame.reach}
      />
      <NothingToOperate isShown={parts.nothing} />
      <MoreBelowHint id={moreBelowId} />
      <LeaveStrip isShown={frame.entered} onLeave={frame.leaveToOperate} />
      {view.variants.map((variant) => (
        <StageTree isShown={isTreeShown} key={variant.id} variant={variant} />
      ))}
    </div>
  )
}

/**
 * Says which of the parts that stand over the picture show, from where the frame stands, the lens and what a reader
 * can do inside the specimen: "Could not load" for a frame that gave no sign in time, "Play" for a variant that waits
 * for it, the way in (to operate, or to scroll) for a ready specimen the reader is outside, and the words that there is
 * nothing to operate for a ready specimen with nothing to focus or scroll. None lies over the accessibility tree.
 *
 * {@link StageView} calls it at each render.
 *
 * @param frame - The stage's frame: its state, whether the reader is in, and what they can do inside.
 * @param isTreeShown - Whether the lens shows the accessibility tree in place of the picture.
 * @param isWaitingForPlay - Whether the variant waits for "Play".
 * @returns Whether each part shows.
 */
function partsOverThePicture(
  frame: Pick<StageViewProps['frame'], 'state' | 'entered' | 'reach'>,
  isTreeShown: boolean,
  isWaitingForPlay: boolean,
): {
  readonly notice: boolean
  readonly play: boolean
  readonly operate: boolean
  readonly nothing: boolean
} {
  const isReadyOverThePicture = frame.state.phase === 'ready' && !isTreeShown
  return {
    notice: frame.state.phase === 'failed' && !isTreeShown,
    play: isWaitingForPlay && !isTreeShown,
    operate:
      isReadyOverThePicture && !frame.entered && frame.reach !== 'nothing',
    nothing: isReadyOverThePicture && frame.reach === 'nothing',
  }
}

/**
 * The screens whose stage is narrower than 0.6 of a wide variant's window (614.4px; the stage is 48px narrower than
 * the screen there), where the specimen is laid out at the stage's own width: the narrow still stands in for it.
 */
const NARROW_STAGE = '(max-width: 662.38px)'

/**
 * One variant's still: the picture the stage shows until its running specimen is ready, at the window's own size, or
 * at a phone's where the stage is as narrow as that. Hidden variants stay `loading="lazy"` so the browser does not
 * fetch off-tab stills until the reader switches to them. Blume's click-to-zoom leaves it alone (`data-no-zoom`).
 *
 * @param props - The variant and whether it is the currently selected variant.
 * @returns The still, or a plain placeholder while the variant has none.
 */
function StageStill({
  isSelected,
  variant,
}: {
  readonly isSelected: boolean
  readonly variant: StageVariantView
}): ReactElement {
  // A variant without a still shows the stage's own surface, in its window's size, until its specimen is ready
  if (variant.stillAddress === null) {
    return <div className="stage-still" data-variant-part={variant.id} />
  }
  return (
    <picture>
      {variant.narrowStill && (
        <source
          height={variant.narrowStill.window.heightPx}
          media={NARROW_STAGE}
          srcSet={variant.narrowStill.address}
          width={variant.narrowStill.window.widthPx}
        />
      )}
      <img
        alt={variant.stillDescription}
        className="stage-still"
        // Not one of the article's pictures that Blume zooms on a click: a press on the stage is the reader's way in
        data-no-zoom=""
        data-variant-part={variant.id}
        // Decoded with the paint that shows it: a switch of variant never shows an empty stage while the still decodes
        decoding="sync"
        height={variant.window.heightPx}
        // Hidden variant stills defer their network fetch until selected and shown
        loading={isSelected ? undefined : 'lazy'}
        src={variant.stillAddress}
        width={variant.window.widthPx}
      />
    </picture>
  )
}

/**
 * The frame that runs the variant on the stage: inert until the reader enters it, hidden until its `ready` arrives,
 * at the window's own size and scaled by a transform in the scaled layout, at the stage's width otherwise.
 *
 * @param props - The frame's address, whether the reader is in, its ref, the layout and the variant on the stage.
 * @returns The frame, or nothing while there is none.
 */
function StageFrame({
  address,
  entered,
  frameRef,
  layout,
  selected,
}: {
  readonly address: string | null
  readonly entered: boolean
  readonly frameRef: RefObject<HTMLIFrameElement | null>
  readonly layout: FrameLayout | null
  readonly selected: StageVariantView
}): ReactElement | null {
  // There is no frame before hydration, nor while the stage waits for Play
  if (address === null) {
    return null
  }
  return (
    <iframe
      className="stage-frame"
      inert={!entered}
      // A new element for every frame: changing an existing frame's address would add a history entry, and Back
      // would then step through the stage's frames instead of leaving the page
      key={address}
      name={frameNameOf(address)}
      onLoad={(event) => {
        giveFrameItsAddress(event.currentTarget)
      }}
      ref={frameRef}
      src={address}
      style={
        layout?.mode === 'scaled'
          ? {
              width: selected.window.widthPx,
              height: selected.window.heightPx,
              transform: `scale(${layout.scale})`,
            }
          : undefined
      }
      title={selected.frameTitle}
    />
  )
}

/**
 * What the stage says when the frame could not load in time: the still stays, with "Try again" and the variant's
 * own page. The accessibility tree needs no frame, so the notice does not lie over it.
 *
 * @param props - Whether it shows, the variant on the stage and what "Try again" does.
 * @returns The notice, or nothing unless the frame failed and the picture shows.
 */
function StageNotice({
  isShown,
  selected,
  onRetry,
}: {
  readonly isShown: boolean
  readonly selected: StageVariantView
  readonly onRetry: () => void
}): ReactElement | null {
  // Only a frame that gave no sign in time gets the notice
  if (!isShown) {
    return null
  }
  return (
    <div className="stage-notice" role="status">
      <p>Could not load</p>
      <div className="stage-notice-actions">
        <button className="stage-pill pill" onClick={onRetry} type="button">
          Try again
        </button>
        <a
          className="stage-pill pill"
          href={selected.specimenAddress}
          rel="noopener"
          target="_blank"
        >
          Open in a new tab
        </a>
      </div>
    </div>
  )
}

/**
 * The "Play" button for a variant that moves by itself, shown over the picture to a reader who asked for reduced
 * motion: the frame is created only once the reader presses it.
 *
 * @param props - Whether it shows, and what pressing it does.
 * @returns The button, or nothing.
 */
function PlayButton({
  isShown,
  onPlay,
}: {
  readonly isShown: boolean
  readonly onPlay: () => void
}): ReactElement | null {
  // Only a stage that waits for Play has it
  if (!isShown) {
    return null
  }
  return (
    <button
      className="stage-pill stage-play pill"
      onClick={onPlay}
      type="button"
    >
      Play
    </button>
  )
}

/**
 * What the cut at the foot of the view says while more of the specimen lies below: how to see the rest. A wheel over
 * the stage scrolls the page, and a press on it lets the reader into the specimen, whose own scroll then answers. The
 * words and a chevron are the same at every state of every specimen (which is why they stand where a count of what lies
 * below does not). The page's CSS shows them with the fade, takes them away once the reader is inside, and gives their
 * place to the label of "Operate the specimen" where that shows at the same place. It is a picture that takes no press
 * and no focus, and no screen reader reads it where it stands: it is the description of "Operate the specimen" while the
 * fade shows (`aria-describedby` there).
 *
 * @param props - The element's id, which "Operate the specimen" names as its description.
 * @returns The hint.
 */
function MoreBelowHint({ id }: { readonly id: string }): ReactElement {
  return (
    <span aria-hidden="true" className="stage-more" id={id}>
      <svg
        aria-hidden="true"
        fill="none"
        focusable="false"
        height="12"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.5"
        viewBox="0 0 12 12"
        width="12"
      >
        <path d="M2 4.5 6 8.5 10 4.5" />
      </svg>
      Press the stage to scroll it
    </span>
  )
}

/**
 * The stage's one keyboard stop: a button over the frame that lets the reader in. It covers the whole view, so a
 * press anywhere on the stage enters it too; its label shows on hover and focus, and always on a device with a touch
 * screen, where the page's CSS gives it a strip of its own above the specimen. Its label says what the reader does
 * inside: operate the specimen, or scroll it where nothing in it takes the focus (a drawing taller than its window).
 *
 * @param props - The id of the words at the cut and whether they describe it now (while more of the specimen lies below),
 * whether it shows, what pressing it does, its ref (focus returns to it on Escape) and what the reader can do inside.
 * @returns The button, or nothing while the reader is inside the frame or there is nothing to operate.
 */
function OperateButton({
  describedById,
  isDescribed,
  isShown,
  onEnter,
  operateRef,
  reach,
}: {
  readonly describedById: string
  readonly isDescribed: boolean
  readonly isShown: boolean
  readonly onEnter: () => void
  readonly operateRef: RefObject<HTMLButtonElement | null>
  /** What the reader can do inside, which the label says. */
  readonly reach: SpecimenReach
}): ReactElement | null {
  // The button is there only while the running specimen waits for the reader
  if (!isShown) {
    return null
  }
  return (
    <button
      aria-describedby={isDescribed ? describedById : undefined}
      className="stage-operate"
      onClick={onEnter}
      ref={operateRef}
      type="button"
    >
      <span className="stage-pill pill">
        {reach === 'scroll' ? 'Scroll the specimen' : 'Operate the specimen'}
      </span>
    </button>
  )
}

/**
 * What the stage says in the place of "Operate the specimen" where nothing in the running specimen takes the focus and
 * nothing of it scrolls: a drawing that a reader looks at, and nothing to let them into (#636). Words, no control: the
 * page's CSS sets them where the label would stand.
 *
 * @param props - Whether they show.
 * @returns The words, or nothing.
 */
function NothingToOperate({
  isShown,
}: {
  readonly isShown: boolean
}): ReactElement | null {
  // Only a ready specimen with nothing to operate or scroll is said to have nothing
  if (!isShown) {
    return null
  }
  return <p className="stage-nothing">Nothing to operate in this variant</p>
}

/** Subscribes to nothing: whether the stage's script runs never changes once it does. */
function subscribeToNothing(): () => void {
  return () => undefined
}

/**
 * What the stage says when its own script could not start: a deploy took it away while the page was open (Astro tells
 * the page so, and the line in the page's head has loaded the page again once, `lib/page-moves-line.ts`), or it did not
 * come. The words and the button are a specimen page's own (`specimens/SpecimenBoundary.tsx`), so that a reader meets
 * one message wherever a specimen could not load. They stand in the server's HTML of every stage, and the page's CSS
 * shows them only once that line marks the stage's island as failed: no script of the stage runs to show them then.
 * Once the stage's script runs, it takes them out of the page (the render after hydration), so that a running stage
 * holds no words of a failure, nor their button. The button is pressed through that line too (`data-reload-page`),
 * since the stage's own script is not there to answer it.
 *
 * @returns The notice, hidden until then, or nothing once the stage's script runs.
 */
function StageScriptNotice(): ReactElement | null {
  // The server, and the render that hydrates its HTML, have the notice; every render after it has none
  const isScriptRunning = useSyncExternalStore(
    subscribeToNothing,
    () => true,
    () => false,
  )
  // A stage whose script runs has started, and has nothing of the kind to say
  if (isScriptRunning) {
    return null
  }
  return (
    <div className="stage-script-notice" role="alert">
      <p>
        This specimen could not load. Reload the page to fetch the latest
        version.
      </p>
      <div className="stage-notice-actions">
        <button className="stage-pill pill" data-reload-page="" type="button">
          Reload page
        </button>
      </div>
    </div>
  )
}

/**
 * The label's strip while the reader is inside the running specimen, in the place of "Operate the specimen": a control
 * named "Leave the specimen", which leaves it and gives focus back to "Operate the specimen", so that a reader who
 * cannot press outside the frame (a screen reader, voice control) has an action to name, with words beside its label
 * that say a press outside leaves too ({@link useStageFrame}). As "Operate the specimen" covers the view, the control
 * covers the strip, its words included: a press anywhere on it is the control's, which leaves on its click, where a
 * press that left on its way down would bring "Operate the specimen" under the finger, and its click would let the
 * reader back in. The words are for the eye alone: the control is named by its label.
 *
 * The focus cannot reach it by any way, neither the Tab key nor a script: it is a button to assistive technology
 * (`role="button"`) but no element that takes the focus (no native button, no `tabindex`). The reader is inside
 * exactly while the specimen's frame holds the focus, so a control beside it that could hold the focus would be a
 * third state, in which the stage and the specimen page (which goes out of reach once focus leaves it) disagree. A
 * press on it still takes the focus from the specimen unless its way down is called off, and it is: the specimen
 * keeps the focus until the click, so that a press called off (dragged away) leaves the reader inside a specimen that
 * still answers. A touch, a screen reader's own navigation and voice control press it as any button. The page's CSS
 * shows the strip only on a device with a touch screen; without one a ring marks the stage, nothing lies over the
 * specimen, and the strip, control and all, is out of the accessibility tree too.
 *
 * @param props - Whether the reader is inside the specimen, and what the control does.
 * @returns The strip, or nothing while the reader is outside.
 */
function LeaveStrip({
  isShown,
  onLeave,
}: {
  readonly isShown: boolean
  readonly onLeave: () => void
}): ReactElement | null {
  // Only a reader inside the specimen has it to leave
  if (!isShown) {
    return null
  }
  return (
    <div className="stage-leave">
      {/* A button to assistive technology that the focus cannot reach: no native button, and no tabindex */}
      <div
        className="stage-leave-button"
        onClick={onLeave}
        // A press takes no focus from the specimen: moving the focus is the default of its way down, called off here
        onMouseDown={(event) => {
          event.preventDefault()
        }}
        role="button"
      >
        <span className="stage-pill pill">Leave the specimen</span>
        <span aria-hidden="true" className="stage-leave-hint">
          or press outside it
        </span>
      </div>
    </div>
  )
}

/**
 * One variant's recorded accessibility tree, shown in place of the picture while the lens is on, under a line that
 * says where and in which state it was recorded: in the variant's own window and in the still's state, so that a
 * reader who has closed the drawer in the running specimen, or reads on a phone whose narrower stage hides some of it,
 * knows why the tree says otherwise. A line too long for the view wraps (nothing is cut and nothing scrolls sideways);
 * the box still scrolls downwards, so the keyboard can reach it. It fills the view from its top: the
 * label's strip of a touch screen is gone with the label while it shows.
 *
 * @param props - The variant, and whether the lens is on.
 * @returns The tree, or nothing while the lens is off or the variant has no recorded tree.
 */
function StageTree({
  variant,
  isShown,
}: {
  readonly variant: StageVariantView
  readonly isShown: boolean
}): ReactElement | null {
  // The tree replaces the picture only while the lens is on, and only a recorded tree can
  if (!isShown || variant.accessibilityTree === null) {
    return null
  }
  return (
    <pre
      aria-label={`Accessibility tree of ${variant.title}`}
      className="stage-tree"
      data-variant-part={variant.id}
      tabIndex={0}
    >
      <span className="stage-tree-note">
        {`Chromium's computed tree: other browsers and screen readers can differ. Recorded in a window of ${String(variant.window.widthPx)} by ${String(variant.window.heightPx)} pixels, in the still's state: ${variant.stillDescription}. It does not follow the running specimen.`}
      </span>
      {treeLinesOf(variant.accessibilityTree).map((line, index) => (
        <span
          className="stage-tree-line"
          // A line wraps with its wrapped part two characters in from its own words, as a node's text stands after "- "
          key={index}
          style={{
            paddingLeft: `${String(line.indentCharacters + 2)}ch`,
            textIndent: `-${String(line.indentCharacters + 2)}ch`,
          }}
        >
          {line.text === '' ? ' ' : line.text}
        </span>
      ))}
    </pre>
  )
}
