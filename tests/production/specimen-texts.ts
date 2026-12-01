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

/**
 * A class that only one variant's specimen asks for, for each variant, in a file only that specimen loads: a build's
 * style sheets hold a rule for it exactly when the build shows the variant, which the production tests read in the
 * rules the browser parsed (a script that names the class gives it no rule). No file of the site or of Blume may use
 * it, nor a file that other specimens load: a rule for it would then be in a build that does not show the variant. A
 * new variant gets its line here, and a test fails without it.
 */
export const SPECIMEN_CLASSES: Readonly<Record<string, string>> = {
  'drawer--overlay': '[transform:translateX(var(--drawer-swipe-movement-x))]',
  'drawer--push': 'md:data-open:w-[360px]',
  'drawer--inline': 'max-h-[55%]',
  'modal--confirm': 'text-neutral-950',
}
