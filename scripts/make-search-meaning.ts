/**
 * Makes the table of the search's meaning layer: cuts the static embedding model `minishlab/potion-multilingual-128M`
 * (Model2Vec, MIT) to the pieces that the catalog's text uses and writes it, in int8, to `features/search-meaning/data/`.
 *
 * Run it with `pnpm meaning:make` when the model or the way the catalog's text is chosen changes, not when an entry
 * does: the build step embeds each entry from the committed table (`features/search-meaning/meaning-file.ts`), and a
 * test counts the catalog's characters that the table does not hold. The model is fetched once into a cache outside
 * the repository (`~/.cache/design-world/search-meaning/`, or the folder `MEANING_MODEL_DIR` names), each file checked
 * against the hash in `features/search-meaning/model-files.ts`. The files it writes are byte for byte the same on
 * every run. It touches no other file.
 */
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

import { loadCatalog } from '../lib/catalog.ts'
import { catalogTexts } from '../lib/search-meaning-entry-texts.ts'
import { cutTable } from '../lib/search-meaning-make-table.ts'
import { MODEL } from '../lib/search-meaning-model-files.ts'
import { openModel } from '../lib/search-meaning-model-source.ts'
import { writeTableFiles } from '../lib/search-meaning-table-files.ts'

/** Where the model's files are kept: outside the repository. */
const MODEL_FOLDER =
  process.env['MEANING_MODEL_DIR'] ??
  join(homedir(), '.cache', 'design-world', 'search-meaning')

/**
 * Makes sure each file of the model is in the cache and is the file the maker was written for.
 *
 * @throws When a file's hash is not the one in `model-files.ts`.
 */
async function fetchModel(): Promise<void> {
  mkdirSync(MODEL_FOLDER, { recursive: true })
  // Each file the maker reads
  for (const [name, hash] of Object.entries(MODEL.files)) {
    const path = join(MODEL_FOLDER, name)
    // A file kept from an earlier run is not fetched again
    if (!existsSync(path)) {
      const response = await fetch(`${MODEL.address}/${name}`)
      // A download that failed leaves no half file for the next run to take for the model
      if (!response.ok) {
        throw new Error(`${name}: ${response.status} from ${MODEL.address}`)
      }
      writeFileSync(path, Buffer.from(await response.arrayBuffer()))
    }
    const found = createHash('sha256').update(readFileSync(path)).digest('hex')
    // The table of another file would be a different table
    if (found !== hash) {
      throw new Error(`${path} has the hash ${found}, not ${hash}`)
    }
  }
}

await fetchModel()
const model = openModel(MODEL_FOLDER)
const table = cutTable(model, catalogTexts(loadCatalog()))
model.close()
writeTableFiles(table)
process.stdout.write(
  `${table.pieces.length} pieces of ${table.dim} numbers written\n`,
)
