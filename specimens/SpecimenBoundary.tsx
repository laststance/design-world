import { Component } from 'react'
import type { ReactNode } from 'react'

/** What {@link SpecimenBoundary} guards. */
interface SpecimenBoundaryProps {
  /** The specimen, with the part that connects it to its stage. */
  readonly children: ReactNode
}

/** Whether what a {@link SpecimenBoundary} guards has failed. */
interface SpecimenBoundaryState {
  readonly hasFailed: boolean
}

/**
 * Error patterns produced by Chromium, Firefox and WebKit when a lazy-loaded hashed `/_astro/*` module chunk fails
 * because a production deploy replaced the previous deployment's hashed assets.
 */
const STALE_MODULE_ERROR =
  /failed to fetch dynamically imported module|error loading dynamically imported module|importing a module script failed|failed to load module script|disallowed mime type|chunkloaderror/iu

/** `sessionStorage` key prefix recording the timestamp of the last automatic stale-module reload for a pathname. */
const RELOAD_STORAGE_PREFIX = 'design-world:stale-module-reload:'

/** Cooldown preventing a second automatic reload on the same path within 30 seconds. */
const RELOAD_COOLDOWN_MS = 30_000

/**
 * Delay before triggering an automatic stale-module reload. WebKit aborts in-flight dynamic imports when the reader
 * navigates to another page, rejecting with a stale-module error milliseconds before the outgoing navigation commits;
 * deferring briefly and cancelling on `beforeunload`, `pagehide`, `astro:before-preparation` or unmount stops a reload
 * from hijacking the new navigation.
 */
const RELOAD_DEFER_MS = 250

/** Whether this document is currently navigating away, updated by page lifecycle listeners. */
let isLeavingPage = false

/** Whether the page-leaving lifecycle listeners have been installed on the current window. */
let hasLeavingListeners = false

/**
 * Installs one-time listeners that record when the document starts navigating away so an aborted lazy import during
 * navigation never triggers a stale-module reload that hijacks the outgoing page load.
 */
function ensureLeavingListeners(): void {
  // Install once in browser environments; SSR has no window or document
  if (hasLeavingListeners || typeof window === 'undefined') {
    return
  }
  hasLeavingListeners = true
  const markLeaving = (): void => {
    isLeavingPage = true
  }
  const clearLeaving = (): void => {
    isLeavingPage = false
  }
  window.addEventListener('beforeunload', markLeaving)
  window.addEventListener('pagehide', markLeaving)
  window.addEventListener('pageshow', clearLeaving)
  document.addEventListener('astro:before-preparation', markLeaving)
  document.addEventListener('astro:page-load', clearLeaving)
}

/**
 * Says whether an error thrown while rendering or lazily loading a specimen looks like a stale dynamic-import chunk
 * failure from a deploy skew rather than a runtime bug inside the specimen.
 *
 * {@link SpecimenBoundary} calls it in `componentDidCatch`.
 *
 * @param error - The error caught by the boundary.
 * @returns `true` when the error matches a known dynamic module load failure across Chromium, Firefox or WebKit.
 *
 * @example
 * ```ts
 * isStaleModuleError(new TypeError('Failed to fetch dynamically imported module')) // => true
 * ```
 */
export function isStaleModuleError(error: unknown): boolean {
  // Only Error instances or error-like objects carry a name/message to match
  if (typeof error !== 'object' || error === null) {
    return false
  }
  const record = error as {
    readonly name?: unknown
    readonly message?: unknown
  }
  const summary = `${typeof record.name === 'string' ? record.name : ''}: ${typeof record.message === 'string' ? record.message : ''}`
  return STALE_MODULE_ERROR.test(summary)
}

/** Minimal browser window surface needed to guard and trigger a one-shot stale-module reload. */
interface StaleReloadView {
  readonly location: {
    readonly pathname: string
    readonly reload: () => void
  }
  readonly sessionStorage: {
    readonly getItem: (key: string) => string | null
    readonly setItem: (key: string, value: string) => void
  }
}

/**
 * Reloads the window at most once per pathname within {@link RELOAD_COOLDOWN_MS} after a stale dynamic module chunk
 * load failure, using `sessionStorage` to prevent reload loops if the asset is genuinely missing.
 *
 * {@link SpecimenBoundary} calls it when `componentDidCatch` receives an error matched by {@link isStaleModuleError}.
 *
 * @param view - The browser window providing `location` and `sessionStorage`.
 * @param nowMs - Current epoch timestamp in milliseconds; defaults to `Date.now()`.
 * @returns `true` if a reload was triggered, `false` if suppressed by the cooldown or unavailable storage.
 *
 * @example
 * ```ts
 * tryReloadOnceForStaleModule(window) // => true on the first stale-chunk error, false on a repeat within 30s
 * ```
 */
