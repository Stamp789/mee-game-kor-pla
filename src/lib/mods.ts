import { getCollection, type CollectionEntry } from 'astro:content';
export type Mod = CollectionEntry<'mods'>['data'] & { id: string };
export const base = import.meta.env.BASE_URL.replace(/\/?$/, '/');
export const url = (path = '') => `${base}${path.replace(/^\//, '')}`;
export const cover = (mod: Mod) => url(mod.cover.replace(/\.(png|jpe?g)$/i, '.webp'));
export const modUrl = (mod: Mod) => url(`mods/${mod.id}/`);
export const provider = (source: string) => ({ nexus: 'Nexus Mods', drive: 'Google Drive', mediafire: 'MediaFire' }[source] || source);
export const version = (value: string) => value === '—' ? 'ดูเวอร์ชันที่ต้นทาง' : `v${value.replace(/^v/i, '')}`;
export const date = (value: string) => new Intl.DateTimeFormat('th-TH-u-ca-gregory', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Bangkok' }).format(new Date(`${value}T00:00:00+07:00`));
export const scheduledUnlocks: Record<string, { iso: string; shortLabel: string; fullLabel: string }> = {
  'langrisser-i-and-ii': {
    iso: '2026-12-03T21:00:00+07:00',
    shortLabel: '3 ธ.ค. · 21:00 น.',
    fullLabel: 'วันที่ 3 ธันวาคม เวลา 21:00 น.',
  },
};
export const getScheduledUnlock = (mod?: Pick<Mod, 'id'>) => (mod ? scheduledUnlocks[mod.id] : undefined);
const codeOrder = (code: string) => Number(code.match(/\d+/)?.[0] || 0);
const priorityOrder = (mod: Mod) => mod.id === 'way-of-the-samurai-4' ? 44.5 : codeOrder(mod.code);
export async function getMods(): Promise<Mod[]> {
  return (await getCollection('mods')).map(entry => ({ ...entry.data, id: entry.id })).sort((a, b) =>
    b.date.localeCompare(a.date) ||
    priorityOrder(b) - priorityOrder(a) ||
    a.title.localeCompare(b.title),
  );
}
