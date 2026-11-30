import React from 'react'
import { HiChevronRight } from 'react-icons/hi'
import Loader from '../../components/Loader/Loader'
import { adminTabs } from '../../lib/adminTabs'
import type { AdminTabId } from '../../lib/adminTabs'
import { getCatalogSummary } from '../../lib/api'
import type { CatalogSummary, PublicationState } from '../../lib/catalogSummary'
import { iosUi } from '../../styles/ios'

const dateFormat = new Intl.DateTimeFormat('ru-RU', {
  dateStyle: 'medium', timeStyle: 'short', timeZone: 'Europe/Simferopol',
})

function publicationDate(publication: PublicationState) {
  if (publication.state === 'unavailable') return 'Данные недоступны'
  return publication.publishedAt ? `Обновлено ${dateFormat.format(new Date(publication.publishedAt))}` : 'Публикаций пока нет'
}

export default function OverviewPage({ onOpenSection }: { onOpenSection: (id: AdminTabId) => void }) {
  const [summary, setSummary] = React.useState<CatalogSummary | null>(null)
  const [error, setError] = React.useState(false)
  const [attempt, setAttempt] = React.useState(0)

  React.useEffect(() => {
    let active = true
    getCatalogSummary().then(
      (data) => { if (active) setSummary(data) },
      () => { if (active) setError(true) },
    )
    return () => { active = false }
  }, [attempt])

  if (error) {
    return (
      <div className={`${iosUi.panel} flex flex-wrap items-center justify-between gap-3 p-4`}>
        <p role="alert" className="text-sm text-red-700 dark:text-red-300">Не удалось загрузить сводку.</p>
        <button type="button" className={iosUi.subtleButton} onClick={() => {
          setError(false)
          setAttempt((value) => value + 1)
        }}>Повторить</button>
      </div>
    )
  }
  if (!summary) return <Loader />

  const { navigation, sections } = summary
  return (
    <div className="space-y-5">
      <section aria-labelledby="website-nav-summary" className={`${iosUi.panel} grid gap-4 p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:px-5`}>
        <div>
          <h2 id="website-nav-summary" className="text-base font-semibold">Меню сайта</h2>
          {navigation.state === 'unavailable' ? (
            <p className="mt-1 text-sm text-red-700 dark:text-red-300">Данные меню недоступны.</p>
          ) : (
            <>
              <p className="mt-1 text-2xl font-bold tabular-nums">{navigation.visible} из {navigation.total}</p>
              <p className="text-sm text-slate-600 dark:text-slate-300">пунктов видно посетителям</p>
              <p className="mt-2 text-sm font-medium">
                {navigation.newYearVisible ? 'Новый год показывается' : 'Новый год скрыт'}
              </p>
            </>
          )}
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            {navigation.state === 'missing' ? 'Порядок и видимость по умолчанию' : publicationDate(navigation)}
          </p>
        </div>
        <button type="button" className={`${iosUi.primaryButton} min-h-11`}
          onClick={() => onOpenSection('site-navigation')}>Настроить меню сайта</button>
      </section>

      <section aria-labelledby="content-summary">
        <h2 id="content-summary" className="mb-2 text-base font-semibold">Разделы сайта</h2>
        <ul className={`${iosUi.panel} divide-y divide-black/10 dark:divide-white/10`}>
          {sections.map((section) => (
            <li key={section.id}>
              <button type="button" onClick={() => onOpenSection(section.id)}
                className="grid min-h-14 w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl px-4 py-3 text-left hover:bg-black/5 dark:hover:bg-white/5">
                <span className="min-w-0">
                  <span className="block font-semibold [overflow-wrap:anywhere]">{adminTabs[section.id]}</span>
                  <span className="mt-1 block text-sm text-slate-600 dark:text-slate-300">
                    {section.state !== 'unavailable' && (
                      <>
                        Всего {section.total}
                        {section.id !== 'info' && section.id !== 'reviews' && <> · На сайте {section.visible} · Скрыто {section.hidden}</>}
                        <span className="block sm:inline"> <span className="hidden sm:inline">· </span>{publicationDate(section)}</span>
                      </>
                    )}
                    {section.state === 'unavailable' && publicationDate(section)}
                  </span>
                </span>
                <HiChevronRight size={20} aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
