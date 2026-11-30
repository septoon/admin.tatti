import React from 'react'
import { catalogPrice, nextCatalogItemId, orderedCatalogEntries } from '../../lib/catalogItems'
import { getSeasonalCatalog, putFile, uploadAdminImage } from '../../lib/api'
import SimpleItemsEditor, { type Item } from '../../components/SimpleItemsEditor'
import SimpleAddItemSheet, { type SimpleItemDraft } from '../../components/SimpleAddItemSheet'
import Loader from '../../components/Loader/Loader'
import BottomActionBar from '../../components/BottomActionBar'
import { iosUi } from '../../styles/ios'
import { useAdminDraft } from '../../lib/useAdminDraft'
import { convertImageToWebp } from '../../lib/imageToWebp'

type Row = Item & {
  _key: string
  id: number
  weight?: number
  weights?: { weight: number; price: number }[]
}

function easterObjectToRows(obj: any): Row[] {
  if (!obj || typeof obj !== 'object') return []
  return orderedCatalogEntries(obj).map(([key, v]: any, index) => {
    // price: если есть weights[], берём первую цену, иначе обычную price
    const priceFromWeights = Array.isArray(v?.weights) && v.weights.length > 0 ? Number(v.weights[0]?.price ?? 0) : undefined
    return {
      _key: key,
      id: v?.id ?? (Date.now() + index),
      name: v?.name ?? '',
      price: priceFromWeights ?? Number(v?.price ?? 0),
      weight: v?.weight,
      weights: Array.isArray(v?.weights) ? v.weights : undefined,
      image: v?.images ?? v?.image ?? '',
      isHidden: v?.hidden === true,
      description: Array.isArray(v?.description) ? v.description : [],
    }
  })
}

// Массив строк редактора -> объект формата easter.json
function rowsToEasterObject(rows: Row[]): Record<string, any> {
  const out: Record<string, any> = Object.create(null)
  rows.forEach((r, index) => {
    const price = catalogPrice(r.name, r.price)
    out[r._key] = {
      id: r.id,
      sortOrder: index + 1,
      ...(r.isHidden ? { hidden: true } : {}),
      name: r.name ?? '',
      price,
      weight: r.weight,
      weights: r.weights?.map((variant, index) => index === 0 ? { ...variant, price } : variant),
      description: Array.isArray(r.description) ? r.description : [],
      ...(Array.isArray(r.image) ? { images: r.image.map((url) => url.trim()).filter(Boolean) } : { image: r.image ?? '' }),
    }
  })
  return out
}

function slugify(s: string): string {
  return (s || '')
    .toString()
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9\-]+/g, '')
    .replace(/\-+/g, '-')
    .replace(/^-+|-+$/g, '')
}

function createEmptyDraft(): SimpleItemDraft {
  return {
    name: '',
    price: '',
    description: '',
    imageUrl: '',
  }
}

