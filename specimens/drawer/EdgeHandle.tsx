import { Button } from '@base-ui/react/button'
import {
  useEffect,
  useEffectEvent,
  useId,
  useReducer,
  useRef,
  useState,
} from 'react'
import type { ReactElement } from 'react'

import { isEscapeOfPage } from '../escape-key.ts'
import { AppScreen } from '../shared/AppScreen.tsx'
import { useMediaMatch } from '../shared/use-media-match.ts'
import type { SpecimenProps } from '../specimen-state.ts'

import {
  APP_CLASS,
  DRAWER_CLASS,
  HANDLE_CHEVRON_CLASS,
  HANDLE_CLASS,
  HUB_CLASS,
} from './edge-handle-class-names.ts'
import {
  gameById,
  initialDrawerState,
  nextDrawerState,
  toggleInstalled,
} from './edge-handle-model.ts'
import { EdgeHandleKey } from './EdgeHandleKey.tsx'
import { GameDrawerContent } from './GameDrawer.tsx'
import { HubPanel } from './HubPanel.tsx'
import { Stage } from './Stage.tsx'

/** The media query of a window narrower than 768px, where the drawer is a sheet over the whole hub. */
const NARROW_QUERY = '(width < 48rem)'

/**
 * Drawer, Secondary drawer on an edge handle: a games hub whose detail drawer hangs off the hub's inner edge. A small
 * handle on that edge brings the drawer out over the stage (and back), and its chevron turns with the state; a tile
 * of the hub brings the drawer out on its game without covering the list that chose it. The handle is a real button
 * (`aria-expanded`, `aria-controls`) with a 44px target; Escape or the drawer's Close button put the drawer back with
 * the focus on the handle. Below 768px the drawer is a sheet over the whole hub, which is out of reach while it is out.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `drawer--edge-handle`.
 *
 * @param props - The state the specimen starts in: `open` starts with the drawer out.
 * @returns The app's region with the stage, the handle, the drawer and the hub, then the key of states.
 *
 * @example
 * ```tsx
 * <EdgeHandle initialState="open" />
 * ```
 */
export default function EdgeHandle({
  initialState,
}: SpecimenProps): ReactElement {
  const [drawer, dispatch] = useReducer(
    nextDrawerState,
    initialState,
    initialDrawerState,
  )
  const [installed, setInstalled] = useState<readonly string[]>([])
  const handleRef = useRef<HTMLButtonElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)
  const drawerId = useId()
  const headingId = useId()
  const isNarrow = useMediaMatch(NARROW_QUERY)
  const game = gameById(drawer.gameId)
  // A sheet that covers the whole hub leaves the hub nothing to be reached by
  const isHubBehind = isNarrow && drawer.isOpen

  const close = (): void => {
    dispatch({ type: 'close' })
    // The handle is where the reader's hand was: the focus goes back to it
    handleRef.current?.focus()
  }

  const choose = (id: string): void => {
    dispatch({ type: 'choose', id })
    // A sheet hides the tile that was pressed, so the focus follows the reader into it
    if (isNarrow) {
      requestAnimationFrame(() => {
        closeRef.current?.focus()
      })
    }
  }

  const closeOnEscape = useEffectEvent((event: KeyboardEvent): void => {
    // Only an Escape of the page, with a drawer out, is the drawer's
    if (isEscapeOfPage(event) && drawer.isOpen) {
      close()
    }
  })

  useEffect(() => {
    // A drawer that is back has nothing to put back
    if (!drawer.isOpen) {
      return undefined
    }
    document.addEventListener('keydown', closeOnEscape)
    return (): void => {
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [drawer.isOpen])

  return (
    <AppScreen>
      <div className={APP_CLASS}>
        <Stage />
        <Button
          aria-controls={drawerId}
          aria-expanded={drawer.isOpen}
          aria-label="Game details"
          className={HANDLE_CLASS}
          data-open={drawer.isOpen ? '' : undefined}
          data-specimen-start=""
          onClick={() => {
            dispatch({ type: 'toggle' })
          }}
          ref={handleRef}
        >
          <svg
            aria-hidden="true"
            className={HANDLE_CHEVRON_CLASS}
            viewBox="0 0 24 24"
          >
            <path
              d="m15 6-6 6 6 6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </Button>
        <section
          aria-labelledby={headingId}
          className={DRAWER_CLASS}
          data-covers-by-design="the entry is the drawer itself, and its open panel lies over the hub it slides over"
          data-open={drawer.isOpen ? '' : undefined}
          data-specimen-overlay=""
          id={drawerId}
          inert={!drawer.isOpen}
        >
          <GameDrawerContent
            closeRef={closeRef}
            game={game}
            headingId={headingId}
            isInstalled={installed.includes(game.id)}
            onClose={close}
            onToggleInstalled={() => {
              setInstalled((current) => toggleInstalled(current, game.id))
            }}
          />
        </section>
        <section
          aria-labelledby="hub-title"
          className={HUB_CLASS}
          inert={isHubBehind}
        >
          <HubPanel
            drawerGameId={drawer.gameId}
            drawerId={drawerId}
            isDrawerOpen={drawer.isOpen}
            onChoose={choose}
          />
        </section>
      </div>
      <EdgeHandleKey />
    </AppScreen>
  )
}
