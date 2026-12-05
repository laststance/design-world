import type { ReactElement } from 'react'

/** The colours of the board's balls, row by row, written so that the picture holds no pattern a game would have. */
const BOARD: readonly (readonly string[])[] = [
  [
    'bg-amber-300',
    'bg-rose-400',
    'bg-sky-400',
    'bg-rose-400',
    'bg-lime-300',
    'bg-sky-400',
  ],
  [
    'bg-sky-400',
    'bg-amber-300',
    'bg-lime-300',
    'bg-amber-300',
    'bg-rose-400',
    'bg-lime-300',
  ],
  [
    'bg-lime-300',
    'bg-sky-400',
    'bg-rose-400',
    'bg-sky-400',
    'bg-amber-300',
    'bg-rose-400',
  ],
  [
    'bg-rose-400',
    'bg-lime-300',
    'bg-amber-300',
    'bg-lime-300',
    'bg-sky-400',
    'bg-amber-300',
  ],
  [
    'bg-amber-300',
    'bg-sky-400',
    'bg-sky-400',
    'bg-rose-400',
    'bg-lime-300',
    'bg-sky-400',
  ],
]

/**
 * The game's stage at the left of the hub: a drawn board of coloured balls and a score. It is a picture, hidden from
 * assistive technology and out of the keyboard's way, and it is what the drawer slides over.
 *
 * The edge-handle specimen renders it from 768px up; below that the hub is the whole window.
 *
 * @returns The stage's picture.
 *
 * @example
 * ```tsx
 * <Stage />
 * ```
 */
export function Stage(): ReactElement {
  return (
    <div
      aria-hidden="true"
      className="hidden min-w-0 flex-1 flex-col items-center justify-center gap-6 bg-gradient-to-b from-indigo-950 to-neutral-950 p-8 md:flex"
    >
      <div className="grid gap-2 rounded-3xl bg-black/30 p-4">
        {BOARD.map((row, rowIndex) => (
          <div className="flex gap-2" key={String(rowIndex)}>
            {row.map((colour, columnIndex) => (
              <span
                className={`size-9 shrink-0 rounded-full ${colour} shadow-inner shadow-black/30`}
                key={String(columnIndex)}
              />
            ))}
          </div>
        ))}
      </div>
      <span className="rounded-full bg-black/40 px-8 py-1.5 text-2xl font-semibold text-neutral-100 tabular-nums">
        0
      </span>
    </div>
  )
}
