import type { ReactElement } from 'react'

/**
 * A cup with two handles and a star, drawn for this site in violets. It is the picture of the promo card; it is hidden
 * from assistive technology and holds no words.
 *
 * The promo card specimen draws it in its picture tile.
 *
 * @returns The picture.
 *
 * @example
 * ```tsx
 * <Cup />
 * ```
 */
export function Cup(): ReactElement {
  return (
    <svg aria-hidden="true" className="size-14" viewBox="0 0 64 64">
      <path
        d="M20 18h-8c0 9 4 13 10 14M44 18h8c0 9-4 13-10 14"
        fill="none"
        stroke="#a78bfa"
        strokeLinecap="round"
        strokeWidth="4"
      />
      <path d="M20 10h24v16a12 12 0 0 1-24 0Z" fill="#8b5cf6" />
      <rect fill="#7c3aed" height="9" rx="1.5" width="6" x="29" y="38" />
      <rect fill="#6d28d9" height="6" rx="2" width="24" x="20" y="47" />
      <path
        d="m32 15 2.2 4.6 5 .7-3.6 3.5.9 5-4.5-2.4-4.5 2.4.9-5-3.6-3.5 5-.7Z"
        fill="#ede9fe"
      />
    </svg>
  )
}