export default function EasterPage() {
  const [rows, setRows] = React.useState<Row[]>([])
  const [loading, setLoading] = React.useState(true)
  const [error, setError] = React.useState<string | null>(null)
  const [saving, setSaving] = React.useState(false)
  const [uploadingImage, setUploadingImage] = React.useState(false)
  const [isAddDialogOpen, setIsAddDialogOpen] = React.useState(false)
  const [addingItem, setAddingItem] = React.useState(false)
  const { markSaved, notify, status } = useAdminDraft([rows], saving || uploadingImage || addingItem)
  const [newItemDraft, setNewItemDraft] = React.useState<SimpleItemDraft>(createEmptyDraft())
  const [newItemImageFile, setNewItemImageFile] = React.useState<File | null>(null)
  const [newItemImagePreviewUrl, setNewItemImagePreviewUrl] = React.useState('')

  const addDialogFileInputRef = React.useRef<HTMLInputElement>(null)
  const addDialogFormRef = React.useRef<HTMLFormElement>(null)

  React.useEffect(() => {
    ;(async () => {
      try {
        setLoading(true)
        const data = await getSeasonalCatalog('easter')
        const loaded = easterObjectToRows(data)
        setRows(loaded)
        markSaved([loaded])
      } catch (e: any) {
        setError(e?.message || 'Ошибка загрузки')
      } finally {
        setLoading(false)
      }
    })()
  }, [markSaved])

  React.useEffect(() => {
    if (!newItemImageFile) {
      setNewItemImagePreviewUrl('')
      return
    }
    const nextPreviewUrl = URL.createObjectURL(newItemImageFile)
    setNewItemImagePreviewUrl(nextPreviewUrl)
    return () => URL.revokeObjectURL(nextPreviewUrl)
  }, [newItemImageFile])

  function openAddDialog() {
    setNewItemDraft(createEmptyDraft())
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

  async function addRowFromDraft(draft: SimpleItemDraft) {
    if (addingItem) return
    setAddingItem(true)
    try {
      const price = catalogPrice(draft.name, draft.price)
      const description = draft.description
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)

      let imageUrl = draft.imageUrl.trim()
      if (newItemImageFile) {
        const webpFile = await convertImageToWebp(newItemImageFile)
        imageUrl = await uploadAdminImage({
          scope: 'easter',
          webpFile,
          fileStem: `${slugify(draft.name) || 'easter'}-${Date.now()}`,
        })
      }

      setRows((prev) => {
        const id = nextCatalogItemId(prev.flatMap((row) => [row.id, row._key]))
        return [...prev, {
          _key: String(id),
          id,
          name: draft.name.trim(),
          price,
          image: imageUrl,
          description,
        }]
      })
      closeAddDialog()
    } catch (e: any) {
      alert('Ошибка добавления: ' + (e?.message || 'unknown'))
    } finally {
      setAddingItem(false)
    }
  }

  async function onAddItemSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    await addRowFromDraft(newItemDraft)
  }

  function onMainButtonClick() {
    if (isAddDialogOpen) {
      addDialogFormRef.current?.requestSubmit()
      return
    }
    void onSave()
  }

  const deleteRow = (idx: number) => setRows(prev => prev.filter((_, i) => i !== idx))

  async function onSave() {
    if (saving || uploadingImage) return
    setSaving(true)
    try {
      const payload = rowsToEasterObject(rows)
      await putFile('easter.json', payload)
      markSaved([rows])
      notify('Пасхальное меню опубликовано')
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Не удалось сохранить изменения', 'error')
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <Loader />
  if (error) {
    return (
      <div className="rounded-2xl border border-red-500/20 bg-red-50/80 px-4 py-3 text-sm text-red-700 dark:border-red-400/20 dark:bg-red-900/20 dark:text-red-300">
        {error}
      </div>
    )
  }

  const iosFontFamily = iosUi.fontFamily
  const iosPanel = iosUi.panel
  const iosPrimaryButton = iosUi.primaryButtonLarge

  return (
    <div className="space-y-4 pb-2" style={{ fontFamily: iosFontFamily }}>
      <section className={`${iosPanel} p-3 md:p-4`}>
        <div className="flex items-center gap-2">
          <div className="text-[22px] leading-7 font-semibold tracking-[-0.01em] text-[#111827] dark:text-[#f2f2f7]">
            Пасха
          </div>
          <button
            className={`${iosPrimaryButton} md:min-w-[132px] ml-auto`}
            disabled={saving || uploadingImage}
            onClick={openAddDialog}
          >
            Добавить блюдо
          </button>
        </div>
      </section>
      <SimpleItemsEditor
        disabled={saving || uploadingImage}
        onUploadStateChange={setUploadingImage}
        rows={rows}
        setRows={setRows}
        showVisibility
        onDeleteRow={deleteRow}
        enableImageUpload={true}
        uploadScope="easter"
        iosStyles={true}
      />
      <SimpleAddItemSheet
        open={isAddDialogOpen}
        onDismiss={closeAddDialog}
        title="Новое блюдо"
        formRef={addDialogFormRef}
        onSubmit={onAddItemSubmit}
        draft={newItemDraft}
        onNameChange={(value) => setNewItemDraft((prev) => ({ ...prev, name: value }))}
        onPriceChange={(value) => setNewItemDraft((prev) => ({ ...prev, price: value }))}
        onDescriptionChange={(value) => setNewItemDraft((prev) => ({ ...prev, description: value }))}
        onImageUrlChange={(value) => setNewItemDraft((prev) => ({ ...prev, imageUrl: value }))}
        onPickImage={triggerPickAddItemImage}
        imageFile={newItemImageFile}
        imagePreviewUrl={newItemImagePreviewUrl}
        fileInputRef={addDialogFileInputRef}
        onImageChange={handleAddItemImageChange}
        submitting={addingItem}
      />
      {!isAddDialogOpen ? (
        <BottomActionBar
          text={uploadingImage ? 'Загрузка фото…' : saving ? 'Публикация…' : 'Опубликовать на сайте'}
          onClick={onMainButtonClick}
          status={status}
          disabled={saving || uploadingImage}
          loading={saving || uploadingImage}
        />
      ) : null}
    </div>
  )
}
