export function catalogPrice(name: string, value: number | string | undefined): number {
  if (!name.trim()) throw new Error('Укажите название позиции');

  const price = value === undefined || value === '' ? NaN : Number(value);
  if (!Number.isFinite(price) || price < 0) {
    throw new Error(`Укажите цену в рублях для «${name.trim()}»`);
  }
  return price;
}

export function nextCatalogItemId(ids: Array<number | string | undefined>): number {
  const used = new Set(ids.map(Number));
  let id = Date.now();
  while (used.has(id)) id += 1;
  return id;
}


export function orderedCatalogEntries<T>(catalog: Record<string, T>): [string, T][] {
  function order(item: unknown): number {
    if (!item || typeof item !== 'object' || !('sortOrder' in item)) return 0
    return typeof item.sortOrder === 'number' && Number.isFinite(item.sortOrder) ? item.sortOrder : 0
  }

  return Object.entries(catalog).sort(([, a], [, b]) => order(a) - order(b))
}
