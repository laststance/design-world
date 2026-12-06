import { memo } from 'react'
import type { ReactElement } from 'react'

import { ArrowIcon, ChevronDownIcon } from '../shared/popup-icons.tsx'
import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import {
  PINNED_CONTROL_CLASS,
  SAMPLE_ARROW_CLASS,
  SAMPLE_BAR_CLASS,
  SAMPLE_CONTROL_CLASS,
  SAMPLE_FIELD_CLASS,
  SAMPLE_FOCUSED_FIELD_CLASS,
  SAMPLE_LINE_CLASS,
  SAMPLE_MENU_CLASS,
  SAMPLE_THUMB_CLASS,
  SAMPLE_WINDOW_CLASS,
  SLIDE_CLASS,
  THUMB_CLASS,
  TOOL_BUTTON_CLASS,
} from './class-names.ts'

/** What {@link SamplePage} draws. */
interface SamplePageProps {
  /** The id the sample carries as `data-sample`, which the end-to-end spec finds it by. */
  readonly id: string
  /** How far the header's bar has slid out: a key of {@link SLIDE_CLASS}. */
  readonly slide: keyof typeof SLIDE_CLASS
  /** Where the page is scrolled to: a key of {@link THUMB_CLASS}. */
  readonly thumb: keyof typeof THUMB_CLASS
  /** The way the page is moving, drawn as an arrow, or none. */
  readonly arrow?: 'down' | 'up'
  /** Whether the search field of the bar has the focus ring. */
  readonly hasFocus?: boolean
  /** Whether the bar's menu is open. */
  readonly hasMenu?: boolean
}

/**
 * A small page pinned in one state, for the state key: a bar where the header is, slid out as far as the state says,
 * a few lines of content, a scroll thumb where the page stands and an arrow for the way it moves. It is a picture, so
 * it holds nothing that takes focus.
 *
 * @param props - The sample's id and what it shows.
 * @returns The sample page.
 */
function SamplePage({
  id,
  slide,
  thumb,
  arrow,
  hasFocus = false,
  hasMenu = false,
}: SamplePageProps): ReactElement {
  return (
    <div className={SAMPLE_WINDOW_CLASS} data-sample={id}>
      <div className="flex flex-col gap-2 px-3 pt-11">
        <span className={`${SAMPLE_LINE_CLASS} w-3/4`} />
        <span className={`${SAMPLE_LINE_CLASS} w-full`} />
        <span className={`${SAMPLE_LINE_CLASS} w-2/3`} />
      </div>
      <div className={`${SAMPLE_BAR_CLASS} ${SLIDE_CLASS[slide]}`}>
        <span className="size-3 rounded-sm bg-neutral-200" />
        <span
          className={hasFocus ? SAMPLE_FOCUSED_FIELD_CLASS : SAMPLE_FIELD_CLASS}
        />
        <span className="ml-auto h-4 w-6 rounded-sm bg-white/25" />
      </div>
      {hasMenu ? (
        <div className={SAMPLE_MENU_CLASS}>
          <span className={SAMPLE_LINE_CLASS} />
          <span className={SAMPLE_LINE_CLASS} />
        </div>
      ) : null}
      <span className={`${SAMPLE_THUMB_CLASS} ${THUMB_CLASS[thumb]}`} />
      {arrow === undefined ? null : (
        <span className={SAMPLE_ARROW_CLASS}>
          <ArrowIcon className="size-5" direction={arrow} />
        </span>
      )}
    </div>
  )
}

/**
 * The sample of reduced motion: the header in, an arrow, and the header out, with nothing drawn between them, because
 * the header is only ever in or out when the person asked for less motion.
 *
 * @returns The two small pages with the arrow between them.
 */
function SampleWithoutSlide(): ReactElement {
  return (
    <div className="flex items-center gap-1" data-sample="reduced-motion">
      <div className="w-1/2">
        <SamplePage id="reduced-motion-in" slide="in" thumb="top" />
      </div>
      <ArrowIcon className="size-5 text-neutral-200" direction="right" />
      <div className="w-1/2">
        <SamplePage
          id="reduced-motion-out"
          slide="out"
          thumb="low"
          arrow="down"
        />
      </div>
    </div>
  )
}

