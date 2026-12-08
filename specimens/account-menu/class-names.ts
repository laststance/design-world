/**
 * The Tailwind classes of the account menu specimen. Only that specimen loads this file, so a build that shows none of
 * it holds no rule of these classes (`../shared/class-names.ts` says why).
 *
 * A look that a Base UI part marks with a `data-` attribute (`data-popup-open`) is written once: the pinned sample of
 * the state key carries the same attribute. A look that only the pointer or the keyboard makes (`hover:`, `active:`,
 * `focus-visible:`) is written twice on purpose, once behind its own selector on the real avatar and once pinned as
 * plain classes on the sample, because a Tailwind class has to appear whole in a source file.
 */

/** The shape of the avatar button: a circle, 40 px across with a mouse, 44 px on a device with a touch screen. */
export const AVATAR_SHAPE_CLASS =
  'relative inline-flex size-10 any-pointer-coarse:size-11 shrink-0 select-none items-center justify-center rounded-full border text-xs font-semibold'

/**
 * The avatar button's looks: a grey disc with the initials, a brighter edge under the pointer, a white outline for the
 * keyboard, and a white ring with a gap while its menu is open (`data-popup-open`), so that the avatar shows which
 * menu hangs from it.
 */
export const AVATAR_CLASS = `${AVATAR_SHAPE_CLASS} border-white/20 bg-neutral-700 text-neutral-50 hover:border-white/60 hover:bg-neutral-600 active:bg-neutral-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white data-popup-open:ring-2 data-popup-open:ring-white data-popup-open:ring-offset-2 data-popup-open:ring-offset-neutral-950 data-popup-open:active:ring-0 data-popup-open:active:ring-offset-0 data-popup-open:active:border-white/15 data-popup-open:active:bg-neutral-950 data-popup-open:active:brightness-[0.82] motion-safe:transition-colors motion-safe:duration-150`

/**
 * The pinned look of the avatar in each state the pointer and the keyboard make, for the samples of the state key.
 * Each holds the whole look beside {@link AVATAR_SHAPE_CLASS}, so that no two classes of one property meet.
 */
export const PINNED_AVATAR_CLASS = {
  rest: 'border-white/20 bg-neutral-700 text-neutral-50',
  hover: 'border-white/60 bg-neutral-600 text-neutral-50',
  focus:
    'border-white/20 bg-neutral-700 text-neutral-50 outline-2 outline-offset-2 outline-white',
} as const

/** The Sign in button that stands where the avatar was after Sign out: a pill-less quiet button, 44 px on touch. */
export const SIGN_IN_CLASS =
  'inline-flex h-10 any-pointer-coarse:h-11 items-center justify-center rounded-md border border-white/15 bg-white/5 px-3 text-sm font-medium text-neutral-100 hover:bg-white/10 active:brightness-[0.82] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-colors motion-safe:duration-150'

/** The top bar of the sample app: the name of the app on the left, the avatar at the right end. */
export const TOP_BAR_CLASS =
  'flex items-center justify-between gap-3 rounded-lg border border-white/10 bg-neutral-900 px-3 py-2'

/** The block at the top of the menu that says who is signed in: text, never a target, so no hover and no outline. */
export const HEADER_CLASS = 'flex flex-col gap-0.5 px-3 py-2'

/** The person's name in the header. */
export const HEADER_NAME_CLASS = 'text-sm font-semibold text-neutral-50'

/** The person's address in the header. */
export const HEADER_EMAIL_CLASS = 'text-xs break-all text-neutral-300'

/** The body of the sample app under the top bar: a dashed panel that stands for the page. */
export const PAGE_BODY_CLASS =
  'grid min-h-24 place-items-center rounded-lg border border-dashed border-white/20 px-3 text-center text-sm text-neutral-300'