export function tryReloadOnceForStaleModule(
  view: StaleReloadView,
  nowMs: number = Date.now(),
): boolean {
  const key = `${RELOAD_STORAGE_PREFIX}${view.location.pathname}`
  try {
    const previous = view.sessionStorage.getItem(key)
    const previousMs = previous === null ? Number.NaN : Number(previous)
    // Refuse a second automatic reload within the cooldown so a truly broken chunk never loops
    if (
      Number.isFinite(previousMs) &&
      nowMs - previousMs < RELOAD_COOLDOWN_MS
    ) {
      return false
    }
    view.sessionStorage.setItem(key, String(nowMs))
  } catch {
    // Without sessionStorage access we cannot guard against a reload loop, so show the manual reload control instead
    return false
  }
  view.location.reload()
  return true
}

/**
 * Says so on the page when a specimen cannot load (its code did not arrive) or fails while it renders: a page in a tab
 * of its own would otherwise be empty, with nothing to tell the reader why. When a deploy replaces the hashed chunk of
 * a lazily loaded specimen while an older page is open, it triggers one guarded reload so the reader gets the fresh
 * document, and always offers a manual "Reload page" control if loading still fails.
 *
 * The specimen host renders it around the specimen. React has boundaries of this kind as classes only.
 *
 * @example
 * ```tsx
 * <SpecimenBoundary><Specimen initialState="open" /></SpecimenBoundary>
 * ```
 */
export class SpecimenBoundary extends Component<
  SpecimenBoundaryProps,
  SpecimenBoundaryState
> {
  override readonly state: SpecimenBoundaryState = { hasFailed: false }

  /** Pending timer for a deferred stale-module reload, cancelled on unmount or navigation. */
  private reloadTimer: number | null = null

  /**
   * Installs the one-time navigation lifecycle listeners when the boundary mounts in a browser so outgoing navigations
   * are already marked before any lazy specimen chunk is aborted.
   */
  override componentDidMount(): void {
    ensureLeavingListeners()
  }

  /**
   * Cancels any pending automatic stale-module reload when the boundary unmounts (for example during an Astro page swap).
   */
  override componentWillUnmount(): void {
    // Clear any deferred reload timer so an unmounted boundary never reloads the next page
    if (this.reloadTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.reloadTimer)
      this.reloadTimer = null
    }
  }

  /**
   * Remembers that the specimen failed. React calls it when anything inside throws.
   *
   * @returns The state from then on.
   */
  static getDerivedStateFromError(): SpecimenBoundaryState {
    return { hasFailed: true }
  }

  /**
   * Recovers once from a stale dynamic module chunk failure after a deploy, guarded against reload loops and outgoing
   * navigations. React calls it after a descendant throws.
   *
   * @param error - The error thrown while loading or rendering the specimen.
   */
  override componentDidCatch(error: Error): void {
    // Reload once in the browser when a lazy specimen chunk disappeared during a deploy, unless navigating away
    if (
      typeof window !== 'undefined' &&
      isStaleModuleError(error) &&
      !isLeavingPage
    ) {
      ensureLeavingListeners()
      // Cancel any earlier timer before scheduling a fresh deferred reload
      if (this.reloadTimer !== null) {
        window.clearTimeout(this.reloadTimer)
      }
      this.reloadTimer = window.setTimeout(() => {
        this.reloadTimer = null
        // Skip the reload if the page started navigating away while waiting
        if (!isLeavingPage) {
          tryReloadOnceForStaleModule(window)
        }
      }, RELOAD_DEFER_MS)
    }
  }

  /**
   * Shows the specimen, or the words and reload button that stand in for one that failed. React calls it at every
   * render.
   *
   * @returns What the page shows.
   */
  override render(): ReactNode {
    return this.state.hasFailed ? (
      <div className="p-6 text-neutral-100" role="alert">
        <p>
          This specimen could not load. Reload the page to fetch the latest
          version.
        </p>
        <button
          className="mt-4 inline-flex min-h-11 items-center rounded-full bg-neutral-700 px-4 text-sm font-medium text-neutral-100 hover:bg-neutral-600"
          onClick={() => {
            window.location.reload()
          }}
          type="button"
        >
          Reload page
        </button>
      </div>
    ) : (
      this.props.children
    )
  }
}
