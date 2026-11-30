import React from 'react'
import { catalogPrice, nextCatalogItemId } from '../../lib/catalogItems'
import { getFile, putFile, uploadAdminImage } from '../../lib/api'
import SimpleItemsEditor from '../../components/SimpleItemsEditor'
import SimpleAddItemSheet, { type SimpleItemDraft } from '../../components/SimpleAddItemSheet'
import Loader from '../../components/Loader/Loader'
import BottomActionBar from '../../components/BottomActionBar'
import { iosUi } from '../../styles/ios'
import { useAdminDraft } from '../../lib/useAdminDraft'
import { convertImageToWebp } from '../../lib/imageToWebp'

// Унифицированная строка редактора (поддержим лишние поля, чтобы не потерять их при сохранении)
type Row = {
  _key?: string
  id?: number
  name: string
  price?: number
  isHidden?: boolean
  image?: string | string[]
  description?: string[] // packages: includes[]; extras: note -> [string]
  // поля, которые не редактируем в этом простом редакторе, но сохраним как есть
  cost?: string
  note?: string
  includes?: string[]
}

type ServicePackagesObj = {
  packages?: any[]
  extras?: any[]
}

function toRows(obj: ServicePackagesObj) {
  const pkgs: Row[] = Array.isArray(obj?.packages)
    ? obj.packages.map((v: any, idx: number) => ({
        _key: v?.id ? String(v.id) : `pkg_${idx + 1}`,
        id: v?.id,
        name: v?.name ?? '',
        isHidden: v?.hidden === true,
        price: typeof v?.price === 'number' ? v.price : Number(v?.price ?? 0),
        image: Array.isArray(v?.images) ? v.images : (Array.isArray(v?.image) ? v.image : (typeof v?.image === 'string' ? v.image : (typeof v?.images === 'string' ? v.images : ''))),
        description: Array.isArray(v?.includes) ? v.includes : [],
        cost: typeof v?.cost === 'string' ? v.cost : undefined,
      }))
    : []

  const extras: Row[] = Array.isArray(obj?.extras)
    ? obj.extras.map((v: any, idx: number) => ({
        _key: v?.id ? String(v.id) : `extra_${idx + 1}`,
        id: v?.id,
        name: v?.name ?? '',
        isHidden: v?.hidden === true,
        price: typeof v?.price === 'number' ? v.price : Number(v?.price ?? 0),
        image: Array.isArray(v?.images) ? v.images : (Array.isArray(v?.image) ? v.image : (typeof v?.image === 'string' ? v.image : (typeof v?.images === 'string' ? v.images : ''))),
        description: Array.isArray(v?.includes)
          ? v.includes
          : (typeof v?.note === 'string' && v.note.length > 0 ? [v.note] : []),
        cost: typeof v?.cost === 'string' ? v.cost : undefined,
        note: typeof v?.note === 'string' ? v.note : undefined,
        includes: Array.isArray(v?.includes) ? v.includes : undefined,
      }))
    : []

  return { pkgs, extras }
}

function fromRows(pkgs: Row[], extras: Row[]): ServicePackagesObj {
  const packages = pkgs.map((r, idx) => {
    const imagesOrImage = Array.isArray(r.image)
      ? { images: (r.image as string[]).map(s => String(s)).filter(Boolean) }
      : { image: typeof r.image === 'string' ? r.image : '' }

    return {
      id: typeof r.id === 'number' ? r.id : generateId(idx),
      name: r.name ?? '',
      price: catalogPrice(r.name, r.price),
      ...(r.isHidden ? { hidden: true } : {}),
      includes: Array.isArray(r.description) ? r.description : [],
      cost: r.cost || `от ${r.price} р`,
      ...imagesOrImage,
    }
  })

  const extrasArr = extras.map((r, idx) => {
    const imagesOrImage = Array.isArray(r.image)
      ? { images: (r.image as string[]).map(s => String(s)).filter(Boolean) }
      : { image: typeof r.image === 'string' ? r.image : '' }

    return {
      id: typeof r.id === 'number' ? r.id : generateId(1000 + idx),
      name: r.name ?? '',
      price: catalogPrice(r.name, r.price),
      ...(r.isHidden ? { hidden: true } : {}),
      includes: Array.isArray(r.description) ? r.description : [],
      note: Array.isArray(r.description) ? r.description.join(', ') : (r.note ?? ''),
      cost: r.cost || `Услуга ${r.price}₽`,
      ...imagesOrImage,
    }
  })

  return { packages, extras: extrasArr }
}

