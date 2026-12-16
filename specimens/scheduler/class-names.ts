/**
 * The Tailwind classes of the scheduler specimen. Only that specimen loads this file, so a build that shows none of it
 * holds no rule of these classes (`../shared/class-names.ts` says why).
 */

/** What gives the content of a pressed control a small give under motion: its children shrink to 0.96 while it is held, and the control itself keeps its size. Under reduced motion only the shade shows. */
const PRESS_GIVE_CLASS =
  'motion-safe:*:transition-transform motion-safe:*:duration-150 motion-safe:active:*:scale-[0.96]'

/** The scene: the made-up landscape fills it and the glass panels stand on it. */
export const SCHEDULER_SCENE_CLASS =
  'relative isolate min-h-full shrink-0 overflow-clip'

/** The sky of the landscape: a gradient from a pale violet to peach, drawn, behind every panel. */
export const SCHEDULER_SKY_CLASS =
  'pointer-events-none absolute inset-0 -z-20 bg-linear-to-b from-indigo-300 via-rose-200 to-amber-200'

/** A ridge of mountains: a dark shape cut from a box by a polygon, drawn, behind every panel. */
export const SCHEDULER_RIDGE_CLASS =
  'pointer-events-none absolute inset-x-0 bottom-0 -z-10 h-2/3 bg-linear-to-b from-slate-500 to-slate-800 [clip-path:polygon(0_100%,0_55%,14%_30%,28%_52%,46%_16%,62%_48%,78%_26%,100%_58%,100%_100%)]'

/** A nearer, darker ridge. */
export const SCHEDULER_NEAR_RIDGE_CLASS =
  'pointer-events-none absolute inset-x-0 bottom-0 -z-10 h-1/2 bg-linear-to-b from-slate-700 to-slate-900 [clip-path:polygon(0_100%,0_70%,18%_48%,36%_66%,58%_40%,80%_64%,100%_50%,100%_100%)]'

/**
 * The glass of a panel: a dark, see-through plate with a blur behind it and a pale edge. Where the browser cannot blur
 * (no `backdrop-filter`) and where the reader asks for less transparency the plate is solid, so that the text keeps its
 * contrast over any part of the landscape.
 */
const SCHEDULER_GLASS_CLASS =
  'border border-white/25 bg-slate-900 text-white supports-[backdrop-filter]:bg-slate-900/60 supports-[backdrop-filter]:backdrop-blur-md [@media(prefers-reduced-transparency:reduce)]:bg-slate-900 [@media(prefers-reduced-transparency:reduce)]:backdrop-blur-none'

/** The layout: the rail and the board side by side from 1024 px, one above the other before. */
export const SCHEDULER_LAYOUT_CLASS =
  'flex flex-col gap-4 p-4 lg:flex-row lg:items-start'

/**
 * The rail: the calendars and what the last press did. From 1024 px it is 15 rem wide (it was 14), the room that "Show the
 * suggestion again" needs on one line (`pr251-wd-102`: the button broke into two lines at 1024 and 1280 px, in a rail whose
 * 200 px held 204 px of label and edge).
 */
export const SCHEDULER_RAIL_CLASS = `${SCHEDULER_GLASS_CLASS} flex w-full flex-col gap-3 rounded-xl p-3 max-lg:order-2 lg:w-60 lg:shrink-0`

/** The board: the toolbar and the grid. */
export const SCHEDULER_BOARD_CLASS = `${SCHEDULER_GLASS_CLASS} min-w-0 flex-1 rounded-xl max-lg:order-1`

/** The toolbar: Today, the arrows, the title and the view switch. */
export const SCHEDULER_TOOLBAR_CLASS =
  'flex flex-wrap items-center gap-2 border-b border-white/20 p-3'

/** A button of the toolbar: 44 px tall, with a ring for the keyboard and a darker shade while it is pressed. */
export const SCHEDULER_BUTTON_CLASS = `inline-flex h-11 min-w-11 cursor-pointer items-center justify-center rounded-lg border border-white/30 bg-white/10 px-3 text-sm font-medium text-white hover:bg-white/20 active:brightness-[0.82] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:cursor-not-allowed disabled:border-dashed disabled:text-white/70 disabled:hover:bg-white/10 disabled:active:brightness-100 motion-safe:transition-[background-color,filter] motion-safe:duration-150 ${PRESS_GIVE_CLASS}`

/**
 * The grid: an hours column, then a column for each day shown. `--hour` is the height of an hour: 84 px, so that the block
 * of a half hour (84 / 2 - 2 px of margin) is a 40 px target for a mouse, and 96 px where the pointer is a finger, whose
 * half hour is 46 px (the finger asks for 44).
 */
export const SCHEDULER_GRID_CLASS =
  'flex [--hour:84px] any-pointer-coarse:[--hour:96px]'

/** The hours column: labels at the top of each hour, drawn, and read by nobody. */
export const SCHEDULER_HOURS_CLASS =
  'relative w-12 shrink-0 text-xs text-white/90 select-none'

