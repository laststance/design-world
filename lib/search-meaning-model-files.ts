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
