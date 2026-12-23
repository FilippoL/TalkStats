// Categorical order validated for colour-blind separation on white. Do not reorder.
// Defined in index.css, one set per theme.
const PEOPLE = [1, 2, 3, 4, 5, 6, 7, 8].map(n => `var(--p${n})`);
const OTHER = 'var(--muted)';

// Colour follows the person, so filtering never repaints anyone.
export function colorFor(order: string[]) {
  return (author: string) => PEOPLE[order.indexOf(author)] ?? OTHER;
}
