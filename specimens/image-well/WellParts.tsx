import type { ActionDispatch, ReactElement, ReactNode } from 'react'

import { QUIET_BUTTON_CLASS } from '../shared/class-names.ts'
import { PickerPage } from '../shared/PickerPage.tsx'
import { RadioRow } from '../shared/RadioRow.tsx'
import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import {
  backdropStyleOf,
  currentImageOf,
  MIN_OPACITY,
  paneColorOf,
  summaryOf,
} from './background-model.ts'
import type {
  FitMode,
  PositionMode,
  WellAction,
  WellState,
} from './background-model.ts'
import type { ImageIntake } from './use-image-intake.ts'
import {
  WELL_CHIP_CLASS,
  WELL_CLASS,
  WELL_EMPTY_CLASS,
  WELL_ERROR_CLASS,
  WELL_FIELD_HEAD_CLASS,
  WELL_HINT_CLASS,
  WELL_LARGE_CLASS,
  WELL_LAYOUT_CLASS,
  WELL_LAYOUT_PREVIEW_FIRST_CLASS,
  WELL_PANE_CLASS,
  WELL_PANEL_CLASS,
  WELL_PANES_CLASS,
  WELL_RANGE_CLASS,
  WELL_SMALL_CLASS,
  WELL_SUMMARY_CLASS,
  WELL_WINDOW_CLASS,
} from './well-class-names.ts'
import { WELL_STATES_INTRO } from './well-states.tsx'

/** The dispatcher every part of the settings calls. */
type WellDispatch = ActionDispatch<[action: WellAction]>

/** What {@link IntakeInput} draws. */
interface IntakeInputProps {
  /** The intake that owns the input. */
  readonly intake: ImageIntake
}

/**
 * The hidden file input behind the Choose button and the well: it takes a PNG, a JPEG or a WebP picture. It is hidden
 * with `hidden`, so that it is no Tab stop and no part of the page for assistive technology; a button opens it.
 *
 * Every variant renders it once.
 *
 * @param props - The intake.
 * @returns The input.
 *
 * @example
 * ```tsx
 * <IntakeInput intake={intake} />
 * ```
 */
export function IntakeInput({ intake }: IntakeInputProps): ReactElement {
  return (
    <input
      accept="image/png,image/jpeg,image/webp"
      hidden
      onChange={intake.onInputChange}
      ref={intake.inputRef}
      type="file"
    />
  )
}

/** What {@link ImageWell} draws. */
interface ImageWellProps {
  /** The settings: which picture is in use. */
  readonly state: WellState
  /** Moves the settings on. */
  readonly dispatch: WellDispatch
  /** The intake that takes a pressed, dropped or pasted picture. */
  readonly intake: ImageIntake
  /** Whether the well is large (a whole row) or small (a thumbnail). */
  readonly size: 'large' | 'small'
  /** The id of the line that says what the well takes, which describes it. */
  readonly hintId: string
}

/**
 * The image well: a box that shows the picture in use and is also the place the next one goes. A press (Enter or Space
 * too) opens the file chooser, a picture dropped on it replaces the background and lights its border while the drag is
 * over, a picture pasted while it has the keyboard does the same, and Delete or Backspace clears it back to an empty box.
 *
 * The compact row, the gallery, the preview and the quick-change variants draw one as their picture.
 *
 * @param props - The settings, the dispatcher, the intake, the size and the id of the hint.
 * @returns The well.
 *
 * @example
 * ```tsx
 * <ImageWell dispatch={dispatch} hintId="hint" intake={intake} size="large" state={state} />
 * ```
 */
