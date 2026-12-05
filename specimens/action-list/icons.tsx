import type { ReactElement } from 'react'

import type { IconName } from './action-list-model.ts'

/** The stroke path of each picture, drawn on a 24 by 24 grid. */
const ICON_PATHS: Readonly<Record<IconName, string>> = {
  pencil: 'M4 20h4L19 9l-4-4L4 16v4Zm9-13 4 4',
  copy: 'M8 8h11v11H8zM5 15V5h10',
  refresh: 'M20 11a8 8 0 0 0-14-4M4 5v4h4M4 13a8 8 0 0 0 14 4m2 2v-4h-4',
  invite:
    'M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM3 19a6 6 0 0 1 12 0M18 8v6m-3-3h6',
  export: 'M12 15V4m0 0L8 8m4-4 4 4M5 14v5h14v-5',
  archive: 'M4 6h16v4H4zM6 10v9h12v-9M10 14h4',
  trash: 'M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13M10 11v5m4-5v5',
  list: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01',
  board: 'M4 5h4v14H4zM10 5h4v9h-4zM16 5h4v12h-4z',
  calendar: 'M5 6h14v14H5zM5 10h14M9 3v4m6-4v4',
  timeline: 'M4 7h8M8 12h10M6 17h9',
  owner: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM5 20a7 7 0 0 1 14 0',
  due: 'M12 21a8 8 0 1 0 0-16 8 8 0 0 0 0 16ZM12 8v4l3 2',
  labels: 'M4 12V5h7l9 9-7 7-9-9ZM8 8h.01',
}

/** What {@link ActionIcon} draws. */
interface ActionIconProps {
  /** Which picture to draw. */
  readonly name: IconName
}

/**
 * A small picture drawn for this site, one for each item of the action list. It is the item's leading visual: hidden from
 * assistive technology, because the item's label says what the picture shows.
 *
 * The action list's items and the samples of its state key draw it.
 *
 * @param props - Which picture.
 * @returns The picture.
 *
 * @example
 * ```tsx
 * <ActionIcon name="pencil" />
 * ```
 */
export function ActionIcon({ name }: ActionIconProps): ReactElement {
  return (
    <svg
      aria-hidden="true"
      className="mt-0.5 size-4 shrink-0"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="2"
      viewBox="0 0 24 24"
    >
      <path d={ICON_PATHS[name]} />
    </svg>
  )
}
