import React from 'react'
import BottomActionBar from '../../components/BottomActionBar'
import Loader from '../../components/Loader/Loader'
import OrderButtons, { moveEntry } from '../../components/OrderButtons'
import { getSiteNavigation, saveSiteNavigation } from '../../lib/api'
import { siteLinks } from '../../lib/siteNavigation'
import type { SiteNavigationItem } from '../../lib/siteNavigation'
import { iosUi } from '../../styles/ios'
import { useAdminDraft } from '../../lib/useAdminDraft'

export default function SiteNavigationPage() {
  const [items, setItems] = React.useState<SiteNavigationItem[] | null>(null)
  const [error, setError] = React.useState('')
  const [saving, setSaving] = React.useState(false)
  const { markSaved, notify, clearFeedback, status } = useAdminDraft([items], saving)

  React.useEffect(() => {
    let active = true
    getSiteNavigation().then(
      (data) => { if (active) { setItems(data); markSaved([data]) } },
      () => { if (active) setError('Не удалось загрузить меню сайта. Обновите страницу и попробуйте снова.') },
    )
    return () => { active = false }
  }, [markSaved])

  if (error) return <p role="alert" className="text-sm text-red-700 dark:text-red-300">{error}</p>
  if (!items) return <Loader />

  function update(next: SiteNavigationItem[]) {
    setItems(next)
    clearFeedback()
  }

  async function publish() {
    if (!items || saving) return
    setSaving(true)
    clearFeedback()
    try {
      await saveSiteNavigation(items)
      markSaved([items])
      notify('Меню сайта опубликовано')
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Не удалось опубликовать меню сайта', 'error')
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <p className="mb-4 text-sm text-slate-600 dark:text-slate-300">
        Выберите пункты для меню сайта и расставьте их в нужном порядке.
      </p>
      <fieldset disabled={saving} className={`${iosUi.panel} min-w-0 px-3 sm:px-5`}>
        <legend className="sr-only">Пункты меню сайта</legend>
        <ul className="divide-y divide-black/10 dark:divide-white/10">
          {items.map(({ link, visible }, index) => (
            <li key={link} className="flex items-center gap-3 py-2">
              <label className="flex min-h-11 min-w-0 flex-1 cursor-pointer items-center gap-3 text-sm font-medium">
                <input type="checkbox" checked={visible} aria-label={`Показывать «${siteLinks[link]}»`}
                  className="h-5 w-5 shrink-0 accent-[#0a84ff]"
                  onChange={(event) => update(items.map((item) =>
                    item.link === link ? { ...item, visible: event.target.checked } : item))} />
                <span className="break-words [overflow-wrap:anywhere]">{siteLinks[link]}</span>
              </label>
              <OrderButtons compact name={siteLinks[link]} index={index} total={items.length}
                onMove={(direction) => update(moveEntry(items, index, direction))} />
            </li>
          ))}
        </ul>
      </fieldset>
      <BottomActionBar text={saving ? 'Публикуем…' : 'Опубликовать на сайте'} onClick={publish}
        disabled={saving} loading={saving} status={status} />
    </>
  )
}
