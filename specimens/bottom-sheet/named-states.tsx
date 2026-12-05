import type { ReactElement } from 'react'

import { ChevronDownIcon } from '../shared/popup-icons.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import type { Detent, SheetKind } from './bottom-sheet-model.ts'
import {
  PINNED_HANDLE_CLASS,
  SAMPLE_BAR_CLASS,
  SAMPLE_DRAGGED_CLASS,
  SAMPLE_EXPAND_CLASS,
  SAMPLE_EXPAND_FOCUS_CLASS,
  SAMPLE_FRAME_CLASS,
  SAMPLE_SCRIM_CLASS,
  SAMPLE_SHEET_CLASS,
  SAMPLE_SHEET_HEIGHT_CLASS,
  SAMPLE_STATUS_CLASS,
} from './class-names.ts'

/** What {@link MiniSheet} draws. */
interface MiniSheetProps {
  /** The height the sample sheet rests at. */
  readonly height: Detent
  /** Whether the page behind is dimmed, as it is behind a modal sheet. */
  readonly isDimmed: boolean
  /** The look the handle's bar is held in; at rest by default. */
  readonly handle?: keyof typeof PINNED_HANDLE_CLASS
  /** Whether the keyboard's ring is drawn round the Expand button. */
  readonly isExpandFocused?: boolean
  /** Whether the sheet is being dragged down: it stands lower than its height. */
  readonly isDragged?: boolean
  /** The line under the handle: the trail's name, or what the sample shows. */
  readonly words: string
}

/**
 * A bottom sheet drawn small and held still for the key of states: a frame for the screen, a dimmed layer when the
 * sheet is modal, and the sheet at its height with its handle, its Expand button and a line of words. Nothing in it takes focus, because
 * the key's samples are hidden from assistive technology.
 *
 * @param props - The height, the dimming, the handle's look, the drag and the words.
 * @returns The sample.
 */
function MiniSheet({
  height,
  isDimmed,
  handle = 'rest',
  isExpandFocused = false,
  isDragged = false,
  words,
}: MiniSheetProps): ReactElement {
  return (
    <div className={SAMPLE_FRAME_CLASS}>
      {/* A modal sheet dims the page behind it; a standard one leaves it as it is */}
      {isDimmed ? <div className={SAMPLE_SCRIM_CLASS} /> : null}
      <div
        className={`${SAMPLE_SHEET_CLASS} ${SAMPLE_SHEET_HEIGHT_CLASS[height]} ${isDragged ? SAMPLE_DRAGGED_CLASS : ''}`}
      >
        <div className="flex h-4 w-24 items-center justify-center">
          <span
            className={`${SAMPLE_BAR_CLASS} ${PINNED_HANDLE_CLASS[handle]}`}
          />
        </div>
        <span
          className={`${SAMPLE_EXPAND_CLASS} ${isExpandFocused ? SAMPLE_EXPAND_FOCUS_CLASS : ''}`}
        >
          <ChevronDownIcon className="size-3 rotate-180" />
        </span>
        <span>{words}</span>
      </div>
    </div>
  )
}

/**
 * Gives the states of a bottom sheet, named. The sheet above shows each of them as it is used; the key under it holds
 * each still beside its name and a sentence. A modal sheet and a standard sheet differ in what the page behind does,
 * and a standard sheet has a third, lower height, so the two keys differ in those states.
 *
 * Each specimen calls it once and hands the list to the state key.
 *
 * @param kind - Whether the sheet is the modal kind or the standard kind.
 * @returns The states, in the order the page names them.
 *
 * @example
 * ```tsx
 * const states = namedStatesOf('modal')
 * ```
 */
