import { memo } from 'react'
import type { ReactElement, ReactNode } from 'react'

import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import type { KeyLook } from './consent-config.ts'
import { ConsentButton } from './ConsentButton.tsx'

/** What {@link StateKey} draws. */
interface StateKeyProps {
  /** What the key shows of the variant: its main button and its surface. */
  readonly look: KeyLook
}

/** The three looks a switch of the preference layer has. */
type SwitchLook = 'off' | 'on' | 'locked'

/** The track of a pinned switch in each look: the colours the real switch takes from its state. */
const SWITCH_TRACK_SAMPLE: Readonly<Record<SwitchLook, string>> = {
  off: 'border-neutral-500 bg-white',
  on: 'border-neutral-900 bg-neutral-900',
  locked: 'border-neutral-500 bg-neutral-500',
}

/** The knob of a pinned switch in each look: its side and its colour. */
const SWITCH_THUMB_SAMPLE: Readonly<Record<SwitchLook, string>> = {
  off: 'translate-x-0.5 bg-neutral-500',
  on: 'translate-x-[1.375rem] bg-white',
  locked: 'translate-x-[1.375rem] bg-white',
}

/** The words beside a pinned switch in each look. */
const SWITCH_WORDS: Readonly<Record<SwitchLook, string>> = {
  off: 'Off',
  on: 'On',
  locked: 'Always on',
}

/** The line of a sample that says what the bar above the shop would read. */
const SAMPLE_LINE_CLASS = 'text-[13px] leading-snug'

/**
 * The ground a sample stands on: the surface of the variant's notice, so that its buttons read as they do in the
 * notice. Its corners are the button's 6px and the 8px of its padding (14px), so that they are concentric with the
 * button's.
 *
 * @param props - The surface and what stands on it.
 * @returns The ground.
 */
function Ground({
  surface,
  children,
}: {
  readonly surface: KeyLook['surface']
  readonly children: ReactNode
}): ReactElement {
  return (
    <div
      className={`grid gap-2 rounded-[14px] p-2 ${surface === 'dark' ? 'bg-neutral-800 text-neutral-100' : 'bg-neutral-50 text-neutral-900'}`}
    >
      {children}
    </div>
  )
}

/**
 * A switch held in one look, as a picture: the track, the knob and the words, with nothing that takes focus.
 *
 * @param props - The look.
 * @returns The picture.
 */
function SwitchPicture({ look }: { readonly look: SwitchLook }): ReactElement {
  return (
    <span className="flex items-center gap-2 text-[13px] text-neutral-700">
      <span className="w-16 text-right">{SWITCH_WORDS[look]}</span>
      <span
        className={`flex h-6 w-11 items-center rounded-full border-2 ${SWITCH_TRACK_SAMPLE[look]}`}
      >
        <span
          className={`block size-4 rounded-full ${SWITCH_THUMB_SAMPLE[look]}`}
        />
      </span>
    </span>
  )
}

/**
 * Builds the states of a variant's key: the notice before an answer, the three looks of its main button, the answer and
 * the reload, the control that brings the notice back and, where the variant has switches, their three looks.
 *
 * @param look - What the key shows of the variant.
 * @returns The named states, each with a sample.
 */
function namedStatesOf(look: KeyLook): NamedState[] {
  const buttonSample = (pinned: 'hover' | 'focus' | 'press'): ReactElement => (
    <Ground surface={look.surface}>
      <ConsentButton pinned={pinned} tone={look.tone}>
        {look.label}
      </ConsentButton>
    </Ground>
  )
  const states: NamedState[] = [
    {
      id: 'undecided',
      name: 'Before an answer',
      description:
        'The notice shows and only necessary storage runs. The bar above the shop says so.',
      sample: (
        <Ground surface="dark">
          <p className={SAMPLE_LINE_CLASS}>
            Cookie answer: <strong>none yet</strong>. Only necessary storage
            runs.
          </p>
        </Ground>
      ),
    },
    {
      id: 'hover',
      name: 'Hover',
      description:
        'Under a mouse the button turns a shade. A touch screen has no hover, and a tap leaves nothing lit.',
      sample: buttonSample('hover'),
    },
    {
      id: 'focus',
      name: 'Focus',
      description:
        'The keyboard draws a 2px ring with a gap, in a colour that reads on the notice, at once and under reduced motion too.',
      sample: buttonSample('focus'),
    },
    {
      id: 'press',
      name: 'Press',
      description:
        'A press darkens the button and gives its words a little, so a pressed button never looks hovered.',
      sample: buttonSample('press'),
    },
    {
      id: 'answered',
      name: 'Answered',
      description:
        'An answer ends the notice at once, and the bar says what it allows and where it is kept.',
      sample: (
        <Ground surface="dark">
          <p className={SAMPLE_LINE_CLASS}>
            Cookie answer: <strong>necessary only</strong>. Kept in this tab.
          </p>
        </Ground>
      ),
    },
    {
      id: 'remembered',
      name: 'Remembered',
      description:
        'A reload in the same tab finds the answer, and the notice stays away. A new tab asks again.',
      sample: (
        <Ground surface="dark">
          <p className={SAMPLE_LINE_CLASS}>
            After a reload: <strong>no notice</strong>, the answer kept.
          </p>
        </Ground>
      ),
    },
    {
      id: 'reopened',
      name: 'Brought back',
      description:
        'Cookie settings in the footer brings the notice back, so that taking an answer back is as easy as giving it.',
      sample: (
        <Ground surface="dark">
          <ConsentButton pinned="rest" tone="line">
            Cookie settings
          </ConsentButton>
        </Ground>
      ),
    },
  ]
  // A variant with switches also shows their three looks
  if (!look.hasSwitches) {
    return states
  }
  const switchLooks: readonly {
    readonly look: SwitchLook
    readonly name: string
    readonly description: string
  }[] = [
    {
      look: 'off',
      name: 'Switch off',
      description:
        'Every optional switch starts off, so that doing nothing allows nothing. The word Off stands beside the knob.',
    },
    {
      look: 'on',
      name: 'Switch on',
      description:
        'A switch the reader turned on: the knob on the right, the track filled and the word On.',
    },
    {
      look: 'locked',
      name: 'Switch fixed on',
      description:
        'The necessary purpose shows its switch on and fixed. It takes focus and is read, but a press changes nothing.',
    },
  ]
  return [
    ...states,
    ...switchLooks.map((entry): NamedState => ({
      id: `switch-${entry.look}`,
      name: entry.name,
      description: entry.description,
      sample: (
        <Ground surface="light">
          <SwitchPicture look={entry.look} />
        </Ground>
      ),
    })),
  ]
}

/**
 * The key of a cookie notice's states, held still and named: the notice before an answer, the hover, the focus and
 * the press of its main button, the answer, the reload, the way back and, for a variant with switches, the three looks
 * of a switch. The live notice above is the real thing; this is the page naming what each look is.
 *
 * The specimen shell draws it under the sample shop. It never changes for a variant, so it is memoised.
 *
 * @param props - What the key shows of the variant.
 * @returns The key's section.
 *
 * @example
 * ```tsx
 * <StateKey look={{ tone: 'sky', label: 'Accept', surface: 'dark', hasSwitches: false }} />
 * ```
 */
export const StateKey = memo(function StateKey({
  look,
}: StateKeyProps): ReactElement {
  return (
    <StateKeyList
      intro="Every state of the notice, held still and named. Press the notice's buttons above to see the answered and remembered states, and use Cookie settings to bring it back."
      states={namedStatesOf(look)}
    />
  )
})
