import { memo } from 'react'
import type { ReactElement } from 'react'

import { ArrowIcon } from '../shared/popup-icons.tsx'
import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import {
  DRAWER_KEY_ITEM_CLASS,
  DRAWER_KEY_LIST_CLASS,
  MINI_LINE_CLASS,
  MINI_LIST_CLASS,
  MINI_NARROW_SCREEN_CLASS,
  MINI_PANEL_BELOW_CLASS,
  MINI_PANEL_BESIDE_CLASS,
  MINI_PANEL_OVER_CLASS,
  MINI_PANEL_SWIPED_CLASS,
  MINI_ROW_CLASS,
  MINI_SCREEN_CLASS,
  MINI_SCRIM_CLASS,
  MINI_SCRIM_FADING_CLASS,
  MINI_SWIPE_ARROW_CLASS,
  MINI_TITLE_CLASS,
  PINNED_ROW_CLASS,
  SAMPLE_ROW_CLASS,
} from './class-names.ts'

/** Which of the three drawer specimens a key is of. */
type DrawerKind = 'overlay' | 'push' | 'inline'

/** What {@link StateKey} draws. */
interface StateKeyProps {
  /** The drawer specimen whose states the key names. */
  readonly kind: DrawerKind
}

/** What a picture of a screen shows of the drawer. */
type ScreenShape =
  /** Only the list: the drawer is closed and takes no room. */
  | 'list'
  /** The list and a panel with a short line in it, standing beside it: Inline's closed panel. */
  | 'hint'
  /** The list and a panel with a file's details, standing beside it: Push and Inline, open. */
  | 'beside'
  /** The list dimmed by a scrim, and a panel over it at the right edge: Overlay, open. */
  | 'over'
  /** The same, with the panel pulled to the right by a swipe and an arrow for the way. */
  | 'swipe'
  /** A narrow screen, with the panel under the list. */
  | 'below'

/** What {@link ScreenSample} draws. */
interface ScreenSampleProps {
  /** The id the sample carries as `data-sample`, which the end-to-end spec finds it by. */
  readonly id: string
  /** What the picture shows. */
  readonly shape: ScreenShape
}

/**
 * The list of a picture of a screen: rows as bars, without words.
 *
 * @param props - How many rows to draw.
 * @returns The list.
 */
function MiniList({ rows }: { readonly rows: number }): ReactElement {
  return (
    <div className={MINI_LIST_CLASS}>
      {Array.from({ length: rows }, (_, index) => (
        <span className={MINI_ROW_CLASS} key={index} />
      ))}
    </div>
  )
}

/**
 * The lines of a panel in a picture of a screen: a heading and as many lines of text as the panel has.
 *
 * @param props - How many lines of text to draw.
 * @returns The lines.
 */
function MiniPanelLines({ lines }: { readonly lines: number }): ReactElement {
  return (
    <>
      <span className={MINI_TITLE_CLASS} />
      {Array.from({ length: lines }, (_, index) => (
        <span
          className={`${MINI_LINE_CLASS} ${index === 0 ? '' : 'w-4/5'}`}
          key={index}
        />
      ))}
    </>
  )
}

/**
 * A picture of the drawer's screen in one state, for the state key: the list as bars and the panel, the scrim and the
 * swipe as they stand in that state. It holds no word and nothing that takes focus.
 *
 * @param props - The sample's id and what it shows.
 * @returns The picture.
 */
function ScreenSample({ id, shape }: ScreenSampleProps): ReactElement {
  // A narrow screen stands the panel under the list
  if (shape === 'below') {
    return (
      <div className={MINI_NARROW_SCREEN_CLASS} data-sample={id}>
        <MiniList rows={2} />
        <div className={MINI_PANEL_BELOW_CLASS}>
          <MiniPanelLines lines={1} />
        </div>
      </div>
    )
  }
  return (
    <div className={MINI_SCREEN_CLASS} data-sample={id}>
      <MiniList rows={3} />
      {/* A drawer that stands in the layout takes room from the list; a closed Push takes none, a closed Inline a hint */}
      {shape === 'hint' || shape === 'beside' ? (
        <div className={MINI_PANEL_BESIDE_CLASS}>
          <MiniPanelLines lines={shape === 'hint' ? 1 : 2} />
        </div>
      ) : null}
      {/* A modal drawer dims the list and covers its right edge */}
      {shape === 'over' || shape === 'swipe' ? (
        <>
          <span
            className={
              shape === 'swipe' ? MINI_SCRIM_FADING_CLASS : MINI_SCRIM_CLASS
            }
          />
          <div
            className={
              shape === 'swipe'
                ? MINI_PANEL_SWIPED_CLASS
                : MINI_PANEL_OVER_CLASS
            }
          >
            <MiniPanelLines lines={2} />
          </div>
        </>
      ) : null}
      {shape === 'swipe' ? (
        <ArrowIcon className={MINI_SWIPE_ARROW_CLASS} direction="right" />
      ) : null}
    </div>
  )
}

/** What {@link SampleRow} draws. */
interface SampleRowProps {
  /** The id the sample carries as `data-sample`. */
  readonly id: string
  /** The state the row is pinned in: a key of {@link PINNED_ROW_CLASS}. */
  readonly pinned: keyof typeof PINNED_ROW_CLASS
}

