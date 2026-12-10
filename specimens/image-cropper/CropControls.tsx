import { Button } from '@base-ui/react/button'
import { Radio } from '@base-ui/react/radio'
import { RadioGroup } from '@base-ui/react/radio-group'
import { Slider } from '@base-ui/react/slider'
import { Switch } from '@base-ui/react/switch'
import type { Dispatch, ReactElement } from 'react'

import { QUIET_BUTTON_CLASS } from '../shared/class-names.ts'

import {
  BUTTON_ROW_CLASS,
  DISABLED_BUTTON_CLASS,
  GROUP_LABEL_CLASS,
  ICON_FIRST_BUTTON_CLASS,
  PANEL_CLASS,
  PRIMARY_BUTTON_CLASS,
  RATIO_CLASS,
  SLIDER_CLASS,
  SLIDER_CONTROL_CLASS,
  SLIDER_HEAD_CLASS,
  SLIDER_INDICATOR_CLASS,
  SLIDER_MARK_CLASS,
  SLIDER_THUMB_CLASS,
  SLIDER_TRACK_CLASS,
  SWITCH_CLASS,
  SWITCH_KNOB_CLASS,
  SWITCH_ROW_CLASS,
} from './class-names.ts'
import { RATIO_IDS, STRAIGHTEN_RANGE, ZOOM_RANGE } from './crop-geometry.ts'
import type { RatioId } from './crop-geometry.ts'
import { isUntouched, straightenWordsOf } from './crop-model.ts'
import type { CropAction, CropState } from './crop-model.ts'

/** The text each ratio shows on its pill. */
const RATIO_TEXT: Readonly<Record<RatioId, string>> = {
  free: 'Free',
  '1:1': '1:1',
  '4:3': '4:3',
  '16:9': '16:9',
  '3:4': '3:4',
}

/**
 * Tells whether a value is one of the ratios, so that the radio group's string can be used as one.
 *
 * @param value - What the radio group says it holds.
 * @returns Whether it is a ratio's id.
 *
 * @example
 * ```ts
 * isRatioId('4:3') // => true
 * ```
 */
function isRatioId(value: unknown): value is RatioId {
  return RATIO_IDS.some((ratio) => ratio === value)
}

/** The arrow of a turn, drawn so that a button has a mark as well as words. */
function TurnIcon({ isLeft }: { readonly isLeft: boolean }): ReactElement {
  return (
    <svg
      aria-hidden="true"
      className="mr-2 size-4"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="2"
      style={{ transform: isLeft ? 'scaleX(-1)' : undefined }}
      viewBox="0 0 24 24"
    >
      <path d="M20 12a8 8 0 1 1-3-6.2" />
      <path d="M20 4v5h-5" />
    </svg>
  )
}

/** What {@link ValueSlider} draws. */
interface ValueSliderProps {
  readonly label: string
  readonly value: number
  readonly min: number
  readonly max: number
  readonly step: number
  readonly largeStep: number
  readonly isDisabled: boolean
  /** Says a value in words: the value's text on the page and for a screen reader. */
  readonly words: (value: number) => string
  /** Told every value the slider passes. */
  readonly onChange: (value: number) => void
  /** Told the value where the slider is let go, or where a key stopped. */
  readonly onCommit: (value: number) => void
}

/**
 * One slider of the panel: a label and the value in words above, and a track with one thumb below, built on Base UI's
 * Slider, which follows the WAI-ARIA Authoring Practices slider pattern (`role="slider"` on the thumb's input, the
 * arrow keys, Page Up and Page Down, Home and End, and a value text). Its value text says the value in words.
 *
 * The thumb is 24 px for a mouse and 44 px for a finger, with a smaller mark drawn inside it. It is rendered as a `<label>`
 * round Base UI's hidden input, which is the thumb's stop: the label is what a reader sees where the focus is.
 *
 * @param props - The label, the value, its range and steps, whether it is disabled, how it says a value, and what it tells.
 * @returns The slider.
 *
 * @example
 * ```tsx
 * <ValueSlider isDisabled={false} label="Zoom" largeStep={25} max={400} min={100} onChange={setZoom} onCommit={say} step={5} value={100} words={(zoom) => `${zoom}%`} />
 * ```
 */
function ValueSlider({
  label,
  value,
  min,
  max,
  step,
  largeStep,
  isDisabled,
  words,
  onChange,
  onCommit,
}: ValueSliderProps): ReactElement {
  return (
    <Slider.Root
      className={SLIDER_CLASS}
      disabled={isDisabled}
      largeStep={largeStep}
      max={max}
      min={min}
      onValueChange={(next) => {
        // A single thumb gives one number
        if (typeof next === 'number') {
          onChange(next)
        }
      }}
      onValueCommitted={(next) => {
        // A single thumb gives one number
        if (typeof next === 'number') {
          onCommit(next)
        }
      }}
      step={step}
      value={value}
    >
      <div className={SLIDER_HEAD_CLASS}>
        <Slider.Label className={GROUP_LABEL_CLASS}>{label}</Slider.Label>
        <Slider.Value className="text-neutral-300 tabular-nums">
          {(_formatted, values) => words(values[0] ?? value)}
        </Slider.Value>
      </div>
      <Slider.Control className={SLIDER_CONTROL_CLASS}>
        <Slider.Track className={SLIDER_TRACK_CLASS}>
          <Slider.Indicator className={SLIDER_INDICATOR_CLASS} />
          <Slider.Thumb
            className={SLIDER_THUMB_CLASS}
            getAriaValueText={(_formatted, current) => words(current)}
            render={<label />}
          >
            <span className={SLIDER_MARK_CLASS} />
          </Slider.Thumb>
        </Slider.Track>
      </Slider.Control>
    </Slider.Root>
  )
}