export function namedStatesOf(kind: SheetKind): readonly NamedState[] {
  const isModal = kind === 'modal'
  return [
    {
      id: 'closed',
      name: 'Closed',
      description: isModal
        ? 'Until a trail is chosen there is no sheet: the page is whole and nothing is dimmed.'
        : 'With the sheet closed the map is all there is, and a pin raises the sheet again.',
      sample: (
        <div className={SAMPLE_FRAME_CLASS}>
          <span className="absolute top-3 left-3 rounded-full border border-white/20 bg-neutral-900 px-2 py-1 text-xs text-neutral-100">
            Cedar Loop
          </span>
        </div>
      ),
    },
    ...(isModal
      ? []
      : [
          {
            id: 'peek',
            name: 'Peek height',
            description:
              'A standard sheet can rest low: just the handle and a name, so that most of the page stays in sight.',
            sample: (
              <MiniSheet height="peek" isDimmed={false} words="Cedar Loop" />
            ),
          },
        ]),
    {
      id: 'half',
      name: 'Half height',
      description: isModal
        ? 'The sheet opens at half height with the page dimmed behind it. Its rows scroll inside the part that shows.'
        : 'The sheet opens at half height. The page behind is not dimmed and stays usable above it.',
      sample: <MiniSheet height="half" isDimmed={isModal} words="Cedar Loop" />,
    },
    {
      id: 'full',
      name: 'Full height',
      description:
        'Expanded, the sheet reaches almost to the top and leaves a strip of the page. The Expand button now says Collapse sheet.',
      sample: <MiniSheet height="full" isDimmed={isModal} words="Cedar Loop" />,
    },
    {
      id: 'handle-hover',
      name: 'Handle hover',
      description:
        'The pointer is over the handle: its bar gets lighter. The zone that takes the grab is 96 by 44 px, far larger than the bar.',
      sample: (
        <MiniSheet
          handle="hover"
          height="half"
          isDimmed={isModal}
          words="Cedar Loop"
        />
      ),
    },
    {
      id: 'expand-focus',
      name: 'Expand button focus',
      description:
        'The handle is drawn for the pointer and hidden from assistive technology. The Expand button beside the title is its keyboard alternative: Tab onto it for a white ring, then Enter, Space or the Up arrow expand the sheet, and the Down arrow collapses it.',
      sample: (
        <MiniSheet
          height="half"
          isDimmed={isModal}
          isExpandFocused
          words="Cedar Loop"
        />
      ),
    },
    {
      id: 'handle-press',
      name: 'Handle press',
      description:
        'A mouse button or a finger is down on the handle: its bar is at its lightest until it is let go.',
      sample: (
        <MiniSheet
          handle="press"
          height="half"
          isDimmed={isModal}
          words="Cedar Loop"
        />
      ),
    },
    {
      id: 'dragging',
      name: 'Dragging',
      description: isModal
        ? 'The sheet follows the finger or the pointer. Let go high and it rests at the nearest height; drag it below half height and it closes.'
        : 'The sheet follows the finger or the pointer. Let go and it rests at the nearest height, or closes when it is dragged below the lowest.',
      sample: (
        <MiniSheet
          handle="press"
          height="half"
          isDimmed={isModal}
          isDragged
          words="Dragging down"
        />
      ),
    },
    isModal
      ? {
          id: 'scrim',
          name: 'Press on the dimmed page',
          description:
            'A press outside a modal sheet closes it, and the status line says it was the dimmed page. The page behind is inert while it is open.',
          sample: (
            <p className={SAMPLE_STATUS_CLASS}>
              Closed by a press on the dimmed page.
            </p>
          ),
        }
      : {
          id: 'page-usable',
          name: 'Page stays usable',
          description:
            'A press outside a standard sheet does not close it. Choosing another pin changes what the sheet shows, and Tab still reaches the map.',
          sample: (
            <p className={SAMPLE_STATUS_CLASS}>
              Selected Fox Ridge. The page behind stayed usable.
            </p>
          ),
        },
    {
      id: 'dismissed',
      name: 'Dismissed',
      description:
        'A drag down, Escape and the Close button all close the sheet, and the status line says which. Focus goes back to where it was.',
      sample: (
        <p className={SAMPLE_STATUS_CLASS}>
          Closed by dragging the sheet down.
        </p>
      ),
    },
    {
      id: 'reduced-motion',
      name: 'Reduced motion',
      description:
        'For a reader who asked their system for less motion the sheet does not slide: it is at its height at once, and a drag still follows the finger.',
      sample: (
        <p className={SAMPLE_STATUS_CLASS}>
          No slide: the sheet is at half height at once.
        </p>
      ),
    },
  ]
}

/**
 * Gives the sentence under the States heading: what the key is of, and where the live thing is.
 *
 * @param kind - Whether the sheet is the modal kind or the standard kind.
 * @returns The sentence.
 *
 * @example
 * ```ts
 * statesIntroOf('standard') // => 'Every state of the standard bottom sheet, held still and named. Use the pins above to see each one as it happens.'
 * ```
 */
export function statesIntroOf(kind: SheetKind): string {
  const controls = kind === 'modal' ? 'Details buttons' : 'pins'
  return `Every state of the ${kind} bottom sheet, held still and named. Use the ${controls} above to see each one as it happens.`
}
