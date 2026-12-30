export const brandFields = [
  { key: 'name', label: 'Brand name', max: 80 },
  { key: 'description', label: 'Description', max: 1000 },
  { key: 'audience', label: 'Target audience', max: 500 },
  { key: 'tone', label: 'Tone of voice', max: 200 },
  { key: 'guidelines', label: 'Content guidelines', max: 2000 },
] as const;

export type BrandValues = Record<(typeof brandFields)[number]['key'], string>;

export function readField(form: FormData, key: string, max: number, required = false) {
  const raw = form.get(key);
  if (typeof raw !== 'string') return null;
  const value = raw.trim();
  return value.length <= max && (!required || value.length > 0) ? value : null;
}
