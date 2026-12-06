/** The model the table is cut from, and the hash of each of its files, so that the table is the same on every machine. */
export const MODEL = {
  /** Where the model's files are fetched from, once, into a cache outside the repository. */
  address:
    'https://huggingface.co/minishlab/potion-multilingual-128M/resolve/main',
  /** The SHA-256 of each file the maker reads. */
  files: {
    'model.safetensors':
      '14b5eb39cb4ce5666da8ad1f3dc6be4346e9b2d601c073302fa0a31bf7943397',
    'tokenizer.json':
      '19f1909063da3cfe3bd83a782381f040dccea475f4816de11116444a73e1b6a1',
  },
} as const
