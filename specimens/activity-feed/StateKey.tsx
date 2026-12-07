import { memo } from 'react'
import type { ReactElement } from 'react'

import { StateKeyList } from '../shared/StateKeyList.tsx'
import type { NamedState } from '../shared/StateKeyList.tsx'

import {
  DAY_HEADING_CLASS,
  DOT_CLASS,
  END_LINE_CLASS,
  EMPTY_PANEL_CLASS,
  FACTS_CLASS,
  PINNED_BUTTON_CLASS,
  SAMPLE_BANNER_CLASS,
  SAMPLE_BUTTON_BASE_CLASS,
  SAMPLE_DOT_SLOT_CLASS,
  SAMPLE_ERROR_PANEL_CLASS,
  SAMPLE_QUIET_LINE_CLASS,
  SAMPLE_ROW_CLASS,
  SAMPLE_WAITING_BUTTON_CLASS,
  UNREAD_WORD_CLASS,
} from './class-names.ts'
import { SkeletonRows } from './FeedNotices.tsx'

/** What {@link SampleRow} draws. */
interface SampleRowProps {
  /** The id the sample carries as `data-sample`, which the end-to-end spec finds it by. */
  readonly id: string
  /** The words of the row. */
  readonly words: string
  /** The time and the kind of the event, which the live row puts in a line of their own under its words. */
  readonly facts: string
  /** Whether the row is unread: it gets the lighter border, the dot and the word Unread. */
  readonly isUnread: boolean
}

/**
 * A mini row of the feed pinned in one state, for the state key: the words, the line of facts with the word Unread when it
 * applies, and the dot filled or hollow. It is a picture, so it holds no button.
 *
 * @param props - The sample's id, its words and whether it is unread.
 * @returns The sample row.
 */
function SampleRow({
  id,
  words,
  facts,
  isUnread,
}: SampleRowProps): ReactElement {
  const mark = isUnread ? '' : undefined
  return (
    <div className={SAMPLE_ROW_CLASS} data-sample={id} data-unread={mark}>
      <span className="min-w-0 flex-1 py-2">
        <span className="block break-words">{words}</span>
        {/* The facts stand in a line of their own, as the live row's do, so that "· Unread" never starts a line */}
        <span className={`${FACTS_CLASS} block whitespace-nowrap`}>
          {facts}
          {isUnread ? (
            <>
              {' '}
              · <span className={UNREAD_WORD_CLASS}>Unread</span>
            </>
          ) : null}
        </span>
      </span>
      <span className={SAMPLE_DOT_SLOT_CLASS} data-unread={mark}>
        <span aria-hidden="true" className={DOT_CLASS} />
      </span>
    </div>
  )
}

/**
 * A button pinned in one state the pointer or the keyboard gives it, for the state key.
 *
 * @param props - The sample's id and the pinned look: a key of {@link PINNED_BUTTON_CLASS}.
 * @returns The sample button.
 */
function SampleButton({
  id,
  pinned,
}: {
  readonly id: string
  readonly pinned: keyof typeof PINNED_BUTTON_CLASS
}): ReactElement {
  return (
    <span
      className={`${SAMPLE_BUTTON_BASE_CLASS} ${PINNED_BUTTON_CLASS[pinned]}`}
      data-sample={id}
    >
      Load earlier
    </span>
  )
}

/**
 * The states of the activity feed, named. The feed above shows each of them as it happens; here each is held still
 * beside its name.
 */