/** The header of a day: its short name, its date and, for today, the word. */
export const SCHEDULER_DAY_HEADER_CLASS =
  'm-0 flex h-14 flex-col items-center justify-center gap-0.5 text-xs font-medium text-white/90'

/** The date of a day. */
export const SCHEDULER_DATE_CLASS =
  'inline-flex size-7 items-center justify-center rounded-full text-sm font-semibold'

/** The date of today: a filled circle, and the word under it, so that today shows by more than colour. */
export const SCHEDULER_TODAY_DATE_CLASS = `${SCHEDULER_DATE_CLASS} bg-white text-slate-900`

/**
 * Room that a control keeps under it when the browser scrolls it into view: 14rem, which clears the suggestion card (162
 * px high, 183 px in a phone's stage of 310 px, where its words take more lines, and 16 px from the window's foot). The
 * card is fixed over the board, so a control that the Tab key reached under it stood in plain sight and covered
 * (`tests/site/specimen-keyboard.spec.ts`); with the margin the browser brings the control above the card. The controls
 * that can come to its place carry it: the events and the calendars' check boxes.
 */
const SCROLL_ABOVE_THE_CARD_CLASS = 'scroll-mb-56'

/**
 * The room the States key keeps under its last state while the suggestion card stands: 14rem, as much as the controls
 * keep above the card ({@link SCROLL_ABOVE_THE_CARD_CLASS}), which clears the card's 183 px at its tallest and the 16 px
 * under it. The key stands last in the scroller, and at its end the card lay over the key's last state at every width
 * (#1087); 12rem left the last words of the key 4 to 6 px under the card in a phone's stage (the design review of #1087).
 */
export const SCHEDULER_KEY_ROOM_CLASS = 'pb-56'

/** The block of an event: it fills its slot, with the title and, for an hour or more, the time. */
export const SCHEDULER_EVENT_CLASS = `block size-full ${SCROLL_ABOVE_THE_CARD_CLASS} cursor-pointer overflow-hidden rounded-md px-1.5 py-0.5 text-left hover:brightness-110 active:brightness-[0.82] aria-pressed:ring-2 aria-pressed:ring-white focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-[filter] motion-safe:duration-150 ${PRESS_GIVE_CLASS}`

/** The line of a rail's calendar: a check box, a dot, the name and the count, 44 px tall. */
export const SCHEDULER_CALENDAR_ROW_CLASS = `flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-2 hover:bg-white/10 active:brightness-[0.82] has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-white motion-safe:transition-[background-color,filter] motion-safe:duration-150 ${PRESS_GIVE_CLASS}`

/** The check box of a calendar's line. */
export const SCHEDULER_CHECK_CLASS = `size-5 ${SCROLL_ABOVE_THE_CARD_CLASS} cursor-pointer accent-white`

/** The dot of a calendar: filled while the calendar is shown, an empty ring while it is hidden. */
export const SCHEDULER_DOT_CLASS = 'size-3 shrink-0 rounded-full border-2'

/** The suggestion card: glass at the lower right, full width on a phone. */
export const SCHEDULER_CARD_CLASS = `${SCHEDULER_GLASS_CLASS} fixed right-4 bottom-4 z-20 flex w-[min(22rem,calc(100vw-2rem))] flex-col gap-3 rounded-2xl p-4 max-sm:inset-x-4 max-sm:w-auto motion-safe:transition-[opacity,translate] motion-safe:duration-300 motion-safe:ease-out starting:opacity-0 starting:translate-y-2`

/** The close button of the card: a round 44 px target. */
export const SCHEDULER_CLOSE_CLASS = `inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-white hover:bg-white/15 active:brightness-[0.82] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-[background-color,filter] motion-safe:duration-150 ${PRESS_GIVE_CLASS}`

/** The two answers of the card: Yes and No fill half of its width each. */
export const SCHEDULER_ANSWER_CLASS = `${SCHEDULER_BUTTON_CLASS} flex-1`

/** The pinned look of an event while the pointer is over it, for the key. */
export const SCHEDULER_PINNED_HOVER_CLASS = 'brightness-110'

/** The pinned look of an event while the keyboard is on it, for the key. */
export const SCHEDULER_PINNED_FOCUS_CLASS =
  'outline-2 outline-offset-2 outline-white'

/** The pinned look of an event while it is pressed, for the key. */
export const SCHEDULER_PINNED_PRESS_CLASS = 'brightness-[0.82]'

/** The pinned look of an event that is open, for the key. */
export const SCHEDULER_PINNED_OPEN_CLASS = 'ring-2 ring-white'

/** The pinned look of an arrow that has nowhere to go, for the key: dashed and dim, as the real one is while disabled. */
export const SCHEDULER_PINNED_DISABLED_CLASS =
  'inline-flex h-11 min-w-11 items-center justify-center rounded-lg border border-dashed border-white/30 bg-white/10 px-3 text-sm text-neutral-300'
