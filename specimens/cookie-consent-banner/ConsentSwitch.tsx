import { Switch } from '@base-ui/react/switch'
import type { ReactElement } from 'react'

/** What {@link ConsentSwitch} draws. */
interface ConsentSwitchProps {
  /** The id of the element that holds the purpose's name, which names the switch. */
  readonly labelId: string
  /** Whether the purpose is allowed. */
  readonly isOn: boolean
  /** Whether the switch is fixed on: the necessary purpose shows its state and cannot be changed. */
  readonly isLocked?: boolean
  /** What a press or the Space key does; the new state is handed over. A locked switch never calls it. */
  readonly onChange?: (isOn: boolean) => void
  /** Whether it is where the stage puts the reader's focus when they enter the specimen. */
  readonly isStart?: boolean
}

/**
 * The switch's button: a 56px by 40px target (44px on a touch screen) round the drawn track, with the ring of the
 * keyboard. Its ground is the answer to a mouse: a soft shade under a hover, a darker one while pressed (never a
 * movement alone), and it eases between them where motion is welcome. A switch that is fixed on shows them too: it is a
 * control a reader can point at and press, and it says by its words that a press changes nothing.
 */
const SWITCH_CLASS =
  'group relative inline-flex h-10 any-pointer-coarse:h-11 w-14 shrink-0 items-center justify-center rounded-lg hover:bg-black/5 active:bg-black/15 motion-safe:transition-colors motion-safe:duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900'

/** The track: an outline when off, filled when on, and a lighter grey when fixed on. */
const TRACK_CLASS =
  'pointer-events-none flex h-6 w-11 items-center rounded-full border-2 border-neutral-500 bg-white group-data-checked:border-neutral-900 group-data-checked:bg-neutral-900 group-data-readonly:border-neutral-500 group-data-readonly:bg-neutral-500'

/** The knob: on the left when off, on the right when on, and it slides where motion is welcome. */
const THUMB_CLASS =
  'block size-4 translate-x-0.5 rounded-full bg-neutral-500 group-data-checked:translate-x-[1.375rem] group-data-checked:bg-white group-data-readonly:bg-white motion-safe:transition-transform motion-safe:duration-150'

/**
 * Says a switch's state in words.
 *
 * @param isLocked - Whether the switch is fixed on.
 * @param isOn - Whether the purpose is allowed.
 * @returns `Always on` for a fixed switch, else `On` or `Off`.
 *
 * @example
 * ```ts
 * stateWords(false, true) // => 'On'
 * ```
 */
function stateWords(isLocked: boolean, isOn: boolean): string {
  // A fixed switch says so, whatever its knob shows
  if (isLocked) {
    return 'Always on'
  }
  return isOn ? 'On' : 'Off'
}

/**
 * A switch of the preference layer, built on Base UI's Switch as a native button with the `switch` role. It says its
 * state by the knob's side and by words beside it, never by colour alone, and the necessary purpose's switch is fixed
 * on: it can be focused and read but a press changes nothing, and the words say it is always on.
 *
 * The preference layer and the corner panel draw one for each purpose.
 *
 * @param props - The name's id, the state, whether it is fixed, and what a change does.
 * @returns The switch with its state in words.
 *
 * @example
 * ```tsx
 * <ConsentSwitch isOn={draft.analytics} labelId="analytics-name" onChange={(isOn) => setAnalytics(isOn)} />
 * ```
 */
export function ConsentSwitch({
  labelId,
  isOn,
  isLocked = false,
  onChange,
  isStart = false,
}: ConsentSwitchProps): ReactElement {
  return (
    // 8px between the words and the switch: the keyboard's ring (2px out, 2px wide) keeps 4px clear of "Always on" (#680)
    <span className="flex shrink-0 items-center gap-2">
      <span
        aria-hidden="true"
        className="w-16 text-right text-[13px] text-neutral-700"
      >
        {stateWords(isLocked, isOn)}
      </span>
      <Switch.Root
        aria-labelledby={labelId}
        checked={isOn}
        className={SWITCH_CLASS}
        data-specimen-start={isStart ? '' : undefined}
        nativeButton
        onCheckedChange={onChange}
        readOnly={isLocked}
        render={<button type="button" />}
      >
        <span className={TRACK_CLASS}>
          <Switch.Thumb className={THUMB_CLASS} />
        </span>
      </Switch.Root>
    </span>
  )
}
