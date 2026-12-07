/**
 * The Tailwind classes of the node graph specimen. Only that specimen loads this file, so a build that shows none of
 * it holds no rule of these classes (`../shared/class-names.ts` says why).
 *
 * A port's look is chosen by its status, so the real port and the sample of the state key draw the same dot from the
 * same class. A node's states that a pointer or the keyboard brings (hover, press, focus) are written twice on
 * purpose: once behind the state's own selector on the real node, and once pinned as plain classes on the sample of
 * the state key, because a Tailwind class has to appear whole in a source file. The end-to-end spec compares the paint
 * of each sample with that of the real thing in the same state.
 */

import type { LineStatus, NodeStatus, PortStatus } from './graph-model.ts'

/** The scroller that holds the canvas: it scrolls sideways where the canvas does not fit (a phone). */
export const CANVAS_SCROLLER_CLASS = 'overflow-x-auto p-1'

/**
 * The canvas: 640 by 400 px of dotted ground that every node, line and port stands on, in the canvas's own pixels. It
 * has no border, which would shift the origin the pointer is measured from; its edge is a ring.
 */
export const CANVAS_CLASS =
  'relative mx-auto h-100 w-160 shrink-0 rounded-2xl bg-neutral-900/50 bg-[radial-gradient(circle,rgb(255_255_255/0.12)_1px,transparent_1px)] bg-size-[24px_24px] ring-1 ring-white/10'

/** The words on an empty canvas: a dashed box in the middle, which takes no press. */
export const EMPTY_CANVAS_CLASS =
  'pointer-events-none absolute inset-x-8 top-1/2 grid -translate-y-1/2 place-items-center rounded-lg border border-dashed border-white/25 px-3 py-6 text-center text-sm text-neutral-300'

/** The layer of lines, under every node. */
export const LINE_LAYER_CLASS =
  'pointer-events-none absolute inset-0 z-0 size-full overflow-visible'

/** The paint of a line's curve for each of its statuses: a word never carries it, the handle and the stroke width do. */
export const LINE_STROKE_CLASS: Readonly<Record<LineStatus, string>> = {
  rest: 'fill-none stroke-neutral-400 stroke-2',
  selected: 'fill-none stroke-white stroke-4',
  joined: 'fill-none stroke-emerald-300 stroke-4',
}

/** The line that follows the pointer while a line is drawn: dashed, so that it reads as not yet joined. */
export const RUBBER_LINE_CLASS =
  'fill-none stroke-white stroke-2 [stroke-dasharray:6_6]'

/** A line's handle: a 44 px square that stands under the nodes, on the middle of the line. */
export const LINE_HANDLE_CLASS =
  'group/handle absolute z-5 grid size-11 cursor-pointer place-items-center rounded-full focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white'

/** The diamond a line's handle draws, for each status of the line. */
export const LINE_DIAMOND_CLASS: Readonly<Record<LineStatus, string>> = {
  rest: 'size-3.5 rotate-45 rounded-xs border-2 border-neutral-400 bg-neutral-950 group-hover/handle:border-white group-hover/handle:bg-neutral-700 group-active/handle:bg-neutral-950 motion-safe:transition-colors motion-safe:duration-150',
  selected:
    'size-3.5 rotate-45 rounded-xs border-2 border-white bg-white group-hover/handle:bg-neutral-300 group-active/handle:bg-neutral-500 motion-safe:transition-colors motion-safe:duration-150',
  joined:
    'size-3.5 rotate-45 rounded-xs border-2 border-emerald-300 bg-emerald-300 group-hover/handle:bg-emerald-200 group-active/handle:bg-emerald-500 motion-safe:transition-colors motion-safe:duration-150',
}

/**
 * A node: 136 px wide, with no border (its edge is a ring, so that the ports stand exactly on its edge). It has a
 * status of its own: selected, or dragging, which also raises its shadow.
 */
export const NODE_CLASS =
  'absolute z-10 w-34 rounded-xl bg-neutral-900 shadow-lg shadow-black/40 ring-1 ring-white/15 data-[status=selected]:ring-2 data-[status=selected]:ring-white data-[status=moving]:opacity-80 data-[status=moving]:shadow-2xl data-[status=moving]:ring-2 data-[status=moving]:ring-white motion-safe:transition-shadow motion-safe:duration-150'

/**
 * A node's title row, the part a pointer drags by and the keyboard moves: it takes the whole row, is 44 px tall, and
 * stops a finger from scrolling the page, so that a finger that starts on it drags the node.
 */
export const NODE_HEADER_CLASS =
  'flex h-11 w-full cursor-grab touch-none select-none items-center gap-2 rounded-xl px-3 text-left text-neutral-100 hover:bg-neutral-800 active:cursor-grabbing active:bg-neutral-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:transition-colors motion-safe:duration-150'

/** The title row while the name is edited: a field as tall as the row. */
export const NAME_FIELD_CLASS =
  'h-11 w-full rounded-xl bg-neutral-950 px-3 text-sm text-neutral-50 outline-2 -outline-offset-2 outline-white'

/** What a node's title row shows: its name above, and a word below. */
export const NODE_TITLE_CLASS = 'flex min-w-0 flex-1 flex-col'

/** The name in a node's title row. */
export const NODE_NAME_CLASS = 'truncate text-sm font-medium text-neutral-50'

/** The word under a node's name: its kind, or what is happening to it. */
export const NODE_WORD_CLASS = 'truncate text-xs text-neutral-300'

/** The six dots of a node's grip, drawn small. */
export const GRIP_CLASS = 'grid shrink-0 grid-cols-2 gap-0.5 text-neutral-400'

