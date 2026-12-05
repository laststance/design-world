import { createContext } from 'react'

/**
 * The element the pop-ups' lists are drawn into. A list drawn into the page's `body` would stand outside the
 * `<main>` landmark of the specimen, and a screen reader would meet content outside every landmark while a list is
 * open; drawn into an element of the editor it stays inside.
 *
 * The editor provides it (an empty element at the end of its own content) and every {@link PopUp} reads it. It is `null`
 * until the element is mounted, and a list then falls back to the `body`.
 */
export const PortalContainerContext = createContext<HTMLElement | null>(null)
