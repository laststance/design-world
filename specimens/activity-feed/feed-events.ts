/**
 * The made-up events of the activity feed specimen: a few pages of a pretend workspace's history, and the pairs of new
 * events that "arrive" while the feed is open. Every name, file and number is invented for this site. The model only
 * reads these tables; nothing here is fetched.
 */

/** What an event is about. A filter chip matches on it, and the row says it in words. */
export type EventKind = 'comment' | 'mention' | 'file' | 'task' | 'invite'

/** One thing that happened in the workspace, as a row of the feed shows it. */
export interface FeedEvent {
  /** The event's id, unique in the feed. */
  readonly id: string
  /** The heading of the day group the event stands under: Today, Yesterday or a weekday. */
  readonly dayLabel: string
  /** The time of day the event happened, written as 24-hour hours and minutes. */
  readonly time: string
  /** The person who did it. */
  readonly actor: string
  /** What the person did, as a verb phrase that ends before the target. */
  readonly action: string
  /** The thing it was done to: a document, a file, a task or a person. */
  readonly target: string
  /** What the event is about. */
  readonly kind: EventKind
  /** Whether the reader has not looked at the event yet: the row shows a dot until it is marked read. */
  readonly isUnread: boolean
}

/** The first page the feed holds when it loads: today and yesterday. It has no mention of the reader. */
export const FIRST_PAGE: readonly FeedEvent[] = [
  {
    id: 'e1',
    dayLabel: 'Today',
    time: '09:42',
    actor: 'Odalys Brandt',
    action: 'commented on',
    target: 'Launch checklist',
    kind: 'comment',
    isUnread: true,
  },
  {
    id: 'e2',
    dayLabel: 'Today',
    time: '09:10',
    actor: 'Kesh Rao',
    action: 'uploaded',
    target: 'brand-sheet-v3.pdf',
    kind: 'file',
    isUnread: true,
  },
  {
    id: 'e3',
    dayLabel: 'Today',
    time: '08:31',
    actor: 'Tavi Lindqvist',
    action: 'closed the task',
    target: 'Fix footer links',
    kind: 'task',
    isUnread: false,
  },
  {
    id: 'e4',
    dayLabel: 'Yesterday',
    time: '17:55',
    actor: 'Yusra Delacroix',
    action: 'replaced',
    target: 'homepage-hero.png',
    kind: 'file',
    isUnread: true,
  },
  {
    id: 'e5',
    dayLabel: 'Yesterday',
    time: '14:20',
    actor: 'Ben Okoro',
    action: 'invited',
    target: 'Priya Nasser',
    kind: 'invite',
    isUnread: false,
  },
  {
    id: 'e6',
    dayLabel: 'Yesterday',
    time: '11:05',
    actor: 'Odalys Brandt',
    action: 'renamed the task',
    target: 'Q1 plan',
    kind: 'task',
    isUnread: false,
  },
]

/** The pages of older events that "Load earlier" brings in, one after the other, until the feed reaches its start. */
export const EARLIER_PAGES: readonly (readonly FeedEvent[])[] = [
  [
    {
      id: 'e7',
      dayLabel: 'Thursday',
      time: '16:48',
      actor: 'Kesh Rao',
      action: 'mentioned you in',
      target: 'Pricing table copy',
      kind: 'mention',
      isUnread: true,
    },
    {
      id: 'e8',
      dayLabel: 'Thursday',
      time: '13:12',
      actor: 'Ben Okoro',
      action: 'uploaded',
      target: 'interview-notes.txt',
      kind: 'file',
      isUnread: false,
    },
    {
      id: 'e9',
      dayLabel: 'Thursday',
      time: '09:03',
      actor: 'Tavi Lindqvist',
      action: 'commented on',
      target: 'Footer wireframe',
      kind: 'comment',
      isUnread: false,
    },
  ],
  [
    {
      id: 'e10',
      dayLabel: 'Wednesday',
      time: '15:30',
      actor: 'Priya Nasser',
      action: 'mentioned you in',
      target: 'Release notes',
      kind: 'mention',
      isUnread: false,
    },
    {
      id: 'e11',
      dayLabel: 'Wednesday',
      time: '10:17',
      actor: 'Yusra Delacroix',
      action: 'created the task',
      target: 'Launch checklist',
      kind: 'task',
      isUnread: false,
    },
  ],
]

/** The pairs of new events that arrive one pair at a time: the first pair holds a mention and a file. */
export const INCOMING_PAIRS: readonly (readonly [
  Omit<FeedEvent, 'id'>,
  Omit<FeedEvent, 'id'>,
])[] = [
  [
    {
      dayLabel: 'Today',
      time: '10:03',
      actor: 'Odalys Brandt',
      action: 'mentioned you in',
      target: 'Launch checklist',
      kind: 'mention',
      isUnread: true,
    },
    {
      dayLabel: 'Today',
      time: '09:58',
      actor: 'Ben Okoro',
      action: 'uploaded',
      target: 'shipping-rates.csv',
      kind: 'file',
      isUnread: true,
    },
  ],
  [
    {
      dayLabel: 'Today',
      time: '10:21',
      actor: 'Priya Nasser',
      action: 'commented on',
      target: 'Pricing table copy',
      kind: 'comment',
      isUnread: true,
    },
    {
      dayLabel: 'Today',
      time: '10:14',
      actor: 'Tavi Lindqvist',
      action: 'uploaded',
      target: 'footer-v2-export.png',
      kind: 'file',
      isUnread: true,
    },
  ],
]