/** A row of a node that holds a port: as tall as the port's hit area, so that two rows never overlap. */
export const PORT_ROW_CLASS = 'relative flex h-11 items-center px-7 text-xs'

/** An input's row: its words stand to the right of the port on the left edge. */
export const INPUT_ROW_CLASS = 'justify-start'

/** An output's row: its words stand to the left of the port on the right edge. */
export const OUTPUT_ROW_CLASS = 'justify-end text-right'

/** The name of a port in its row. */
export const PORT_NAME_CLASS = 'font-medium text-neutral-100'

/** The word under a port's name, which says its status; no status leaves the word to its colour alone. */
export const PORT_WORD_CLASS: Readonly<Record<PortStatus, string>> = {
  free: 'text-neutral-300',
  joined: 'text-neutral-300',
  start: 'font-medium text-white',
  'can-join': 'text-emerald-300',
  'cannot-join': 'text-neutral-300',
  target: 'font-medium text-emerald-300',
  refused: 'font-medium text-rose-300',
}

/**
 * A port's button: a 44 px square centred on the node's edge, over the node, so that the whole of it takes the press.
 * A finger that starts on it draws a line instead of scrolling the page.
 */
export const PORT_BUTTON_CLASS =
  'group/port absolute top-0 z-10 grid size-11 cursor-crosshair touch-none place-items-center rounded-full focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white'

/** Where an input's button stands: half of it outside the left edge. */
export const INPUT_BUTTON_CLASS = '-left-5.5'

/** Where an output's button stands: half of it outside the right edge. */
export const OUTPUT_BUTTON_CLASS = '-right-5.5'

/**
 * The dot a port draws, for each of its statuses. A free port has the hover and press looks, since a pointer is what
 * a free port waits for; a status that says something else (a start, a target, a refusal) keeps its own look.
 */
export const PORT_DOT_CLASS: Readonly<Record<PortStatus, string>> = {
  free: 'size-4 rounded-full border-2 border-neutral-400 bg-neutral-900 group-hover/port:border-white group-hover/port:bg-neutral-700 group-active/port:bg-neutral-950 motion-safe:transition-colors motion-safe:duration-150',
  joined:
    'size-4 rounded-full border-2 border-white bg-white group-hover/port:bg-neutral-300 group-active/port:bg-neutral-500 motion-safe:transition-colors motion-safe:duration-150',
  start:
    'size-4 rounded-full border-2 border-white bg-white ring-4 ring-white/40',
  'can-join': 'size-4 rounded-full border-2 border-emerald-300 bg-neutral-900',
  'cannot-join':
    'size-4 rounded-full border-2 border-dashed border-neutral-500 bg-neutral-900',
  target:
    'size-4 rounded-full border-2 border-emerald-300 bg-emerald-300 ring-4 ring-emerald-300/40',
  refused:
    'size-4 rounded-full border-2 border-dashed border-rose-300 bg-neutral-900 ring-4 ring-rose-300/40',
}

/** The pinned look of a port under a pointer, for the sample of the key: the plain classes the hover selector applies. */
export const PINNED_PORT_HOVER_CLASS =
  'size-4 rounded-full border-2 border-white bg-neutral-700'

/** The tool bar's group: buttons side by side, wrapping on a phone. */
export const TOOLBAR_CLASS = 'flex flex-wrap items-center gap-2'

/** What a tool bar button looks like when nothing can be done with it: dimmed, with no pointer to press. */
export const TOOL_DISABLED_CLASS =
  'disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-white/5'

/** The pinned look of a disabled tool, for the sample of the key. */
export const PINNED_TOOL_DISABLED_CLASS = 'cursor-not-allowed opacity-50'

/** The pinned look of each node state on its sample: the plain classes the real node's selectors apply. */
export const PINNED_NODE_CLASS: Readonly<Record<NodeStatus, string>> = {
  rest: 'shadow-lg ring-1 ring-white/15',
  selected: 'shadow-lg ring-2 ring-white',
  moving: 'opacity-80 shadow-2xl ring-2 ring-white',
}

/** The pinned look of a node's title row under a pointer, the keyboard and a press, for the samples of the key. */
export const PINNED_HEADER_CLASS = {
  rest: '',
  hover: 'bg-neutral-800',
  focus: 'outline-2 outline-offset-2 outline-white',
  press: 'bg-neutral-950',
} as const

/**
 * The base of a node sample on the key, without its states: the plain classes of {@link NODE_CLASS} without its
 * selectors and without its place.
 */
export const SAMPLE_NODE_BASE_CLASS =
  'w-34 rounded-xl bg-neutral-900 shadow-black/40'

/** The base of a sample's title row: {@link NODE_HEADER_CLASS} without its selectors. */
export const SAMPLE_HEADER_BASE_CLASS =
  'flex h-11 w-full select-none items-center gap-2 rounded-xl px-3 text-left text-neutral-100'

/** A sample of a line between two joined ports, on the key: a short emerald curve. */
export const SAMPLE_LINE_CLASS =
  'h-0.5 w-10 shrink-0 rounded-full bg-emerald-300'

/** A sample of the line being drawn, on the key: a dashed stroke. */
export const SAMPLE_RUBBER_CLASS =
  'w-10 shrink-0 border-t-2 border-dashed border-white'

/** A sample of the empty graph on the key: the dashed box the canvas shows. */
export const SAMPLE_EMPTY_CLASS =
  'grid min-h-16 place-items-center rounded-lg border border-dashed border-white/25 px-3 text-center text-sm text-neutral-300'

/** The visually hidden hints that name what a node and a port do, which their `aria-describedby` points to. */
export const HINT_CLASS = 'sr-only'
