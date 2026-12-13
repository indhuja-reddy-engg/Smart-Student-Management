/**
 * Joins class names and drops empty values.
 * Lets components accept a className prop that wins over their own styles.
 */
export function cn(...classes) {
  return classes.flat(Infinity).filter(Boolean).join(' ');
}