export function ImageWell({
  state,
  dispatch,
  intake,
  size,
  hintId,
}: ImageWellProps): ReactElement {
  const image = currentImageOf(state)
  return (
    <button
      aria-describedby={hintId}
      className={`${WELL_CLASS} ${size === 'large' ? WELL_LARGE_CLASS : WELL_SMALL_CLASS}`}
      data-drag-over={intake.isDragOver ? '' : undefined}
      onClick={intake.choose}
      onKeyDown={(event) => {
        // Delete or Backspace clears the well, as it clears a picture that is selected
        if (event.key === 'Delete' || event.key === 'Backspace') {
          event.preventDefault()
          dispatch({ type: 'remove' })
        }
      }}
      type="button"
      {...intake.dropProps}
    >
      {image === undefined ? null : (
        <span
          aria-hidden="true"
          className="absolute inset-0 bg-cover bg-center"
          style={{ backgroundImage: image.css }}
        />
      )}
      <span className="sr-only">Background picture: </span>
      {image === undefined ? (
        <span className={WELL_EMPTY_CLASS}>
          {size === 'large'
            ? 'Drop an image here, or press to choose'
            : 'No picture'}
        </span>
      ) : (
        <span className={size === 'large' ? WELL_CHIP_CLASS : 'sr-only'}>
          {intake.isDragOver ? 'Drop to use this image' : image.name}
        </span>
      )}
    </button>
  )
}

/** What {@link WellHint} draws. */
interface WellHintProps {
  /** The id the well's `aria-describedby` points to. */
  readonly id: string
}

/**
 * The line under a well that says what it takes: a press, a drop, a paste, and the key that clears it.
 *
 * @param props - The id.
 * @returns The line.
 *
 * @example
 * ```tsx
 * <WellHint id="hint" />
 * ```
 */
export function WellHint({ id }: WellHintProps): ReactElement {
  return (
    <p className={WELL_HINT_CLASS} id={id}>
      Press to choose a PNG, JPEG or WebP image up to 2 MB, or drop or paste
      one. Delete clears it.
    </p>
  )
}

/** What the parts that read only the settings take. */
interface StateProps {
  /** The settings. */
  readonly state: WellState
}

/**
 * The live line of the settings: what the last move did, and, in a dashed amber box, why a file was refused. A screen
 * reader hears each change.
 *
 * Every variant renders it once, under its settings.
 *
 * @param props - The settings.
 * @returns The line, and the error when there is one.
 *
 * @example
 * ```tsx
 * <WellStatus state={state} />
 * ```
 */
export function WellStatus({ state }: StateProps): ReactElement {
  return (
    <div className="flex flex-col gap-2">
      <p
        className="min-h-5 text-sm text-neutral-300 tabular-nums"
        role="status"
      >
        {state.error === null ? state.message : ''}
      </p>
      {state.error === null ? null : (
        <p className={WELL_ERROR_CLASS} role="alert">
          {state.error}
        </p>
      )}
    </div>
  )
}

/** What the parts that change the settings take. */
interface ControlProps extends StateProps {
  /** Moves the settings on. */
  readonly dispatch: WellDispatch
}

/** The three layouts, in the order they stand. */
const FIT_CHOICES: readonly {
  readonly value: FitMode
  readonly label: string
}[] = [
  { value: 'fill', label: 'Fill' },
  { value: 'fit', label: 'Fit' },
  { value: 'tile', label: 'Tile' },
]

/** The five positions, in the order they stand. */
const POSITION_CHOICES: readonly {
  readonly value: PositionMode
  readonly label: string
}[] = [
  { value: 'left', label: 'Left' },
  { value: 'center', label: 'Centre' },
  { value: 'right', label: 'Right' },
  { value: 'top', label: 'Top' },
  { value: 'bottom', label: 'Bottom' },
]

/**
 * The setting for how the picture is laid: Fill crops it to cover the window, Fit shows it whole, Tile repeats it.
 *
 * @param props - The settings and the dispatcher.
 * @returns The row of three radio choices.
 *
 * @example
 * ```tsx
 * <LayoutRow dispatch={dispatch} state={state} />
 * ```
 */
export function LayoutRow({ state, dispatch }: ControlProps): ReactElement {
  return (
    <RadioRow
      choices={FIT_CHOICES}
      label="Image layout"
      onChange={(fit) => {
        dispatch({ type: 'fit', fit })
      }}
      value={state.fit}
    />
  )
}

