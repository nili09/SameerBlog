import { getCollection, type CollectionEntry } from 'astro:content';
import { slugify } from './compose';
export type Essay = CollectionEntry<'essays'>;
export async function essays(): Promise<Essay[]> {
  return (await getCollection('essays')).sort((a, b) => +b.data.date - +a.data.date);
}
export function topics(list: Essay[]) {
  const m = new Map<string, number>();
  for (const e of list) for (const t of e.data.topics) m.set(t, (m.get(t) ?? 0) + 1);
  return [...m].sort((a, b) => b[1] - a[1]).map(([name, count]) => ({ name, count, slug: slugify(name) }));
}
export const year = (d: Date) => String(d.getUTCFullYear());
export const longDate = (d: Date) => d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
