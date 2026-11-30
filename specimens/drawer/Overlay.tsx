import { Drawer } from '@base-ui/react/drawer'
import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import { BACKDROP_CLASS, PANEL_SURFACE_CLASS } from '../shared/class-names.ts'
import { useRowDialog } from '../shared/row-dialog.ts'
import type { SpecimenProps } from '../specimen-state.ts'

import { DrawerFileDetails, DrawerFileList } from './DrawerParts.tsx'

/**
 * Drawer, Overlay: a modal drawer from the right that covers part of the page and dims the rest. The page behind it
 * is inert while it is open; Escape, its close button and a press outside close it, and focus returns to the row
 * that opened it. On a touch screen a swipe to the right closes it too.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `drawer--overlay`.
 *
 * @param props - The state the specimen starts in.
 * @returns The fake application with its drawer.
 *
 * @example
 * ```tsx
 * <Overlay initialState="open" />
 * ```
 */
export default function Overlay({ initialState }: SpecimenProps): ReactElement {
  const dialog = useRowDialog(initialState)
  return (
    <Drawer.Root
      onOpenChange={dialog.onOpenChange}
      open={dialog.isOpen}
      swipeDirection="right"
      triggerId={dialog.triggerId}
    >
      <AppScreen inert={dialog.isOpen}>
        <DrawerFileList activeFileId={dialog.isOpen ? dialog.file.id : null} />
      </AppScreen>
      <Drawer.Portal>
        <Drawer.Backdrop className={BACKDROP_CLASS} />
        <Drawer.Viewport className="fixed inset-0 flex justify-end">
          <Drawer.Popup
            className={`${PANEL_SURFACE_CLASS} h-full w-[min(360px,90vw)] border-l border-white/10 shadow-[-24px_0_64px_rgb(0_0_0/0.5)] outline-none [transform:translateX(var(--drawer-swipe-movement-x))] data-ending-style:[transform:translateX(100%)] data-starting-style:[transform:translateX(100%)] motion-safe:transition-transform motion-safe:duration-300 motion-safe:ease-out`}
            data-specimen-overlay=""
          >
            <DrawerFileDetails file={dialog.file} />
          </Drawer.Popup>
        </Drawer.Viewport>
      </Drawer.Portal>
    </Drawer.Root>
  )
}