/** What {@link CropControls} draws. */
interface CropControlsProps {
  /** The cropper's state. */
  readonly state: CropState
  /** The cropper's dispatch. */
  readonly dispatch: Dispatch<CropAction>
}

/**
 * The panel of controls under or beside the stage: the aspect ratio (a Base UI radio group: Free, 1:1, 4:3, 16:9 and
 * 3:4), the two rotate buttons, the zoom slider (100% to 400%) and the straighten slider (-45° to 45°), Reset and
 * Apply, and the picture's own controls (Reload image, and the switch that makes the next load fail, which is how the
 * error state is reached).
 *
 * While the picture is not ready every control but the picture's own is disabled. Reset is dimmed while the crop is the
 * starting crop, and stays on the keyboard's path so that pressing it does not drop the focus.
 *
 * @param props - The state and the dispatch.
 * @returns The panel.
 *
 * @example
 * ```tsx
 * <CropControls dispatch={dispatch} state={state} />
 * ```
 */
export function CropControls({
  state,
  dispatch,
}: CropControlsProps): ReactElement {
  const isDisabled = state.image !== 'ready'
  return (
    <div className={PANEL_CLASS} data-crop-controls="">
      <div className="flex flex-col gap-2">
        <p className={GROUP_LABEL_CLASS} id="ratio-label">
          Aspect ratio
        </p>
        <RadioGroup
          aria-labelledby="ratio-label"
          // Five equal choices stand in one row from their own width (272px) and in one column below with their words at the start, never four and one
          className={`${BUTTON_ROW_CLASS} [&>*]:basis-[calc((274px_-_100%)*999)] [&>*]:shrink [&>*]:justify-start`}
          disabled={isDisabled}
          onValueChange={(next) => {
            // Only a ratio of the list is a choice
            if (isRatioId(next)) {
              dispatch({ type: 'ratio', ratio: next })
            }
          }}
          value={state.ratio}
        >
          {RATIO_IDS.map((ratio) => (
            <Radio.Root className={RATIO_CLASS} key={ratio} value={ratio}>
              {RATIO_TEXT[ratio]}
            </Radio.Root>
          ))}
        </RadioGroup>
      </div>
      <div className="flex flex-col gap-2">
        <p className={GROUP_LABEL_CLASS}>Rotate</p>
        <div className={BUTTON_ROW_CLASS}>
          <Button
            className={`${QUIET_BUTTON_CLASS} ${DISABLED_BUTTON_CLASS} ${ICON_FIRST_BUTTON_CLASS}`}
            disabled={isDisabled}
            onClick={() => {
              dispatch({ type: 'rotate', direction: -1 })
            }}
          >
            <TurnIcon isLeft />
            Rotate left
          </Button>
          <Button
            className={`${QUIET_BUTTON_CLASS} ${DISABLED_BUTTON_CLASS} ${ICON_FIRST_BUTTON_CLASS}`}
            disabled={isDisabled}
            onClick={() => {
              dispatch({ type: 'rotate', direction: 1 })
            }}
          >
            <TurnIcon isLeft={false} />
            Rotate right
          </Button>
        </div>
      </div>
      <ValueSlider
        isDisabled={isDisabled}
        label="Zoom"
        largeStep={25}
        max={ZOOM_RANGE.max}
        min={ZOOM_RANGE.min}
        onChange={(percent) => {
          dispatch({ type: 'zoom', percent, announce: false })
        }}
        onCommit={(percent) => {
          dispatch({ type: 'zoom', percent, announce: true })
        }}
        step={ZOOM_RANGE.step}
        value={state.view.zoom}
        words={(percent) => `${String(percent)}%`}
      />
      <ValueSlider
        isDisabled={isDisabled}
        label="Straighten"
        largeStep={5}
        max={STRAIGHTEN_RANGE.max}
        min={STRAIGHTEN_RANGE.min}
        onChange={(degrees) => {
          dispatch({ type: 'straighten', degrees, announce: false })
        }}
        onCommit={(degrees) => {
          dispatch({ type: 'straighten', degrees, announce: true })
        }}
        step={STRAIGHTEN_RANGE.step}
        value={state.view.straighten}
        words={straightenWordsOf}
      />
      <div className={BUTTON_ROW_CLASS}>
        <Button
          className={`${QUIET_BUTTON_CLASS} ${DISABLED_BUTTON_CLASS}`}
          disabled={isDisabled || isUntouched(state)}
          focusableWhenDisabled
          onClick={() => {
            dispatch({ type: 'reset' })
          }}
        >
          Reset
        </Button>
        <Button
          className={PRIMARY_BUTTON_CLASS}
          disabled={isDisabled}
          onClick={() => {
            dispatch({ type: 'apply' })
          }}
        >
          Apply
        </Button>
      </div>
      <div className="flex flex-col gap-2 border-t border-white/10 pt-4">
        <p className={GROUP_LABEL_CLASS}>The picture</p>
        <div className={BUTTON_ROW_CLASS}>
          <Button
            className={QUIET_BUTTON_CLASS}
            data-specimen-start={isDisabled ? '' : undefined}
            onClick={() => {
              dispatch({ type: 'reload' })
            }}
          >
            Reload image
          </Button>
        </div>
        <label className={SWITCH_ROW_CLASS}>
          <Switch.Root
            checked={state.failNext}
            className={SWITCH_CLASS}
            onCheckedChange={(value) => {
              dispatch({ type: 'fail-next', value })
            }}
          >
            <Switch.Thumb className={SWITCH_KNOB_CLASS} />
          </Switch.Root>
          Make the next load fail
        </label>
      </div>
    </div>
  )
}
