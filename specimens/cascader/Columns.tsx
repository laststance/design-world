import type { ReactElement } from 'react'

import { AppScreen } from '../shared/AppScreen.tsx'

import { CascaderField } from './CascaderField.tsx'

/**
 * Cascader, Columns: a field that shows the chosen path ("Marlowe Coast / Tern Point / Windle") and opens a panel
 * where each pick adds a column beside the last, filtered to that branch. An end point closes the panel and fills the
 * field; the panel opens again on the chosen path. By mouse and by finger a press opens a level or chooses an end point;
 * by keyboard the arrows move within a column, Right and Enter open a level, Left goes back a column, Enter chooses and
 * Escape closes. A disabled place, a branch that loads and a branch with nothing in it each say so in words.
 *
 * Loaded through the specimen registry by the specimen host, on the specimen page of `cascader--columns`. The state a
 * specimen starts in makes no difference to a field, so it takes no props.
 *
 * @returns The page with the field and its key of states.
 *
 * @example
 * ```tsx
 * <Columns />
 * ```
 */
export default function Columns(): ReactElement {
  return (
    <AppScreen>
      <CascaderField
        layout="columns"
        lead="Press the field, then pick a region, an area and a town. Arrow keys move, Right opens a level, Enter chooses, Escape closes."
        title="Delivery area"
      />
    </AppScreen>
  )
}