/**
 * A row of the file list pinned in one state, for the state key: the icon, name and kind line of a real row, with the
 * shade and the outline of the state held on by plain classes instead of by the pointer or the keyboard.
 *
 * @param props - The sample's id and its pinned state.
 * @returns The sample row.
 */
function SampleRow({ id, pinned }: SampleRowProps): ReactElement {
  return (
    <div
      className={`${SAMPLE_ROW_CLASS} ${PINNED_ROW_CLASS[pinned]}`}
      data-sample={id}
    >
      <span className="size-6 shrink-0 rounded-md bg-white/10" />
      <div className="min-w-0">
        <p className="text-[15px] font-medium text-neutral-50">Budget sheet</p>
        <p className="text-sm text-neutral-400">Spreadsheet</p>
      </div>
    </div>
  )
}

/** The states of a row, which the three drawers share: every one of them opens from a row of the same list. */
const ROW_STATES: readonly NamedState[] = [
  {
    id: 'row-hover',
    name: 'Row hover',
    description:
      'A pointer over a row lightens it across its whole width and turns into a hand, as the rows of the live list above do; a touch screen has no hover.',
    sample: <SampleRow id="row-hover" pinned="hover" />,
  },
  {
    id: 'row-focus',
    name: 'Row focus',
    description:
      'A white outline runs round the whole row that the keyboard is on, as Tab shows in the live list above.',
    sample: <SampleRow id="row-focus" pinned="focus" />,
  },
  {
    id: 'row-press',
    name: 'Row press',
    description:
      'A mouse button or a finger is down on a row, which takes a stronger shade than its hover across its whole width, as a press on the live list above shows.',
    sample: <SampleRow id="row-press" pinned="press" />,
  },
]

/** What the key names for the narrow window, which Push and Inline share: their panel moves under the list. */
const NARROW_STATE: NamedState = {
  id: 'narrow',
  name: 'Narrow window',
  description:
    'Below 768px the panel opens under the list at the full width instead of beside it, which the live drawer above shows in a narrow window.',
  sample: <ScreenSample id="narrow" shape="below" />,
}

/**
 * The states of each drawer, named. The drawer above shows each of them as it is used; here each is held still beside
 * its name.
 */
const NAMED_STATES: Readonly<Record<DrawerKind, readonly NamedState[]>> = {
  overlay: [
    {
      id: 'closed',
      name: 'Closed',
      description:
        'The list fills the window with no scrim and no panel, as the live list above does before a row is pressed and after Close.',
      sample: <ScreenSample id="closed" shape="list" />,
    },
    {
      id: 'open',
      name: 'Open',
      description:
        'A panel stands at the right edge over a dimmed list that cannot be reached, as the live drawer above does after a press on a row.',
      sample: <ScreenSample id="open" shape="over" />,
    },
    ...ROW_STATES,
    {
      id: 'swiping',
      name: 'Swiping',
      description:
        'A drag to the right across the open panel pulls it along and fades the scrim, and letting go far enough closes it; the live panel above follows a finger or a mouse.',
      sample: <ScreenSample id="swiping" shape="swipe" />,
    },
  ],
  push: [
    {
      id: 'closed',
      name: 'Closed',
      description:
        'The panel has no width and the list fills the window, as the live list above does before a row is pressed and after Close.',
      sample: <ScreenSample id="closed" shape="list" />,
    },
    {
      id: 'open',
      name: 'Open',
      description:
        'The panel takes 360px at the right and the list gets narrower beside it, and another row of the live list above shows that file in it.',
      sample: <ScreenSample id="open" shape="beside" />,
    },
    ...ROW_STATES,
    NARROW_STATE,
  ],
  inline: [
    {
      id: 'closed',
      name: 'Closed',
      description:
        'The panel stays at the right with a short line that asks for a file, so the list never moves, as the live panel above does before a row is pressed.',
      sample: <ScreenSample id="closed" shape="hint" />,
    },
    {
      id: 'open',
      name: 'Open',
      description:
        'A press on a row fills the panel in place with that file while focus stays on the row, as the live panel above shows.',
      sample: <ScreenSample id="open" shape="beside" />,
    },
    ...ROW_STATES,
    NARROW_STATE,
  ],
}

/**
 * The key of a drawer's states: a list with a pinned sample of each state beside its name and a sentence. The drawer
 * above it is the real thing; this is the page naming what each look is.
 *
 * It holds nothing that changes, so it is memoised: a press on a row re-renders the list and leaves the key alone. The
 * specimen draws it under the list, inside the same scrolling area, so that it never moves the drawer.
 *
 * @param props - The drawer specimen the key is of.
 * @returns The key.
 *
 * @example
 * ```tsx
 * <StateKey kind="overlay" />
 * ```
 */
export const StateKey = memo(function StateKey({
  kind,
}: StateKeyProps): ReactElement {
  return (
    <div className="px-6 pt-2 pb-8">
      <StateKeyList
        itemClass={DRAWER_KEY_ITEM_CLASS}
        listClass={DRAWER_KEY_LIST_CLASS}
        intro="Every state of the drawer and of its rows, held still and named. Use the drawer above to see each one as it happens."
        states={NAMED_STATES[kind]}
      />
    </div>
  )
})
