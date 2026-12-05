import { Input } from '@base-ui/react/input'
import { useEffect, useRef } from 'react'
import type { KeyboardEvent, ReactElement } from 'react'

import { isEscapeOfPage } from '../escape-key.ts'

import { NAME_FIELD_CLASS } from './class-names.ts'
import type { GraphHandlers } from './graph-handlers.ts'
import { NAME_LENGTH_MAX } from './graph-model.ts'
import type { GraphNode } from './graph-types.ts'

/** What {@link NameField} draws. */
interface NameFieldProps {
  /** The node whose name is edited. */
  readonly node: GraphNode
  /** What a finished name does: {@link GraphHandlers.onNameCommit} and {@link GraphHandlers.onNameCancel}. */
  readonly handlers: Pick<GraphHandlers, 'onNameCancel' | 'onNameCommit'>
}

/**
 * The field that takes the place of a node's title while its name is edited. It takes the focus with the old name
 * selected, so that typing replaces it; Enter keeps the new name, Escape keeps the old one, and leaving the field keeps
 * what was typed. An Enter or an Escape that an input method (Japanese, Chinese, Korean) is composing with is the
 * input method's and changes nothing.
 *
 * {@link GraphNodeView} draws it in place of the title while the graph is renaming that node.
 *
 * @param props - The node and the handlers of a finished name.
 * @returns The field, named after the node.
 *
 * @example
 * ```tsx
 * <NameField handlers={handlers} node={node} />
 * ```
 */
export function NameField({ node, handlers }: NameFieldProps): ReactElement {
  const field = useRef<HTMLInputElement>(null)

  // The field takes the focus with the old name selected, the moment it is on the page
  useEffect(() => {
    field.current?.focus()
    field.current?.select()
  }, [])

  const pressKey = (event: KeyboardEvent<HTMLInputElement>): void => {
    // A key an input method is composing with is the input method's
    if (event.nativeEvent.isComposing) {
      return
    }
    // Enter keeps what was typed
    if (event.key === 'Enter') {
      event.preventDefault()
      handlers.onNameCommit(event.currentTarget.value, true)
      return
    }
    // Escape keeps the old name
    if (isEscapeOfPage(event.nativeEvent)) {
      event.preventDefault()
      handlers.onNameCancel()
    }
  }

  return (
    <Input
      aria-label={`Name of ${node.name}`}
      className={NAME_FIELD_CLASS}
      data-name-field=""
      defaultValue={node.name}
      maxLength={NAME_LENGTH_MAX}
      onBlur={(event) => {
        handlers.onNameCommit(event.currentTarget.value, false)
      }}
      onKeyDown={pressKey}
      ref={field}
    />
  )
}
