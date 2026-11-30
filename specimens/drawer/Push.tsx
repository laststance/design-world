import { Drawer } from '@base-ui/react/drawer'
import { useRef } from 'react'
import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'
import { PANEL_SURFACE_CLASS } from '../shared/class-names.ts'
import { useRowDialog } from '../shared/row-dialog.ts'
import type { SpecimenProps } from '../specimen-state.ts'

import { DrawerFileDetails, DrawerFileList } from './DrawerParts.tsx'

/**
 * Drawer, Push: a drawer from the right that pushes the list narrower instead of covering it. It is not modal: the
 * list stays usable while it is open (another row shows that file's details), and Escape or its close button close
 * it, focus returning to the row that opened it. Below 768 px it opens under the list, at the full width.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `drawer--push`.
 *
 * @param props - The state the specimen starts in.
 * @returns The fake application with its drawer column.
 *
 * @example
 * ```tsx
 * <Push initialState="open" />
 * ```
 */
export default function Push({ initialState }: SpecimenProps): ReactElement {
  const dialog = useRowDialog(initialState)
  const drawerColumn = useRef<HTMLDivElement>(null)
  return (
    <Drawer.Root
      disablePointerDismissal
      modal={false}
      onOpenChange={dialog.onOpenChange}
      open={dialog.isOpen}
      swipeDirection="right"
      triggerId={dialog.triggerId}
    >
      <AppScreen aside={<div className="flex md:h-full" ref={drawerColumn} />}>
        <DrawerFileList activeFileId={dialog.isOpen ? dialog.file.id : null} />
      </AppScreen>
      <Drawer.Portal className="contents" container={drawerColumn}>
        <Drawer.Popup
          className={`${PANEL_SURFACE_CLASS} max-h-[60dvh] w-full overflow-hidden border-t border-white/10 outline-none md:h-full md:max-h-none md:w-[360px] md:border-t-0 md:border-l md:data-ending-style:w-0 md:data-starting-style:w-0 motion-safe:md:transition-[width] motion-safe:md:duration-300 motion-safe:md:ease-out`}
          data-specimen-overlay=""
        >
          <DrawerFileDetails file={dialog.file} />
        </Drawer.Popup>
      </Drawer.Portal>
    </Drawer.Root>
  )
}
