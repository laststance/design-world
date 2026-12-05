import type { ReactElement, ReactNode } from 'react'

import type { ActionItem } from './action-list-model.ts'
import {
  DESCRIPTION_CLASS,
  ITEM_TEXT_CLASS,
  SPINNER_CLASS,
  TRAILING_CLASS,
} from './class-names.ts'
import { ActionIcon } from './icons.tsx'

/** What {@link ItemFace} draws. */
interface ItemFaceProps {
  /** The item: its picture, label, description and trailing words. */
  readonly item: ActionItem
  /** What stands before the picture: the mark of a chosen item in the choice modes; nothing for a command. */
  readonly mark?: ReactNode
}

/**
 * What stands inside an item of the action list: an optional mark, the leading visual (a picture, or a spinner while the
 * item is at work), the label with its description under it, and the words at the end.
 *
 * The real items of the three modes and the samples of the state key all draw it, so that they cannot drift apart.
 *
 * @param props - The item and the mark.
 * @returns The inside of the item.
 *
 * @example
 * ```tsx
 * <ItemFace item={{ id: 'copy', label: 'Duplicate', icon: 'copy', trailing: 'Ctrl+D' }} />
 * ```
 */
export function ItemFace({ item, mark }: ItemFaceProps): ReactElement {
  return (
    <>
      {mark}
      {item.isLoading === true ? (
        <span aria-hidden="true" className={SPINNER_CLASS} />
      ) : (
        <ActionIcon name={item.icon} />
      )}
      <span className={ITEM_TEXT_CLASS}>
        <span>{item.label}</span>
        {item.description === undefined ? null : (
          <span className={DESCRIPTION_CLASS}>{item.description}</span>
        )}
      </span>
      {item.trailing === undefined ? null : (
        <span className={TRAILING_CLASS}>{item.trailing}</span>
      )}
    </>
  )
}
