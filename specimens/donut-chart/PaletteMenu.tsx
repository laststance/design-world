import { Menu } from '@base-ui/react/menu'
import type { ReactElement } from 'react'

import {
  MENU_ITEM_CLASS,
  MENU_MARK_CLASS,
  MENU_SEPARATOR_CLASS,
} from '../shared/popup-class-names.ts'
import { CheckIcon, ChevronDownIcon } from '../shared/popup-icons.tsx'

import {
  AUTO_NOTE_CLASS,
  POPUP_CLASS,
  TRIGGER_CLASS,
} from './palette-class-names.ts'
import {
  PALETTES,
  SEGMENTS,
  resolvedPalette,
  swatchesOf,
} from './palette-model.ts'
import type { PaletteId } from './palette-model.ts'
import { Swatches } from './Swatches.tsx'

/** What {@link PaletteMenu} draws. */
interface PaletteMenuProps {
  /** The palette in force. */
  readonly value: PaletteId
  /** Called with the palette the reader chose. */
  readonly onChange: (palette: PaletteId) => void
  /** Whether the menu is open: the specimen starts with it open. */
  readonly isOpen: boolean
  /** Called when the menu opens or shuts. */
  readonly onOpenChange: (isOpen: boolean) => void
  /** The element inside the page that the menu is drawn into, so that no part of the page lies outside a landmark. */
  readonly host: HTMLElement | null
}

/** The rows that come before the divider: the two that choose a look rather than a hue. */
const CHOOSING_ROWS = 2

/**
 * The palette menu: a button that names the palette in force beside its ramp, and a menu of radio rows in which every row
 * previews its own ramp of five swatches, so that the reader sees the colours the segments will take before choosing and
 * learns the difference between several hues and one. Auto and Colourful stand first, a divider parts them from the
 * one-hue ramps, and the check marks the one in force. The arrow keys move through the rows and a choice shuts the menu.
 *
 * {@link PaletteDonut} puts it in the card's head.
 *
 * @param props - The palette in force, the change handler, the open state and the host of the menu.
 * @returns The button and its menu.
 *
 * @example
 * ```tsx
 * <PaletteMenu host={host} isOpen onChange={setPalette} onOpenChange={setIsOpen} value="colourful" />
 * ```
 */
export function PaletteMenu({
  value,
  onChange,
  isOpen,
  onOpenChange,
  host,
}: PaletteMenuProps): ReactElement {
  const label = PALETTES.find((palette) => palette.id === value)?.label
  return (
    <Menu.Root onOpenChange={onOpenChange} open={isOpen}>
      <Menu.Trigger className={TRIGGER_CLASS} data-specimen-start="">
        Palette: {label}
        <Swatches colours={swatchesOf(value)} />
        <ChevronDownIcon />
      </Menu.Trigger>
      <Menu.Portal container={host}>
        <Menu.Positioner
          align="end"
          collisionPadding={8}
          positionMethod="fixed"
          sideOffset={6}
        >
          <Menu.Popup className={POPUP_CLASS} data-specimen-overlay="">
            <Menu.RadioGroup
              onValueChange={(next) => {
                const palette = PALETTES.find(
                  (candidate) => candidate.id === next,
                )
                // A value that is no palette is ignored
                if (palette !== undefined) {
                  onChange(palette.id)
                }
              }}
              value={value}
            >
              {PALETTES.map((palette, place) => (
                <div key={palette.id}>
                  {place === CHOOSING_ROWS ? (
                    <Menu.Separator className={MENU_SEPARATOR_CLASS} />
                  ) : null}
                  <Menu.RadioItem
                    className={MENU_ITEM_CLASS}
                    closeOnClick
                    value={palette.id}
                  >
                    <span className={MENU_MARK_CLASS}>
                      <Menu.RadioItemIndicator>
                        <CheckIcon />
                      </Menu.RadioItemIndicator>
                    </span>
                    <span>
                      {palette.label}
                      {palette.id === 'auto' ? ' ' : null}
                      {palette.id === 'auto' ? (
                        <span className={`${AUTO_NOTE_CLASS} block`}>
                          draws{' '}
                          {
                            PALETTES.find(
                              (candidate) =>
                                candidate.id ===
                                resolvedPalette('auto', SEGMENTS.length),
                            )?.label
                          }{' '}
                          here
                        </span>
                      ) : null}
                    </span>
                    <Swatches colours={swatchesOf(palette.id)} />
                  </Menu.RadioItem>
                </div>
              ))}
            </Menu.RadioGroup>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  )
}
