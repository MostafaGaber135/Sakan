// Joins conditional class names, skipping false, null and undefined entries.
// `cx('btn', isActive && 'is-active')` keeps components free of string concatenation.
export function cx(...classes: (string | false | null | undefined)[]) {
  return classes.filter(Boolean).join(' ');
}
