import React from 'react';
import { catalogPrice } from '../../lib/catalogItems';
import { getMenu, saveMenu, uploadMenuImage } from '../../lib/api';
import type { NormalizedMenu, Item } from '../../lib/types';
import Loader from '../../components/Loader/Loader';
import BottomActionBar from '../../components/BottomActionBar';
import { useConfirm } from '../../components/ConfirmProvider';
import { IoSearch } from 'react-icons/io5';
import { HiChevronDown, HiOutlineCamera } from 'react-icons/hi';
import OrderButtons, { moveEntry } from '../../components/OrderButtons';
import { convertImageToWebp } from '../../lib/imageToWebp';
import AddItemSheet from './components/AddItemSheet';
import { iosUi } from '../../styles/ios';
import { useAdminDraft } from '../../lib/useAdminDraft';

function compareItems(a: Item, b: Item) {
  const sa = Number(a.sortOrder ?? 0)
  const sb = Number(b.sortOrder ?? 0)
  if (sa !== sb) return sa - sb
  return a.id.localeCompare(b.id)
}

type NewItemDraft = {
  categoryId: string
  title: string
  price: string
  description: string
}

function createEmptyDraft(categoryId: string): NewItemDraft {
  return {
    categoryId,
    title: '',
    price: '',
    description: '',
  }
}

