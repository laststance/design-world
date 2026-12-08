import { Drawer } from '@base-ui/react/drawer'
import type { KeyboardEvent, ReactElement } from 'react'

import { QUIET_BUTTON_CLASS } from '../shared/class-names.ts'
import { ChevronDownIcon } from '../shared/popup-icons.tsx'

import { handleLabelOf } from './bottom-sheet-model.ts'
import type { Detent, SheetKind, Trail } from './bottom-sheet-model.ts'
import {
  CONTENT_CLASS,
  EXPAND_BUTTON_CLASS,
  FACT_ROW_CLASS,
  FACTS_CLASS,
  HANDLE_BAR_CLASS,
  HANDLE_ZONE_CLASS,
  HEADER_CLASS,
  SUMMARY_CLASS,
  TITLE_CLASS,
} from './class-names.ts'

/** What {@link SheetBody} draws. */
interface SheetBodyProps {
  /** Whether the sheet is the modal kind or the standard kind: it names the heights the expand button steps through. */
  readonly kind: SheetKind
  /** The height the sheet rests at, which the expand button's name depends on. */
  readonly detent: Detent
  /** The trail the sheet shows. */
  readonly trail: Trail
  /** Called when the expand button is pressed or an arrow key is pressed on it: a step up or down one height. */
  readonly onStep: (direction: 'up' | 'down') => void
}

/**
 * What stands inside the popup of both bottom sheet specimens: the drag handle, the trail's name and one line beside an
 * Expand button and a Close button, and the facts. It draws Base UI's title, description, close and content parts, so
 * it must stand inside a drawer's popup.
 *
 * The handle is a bar 96 by 44 px that a pointer or a finger grabs to drag the sheet. Base UI starts no mouse drag on a
 * button, so the handle is no button: it is hidden from assistive technology, and the visible Expand button beside the
 * title does with a press, or with the Up and Down arrows, what a drag does, so that a reader with no pointer loses
 * nothing. The facts scroll inside the part of the sheet that shows, and that part takes the keyboard so that it can be
 * scrolled.
 *
 * The Modal and Standard specimens render it inside their popup.
 *
 * @param props - The kind, the height, the trail and the step handler.
 * @returns The sheet's content.
 *
 * @example
 * ```tsx
 * <SheetBody detent="half" kind="modal" onStep={step} trail={trail} />
 * ```
 */
export function SheetBody({
  kind,
  detent,
  trail,
  onStep,
}: SheetBodyProps): ReactElement {
  const label = handleLabelOf(kind, detent)
  const isExpanding = label === 'Expand sheet'

  const pressKey = (event: KeyboardEvent<HTMLButtonElement>): void => {
    // The arrows do what a drag up or down does; every other key keeps its own job
    if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      event.preventDefault()
      onStep(event.key === 'ArrowUp' ? 'up' : 'down')
    }
  }

  return (
    <>
      <div aria-hidden="true" className={HANDLE_ZONE_CLASS}>
        <span className={HANDLE_BAR_CLASS} />
      </div>
      <div className={HEADER_CLASS}>
        <div className="min-w-0 flex-1">
          <Drawer.Title className={TITLE_CLASS}>{trail.name}</Drawer.Title>
          <Drawer.Description className={SUMMARY_CLASS}>
            {trail.summary}
          </Drawer.Description>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <button
            aria-label={label}
            className={EXPAND_BUTTON_CLASS}
            data-scrolls-by-design="the expand button raises or lowers the bottom sheet, carrying its header with it"
            onClick={() => {
              // The button's name says which way a press goes
              onStep(isExpanding ? 'up' : 'down')
            }}
            onKeyDown={pressKey}
            type="button"
          >
            <ChevronDownIcon
              className={isExpanding ? 'size-4 rotate-180' : 'size-4'}
            />
          </button>
          <Drawer.Close className={QUIET_BUTTON_CLASS}>Close</Drawer.Close>
        </div>
      </div>
      <Drawer.Content
        aria-label={`Facts about ${trail.name}`}
        className={CONTENT_CLASS}
        role="region"
        tabIndex={0}
      >
        <dl className={FACTS_CLASS}>
          {trail.facts.map(([term, value]) => (
            <div className={FACT_ROW_CLASS} key={term}>
              <dt className="text-neutral-300">{term}</dt>
              <dd className="font-medium text-neutral-50 tabular-nums">
                {value}
              </dd>
            </div>
          ))}
        </dl>
      </Drawer.Content>
    </>
  )
}