/**
 * The setting for where the picture sits in its box: the middle or one side.
 *
 * @param props - The settings and the dispatcher.
 * @returns The row of five radio choices.
 *
 * @example
 * ```tsx
 * <PositionRow dispatch={dispatch} state={state} />
 * ```
 */
export function PositionRow({ state, dispatch }: ControlProps): ReactElement {
  return (
    <RadioRow
      choices={POSITION_CHOICES}
      label="Image position"
      onChange={(position) => {
        dispatch({ type: 'position', position })
      }}
      value={state.position}
    />
  )
}

/**
 * The slider for how opaque the panes are, from 30 to 100 per cent, with its value written beside it and a Reset button.
 * The arrows, Page Up and Page Down, Home and End move it, and the preview follows at once.
 *
 * @param props - The settings and the dispatcher.
 * @returns The slider and its name.
 *
 * @example
 * ```tsx
 * <OpacityRow dispatch={dispatch} state={state} />
 * ```
 */
export function OpacityRow({ state, dispatch }: ControlProps): ReactElement {
  return (
    <div className="flex flex-col">
      <div className={WELL_FIELD_HEAD_CLASS}>
        <label htmlFor="pane-opacity">Panel opacity</label>
        <span className="flex items-center gap-2">
          <span className="text-neutral-300 tabular-nums">
            {state.opacity}%
          </span>
          <button
            className={QUIET_BUTTON_CLASS}
            onClick={() => {
              dispatch({ type: 'resetOpacity' })
            }}
            type="button"
          >
            Reset
          </button>
        </span>
      </div>
      <input
        className={WELL_RANGE_CLASS}
        id="pane-opacity"
        max={100}
        min={MIN_OPACITY}
        onChange={(event) => {
          dispatch({ type: 'opacity', opacity: Number(event.target.value) })
        }}
        step={5}
        type="range"
        value={state.opacity}
      />
      <p className={WELL_HINT_CLASS}>
        Lower it to show more of the picture. Text stays clear.
      </p>
    </div>
  )
}

/** What {@link ChooseButtons} draws. */
interface ChooseButtonsProps {
  /** The settings. */
  readonly state: WellState
  /** Moves the settings on. */
  readonly dispatch: WellDispatch
  /** The intake whose chooser the first button opens. */
  readonly intake: ImageIntake
}

/**
 * The two buttons beside a well: Choose image…, which opens the file chooser for the reader who would rather browse than
 * drag, and Remove image, which is off while no picture is in use.
 *
 * @param props - The settings, the dispatcher and the intake.
 * @returns The buttons.
 *
 * @example
 * ```tsx
 * <ChooseButtons dispatch={dispatch} intake={intake} state={state} />
 * ```
 */
export function ChooseButtons({
  state,
  dispatch,
  intake,
}: ChooseButtonsProps): ReactElement {
  return (
    <div className="flex flex-wrap gap-2">
      <button
        className={QUIET_BUTTON_CLASS}
        onClick={intake.choose}
        type="button"
      >
        Choose image…
      </button>
      <button
        className={QUIET_BUTTON_CLASS}
        disabled={currentImageOf(state) === undefined}
        onClick={() => {
          dispatch({ type: 'remove' })
        }}
        type="button"
      >
        Remove image
      </button>
    </div>
  )
}

/** What {@link ThumbnailRow} draws. */
interface ThumbnailRowProps extends ChooseButtonsProps {
  /** The id of the line that says what the well takes. */
  readonly hintId: string
}

/**
 * The row of the compact and preview variants: a small image well, the name of the picture in use, the Choose and Remove
 * buttons, and the line that says what the well takes.
 *
 * @param props - The settings, the dispatcher, the intake and the hint id.
 * @returns The row and its hint.
 *
 * @example
 * ```tsx
 * <ThumbnailRow dispatch={dispatch} hintId={hintId} intake={intake} state={state} />
 * ```
 */