export default function MenuPage() {
  const confirmDialog = useConfirm()
  const [data, setData] = React.useState<NormalizedMenu | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [filter, setFilter] = React.useState<string>('all');
  const [query, setQuery] = React.useState<string>('');
  const [saving, setSaving] = React.useState(false);
  const [openItemId, setOpenItemId] = React.useState<string | null>(null);
  const [newItemCategoryId, setNewItemCategoryId] = React.useState<string>('');
  const [isAddDialogOpen, setIsAddDialogOpen] = React.useState(false)
  const [newItemDraft, setNewItemDraft] = React.useState<NewItemDraft>(createEmptyDraft(''))
  const [newItemImageFile, setNewItemImageFile] = React.useState<File | null>(null)
  const [newItemImagePreviewUrl, setNewItemImagePreviewUrl] = React.useState<string>('')
  const [addingItem, setAddingItem] = React.useState(false)
  const { markSaved, notify, clearFeedback, status } = useAdminDraft([data], saving || addingItem)

  const fileInputRef = React.useRef<HTMLInputElement>(null)
  const addDialogFileInputRef = React.useRef<HTMLInputElement>(null)
  const addDialogFormRef = React.useRef<HTMLFormElement>(null)
  const [uploadingId, setUploadingId] = React.useState<string | null>(null)

  React.useEffect(() => {
    (async () => {
      try {
        setLoading(true);
        const res = await getMenu();
        setData(res);
        markSaved([res]);
      } catch (e: any) {
        setError(e?.message || 'Ошибка загрузки меню');
      } finally {
        setLoading(false);
      }
    })();
  }, [markSaved]);

  const cats = React.useMemo(
    () => [...(data?.categories ?? [])].sort((a, b) => a.sortOrder - b.sortOrder),
    [data?.categories],
  )
  const categoryOrder = new Map(cats.map(({ id }, index) => [id, index]))
  const categoriesById = new Map(cats.map((category) => [category.id, category]))

  React.useEffect(() => {
    if (!cats.length) {
      setNewItemCategoryId('')
      setNewItemDraft(createEmptyDraft(''))
      setNewItemImageFile(null)
      return
    }
    setNewItemCategoryId((prev) => {
      if (prev && cats.some((cat) => cat.id === prev)) return prev
      return cats[0].id
    })
  }, [cats])

  React.useEffect(() => {
    if (filter !== 'all') setNewItemCategoryId(filter)
  }, [filter])

  React.useEffect(() => {
    if (!isAddDialogOpen) return
    setNewItemDraft((prev) => {
      if (prev.categoryId && cats.some((cat) => cat.id === prev.categoryId)) return prev
      const fallbackCategoryId = newItemCategoryId || cats[0]?.id || ''
      return { ...prev, categoryId: fallbackCategoryId }
    })
  }, [cats, isAddDialogOpen, newItemCategoryId])

  React.useEffect(() => {
    if (!newItemImageFile) {
      setNewItemImagePreviewUrl('')
      return
    }
    const nextPreviewUrl = URL.createObjectURL(newItemImageFile)
    setNewItemImagePreviewUrl(nextPreviewUrl)
    return () => URL.revokeObjectURL(nextPreviewUrl)
  }, [newItemImageFile])

  const categoryPositions = React.useMemo(() => {
    const positions = new Map<string, { index: number; total: number }>()
    if (!data) return positions

    const grouped = new Map<string, Item[]>()
    for (const item of data.items) {
      if (!grouped.has(item.categoryId)) grouped.set(item.categoryId, [])
      grouped.get(item.categoryId)!.push(item)
    }
    for (const entries of grouped.values()) {
      const ordered = [...entries].sort(compareItems)
      ordered.forEach((item, index) => {
        positions.set(item.id, { index, total: ordered.length })
      })
    }
    return positions
  }, [data])

  function getNextExternalId(items: Item[]): number {
    let maxExternalId = 0
    for (const item of items) {
      const value = Number(item.externalId)
      if (Number.isFinite(value)) maxExternalId = Math.max(maxExternalId, value)
    }
    return maxExternalId + 1
  }

  function getNextSortOrder(items: Item[], categoryId: string): number {
    let maxSortOrder = 0
    for (const item of items) {
      if (item.categoryId !== categoryId) continue
      const value = Number(item.sortOrder ?? 0)
      if (Number.isFinite(value)) maxSortOrder = Math.max(maxSortOrder, value)
    }
    return maxSortOrder + 1
  }

  function normalizeCategorySortOrder(items: Item[], categoryId: string): Item[] {
    const ordered = items.filter((item) => item.categoryId === categoryId).sort(compareItems)
    const nextSortMap = new Map(ordered.map((item, index) => [item.id, index + 1]))
    return items.map((item) =>
      item.categoryId === categoryId ? { ...item, sortOrder: nextSortMap.get(item.id) ?? 0 } : item,
    )
  }

  function updateItem(id: string, patch: Partial<Item>) {
    clearFeedback()
    setData((current) => current && ({
      ...current,
      items: current.items.map((item) => item.id === id ? { ...item, ...patch } : item),
    }))
  }

  function deleteItem(id: string) {
    clearFeedback()
    setData((current) => current && ({
      ...current,
      items: current.items.filter((item) => item.id !== id),
    }))
  }

  function openAddDialog() {
    if (!newItemCategoryId) return
    setNewItemDraft(createEmptyDraft(newItemCategoryId))
    setNewItemImageFile(null)
    if (addDialogFileInputRef.current) addDialogFileInputRef.current.value = ''
    setIsAddDialogOpen(true)
  }

  function closeAddDialog() {
    setIsAddDialogOpen(false)
    setNewItemImageFile(null)
    if (addDialogFileInputRef.current) addDialogFileInputRef.current.value = ''
  }

  function triggerPickAddItemImage() {
    addDialogFileInputRef.current?.click()
  }

  function handleAddItemImageChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0] ?? null
    setNewItemImageFile(file)
  }

  async function addItemFromDraft(draft: NewItemDraft) {
    if (!data || !draft.categoryId || addingItem) return
    setAddingItem(true)
    try {
      const externalId = getNextExternalId(data.items)
      const sortOrder = getNextSortOrder(data.items, draft.categoryId)
      const price = catalogPrice(draft.title, draft.price)
      const description = draft.description
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)

      let images: Item['images'] = []
      if (newItemImageFile) {
        const webpFile = await convertImageToWebp(newItemImageFile)
        const uploadedUrl = await uploadMenuImage({
          webpFile,
          fileStem: `image-${String(externalId)}`,
        })
        images = [{ id: `img-${draft.categoryId}-${externalId}`, url: uploadedUrl }]
      }

      const newItem: Item = {
        id: `${draft.categoryId}-${externalId}-${Date.now()}`,
        externalId,
        title: draft.title.trim(),
        description,
        categoryId: draft.categoryId,
        price,
        images,
        available: true,
        featured: false,
        sortOrder,
        status: 'published',
      }
      setData({
        ...data,
        items: [...data.items, newItem],
      })
      clearFeedback()
      setFilter(draft.categoryId)
      setQuery('')
      setNewItemCategoryId(draft.categoryId)
      closeAddDialog()
    } catch (err: unknown) {
      console.error(err)
      const message = err instanceof Error ? err.message : 'Ошибка добавления товара'
      alert(message)
    } finally {
      setAddingItem(false)
    }
  }

  async function onAddItemSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    await addItemFromDraft(newItemDraft)
  }

  function moveItemWithinCategory(id: string, direction: -1 | 1) {
    if (!data) return
    const current = data.items.find((item) => item.id === id)
    if (!current) return

    const inCategory = data.items.filter((item) => item.categoryId === current.categoryId).sort(compareItems)
    const index = inCategory.findIndex((item) => item.id === id)
    if (index < 0) return
    const reordered = moveEntry(inCategory, index, direction)
    clearFeedback()
    const nextSortMap = new Map(reordered.map((item, itemIndex) => [item.id, itemIndex + 1]))

    setData({
      ...data,
      items: data.items.map((item) =>
        item.categoryId === current.categoryId
          ? { ...item, sortOrder: nextSortMap.get(item.id) ?? item.sortOrder }
          : item,
      ),
    })
  }

  function moveItemToCategory(id: string, targetCategoryId: string) {
    if (!data || !targetCategoryId) return
    const current = data.items.find((item) => item.id === id)
    if (!current || current.categoryId === targetCategoryId) return

    const hasIdConflict =
      typeof current.externalId === 'number' &&
      data.items.some(
        (item) =>
          item.id !== id &&
          item.categoryId === targetCategoryId &&
          typeof item.externalId === 'number' &&
          item.externalId === current.externalId,
      )

    const nextExternalId = hasIdConflict ? getNextExternalId(data.items) : current.externalId
    const targetSortOrder = getNextSortOrder(
      data.items.filter((item) => item.id !== id),
      targetCategoryId,
    )

    let nextItems = data.items.map((item) =>
      item.id === id
        ? {
            ...item,
            categoryId: targetCategoryId,
            sortOrder: targetSortOrder,
            externalId: nextExternalId,
          }
        : item,
    )
    nextItems = normalizeCategorySortOrder(nextItems, current.categoryId)
    nextItems = normalizeCategorySortOrder(nextItems, targetCategoryId)
    clearFeedback()

    setData({
      ...data,
      items: nextItems,
    })
  }

  function triggerPickImage(id: string) {
    if (saving) return
    setUploadingId(id)
    fileInputRef.current?.click()
  }

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    const currentUploadingId = uploadingId
    if (!file || !currentUploadingId || !data || saving) return
    try {
      setSaving(true)
      const item = data.items.find((it) => it.id === currentUploadingId)
      if (!item) throw new Error('Не найден товар для загрузки')

      const webpFile = await convertImageToWebp(file)
      const fileStem = `image-${String(item.externalId ?? item.sortOrder ?? item.id)}`
      const uploadedUrl = await uploadMenuImage({
        webpFile,
        fileStem,
      })
      const imageId = item?.images?.[0]?.id ?? `img-${item.id}`
      updateItem(currentUploadingId, { images: [{ id: imageId, url: uploadedUrl }] })
    } catch (err: unknown) {
      console.error(err)
      const message = err instanceof Error ? err.message : 'Ошибка загрузки изображения'
      alert(message)
    } finally {
      setSaving(false)
      setUploadingId(null)
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  const confirmDelete = async (id: string) => {
    const item = data?.items.find((i) => i.id === id);
    const name = item?.title && item.title.trim() !== '' ? item.title : 'новое блюдо';
    const confirmed = await confirmDialog({
      title: 'Удалить блюдо',
      message: `Вы действительно хотите удалить ${name}? Позиция исчезнет с сайта после публикации.`,
      confirmText: 'Удалить',
      tone: 'danger',
    })
    if (confirmed) deleteItem(id)
  };

  async function onSave() {
    if (!data || saving) return
    setSaving(true)
    clearFeedback()
    try {
      data.items.forEach((item) => catalogPrice(item.title, item.price))
      await saveMenu(data)
      markSaved([data])
      notify('Фуршетное меню опубликовано')
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Не удалось опубликовать меню', 'error')
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <Loader />;
  if (error) {
    return (
      <div className="rounded-2xl border border-red-500/20 bg-red-50/80 px-4 py-3 text-sm text-red-700 dark:border-red-400/20 dark:bg-red-900/20 dark:text-red-300">
        {error}
      </div>
    )
  }
  if (!data) return null;

  const q = query.trim().toLocaleLowerCase('ru')
  const items = data.items
    .filter((item) => (filter === 'all' || item.categoryId === filter) && item.title.toLocaleLowerCase('ru').includes(q))
    .sort((a, b) => (categoryOrder.get(a.categoryId) ?? 0) - (categoryOrder.get(b.categoryId) ?? 0) || compareItems(a, b))

  function updateCategory(id: string, patch: Partial<NormalizedMenu['categories'][number]>) {
    clearFeedback()
    setData((current) => current && ({
      ...current,
      categories: current.categories.map((category) => category.id === id ? { ...category, ...patch } : category),
    }))
  }

  function moveCategory(index: number, direction: -1 | 1) {
    clearFeedback()
    setData((current) => current && ({
      ...current,
      categories: moveEntry(cats, index, direction).map((category, index) => ({ ...category, sortOrder: index + 1 })),
    }))
  }

  return (
    <>
      <fieldset className="min-w-0 space-y-4" disabled={saving}>
        <legend className="sr-only">Редактирование фуршетного меню</legend>
        <div className="grid min-w-0 gap-2 md:grid-cols-[minmax(0,1fr)_minmax(0,0.7fr)_auto]">
          <div className="relative min-w-0">
            <IoSearch className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-500" size={18} aria-hidden />
            <input type="search" aria-label="Поиск по названию" placeholder="Поиск по названию" value={query}
              className={`${iosUi.input} !pl-11`} onChange={(event) => setQuery(event.target.value)} />
          </div>
          <select aria-label="Фильтр по категории" className={iosUi.input} value={filter}
            onChange={(event) => setFilter(event.target.value)}>
            <option value="all">Все категории</option>
            {cats.map((category) => (
              <option key={category.id} value={category.id}>{category.name}{category.isHidden ? ' (скрыта)' : ''}</option>
            ))}
          </select>
          <button type="button" className={iosUi.primaryButton} onClick={openAddDialog}
            disabled={!newItemCategoryId}>
            Добавить блюдо
          </button>
        </div>

        {cats.length > 0 && (
          <details className={`${iosUi.panel} px-3 sm:px-4`}>
            <summary className="cursor-pointer py-3 font-semibold">Категории меню</summary>
            <ul className="divide-y divide-black/10 border-t border-black/10 dark:divide-white/10 dark:border-white/10">
              {cats.map((category, index) => (
                <li key={category.id} className="grid gap-2 py-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
                  <input className={iosUi.inputCompact} aria-label={`Название категории «${category.name}»`}
                    value={category.name} onChange={(event) => updateCategory(category.id, { name: event.target.value })} />
                  <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
                    <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-sm">
                      <input type="checkbox" className="h-5 w-5 shrink-0 accent-[#0a84ff]"
                        aria-label={`Показывать категорию «${category.name}»`} checked={!category.isHidden}
                        onChange={(event) => updateCategory(category.id, { isHidden: !event.target.checked })} />
                      На сайте
                    </label>
                    <OrderButtons name={category.name} index={index} total={cats.length}
                      onMove={(direction) => moveCategory(index, direction)} />
                  </div>
                </li>
              ))}
            </ul>
          </details>
        )}

        <section aria-label="Блюда">
          {items.length === 0 ? (
            <p className="py-4 text-sm text-slate-600 dark:text-slate-300">
              {q ? 'По этому запросу ничего не найдено.' : 'В этой категории пока нет блюд.'}
            </p>
          ) : (
            <ul className={`${iosUi.panel} divide-y divide-black/10 overflow-hidden dark:divide-white/10`}>
              {items.map((item) => {
                const position = categoryPositions.get(item.id)
                const category = categoriesById.get(item.categoryId)
                const image = item.images[0]
                const itemTitle = item.title || 'Блюдо без названия'
                const expanded = openItemId === item.id
                const detailsId = `dish-${item.id}`

                return (
                  <li key={item.id} className="min-w-0 px-3 py-2 sm:px-4">
                    <div className="grid gap-1 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:gap-4">
                      <button type="button" aria-expanded={expanded}
                        aria-controls={expanded ? detailsId : undefined}
                        className="flex min-h-12 min-w-0 items-center gap-3 rounded-lg py-1 text-left"
                        onClick={() => setOpenItemId(expanded ? null : item.id)}>
                        {image?.url && <img src={image.url} alt="" loading="lazy"
                          className="h-10 w-10 shrink-0 rounded-lg object-cover" />}
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm font-semibold [overflow-wrap:anywhere]">{itemTitle}</span>
                          <span className="block text-[12px] text-slate-600 [overflow-wrap:anywhere] dark:text-slate-300">
                            {item.price} ₽ · {category?.name}{category?.isHidden ? ' · Категория скрыта' : ''}
                          </span>
                        </span>
                        <HiChevronDown size={20} className={expanded ? 'shrink-0 rotate-180' : 'shrink-0'} aria-hidden />
                      </button>
                      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
                        <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-sm">
                          <input type="checkbox" className="h-5 w-5 shrink-0 accent-[#0a84ff]"
                            aria-label={`Показывать блюдо «${itemTitle}»`} checked={!item.isHidden}
                            onChange={(event) => updateItem(item.id, { isHidden: !event.target.checked })} />
                          На сайте
                        </label>
                        <OrderButtons name={itemTitle} index={position?.index ?? -1} total={position?.total ?? 0}
                          onMove={(direction) => moveItemWithinCategory(item.id, direction)} />
                      </div>
                    </div>
                    {expanded && (
                      <div id={detailsId} className="mt-2 grid gap-3 border-t border-black/10 py-3 dark:border-white/10 sm:grid-cols-2">
                        <label className="grid gap-1 text-sm">
                          Название
                          <input className={iosUi.inputCompact} value={item.title}
                            onChange={(event) => updateItem(item.id, { title: event.target.value })} />
                        </label>
                        <label className="grid gap-1 text-sm">
                          Цена, ₽
                          <input type="number" min="0" step="0.01" className={iosUi.inputCompact} value={item.price}
                            onChange={(event) => updateItem(item.id, { price: Number(event.target.value) })} />
                        </label>
                        <label className="grid min-w-0 gap-1 text-sm">
                          Категория
                          <select className={iosUi.inputCompact} value={item.categoryId}
                            onChange={(event) => moveItemToCategory(item.id, event.target.value)}>
                            {cats.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
                          </select>
                        </label>
                        <label className="grid min-w-0 gap-1 text-sm">
                          Ссылка на фото
                          <input type="url" className={iosUi.inputCompact} value={image?.url ?? ''}
                            onChange={(event) => updateItem(item.id, {
                              images: [{ id: image?.id ?? `img-${item.id}`, url: event.target.value }],
                            })} />
                        </label>
                        <label className="grid gap-1 text-sm sm:col-span-2">
                          Описание
                          <textarea rows={3} className={`${iosUi.inputCompact} resize-y`} value={item.description.join('\n')}
                            onChange={(event) => updateItem(item.id, { description: event.target.value.split('\n') })} />
                        </label>
                        <div className="flex flex-wrap justify-between gap-2 sm:col-span-2">
                          <button type="button" className={`${iosUi.subtleButton} min-h-11 gap-2`} onClick={() => triggerPickImage(item.id)}>
                            <HiOutlineCamera size={18} aria-hidden /> Загрузить фото
                          </button>
                          <button type="button" className={`${iosUi.dangerButton} min-h-11`} onClick={() => void confirmDelete(item.id)}>
                            Удалить блюдо
                          </button>
                        </div>
                      </div>
                    )}
                  </li>
                )
              })}
            </ul>
          )}
        </section>
      </fieldset>

      <AddItemSheet
        open={isAddDialogOpen}
        onDismiss={closeAddDialog}
        formRef={addDialogFormRef}
        onSubmit={onAddItemSubmit}
        cats={cats}
        draft={newItemDraft}
        onCategoryChange={(value) => setNewItemDraft((prev) => ({ ...prev, categoryId: value }))}
        onTitleChange={(value) => setNewItemDraft((prev) => ({ ...prev, title: value }))}
        onPriceChange={(value) => setNewItemDraft((prev) => ({ ...prev, price: value }))}
        onDescriptionChange={(value) => setNewItemDraft((prev) => ({ ...prev, description: value }))}
        addingItem={addingItem}
        onPickImage={triggerPickAddItemImage}
        imageFile={newItemImageFile}
        imagePreviewUrl={newItemImagePreviewUrl}
        fileInputRef={addDialogFileInputRef}
        onImageChange={handleAddItemImageChange}
      />
      {!isAddDialogOpen ? (
        <BottomActionBar
          text={saving ? 'Публикуем…' : 'Опубликовать на сайте'}
          onClick={onSave}
          status={status}
          disabled={saving}
          loading={saving}
        />
      ) : null}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleFileChange}
      />
    </>
  );
}