const NAMED_STATES: readonly NamedState[] = [
  {
    id: 'loading',
    name: 'Loading',
    description:
      'The feed is on its way: grey rows with the shape of real ones hold the page open, and they pulse unless less motion is asked for.',
    sample: (
      <div data-sample="loading">
        <SkeletonRows isPulsing={false} rows={2} />
      </div>
    ),
  },
  {
    id: 'loaded',
    name: 'Loaded',
    description:
      'Events stand newest first under a day heading, each as who did what to which thing, with the time and the kind of event.',
    sample: (
      <div data-sample="loaded">
        <p className={DAY_HEADING_CLASS}>Today</p>
        <SampleRow
          facts="08:31 · Task"
          id="loaded-row"
          isUnread={false}
          words="Tavi Lindqvist closed the task Fix footer links"
        />
      </div>
    ),
  },
  {
    id: 'unread',
    name: 'Unread',
    description:
      'A filled dot, the word Unread and a lighter border mark an event not yet seen. The dot is a button that marks it read.',
    sample: (
      <SampleRow
        facts="09:10 · File"
        id="unread"
        isUnread
        words="Kesh Rao uploaded brand-sheet-v3.pdf"
      />
    ),
  },
  {
    id: 'read',
    name: 'Read',
    description:
      'The dot is hollow and the word Unread is gone. The same button marks the event unread again, and keeps the keyboard where it is.',
    sample: (
      <SampleRow
        facts="14:20 · Invite"
        id="read"
        isUnread={false}
        words="Ben Okoro invited Priya Nasser"
      />
    ),
  },
  {
    id: 'filtered-empty',
    name: 'Filtered empty',
    description:
      'A chip matches nothing in what is loaded. The panel says what it looked in and points at Load earlier, instead of an empty box.',
    sample: (
      <p className={EMPTY_PANEL_CLASS} data-sample="filtered-empty">
        No mentions in the 6 events loaded so far.
      </p>
    ),
  },
  {
    id: 'loading-earlier',
    name: 'Loading earlier',
    description:
      'Load earlier was pressed. The button says it is loading and goes dashed, but keeps its place and the keyboard.',
    sample: (
      <span
        className={SAMPLE_WAITING_BUTTON_CLASS}
        data-sample="loading-earlier"
      >
        Loading earlier…
      </span>
    ),
  },
  {
    id: 'end-of-feed',
    name: 'End of feed',
    description:
      'The last page is in. The button is replaced by a line that says there is nothing older.',
    sample: (
      <p className={END_LINE_CLASS} data-sample="end-of-feed">
        You have reached the start of this workspace&apos;s history.
      </p>
    ),
  },
  {
    id: 'new-items',
    name: 'New items',
    description:
      'New events wait behind a banner that counts them. They join the top of the list only when it is pressed, so nothing moves under the reader.',
    sample: (
      <span className={SAMPLE_BANNER_CLASS} data-sample="new-items">
        2 new items
        <span className="font-normal text-sky-200">· Show</span>
      </span>
    ),
  },
  {
    id: 'up-to-date',
    name: 'Up to date',
    description:
      'Nothing waits. A dashed line holds the place of the banner, so that when new events arrive the list stays where it is.',
    sample: (
      <span className={SAMPLE_QUIET_LINE_CLASS} data-sample="up-to-date">
        Up to date
      </span>
    ),
  },
  {
    id: 'error',
    name: 'Error with retry',
    description:
      'A load failed. What is already on the page stays, the panel names what failed, and Try again asks once more.',
    sample: (
      <div className={SAMPLE_ERROR_PANEL_CLASS} data-sample="error">
        <span>Earlier events could not be loaded.</span>
        <span
          className={`${SAMPLE_BUTTON_BASE_CLASS} border-white/20 bg-white/5`}
        >
          Try again
        </span>
      </div>
    ),
  },
  {
    id: 'reduced-motion',
    name: 'Reduced motion',
    description:
      'With less motion asked for, the skeleton does not pulse, and nothing else in the feed moves.',
    sample: (
      <div data-sample="reduced-motion">
        <SkeletonRows isPulsing={false} rows={1} />
      </div>
    ),
  },
  {
    id: 'hover',
    name: 'Hover',
    description:
      'The pointer is over a button: its border and its surface get lighter. A touch screen has no hover.',
    sample: <SampleButton id="hover" pinned="hover" />,
  },
  {
    id: 'focus',
    name: 'Focus',
    description:
      'The keyboard is on a button, a chip or a dot: a white outline stands off its edge.',
    sample: <SampleButton id="focus" pinned="focus" />,
  },
  {
    id: 'press',
    name: 'Press',
    description:
      'A mouse button or a finger is down on a button: it turns darker and its border brighter.',
    sample: <SampleButton id="press" pinned="press" />,
  },
]

/**
 * The key of the activity feed's states: a list with a pinned sample of each state beside its name and a sentence. The
 * feed above it is the real thing; this is the page naming what each look is.
 *
 * It has no props and nothing in it changes, so it is memoised: a press re-renders the page on its own and leaves the key
 * alone. The specimen draws it under the feed.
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
      intro="Every state of the feed, held still and named. Use the controls above to see each one as it happens."
      states={NAMED_STATES}
    />
  )
})