function generateId(seed: number): number {
  return Number(String(Date.now()).slice(-6)) + seed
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

export default function ServicePackagesPage() {
  const [pkgs, setPkgs] = React.useState<Row[]>([])
  const [extras, setExtras] = React.useState<Row[]>([])
  const [loading, setLoading] = React.useState(true)
  const [error, setError] = React.useState<string | null>(null)
  const [saving, setSaving] = React.useState(false)
  const [uploadingImage, setUploadingImage] = React.useState(false)
  const [isAddDialogOpen, setIsAddDialogOpen] = React.useState(false)
  const [addingItem, setAddingItem] = React.useState(false)
  const { markSaved, notify, status } = useAdminDraft([pkgs, extras], saving || uploadingImage || addingItem)
  const [addMode, setAddMode] = React.useState<'package' | 'extra'>('package')
  const [newItemDraft, setNewItemDraft] = React.useState<SimpleItemDraft>(createEmptyDraft())
  const [newItemImageFile, setNewItemImageFile] = React.useState<File | null>(null)
  const [newItemImagePreviewUrl, setNewItemImagePreviewUrl] = React.useState('')

  const addDialogFileInputRef = React.useRef<HTMLInputElement>(null)
  const addDialogFormRef = React.useRef<HTMLFormElement>(null)

  React.useEffect(() => {
    ;(async () => {
      try {
        setLoading(true)
        const data = (await getFile('/servicePackages')) as ServicePackagesObj
        const { pkgs, extras } = toRows(data)
        setPkgs(pkgs)
        setExtras(extras)
        markSaved([pkgs, extras])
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

  function openAddDialog(mode: 'package' | 'extra') {
    setAddMode(mode)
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
          scope: 'service-packages',
          webpFile,
          fileStem: `${slugify(draft.name) || addMode}-${Date.now()}`,
        })
      }

      const id = nextCatalogItemId([...pkgs, ...extras].map((row) => row.id))
      const nextRow: Row = {
        _key: String(id),
        id,
        name: draft.name.trim(),
        price,
        image: imageUrl,
        description,
      }

      if (addMode === 'package') {
        setPkgs((prev) => [...prev, nextRow])
      } else {
        setExtras((prev) => [...prev, nextRow])
      }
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

  const delPkg = (idx: number) => setPkgs(prev => prev.filter((_, i) => i !== idx))
  const delExtra = (idx: number) => setExtras(prev => prev.filter((_, i) => i !== idx))

  async function onSave() {
    if (saving || uploadingImage) return
    setSaving(true)
    try {
      const payload = fromRows(pkgs, extras)
      await putFile('servicePackages.json', payload)
      markSaved([pkgs, extras])
      notify('Пакеты и услуги опубликованы')
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Не удалось опубликовать услуги', 'error')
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
    <div className="space-y-6 pb-2" style={{ fontFamily: iosFontFamily }}>
      <section className={`${iosPanel} p-3 md:p-4`}>
        <div className="flex items-center gap-2">
          <div className="text-[22px] leading-7 font-semibold tracking-[-0.01em] text-[#111827] dark:text-[#f2f2f7]">
            Пакеты услуг
          </div>
          <button
            className={`${iosPrimaryButton} md:min-w-[132px] ml-auto`}
            disabled={saving || uploadingImage}
            onClick={() => openAddDialog('package')}
          >
            Добавить пакет
          </button>
        </div>
      </section>

      <SimpleItemsEditor
        disabled={saving || uploadingImage}
        onUploadStateChange={setUploadingImage}
        rows={pkgs}
        setRows={setPkgs}
        showVisibility
        onDeleteRow={delPkg}
        enableImageUpload={true}
        uploadScope="service-packages"
        iosStyles={true}
      />

      <section className={`${iosPanel} p-3 md:p-4`}>
        <div className="flex items-center gap-2">
          <div className="text-[20px] leading-6 font-semibold tracking-[-0.01em] text-[#111827] dark:text-[#f2f2f7]">
            Сопутствующие услуги
          </div>
          <button
            className={`${iosPrimaryButton} md:min-w-[132px] ml-auto`}
            disabled={saving || uploadingImage}
            onClick={() => openAddDialog('extra')}
          >
            Добавить услугу
          </button>
        </div>
      </section>

      <SimpleItemsEditor
        disabled={saving || uploadingImage}
        onUploadStateChange={setUploadingImage}
        rows={extras}
        setRows={setExtras}
        showVisibility
        onDeleteRow={delExtra}
        enableImageUpload={true}
        uploadScope="service-packages"
        iosStyles={true}
      />
      <SimpleAddItemSheet
        open={isAddDialogOpen}
        onDismiss={closeAddDialog}
        title={addMode === 'package' ? 'Новый пакет' : 'Новая услуга'}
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
