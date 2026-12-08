/**
 * The Tailwind classes the menu bar extra layouts share. Only those specimens load this file, so a build that shows none
 * of them holds no rule of these classes (`../shared/class-names.ts` says why).
 */

/**
 * What a control that has nothing to do shows under a pointer: no lighter ground, no darker one, and the arrow. A control
 * of the bar that has nothing to do stays on the Tab path as `aria-disabled` and never as `disabled`, which would drop the
 * focus to the page (`DESIGN.md`, "Specimens": "Focus never falls to the page body"), so it is these classes and no
 * `disabled` that keep it quiet. The feedback walk leaves an `aria-disabled` control out.
 */
const DISABLED_CLASS =
  'aria-disabled:cursor-default aria-disabled:hover:bg-transparent aria-disabled:active:bg-transparent'

/** The shared shape of a round 44 px control of the bar, without its border colour. */
const ROUND_BUTTON_BASE_CLASS =
  'relative inline-grid size-11 shrink-0 cursor-pointer place-items-center rounded-full border text-neutral-100 hover:bg-white/15 active:brightness-[0.82] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-colors motion-safe:duration-150'

/** A round 44 px control of the bar: a panel button or the stop. */
export const ROUND_BUTTON_CLASS = `${ROUND_BUTTON_BASE_CLASS} border-transparent`

/** The stopped-phase round control: same size and hover as {@link ROUND_BUTTON_CLASS}, with a red outline. */
export const STOPPED_DISC_CLASS = `${ROUND_BUTTON_BASE_CLASS} border-red-300`

/**
 * The stop control while there is nothing to stop: a round 44 px control in a quiet look, a faint line and a grey drawing,
 * with no lighter or darker ground under a pointer. It stays in the slot, 44 px as in every phase, so that nothing beside
 * it moves and the keyboard's place on it is never lost; it is `aria-disabled` and never `disabled`.
 */
export const IDLE_DISC_CLASS =
  'relative inline-grid size-11 shrink-0 cursor-default place-items-center rounded-full border border-white/20 text-neutral-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-colors motion-safe:duration-150'

/** The stop control drawn as a red disc. Its line is clear, so that the outlined clear-stop disc takes its place without a change of size. */
export const STOP_DISC_CLASS =
  'relative inline-grid size-11 shrink-0 cursor-pointer place-items-center rounded-full border border-transparent bg-red-600 text-white hover:bg-red-700 active:bg-red-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-colors motion-safe:duration-150'

/**
 * The box of the pill that is the state and the stop at once, 44 px high. Its width is the same in every phase: 136 px
 * on a phone, where the three panel buttons and the pill fill the 342 px window of the stage in one row, and 144 px
 * from 640 px up, and wider than the words of any phase ("Waiting for you"). The colours of a phase come with it.
 */
export const PILL_CLASS =
  'relative inline-flex min-h-11 min-w-34 shrink-0 items-center justify-center rounded-full border px-3 text-sm font-semibold whitespace-nowrap sm:min-w-36 sm:px-4 motion-safe:transition-colors motion-safe:duration-150'

/**
 * The transparent button laid over a pill or a ring that is the state and the stop at once. It carries the answer to a
 * mouse itself, since a reader's pointer is on the button and not on the box under it: a shade of white lighter under the
 * pointer and a shade of black darker while pressed, both easing over 150 ms where motion is welcome.
 */
export const OVERLAY_BUTTON_CLASS = `absolute -inset-px cursor-pointer rounded-full hover:bg-white/15 active:bg-black/25 group-data-[held]:bg-white/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${DISABLED_CLASS} motion-safe:transition-colors motion-safe:duration-150`

/**
 * A labelled button of an opened panel: an icon over its name, 56 px high and as wide as its column of three in the island's
 * panel (80 px, where the longest name, "Settings", is 56 px and the button keeps 8 px on each side). The three stand in one
 * row, never two and one (`DESIGN.md`, "A set of equal choices or equal cards stands in one row or in one column").
 */
export const LABELLED_BUTTON_CLASS =
  'inline-flex min-h-14 min-w-0 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-lg border border-white/25 bg-white/10 px-2 py-1 text-sm font-medium text-neutral-50 hover:bg-white/20 active:brightness-[0.82] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white aria-pressed:border-sky-300 aria-pressed:bg-sky-900 aria-pressed:hover:bg-sky-800 aria-pressed:active:bg-sky-700 motion-safe:transition-colors motion-safe:duration-150'

