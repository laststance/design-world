/**
 * The Tailwind classes of the cursor spotlight specimen. Only that specimen loads this file, so a build that shows
 * none of it holds no rule of these classes (`../shared/class-names.ts` says why).
 *
 * The light is two radial gradients centred on the custom properties `--x` and `--y`, which the card's handlers write
 * in pixels from the card's top left corner (`spotlight-dom.ts`): one fills the card, and one lights the card's border
 * where the pointer is nearest. Both are shown only while the card carries `data-pointer`, which the handlers set for
 * a mouse or a pen and never for a finger, and only on a device that can hover (`@media (hover: hover)`). The look is
 * written once, behind `data-pointer`: the samples of the state key carry the same attribute and the same properties.
 */

/** The page of the specimen: a centred column of up to 72 rem that leaves a 16 px margin at 390 px. */
export const PAGE_CLASS =
  'mx-auto flex w-full max-w-6xl shrink-0 flex-col gap-6 px-4 py-6 text-neutral-100 md:px-6'

/**
 * The width of the live part of the page: the heading, the thing itself and its controls stay a readable column, while
 * the key of the states under them takes the whole page, which its three columns need.
 */
export const LIVE_CLASS = 'w-full max-w-3xl'

/** The row of cards: one column at 390 px, three from 768 px up. */
export const GRID_CLASS = 'grid gap-3 md:grid-cols-3'

/**
 * A card's frame: a 1 px border drawn as the card's own background, which shows through the gap between the frame and
 * the inner panel. At rest it is a flat faint line; under a pointer it becomes a gradient that is brightest at the
 * pointer, so the border lights up where the pointer is nearest. A visible keyboard focus draws an outline round it.
 */
export const FRAME_CLASS =
  'group relative rounded-xl bg-white/10 p-px [--x:50%] [--y:50%] [@media(hover:hover)]:data-pointer:[background:radial-gradient(9rem_circle_at_var(--x)_var(--y),rgb(255_255_255/0.85),rgb(255_255_255/0.1)_70%)] has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-white'

/** A card's panel: opaque, so that the frame shows only at its 1 px edge; it darkens a little while it is pressed. */
export const PANEL_CLASS =
  'relative flex h-full flex-col gap-2 overflow-hidden rounded-[11px] bg-neutral-900 p-4 group-has-[button:active]:bg-neutral-950 motion-safe:transition-colors motion-safe:duration-150'

/**
 * The light inside the card: a soft circle centred on the pointer, drawn over the panel's background and under its
 * words. It never takes a press. It fades in under a pointer and, for the keyboard, shows at the card's middle.
 */
export const LIGHT_CLASS =
  'pointer-events-none absolute inset-0 opacity-0 [background:radial-gradient(14rem_circle_at_var(--x)_var(--y),rgb(255_255_255/0.16),transparent_70%)] motion-safe:transition-opacity motion-safe:duration-200 [@media(hover:hover)]:group-data-pointer:opacity-100 group-has-[:focus-visible]:opacity-100'

/** A card's title: above the light, so that the light never dims it. */
export const TITLE_CLASS = 'relative text-base font-semibold text-neutral-50'

/** A card's sentence. */
export const BODY_CLASS = 'relative text-sm text-neutral-300'

/**
 * A card's button: the whole card is its press target, because its `::after` covers the card's panel (the button is not
 * positioned itself, so the panel is what the `::after` is placed against), so a finger anywhere on the card presses it.
 * Its focus ring is drawn round the card by the frame, not round the button. The button shows a hover and a press of
 * its own (a shade behind its words that eases over 150 ms), because the card's light and the darkening of its panel
 * are drawn by other elements, and a reader's mouse answers the control itself.
 */
export const ACTION_CLASS =
  'mt-auto -mx-2 inline-flex min-h-11 items-center self-start rounded-md px-2 text-sm font-medium text-neutral-50 underline underline-offset-4 outline-none hover:bg-white/10 active:brightness-[0.82] after:absolute after:inset-0 after:content-[""] motion-safe:transition-colors motion-safe:duration-150'

/** The sentence under the cards that says what the last press did. */
export const MESSAGE_CLASS = 'min-h-5 text-sm text-neutral-300'
