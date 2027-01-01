/**
 * Makes the tables of the search's meaning layer: cuts the static embedding model `minishlab/potion-multilingual-128M`
 * (Model2Vec, MIT) to the pieces that the catalog's text uses and writes it, in int8, to `features/search-meaning/data/`;
 * then cuts the Japanese model `hotchpotch/static-embedding-japanese` (MIT) the same way, to the first 512 numbers of
 * each row and from the catalog's text in lower case (its tokenizer lowercases what it reads), into
 * `features/search-meaning/data-ja/`: the table the reranker of a Japanese question reads (search round 13).
 *
 * Run it with `pnpm meaning:make` when the model or the way the catalog's text is chosen changes, not when an entry
 * does: the build step embeds each entry from the committed table (`features/search-meaning/meaning-file.ts`), and a
 * test counts the catalog's characters that the table does not hold. The model is fetched once into a cache outside
 * the repository (`~/.cache/design-world/search-meaning/` and `search-meaning-ja/`, or the folders `MEANING_MODEL_DIR`
 * and `JAPANESE_MEANING_MODEL_DIR` name), each file checked
 * against the hash in `lib/search-meaning-model-files.ts`. The files it writes are byte for byte the same on
 * every run. It touches no other file.
 */
import { homedir } from 'node:os'
import { join } from 'node:path'

import { loadCatalog } from '../../lib/catalog.ts'
import { catalogTexts } from '../../lib/search-meaning-entry-texts.ts'
import { cutTable } from '../../lib/search-meaning-make-table.ts'
import { JAPANESE_MODEL, MODEL } from '../../lib/search-meaning-model-files.ts'
import {
  ensureModelFiles,
  openModel,
} from '../../lib/search-meaning-model-source.ts'
import {
  JAPANESE_TABLE_FOLDER,
  writeTableFiles,
} from '../../lib/search-meaning-table-files.ts'

/** Where the model's files are kept: outside the repository. */
const MODEL_FOLDER =
  process.env['MEANING_MODEL_DIR'] ??
  join(homedir(), '.cache', 'design-world', 'search-meaning')

/** Where the Japanese model's files are kept: outside the repository. */
const JAPANESE_MODEL_FOLDER =
  process.env['JAPANESE_MEANING_MODEL_DIR'] ??
  join(homedir(), '.cache', 'design-world', 'search-meaning-ja')

const texts = catalogTexts(loadCatalog())
await ensureModelFiles(MODEL_FOLDER, MODEL, fetch)
const model = openModel(MODEL_FOLDER)
const table = cutTable(model, texts)
model.close()
writeTableFiles(table)
process.stdout.write(
  `${table.pieces.length} pieces of ${table.dim} numbers written\n`,
)

await ensureModelFiles(JAPANESE_MODEL_FOLDER, JAPANESE_MODEL, fetch)
const japaneseModel = openModel(JAPANESE_MODEL_FOLDER)
const japaneseTable = cutTable(
  {
    dim: JAPANESE_MODEL.dim,
    // The first numbers of each row: the model was trained to be read at that length too
    readRow: (index) =>
      japaneseModel.readRow(index).slice(0, JAPANESE_MODEL.dim),
    vocabulary: japaneseModel.vocabulary,
  },
  texts.map((text) => text.toLowerCase()),
)
japaneseModel.close()
writeTableFiles(japaneseTable, JAPANESE_TABLE_FOLDER)
process.stdout.write(
  `${japaneseTable.pieces.length} Japanese pieces of ${japaneseTable.dim} numbers written\n`,
)
