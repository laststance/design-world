/**
 * The model the table is cut from, and the hash of each of its files, so that the table is the same on every machine.
 *
 * The files are fetched from one fixed revision of the model's repository (a commit), never from `main`: the hashes
 * below are those of the files at that revision, and a model that is uploaded again under the same name must not
 * change what `pnpm meaning:make` fetches.
 */
export const MODEL = {
  /** Where the model's files are fetched from, once, into a cache outside the repository: the revision's address. */
  address:
    'https://huggingface.co/minishlab/potion-multilingual-128M/resolve/73908c3438cf03b6a01bcb9611d62b23d0726f08',
  /** The SHA-256 of each file the maker reads, at that revision. */
  files: {
    'model.safetensors':
      '14b5eb39cb4ce5666da8ad1f3dc6be4346e9b2d601c073302fa0a31bf7943397',
    'tokenizer.json':
      '19f1909063da3cfe3bd83a782381f040dccea475f4816de11116444a73e1b6a1',
  },
} as const

/**
 * The Japanese model the second table is cut from (`hotchpotch/static-embedding-japanese`, MIT), and the hash of each
 * of its files at one fixed revision, so that the Japanese table is the same on every machine.
 *
 * A question that holds a Japanese character is reordered by a reranker that reads this table beside the first (search
 * round 13, issue #417). `pnpm meaning:make` cuts it to the pieces of the catalog's texts, in lower case as the model
 * reads a text, and keeps the first {@link JAPANESE_MODEL.dim} numbers of each row: the model was trained to be read
 * at that length too (Matryoshka), and 512 kept the gain of 1,024 within one question of 1,536 at half the bytes.
 */
export const JAPANESE_MODEL = {
  /** Where the model's files are fetched from, once, into a cache outside the repository: the revision's address. */
  address:
    'https://huggingface.co/hotchpotch/static-embedding-japanese/resolve/95b3d9c80a7ccf604e2b5daee7b1b3eed6b1a9d3/0_StaticEmbedding',
  /** How many of the numbers of each row the table keeps: the first 512 of 1,024. */
  dim: 512,
  /** The SHA-256 of each file the maker reads, at that revision. */
  files: {
    'model.safetensors':
      'f0c60b3d2952fb89e67a063ac4aa558ff4b02facaac5fd674d637b9e2c52ccca',
    'tokenizer.json':
      '833add01c9eb44e78ffb2d9195caace320de0fcf64d1f4d95bc541b6e30a9fc9',
  },
} as const
