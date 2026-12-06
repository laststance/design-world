/**
 * Makes the table of the search's meaning layer: cuts the static embedding model `minishlab/potion-multilingual-128M`
 * (Model2Vec, MIT) to the pieces that the catalog's text uses and writes it, in int8, to `features/search-meaning/data/`.
 *
 * Run it with `pnpm meaning:make` when the model or the way the catalog's text is chosen changes, not when an entry
 * does: the build step embeds each entry from the committed table (`features/search-meaning/meaning-file.ts`), and a
 * test counts the catalog's characters that the table does not hold. The model is fetched once into a cache outside
 * the repository (`~/.cache/design-world/search-meaning/`, or the folder `MEANING_MODEL_DIR` names), each file checked
 * against the hash in `lib/search-meaning-model-files.ts`. The files it writes are byte for byte the same on
 * every run. It touches no other file.
 */
import { homedir } from 'node:os'
import { join } from 'node:path'

import { loadCatalog } from '../lib/catalog.ts'
import { catalogTexts } from '../lib/search-meaning-entry-texts.ts'
import { cutTable } from '../lib/search-meaning-make-table.ts'
import { MODEL } from '../lib/search-meaning-model-files.ts'
import {
  ensureModelFiles,
  openModel,
} from '../lib/search-meaning-model-source.ts'
import { writeTableFiles } from '../lib/search-meaning-table-files.ts'

/** Where the model's files are kept: outside the repository. */
const MODEL_FOLDER =
  process.env['MEANING_MODEL_DIR'] ??
  join(homedir(), '.cache', 'design-world', 'search-meaning')

await ensureModelFiles(MODEL_FOLDER, MODEL, fetch)
const model = openModel(MODEL_FOLDER)
const table = cutTable(model, catalogTexts(loadCatalog()))
model.close()
writeTableFiles(table)
process.stdout.write(
  `${table.pieces.length} pieces of ${table.dim} numbers written\n`,
)