/**
 * The states of the header, named. The page above shows each of them as it happens; here each is held still beside its
 * name.
 */
const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'at-top',
    name: 'At the top',
    description:
      'The page is at its first pixels. The header sits in its place, and from here it never leaves.',
    sample: <SamplePage id="at-top" slide="in" thumb="top" />,
  },
  {
    id: 'shown',
    name: 'Shown',
    description:
      'The header has come back and the page stands somewhere in the middle. It stays until the next scroll down.',
    sample: <SamplePage arrow="up" id="shown" slide="in" thumb="middle" />,
  },
  {
    id: 'hiding',
    name: 'Hiding',
    description:
      'The page went down past the first screen: the header slides up and out of the page in a fifth of a second.',
    sample: <SamplePage arrow="down" id="hiding" slide="half" thumb="middle" />,
  },
  {
    id: 'hidden',
    name: 'Hidden',
    description:
      'The header is out of view and the page has its room. The header keeps its place in the tab order, and focus brings it back.',
    sample: <SamplePage arrow="down" id="hidden" slide="out" thumb="low" />,
  },
  {
    id: 'returning',
    name: 'Returning',
    description:
      'The first scroll up, even a short one, slides the header back in at once, wherever the page stands.',
    sample: <SamplePage arrow="up" id="returning" slide="half" thumb="low" />,
  },
  {
    id: 'pinned-by-focus',
    name: 'Pinned by focus',
    description:
      'Focus is on a control of the header, such as the search field, so the header stays however the page scrolls.',
    sample: <SamplePage hasFocus id="pinned-by-focus" slide="in" thumb="low" />,
  },
  {
    id: 'pinned-by-menu',
    name: 'Pinned by a menu',
    description:
      "The header's menu is open, so the header stays while the page scrolls under the open menu.",
    sample: <SamplePage hasMenu id="pinned-by-menu" slide="in" thumb="low" />,
  },
  {
    id: 'hover',
    name: 'Hover',
    description:
      'The pointer is over a control of the header: its border and its surface get lighter. A touch screen has no hover.',
    sample: (
      <span
        className={`${SAMPLE_CONTROL_CLASS} ${PINNED_CONTROL_CLASS.hover}`}
        data-sample="hover"
      >
        Sections
        <ChevronDownIcon className="size-3.5" />
      </span>
    ),
  },
  {
    id: 'press',
    name: 'Press',
    description:
      'A mouse button or a finger is down on a control: it turns darker and its border brighter.',
    sample: (
      <span
        className={`${SAMPLE_CONTROL_CLASS} ${PINNED_CONTROL_CLASS.press}`}
        data-sample="press"
      >
        Sections
        <ChevronDownIcon className="size-3.5" />
      </span>
    ),
  },
  {
    id: 'disabled',
    name: 'Disabled',
    description:
      'Scroll up and Back to top have nothing to do at the top of the page: they turn dashed and dim, and keep their place in the tab order.',
    sample: (
      <span
        className={TOOL_BUTTON_CLASS}
        data-disabled=""
        data-sample="disabled"
      >
        Back to top
      </span>
    ),
  },
  {
    id: 'reduced-motion',
    name: 'Reduced motion',
    description:
      'With less motion asked for, the header is either in or out: it never slides, and the page shows each state at once.',
    sample: <SampleWithoutSlide />,
  },
]

/**
 * The key of the header's states: a list with a pinned sample of each state beside its name and a sentence. The page
 * above it is the real thing; this is the page naming what each look is.
 *
 * It has no props and nothing in it changes, so it is memoised: a scroll re-renders the page on every frame and leaves
 * the key alone. The specimen draws it under the made-up page.
 *
 * @returns The key.
 *
 * @example
 * ```tsx
 * <StateKey />
 * ```
 */
export const StateKey = memo(function StateKey(): ReactElement {
  return (
    <StateKeyList
      intro="Every state of the header, held still and named. Scroll the page above to see each one as it happens."
      states={NAMED_STATES}
    />
  )
})