/** The row of the bar: the three panel buttons and the macro's own part. */
export const BAR_ROW_CLASS =
  'flex min-w-0 flex-wrap items-center justify-end gap-1.5'

/**
 * What a small popup of the bar (the island's panel, the fan of the panel buttons) has in common with a Base UI popup next
 * to it: it fades in from 95 % of its size and fades out to it over 150 ms. The popup is always in the page and is closed
 * by the `data-closed` mark, which makes it `invisible` (a `visibility` change waits for the transition, so the popup is
 * drawn until its fade has ended, and takes no press, no focus and no place in the accessibility tree once it has) and
 * takes it out of reach of a press at once. Under reduced motion there is no transition: it shows and goes at once.
 */
export const POPUP_MOTION_CLASS =
  'motion-safe:transition-[opacity,scale,visibility] motion-safe:duration-150 data-closed:pointer-events-none data-closed:invisible data-closed:scale-95 data-closed:opacity-0'

/**
 * The same fade for the name that stands under a control while the pointer rests on it or the keyboard is on it. The name
 * is `invisible`, without opacity and at 95 % of its size at rest, and its group's hover and focus show it, so the
 * leaving fade is the entering one run back. The name is in the page all the while and a press goes through it. It has
 * no `data-closed` mark ({@link POPUP_MOTION_CLASS} has one): the group decides when it is open, by the pointer, by the
 * keyboard, or by the `data-held` mark of a state key's sample, which holds the name open without either.
 */
export const TIP_MOTION_CLASS =
  'invisible scale-95 opacity-0 motion-safe:transition-[opacity,scale,visibility] motion-safe:duration-150 [.group:focus-within_&]:visible [.group:focus-within_&]:scale-100 [.group:focus-within_&]:opacity-100 group-hover:visible group-hover:scale-100 group-hover:opacity-100 group-data-[held]:visible group-data-[held]:scale-100 group-data-[held]:opacity-100'

/**
 * The container of a menu bar (`@container/bar`): the screen that holds the live bar and the box that holds the bar of a
 * sample of the key. A part of the bar that must choose between two places (the row's one line or two, the fan of the
 * panel buttons) asks the width of this container and never the window's (`DESIGN.md`, "A bar folds by the width of its own
 * frame, never the window's"), so that a small bar in the key and the live bar choose by their own width.
 */
export const BAR_CONTAINER_CLASS = '@container/bar'

/**
 * The frame of the menu bar's row: a bar-like strip with its own padding, wrapping where the container is narrower than
 * 38rem (608 px: the lead, the status line and the controls of the widest layout with the bar's padding and a status line of a
 * few words), where the lead and the status line keep the first row and the controls stand together on the row under it. It stands above the screen under it (`z-10`), so that the popups that hang from the bar are drawn over
 * the panels of the screen. The live bar and the bar of every sample of the key share it, so that the key cannot differ from
 * the live bar.
 */
export const BAR_FRAME_CLASS =
  'relative z-10 flex min-h-14 flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2 @min-[38rem]/bar:flex-nowrap @min-[38rem]/bar:py-1'

/** The box of the controls at the right end of the bar's row: a row of its own under the lead, and the row's end from 38rem of the container. */
export const BAR_CONTROLS_CLASS =
  'min-w-0 basis-full @min-[38rem]/bar:ml-auto @min-[38rem]/bar:basis-auto'

/**
 * A panel of the made-up screen: a dark card over the grey lines, which comes and goes by a fade of 150 ms where motion is
 * welcome and at once where it is not. A closed panel keeps its place in the grid (the screen's room is reserved, so that
 * nothing under the bar moves when one opens) and is `invisible`, which takes it out of a press, of Tab and of the
 * accessibility tree once its fade has ended.
 */
export const PANEL_CLASS =
  'rounded-lg bg-neutral-950 p-3 ring-1 ring-white/25 motion-safe:transition-[opacity,visibility] motion-safe:duration-150 data-closed:pointer-events-none data-closed:invisible data-closed:opacity-0'
