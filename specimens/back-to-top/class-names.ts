/**
 * The Tailwind classes of the back to top specimen. Only that specimen loads this file, so a build that shows none of
 * it holds no rule of these classes (`../shared/class-names.ts` says why).
 *
 * A look that follows the pointer or the keyboard (`hover:`, `active:`, `focus-visible:`) is written twice on purpose:
 * once behind its own selector on the real button, and once pinned as plain classes on the sample of the state key. A
 * Tailwind class has to appear whole in a source file, so the two cannot be built from one string.
 *
 * The button's entrance is one keyframe, `back-to-top-in`, which the specimen writes into the page (in BackToTopButton.tsx);
 * a class names it only behind `motion-safe:`.
 */

/** The page of the specimen: a centred column of up to 72 rem that leaves a 16 px margin at 390 px. */
export const PAGE_CLASS =
  'mx-auto flex w-full max-w-6xl shrink-0 flex-col gap-6 px-4 py-6 text-neutral-100 md:px-6'

/**
 * The width of the live part of the page: the heading, the thing itself and its controls stay a readable column, while
 * the key of the states under them takes the whole page, which its three columns need.
 */
export const LIVE_CLASS = 'w-full max-w-3xl'

/** The frame that holds the box and the button: the button is placed against it, so that it stays put while the box scrolls. */
export const FRAME_CLASS = 'relative'

/**
 * The scroll box, a region the keyboard reaches. A white outline stands off it while the keyboard is on it. A CSS scroll
 * shadow (`local` covers over `scroll` shadows) shows while more text waits past either edge, and its text ends well
 * above its bottom edge (`pb-24`), so that the last lines can be scrolled clear of the button.
 */
export const SCROLLER_CLASS =
  'h-[min(28rem,70dvh)] overflow-y-auto rounded-xl border border-white/10 bg-neutral-900 bg-no-repeat px-4 pt-4 pb-24 [background-attachment:local,local,scroll,scroll] [background-image:linear-gradient(var(--color-neutral-900)_40%,transparent),linear-gradient(transparent,var(--color-neutral-900)_60%),linear-gradient(rgb(255_255_255/0.22),transparent),linear-gradient(to_top,rgb(255_255_255/0.22),transparent)] [background-position:0_0,0_100%,0_0,0_100%] [background-size:100%_28px,100%_28px,100%_14px,100%_14px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white md:px-6'

/** The article's title: the place focus goes to when the button is pressed, so it takes focus without being a Tab stop. */
export const TITLE_CLASS =
  'rounded text-lg font-semibold text-neutral-50 outline-offset-4 focus-visible:outline-2 focus-visible:outline-white'

/** A paragraph of the article. */
export const PARAGRAPH_CLASS = 'mt-4 text-sm leading-6 text-neutral-200'

/** The shape every look of the button shares: a 48 px round button, which is 4 px more than a finger needs. */
export const BUTTON_BASE_CLASS =
  'inline-flex size-12 items-center justify-center rounded-full border text-neutral-950'

/**
 * The real button, placed in the corner of the frame, 16 px from its edges. Hover and press answer the pointer, and a
 * white outline stands off it while the keyboard is on it.
 */
export const BUTTON_CLASS =
  'absolute right-4 bottom-4 border-white/70 bg-neutral-100 shadow-[0_8px_24px_rgb(0_0_0/0.5)] hover:bg-white active:bg-neutral-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:animate-[back-to-top-in_150ms_ease-out]'

/** The pinned look of the button in each state the pointer and the keyboard make, for the samples of the state key. */
export const PINNED_BUTTON_CLASS = {
  shown: 'border-white/70 bg-neutral-100',
  hover: 'border-white/70 bg-white',
  focus:
    'border-white/70 bg-neutral-100 outline-2 outline-offset-2 outline-white',
  press: 'border-white/70 bg-neutral-300',
} as const

/** The place where the button is not, while the box is near its top: a dashed circle that says there is nothing there. */
export const NOTHING_THERE_CLASS =
  'inline-flex size-12 items-center justify-center rounded-full border border-dashed border-white/30 text-xs text-neutral-400'
