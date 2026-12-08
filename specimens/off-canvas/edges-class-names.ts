/**
 * The Tailwind classes of the Edges specimen of the off canvas entry. Only that specimen loads this file, so a build
 * that shows none of it holds no rule of these classes (`../shared/class-names.ts` says why).
 */

/** The three edges a panel can slide in from. */
export type PanelEdge = 'left' | 'right' | 'bottom'

/** What every panel shares: fixed to the window, a dark surface, a slide where motion is welcome. */
export const PANEL_BASE_CLASS =
  'fixed flex flex-col gap-4 overflow-y-auto border-white/15 bg-neutral-900 p-5 text-neutral-100 shadow-[0_0_48px_rgb(0_0_0/0.6)] outline-none motion-safe:transition-transform motion-safe:duration-300 motion-safe:ease-out'

/** Where each edge puts the panel, and which way it slides from. Written whole, so that Tailwind finds each class. */
export const PANEL_EDGE_CLASS: Readonly<Record<PanelEdge, string>> = {
  left: 'inset-y-0 left-0 w-[min(20rem,88vw)] border-r data-ending-style:-translate-x-full data-starting-style:-translate-x-full',
  right:
    'inset-y-0 right-0 w-[min(20rem,88vw)] border-l data-ending-style:translate-x-full data-starting-style:translate-x-full',
  bottom:
    'inset-x-0 bottom-0 h-[min(60vh,22rem)] rounded-t-2xl border-t data-ending-style:translate-y-full data-starting-style:translate-y-full',
}

/** The scrim: it dims the page and fades where motion is welcome. */
export const SCRIM_CLASS =
  'fixed inset-0 bg-black/60 motion-safe:transition-opacity motion-safe:duration-300 data-ending-style:opacity-0 data-starting-style:opacity-0'

/** A button of the specimen: 44 px tall, with the keyboard's ring. */
export const BUTTON_CLASS =
  'inline-flex h-11 min-w-11 items-center justify-center rounded-md border border-white/25 bg-white/5 px-4 text-sm font-medium text-neutral-50 hover:border-white/50 hover:bg-white/10 active:brightness-[0.82] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-colors motion-safe:duration-150'

/** The main button of a form: filled, 44 px tall. */
export const SAVE_BUTTON_CLASS =
  'inline-flex h-11 min-w-11 items-center justify-center self-start rounded-md bg-amber-400 px-4 text-sm font-semibold text-neutral-950 hover:bg-amber-300 active:bg-amber-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-colors motion-safe:duration-150'

/** A field of the form: 44 px tall at least. */
export const FIELD_CLASS =
  'min-h-11 w-full rounded-md border border-white/30 bg-neutral-950 px-3 py-2 text-base text-neutral-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white'

/** The label of a field. */
export const LABEL_CLASS = 'mb-1 block text-sm font-medium text-neutral-200'

/** The persistent form, standing beside the page. */
export const SIDE_FORM_CLASS =
  'flex w-full shrink-0 flex-col gap-4 border-t border-white/10 bg-neutral-900 p-5 md:w-72 md:border-t-0 md:border-l'

/**
 * The frame of a picture in the state key: a small window with a ground, which its parts are drawn in. Its corner (9 px)
 * is the bottom panel's (8 px) plus its border.
 */
export const SAMPLE_FRAME_CLASS =
  'relative h-24 overflow-hidden rounded-[9px] border border-white/15 bg-neutral-800'

/** The dimmed layer of a sample. */
export const SAMPLE_SCRIM_CLASS = 'absolute inset-0 bg-black/55'

/**
 * What every panel of a sample shares: a light surface, so that it stands out of the dimmed ground (rgb 17) and of the
 * closed canvas (rgb 38) by far more than 3:1, and the side it comes from in words (dark on light, 4.5:1 and more).
 */
const SAMPLE_PANEL_BASE_CLASS =
  'absolute grid place-items-center border-neutral-950/60 bg-neutral-400 text-xs font-semibold text-neutral-950'

/** The panel of a sample, in the place each edge gives it; each says its side in a word, set in the panel. */
export const SAMPLE_PANEL_CLASS: Readonly<Record<PanelEdge, string>> = {
  left: `${SAMPLE_PANEL_BASE_CLASS} inset-y-0 left-0 w-15 border-r`,
  right: `${SAMPLE_PANEL_BASE_CLASS} inset-y-0 right-0 w-15 border-l`,
  bottom: `${SAMPLE_PANEL_BASE_CLASS} inset-x-0 bottom-0 h-12 rounded-t-lg border-t`,
}

/** The panel of the persistent form's sample: the same surface, standing in the page's own column. */
export const SAMPLE_COLUMN_CLASS = `${SAMPLE_PANEL_BASE_CLASS} inset-y-0 right-0 w-15 border-l`

/** The word that names the state in a picture whose ground holds no panel: set at the foot, in white on the ground. */
export const SAMPLE_WORD_CLASS =
  'absolute bottom-2 left-3 text-xs font-semibold text-neutral-100'
