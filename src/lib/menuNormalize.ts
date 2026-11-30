import { Category, Item, NormalizedMenu } from './types'

export const menuMetadataKey = '__tatti_menu'

export function slugifyRu(input: string) {
  const map: Record<string, string> = {
    'ё':'yo','й':'y','ц':'ts','у':'u','к':'k','е':'e','н':'n','г':'g','ш':'sh','щ':'sch','з':'z','х':'h','ъ':'',
    'ф':'f','ы':'y','в':'v','а':'a','п':'p','р':'r','о':'o','л':'l','д':'d','ж':'zh','э':'e','я':'ya','ч':'ch',
    'с':'s','м':'m','и':'i','т':'t','ь':'','б':'b','ю':'yu'
  }
  return input.toLowerCase().replace(/[а-яё]/g, ch => map[ch] ?? ch).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
}

export function normalizeMenuLegacy(raw: any): NormalizedMenu {
  if (!raw || typeof raw !== 'object') throw new Error('Unexpected legacy format')

  let groups = raw
  if (Array.isArray(raw)) {
    groups = Object.create(null)
    for (const item of raw) {
      if (!item || typeof item !== 'object') continue
      const name = typeof item.category === 'string' && item.category ? item.category : 'Без категории'
      ;(groups[name] ??= []).push(item)
    }
  }

  const metadata = Array.isArray(raw) ? undefined : raw[menuMetadataKey]
  const names = Object.keys(groups).filter((name) => name !== menuMetadataKey)
  const remaining = new Set(names)
  const order: unknown[] = Array.isArray(metadata?.categoryOrder) ? metadata.categoryOrder : []
  const categoryNames = [...order, ...names]
    .filter((name): name is string => typeof name === 'string' && remaining.delete(name))
  const hidden = new Set(Array.isArray(metadata?.hiddenCategories) ? metadata.hiddenCategories : [])
  const categories: Category[] = categoryNames.map((name, idx) => ({
    id: `${slugifyRu(name)}-${idx + 1}`,
    name,
    sortOrder: idx + 1,
    isHidden: hidden.has(name),
  }))

  const usedLocalIds = new Set<string>()
  const items: Item[] = categories.flatMap(({ id: catId, name: catName }) => {
    const arr: any[] = Array.isArray(groups[catName]) ? groups[catName].flat(Infinity).filter(Boolean) : []
    return arr.map((it: any, idx: number) => {
      const externalIdRaw = Number(it?.id)
      const externalId = Number.isFinite(externalIdRaw) ? externalIdRaw : undefined
      const baseId = `${catId}-${externalId ?? idx}`
      let localId = baseId
      let suffix = 1
      while (usedLocalIds.has(localId)) {
        localId = `${baseId}-${suffix}`
        suffix += 1
      }
      usedLocalIds.add(localId)

      const sortOrderRaw = Number(it?.sortOrder)
      const sortOrder = Number.isFinite(sortOrderRaw)
        ? sortOrderRaw
        : Number.isFinite(Number(it?.id))
          ? Number(it.id)
          : idx + 1

      return {
        id: localId,
        externalId,
        title: String(it.name ?? ''),
        description: Array.isArray(it.description) ? it.description : [],
        categoryId: catId,
        price: Number(it.price ?? 0),
        images: it.image
          ? [{ id: `img-${localId}`, url: String(it.image), alt: String(it.name ?? '') }]
          : [],
        isHidden: it.hidden === true,
        available: true,
        featured: false,
        sortOrder,
        status: 'published',
      }
    })
  })

  return {
    version: 1,
    lastUpdated: new Date().toISOString(),
    currency: 'RUB',
    categories,
    items,
  }
}

export function denormalizeToLegacy(data: NormalizedMenu): any {
  const out: Record<string, unknown> = Object.create(null)
  const sortedCategories = [...data.categories].sort((a, b) => a.sortOrder - b.sortOrder)
  const catsById = new Map(sortedCategories.map(c => [c.id, c.name]))
  const names = sortedCategories.map(({ name }) => name.trim())
  if (names.some((name) => !name || name === menuMetadataKey) || new Set(names).size !== names.length) {
    throw new Error('Названия категорий должны быть уникальными и непустыми')
  }

  const existingNumericIds = data.items
    .map((item) => Number(item.externalId))
    .filter((value) => Number.isFinite(value))
  let nextGeneratedId = existingNumericIds.length > 0 ? Math.max(...existingNumericIds) : 0
  const getNextGeneratedId = () => {
    nextGeneratedId += 1
    return nextGeneratedId
  }

  const compareItems = (a: Item, b: Item) => {
    const sa = Number(a.sortOrder ?? 0)
    const sb = Number(b.sortOrder ?? 0)
    if (sa !== sb) return sa - sb
    return a.id.localeCompare(b.id)
  }

  const categoryIds = [
    ...sortedCategories.map((c) => c.id),
    ...Array.from(
      new Set(
        data.items
          .map((item) => item.categoryId)
          .filter((categoryId) => !sortedCategories.some((category) => category.id === categoryId)),
      ),
    ),
  ]

  for (const categoryId of categoryIds) {
    const catName = catsById.get(categoryId) || categoryId
    const catItems = data.items
      .filter((item) => item.categoryId === categoryId)
      .sort(compareItems)

    const usedIdsInCategory = new Set<number>()
    out[catName] = catItems.map((item, index) => {
      const currentExternalId = Number(item.externalId)
      let legacyId = Number.isFinite(currentExternalId) ? currentExternalId : getNextGeneratedId()
      if (usedIdsInCategory.has(legacyId)) {
        legacyId = getNextGeneratedId()
      }
      usedIdsInCategory.add(legacyId)

      return {
        id: legacyId,
        name: item.title,
        price: item.price,
        description: item.description.filter((line) => typeof line === 'string' && line.trim()),
        image: item.images?.[0]?.url ?? '',
        sortOrder: index + 1,
        ...(item.isHidden ? { hidden: true } : {})
      }
    })
  }

  out[menuMetadataKey] = {
    categoryOrder: categoryIds.map((id) => catsById.get(id) ?? id),
    hiddenCategories: sortedCategories.filter(({ isHidden }) => isHidden).map(({ name }) => name),
  }
  return out
}
