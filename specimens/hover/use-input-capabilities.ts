import { useMemo, useSyncExternalStore } from 'react'

import {
  CAPABILITY_QUERIES,
  DESKTOP_CAPABILITIES,
  capabilitiesFrom,
  capabilitiesFromKey,
  capabilitiesKey,
} from './hover-model.ts'
import type { InputCapabilities } from './hover-model.ts'

/** The key a page assumes before it can ask the device: a desktop with a mouse. */
const SERVER_KEY = capabilitiesKey(DESKTOP_CAPABILITIES)

/**
 * Lets the store know when any of the media queries about hover and pointer changes its answer, as it does when a
 * mouse is plugged in or a tablet is docked.
 *
 * @param notify - Called when an answer may have changed.
 * @returns The function that stops listening.
 */
function subscribe(notify: () => void): () => void {
  const lists = CAPABILITY_QUERIES.map((query) => window.matchMedia(query))
  // One listener for each query
  for (const list of lists) {
    list.addEventListener('change', notify)
  }
  return (): void => {
    // Each query loses its listener
    for (const list of lists) {
      list.removeEventListener('change', notify)
    }
  }
}

/**
 * Reads the device's answers now, as one string.
 *
 * @returns The key of the capabilities, which is equal for two readings that agree.
 */
function snapshot(): string {
  return capabilitiesKey(
    capabilitiesFrom((query) => window.matchMedia(query).matches),
  )
}

/**
 * Reports what the device says about its inputs (`hover`, `any-hover`, `pointer`, `any-pointer`) and draws again when
 * an answer changes while the page is open.
 *
 * The specimen page renders only in the browser, so the server's answer is a desktop's. The Hover specimen calls it
 * once, to print the report and to settle which way the live card is judged.
 *
 * @returns The capabilities. The object is the same between two readings that agree.
 *
 * @example
 * ```tsx
 * const capabilities = useInputCapabilities()
 * ```
 */
export function useInputCapabilities(): InputCapabilities {
  const key = useSyncExternalStore(subscribe, snapshot, () => SERVER_KEY)
  return useMemo(() => capabilitiesFromKey(key), [key])
}
