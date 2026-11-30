/**
 * A text that only one variant's specimen has in its code, for each variant: what the production tests look for in a
 * build to tell whether it bundles that specimen. A text of the sample data would not do (every specimen shares it),
 * and neither would one that the code puts together. A new variant gets its line here, and a test fails without it.
 */
export const SPECIMEN_TEXTS: Readonly<Record<string, string>> = {
  'drawer--overlay': '[transform:translateX(var(--drawer-swipe-movement-x))]',
  'drawer--push': 'md:data-open:w-[360px]',
  'drawer--inline': 'Choose a file to see its details here.',
  'modal--confirm': 'It moves to the bin, where it stays for 30 days.',
}