export function ThumbnailRow({
  state,
  dispatch,
  intake,
  hintId,
}: ThumbnailRowProps): ReactElement {
  return (
    <>
      <div className="flex items-center gap-3">
        <ImageWell
          dispatch={dispatch}
          hintId={hintId}
          intake={intake}
          size="small"
          state={state}
        />
        <div className="flex min-w-0 flex-col gap-2">
          <p className="truncate text-sm font-medium text-neutral-50">
            {currentImageOf(state)?.name ?? 'No picture'}
          </p>
          <ChooseButtons dispatch={dispatch} intake={intake} state={state} />
        </div>
      </div>
      <WellHint id={hintId} />
    </>
  )
}

/**
 * The preview: a small window of a made-up notes app over the picture in use, laid as the settings say. The three panes
 * take the colour and the opacity of the settings, so that lowering the opacity shows more of the picture and the words
 * stay clear. It is a picture of the window, hidden from assistive technology; the line under it says it in words.
 *
 * Every variant renders it beside its settings.
 *
 * @param props - The settings.
 * @returns The preview and the line that summarises it.
 *
 * @example
 * ```tsx
 * <PreviewWindow state={state} />
 * ```
 */
export function PreviewWindow({ state }: StateProps): ReactElement {
  const pane = { backgroundColor: paneColorOf(state.theme, state.opacity) }
  const tone = state.theme === 'dark' ? 'text-neutral-50' : 'text-neutral-900'
  return (
    <div className="flex flex-col gap-2">
      <div aria-hidden="true" className={WELL_WINDOW_CLASS}>
        <div className="absolute inset-0" style={backdropStyleOf(state)} />
        <div className={`${WELL_PANES_CLASS} ${tone}`}>
          <div className={WELL_PANE_CLASS} style={pane}>
            <strong>Notes</strong>
            <span>Today</span>
            <span>Plans</span>
            <span>Reading</span>
          </div>
          <div className={WELL_PANE_CLASS} style={pane}>
            <strong>Weekly plan</strong>
            <span>Water the seedlings</span>
            <span>Order two jars of paint</span>
          </div>
          <div className={WELL_PANE_CLASS} style={pane}>
            <strong>Details</strong>
            <span>Three open items</span>
          </div>
        </div>
      </div>
      <p className={WELL_SUMMARY_CLASS}>{summaryOf(state)}</p>
    </div>
  )
}

/** What {@link WellPage} lays out. */
interface WellPageProps {
  /** The page's one `h1`. */
  readonly title: string
  /** The sentence under the title: what to try. */
  readonly lead: string
  /** The named states of the variant. */
  readonly states: readonly NamedState[]
  /** The settings. */
  readonly settings: ReactNode
  /** The preview. */
  readonly preview: ReactNode
  /** Whether the preview stands first: beside the settings, as the preview variant draws it; not by default. */
  readonly isPreviewFirst?: boolean
}

/**
 * The page of an image-well variant: the title, the sentence, the settings panel beside the preview (above it on a
 * phone), and the key of named states, inside the fake application's main area that the variant opens with the shared
 * screen.
 *
 * Every one of the five variants renders it once.
 *
 * @param props - The title, the sentence, the states, the settings, the preview and the order.
 * @returns The page's content.
 *
 * @example
 * ```tsx
 * <WellPage lead="Try it." preview={<PreviewWindow state={state} />} settings={settings} states={STATES} title="Appearance" />
 * ```
 */
export function WellPage({
  title,
  lead,
  states,
  settings,
  preview,
  isPreviewFirst = false,
}: WellPageProps): ReactElement {
  return (
    <PickerPage lead={lead} title={title}>
      <div
        className={
          isPreviewFirst ? WELL_LAYOUT_PREVIEW_FIRST_CLASS : WELL_LAYOUT_CLASS
        }
      >
        {isPreviewFirst ? (
          <>
            <div>{preview}</div>
            <section aria-label="Settings" className={WELL_PANEL_CLASS}>
              {settings}
            </section>
          </>
        ) : (
          <>
            <section aria-label="Settings" className={WELL_PANEL_CLASS}>
              {settings}
            </section>
            <div>{preview}</div>
          </>
        )}
      </div>
      <StateKeyList intro={WELL_STATES_INTRO} states={states} />
    </PickerPage>
  )
}
