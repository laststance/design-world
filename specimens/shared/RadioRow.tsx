import { Radio } from '@base-ui/react/radio'
import { RadioGroup } from '@base-ui/react/radio-group'
import { useId, useLayoutEffect, useRef, useState } from 'react'
import type { ReactElement } from 'react'

import {
  RADIO_CHOICE_CLASS,
  RADIO_COMPACT_CHOICE_CLASS,
  RADIO_GROUP_CLASS,
  RADIO_LABEL_CLASS,
  RADIO_ROW_CLASS,
} from './radio-row-class-names.ts'

/** One choice of a {@link RadioRow}: the value it stands for and the words it shows. */
interface RadioChoice<Value extends string> {
  /** The value the choice stands for. */
  readonly value: Value
  /** The words of the choice. */
  readonly label: string
}

/** What {@link RadioRow} draws. */
interface RadioRowProps<Value extends string> {
  /** The setting's name, which also names the group for assistive technology. */
  readonly label: string
  /** The choice that is on. */
  readonly value: Value
  /** The choices, in the order they stand. */
  readonly choices: readonly RadioChoice<Value>[]
  /** What happens when the reader picks another choice. */
  readonly onChange: (value: Value) => void
  /** Whether the choices take less room on each side, for a setting whose words would not fit one row on a phone. */
  readonly isCompact?: boolean
}

/**
 * The classes that stack the choices of a {@link RadioRow} in one column while the group is `data-stacked`: each choice
 * takes the column's width with its words at its start, the one look of a stacked row of choices (`DESIGN.md`, "A set of
 * equal choices or equal cards stands in one row or in one column"; #580), and the track keeps its 27px corner concentric
 * with the 44px pills on the square page, or steps down to an 11px corner (`data-in-panel`) when it sits inside a
 * tighter rounded panel (12px or 16px) so it stays under its holder's radius without turning into an oval.
 */
const STACKED_GROUP_CLASS =
  'data-stacked:flex-col data-stacked:items-stretch data-stacked:[&>*]:justify-start data-stacked:rounded-[27px] data-in-panel:data-stacked:rounded-[11px]'

/** The track's own corner radius, in px: any rounded ancestor tighter than this holds a stacked track under its radius. */
const TRACK_RADIUS_PX = 27

/**
 * Tells whether a {@link RadioRow} sits inside a rounded ancestor tighter than the track's own 27px corner (such as a
 * 12px or 16px panel), so a stacked track steps down to 11px to keep nested corners concentric.
 *
 * @param element - The row element.
 * @returns Whether an ancestor surface carries a corner radius under 27px.
 */
function hasTightRoundedHolder(element: HTMLElement): boolean {
  // Walk up to the body to check whether a rounded panel holds the row
  for (
    let parent = element.parentElement;
    parent !== null && parent !== document.body;
    parent = parent.parentElement
  ) {
    const radius =
      Number.parseFloat(getComputedStyle(parent).borderTopLeftRadius) || 0
    // A rounded panel tighter than 27px requires the stacked track to step down to 11px
    if (radius > 0.5 && radius < TRACK_RADIUS_PX) {
      return true
    }
  }
  return false
}

/**
 * The classes that put the setting's name above its choices while the row is `data-stacked`: a name that stood beside a
 * column of choices was centred against its height, and the two no longer read as one row (the visual scan of version 1,
 * `v1-scan-S01-17`).
 */
const STACKED_ROW_CLASS = 'data-stacked:flex-col data-stacked:items-start'

/**
 * Tells how wide the choices of a group are in one row: the width of each choice, the gaps between them, and the group's own
 * padding and edge.
 *
 * @param group - The element of the group, whatever way its choices stand now.
 * @returns The width in px of the one row that would hold every choice, 0 where the page has no layout (a test's document).
 */
function widthOfOneRow(group: HTMLElement): number {
  const choices = Array.from(
    group.querySelectorAll<HTMLElement>('[role="radio"]'),
  )
  const style = getComputedStyle(group)
  const gaps = (Number.parseFloat(style.columnGap) || 0) * (choices.length - 1)
  const frame =
    (Number.parseFloat(style.paddingLeft) || 0) +
    (Number.parseFloat(style.paddingRight) || 0) +
    (Number.parseFloat(style.borderLeftWidth) || 0) +
    (Number.parseFloat(style.borderRightWidth) || 0)
  // Each choice at its own width for the moment of the measure: a stacked track stretches every choice to its widest,
  // and a sum of stretched widths would keep the group stacked where one row fits again
  const alignItems = group.style.alignItems
  group.style.alignItems = 'flex-start'
  const width = choices.reduce(
    (sum, choice) => sum + choice.offsetWidth,
    frame + gaps,
  )
  group.style.alignItems = alignItems
  return width
}

/**
 * A setting with a few choices, one of them on: the setting's name and a pill of radio buttons. It is a Base UI radio
 * group, so the arrow keys move between the choices and a Tab stops once on it.
 *
 * The Waffle menu's scenario switch and the Three dots' orientation switch draw it.
 *
 * @param props - The setting's name, the choice that is on, the choices, the change handler and whether the choices are compact.
 * @returns The row.
 *
 * @example
 * ```tsx
 * <RadioRow label="Dots" value="horizontal" choices={CHOICES} onChange={setOrientation} />
 * ```
 */
export function RadioRow<Value extends string>({
  label,
  value,
  choices,
  onChange,
  isCompact = false,
}: RadioRowProps<Value>): ReactElement {
  const labelId = useId()
  const rowRef = useRef<HTMLDivElement>(null)
  const groupRef = useRef<HTMLDivElement>(null)
  const [isStacked, setIsStacked] = useState(false)
  const [isInPanel, setIsInPanel] = useState(false)
  // A set of choices stands in one row or in one column, never two and one: the group stacks where the row cannot hold it
  useLayoutEffect(() => {
    const row = rowRef.current
    const group = groupRef.current
    // Nothing to measure before the elements stand
    if (row === null || group === null) {
      return undefined
    }
    setIsInPanel(hasTightRoundedHolder(row))
    const measure = (): void => {
      setIsStacked(widthOfOneRow(group) > row.clientWidth)
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(row)
    // A choice that changes width (a face that loads) asks again
    for (const choice of group.querySelectorAll('[role="radio"]')) {
      observer.observe(choice)
    }
    return (): void => {
      observer.disconnect()
    }
  }, [choices])
  return (
    <div
      className={`${RADIO_ROW_CLASS} ${STACKED_ROW_CLASS}`}
      data-stacked={isStacked ? '' : undefined}
      ref={rowRef}
    >
      <span className={RADIO_LABEL_CLASS} id={labelId}>
        {label}
      </span>
      <RadioGroup
        aria-labelledby={labelId}
        className={`${RADIO_GROUP_CLASS} ${STACKED_GROUP_CLASS}`}
        data-in-panel={isInPanel ? '' : undefined}
        data-stacked={isStacked ? '' : undefined}
        onValueChange={onChange}
        ref={groupRef}
        value={value}
      >
        {choices.map((choice) => (
          <Radio.Root
            className={
              isCompact ? RADIO_COMPACT_CHOICE_CLASS : RADIO_CHOICE_CLASS
            }
            key={choice.value}
            value={choice.value}
          >
            {choice.label}
          </Radio.Root>
        ))}
      </RadioGroup>
    </div>
  )
}
