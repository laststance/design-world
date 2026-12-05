/** One picture of the library the specimens offer: its id, its name and the CSS `background-image` value that draws it. */
export interface LibraryImage {
  /** The picture's id, unique in the library. */
  readonly id: string
  /** The picture's name, as the library shows it. */
  readonly name: string
  /** The CSS `background-image` value: a `url()` of an inline drawing, or of a picture the reader added. */
  readonly css: string
}

/**
 * Turns the markup of a drawing into the CSS value that paints it, so that no picture file is needed: the drawings are
 * made for this site and carry their own size, which is what lets Fill crop them, Fit show them whole and Tile repeat them.
 *
 * @param markup - The drawing's SVG markup, with a `viewBox` and a width and height.
 * @returns A `url("data:image/svg+xml,…")` value.
 *
 * @example
 * ```ts
 * cssOfDrawing('<svg xmlns="http://www.w3.org/2000/svg" width="4" height="3" viewBox="0 0 4 3"></svg>')
 * ```
 */
function cssOfDrawing(markup: string): string {
  return `url("data:image/svg+xml,${encodeURIComponent(markup)}")`
}

/** The opening of every drawing: an 800 by 600 picture. */
const OPEN =
  '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600" viewBox="0 0 800 600">'

/** Warm dunes under a low sun. */
const DUNES = `${OPEN}<defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3b2a6b"/><stop offset="0.6" stop-color="#d9784a"/><stop offset="1" stop-color="#f4c27a"/></linearGradient></defs><rect width="800" height="600" fill="url(#s)"/><circle cx="560" cy="300" r="90" fill="#ffe3a3"/><path d="M0 430 C150 360 300 470 450 410 S700 360 800 420 V600 H0Z" fill="#a8452f"/><path d="M0 500 C200 440 350 540 520 490 S720 450 800 500 V600 H0Z" fill="#5b2236"/></svg>`

/** A harbour at night: a moon over dark water and a small boat. */
const HARBOUR = `${OPEN}<rect width="800" height="600" fill="#0f1b3d"/><circle cx="200" cy="140" r="60" fill="#dfe8ff"/><rect y="360" width="800" height="240" fill="#16305f"/><path d="M0 420 Q100 400 200 420 T400 420 T600 420 T800 420" fill="none" stroke="#4f78c9" stroke-width="6"/><path d="M0 480 Q100 460 200 480 T400 480 T600 480 T800 480" fill="none" stroke="#3a5da8" stroke-width="6"/><path d="M470 360 H640 L600 400 H510Z" fill="#e7e1d4"/><path d="M555 360 V250 L620 360Z" fill="#f0a36b"/></svg>`

/** Green hills under a pale sky. */
const MEADOW = `${OPEN}<rect width="800" height="600" fill="#cfe9f5"/><circle cx="120" cy="110" r="50" fill="#fff3b0"/><path d="M0 380 C160 280 320 400 480 340 S720 300 800 360 V600 H0Z" fill="#7fb872"/><path d="M0 470 C200 400 380 520 560 450 S740 430 800 460 V600 H0Z" fill="#3f8a56"/></svg>`

/** Dots on paper, drawn with a pattern so that the drawing stays small. */
const PAPER = `${OPEN}<defs><pattern id="d" width="30" height="30" patternUnits="userSpaceOnUse"><circle cx="15" cy="15" r="3" fill="#b9ae93"/></pattern></defs><rect width="800" height="600" fill="#ece6d6"/><rect width="800" height="600" fill="url(#d)"/></svg>`

/** The four pictures every variant's library starts with. */
export const SAMPLE_IMAGES: readonly LibraryImage[] = [
  { id: 'dunes', name: 'Dunes', css: cssOfDrawing(DUNES) },
  { id: 'harbour', name: 'Harbour', css: cssOfDrawing(HARBOUR) },
  { id: 'meadow', name: 'Meadow', css: cssOfDrawing(MEADOW) },
  { id: 'paper', name: 'Paper dots', css: cssOfDrawing(PAPER) },
]
