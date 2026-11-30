import React from 'react'
import { getFile, putFile } from '../../lib/api'
import SimpleItemsEditor from '../../components/SimpleItemsEditor'
import Loader from '../../components/Loader/Loader'
import BottomActionBar from '../../components/BottomActionBar'
import { iosUi } from '../../styles/ios'
import { useAdminDraft } from '../../lib/useAdminDraft'

// Строка редактора для INFO (используем только image, остальные поля игнорируются при сохранении)
type Row = {
  image?: string
  name?: string
  price?: number
  description?: string[]
}

// Объект info.json -> массив для редактора
function infoObjectToRows(obj: any): Row[] {
  const images: string[] = Array.isArray(obj?.info?.images) ? obj.info.images : []
  return images.map((url: string) => ({ image: url, name: '', price: 0, description: [] }))
}

// Массив редактора -> объект info.json
function rowsToInfoObject(rows: Row[]): any {
  const images = (Array.isArray(rows) ? rows : [])
    .map((r) => (typeof r.image === 'string' ? r.image.trim() : ''))
    .filter(Boolean)
  return { info: { images } }
}

export default function InfoPage() {
  const [rows, setRows] = React.useState<Row[]>([])
  const [loading, setLoading] = React.useState(true)
  const [error, setError] = React.useState<string | null>(null)
  const [saving, setSaving] = React.useState(false)
  const { markSaved, notify, status } = useAdminDraft([rows], saving)

  React.useEffect(() => {
    ;(async () => {
      try {
        setLoading(true)
        const data = await getFile('/info')
        const loaded = infoObjectToRows(data)
        setRows(loaded)
        markSaved([loaded])
      } catch (e: any) {
        setError(e?.message || 'Ошибка загрузки')
      } finally {
        setLoading(false)
      }
    })()
  }, [markSaved])

  const addRow = () => {
    setRows((prev) => [...prev, { image: '', name: '', price: 0, description: [] }])
  }
  const deleteRow = (idx: number) => setRows((prev) => prev.filter((_, i) => i !== idx))

  async function onSave() {
    setSaving(true)
    try {
      const payload = rowsToInfoObject(rows)
      await putFile('info.json', payload)
      markSaved([rows])
      notify('Информация сохранена')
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
  const iosPrimaryButton = iosUi.primaryButton

  return (
    <div className="space-y-4 pb-2" style={{ fontFamily: iosFontFamily }}>
      <section className={`${iosPanel} p-3 md:p-4`}>
        <div className="flex items-center gap-2">
          <div className="text-[22px] leading-7 font-semibold tracking-[-0.01em] text-[#111827] dark:text-[#f2f2f7]">
            Инфо
          </div>
          <button onClick={addRow} className={`${iosPrimaryButton} ml-auto`}>
            + Картинка
          </button>
        </div>
      </section>
      {/* Используем универсальный редактор, но фактически редактируем только поле image */}
      <SimpleItemsEditor
        rows={rows}
        setRows={setRows}
        onDeleteRow={deleteRow}
        enableImageUpload={true}
        uploadScope="info"
        iosStyles={true}
      />
      <div className={`${iosPanel} px-4 py-3 text-xs text-[#6b7280] dark:text-[#8e8e93]`}>
        Совет: редактируй только колонку <b>Картинка (URL)</b>. Остальные поля будут проигнорированы при сохранении.
      </div>
      <BottomActionBar text={saving ? 'Сохранение...' : 'Сохранить'} onClick={onSave} status={status} disabled={saving} loading={saving} />
    </div>
  )
}
