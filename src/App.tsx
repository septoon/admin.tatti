import React from 'react'
import { NavTabs } from './components/NavTabs'
import PinGate from './components/PinGate'
import { ConfirmProvider, useConfirm } from './components/ConfirmProvider'
import { AdminActionSlot } from './components/BottomActionBar'
import MenuPage from './features/menu/MenuPage'
import OverviewPage from './features/overview/OverviewPage'
import SiteNavigationPage from './features/siteNavigation/SiteNavigationPage'
import ReviewsPage from './features/reviews/ReviewsPage'
import CakesPage from './features/cakes/CakesPage'
import EasterPage from './features/easter/EasterPage'
import ServicePackagesPage from './features/servicePackages/ServicePackagesPage'
import InfoPage from './features/info/InfoPage'
import NewYearPage from './features/new-year/NewYearPage'
import Loader from './components/Loader/Loader'
import { clearStoredAdminPin, getStoredAdminPin, storeAdminPin } from './lib/adminAuth'
import { adminTabs } from './lib/adminTabs'
import type { AdminTabId } from './lib/adminTabs'
import { verifyAdminAccess } from './lib/api'
import { AdminDraftReport } from './lib/useAdminDraft'
import type { DraftState } from './lib/useAdminDraft'

type AuthStatus = 'checking' | 'locked' | 'ready'

const tabPages = {
  menu: MenuPage,
  'site-navigation': SiteNavigationPage,
  'new-year': NewYearPage,
  reviews: ReviewsPage,
  cakes: CakesPage,
  easter: EasterPage,
  services: ServicePackagesPage,
  info: InfoPage,
} satisfies Record<Exclude<AdminTabId, 'overview'>, React.ComponentType>

function AppContent() {
  const confirm = useConfirm()
  const [selectedTab, setSelectedTab] = React.useState<AdminTabId>('overview')
  const [draft, setDraft] = React.useState<DraftState>({ dirty: false, busy: false })
  const scrollRef = React.useRef<HTMLDivElement>(null)
  const [actionSlot, setActionSlot] = React.useState<HTMLDivElement | null>(null)
  const [authStatus, setAuthStatus] = React.useState<AuthStatus>('checking')
  const [authError, setAuthError] = React.useState<string | null>(null)
  const [authLoading, setAuthLoading] = React.useState(false)

  const ActivePage = selectedTab === 'overview' ? null : tabPages[selectedTab]

  React.useEffect(() => {
    if (typeof window === 'undefined') return

    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const applyTheme = () => {
      document.documentElement.setAttribute('data-color-scheme', media.matches ? 'dark' : 'light')
    }

    applyTheme()
    media.addEventListener?.('change', applyTheme)

    return () => media.removeEventListener?.('change', applyTheme)
  }, [])

  React.useEffect(() => {
    const storedPin = getStoredAdminPin()
    if (!storedPin) {
      setAuthStatus('locked')
      return
    }

    let cancelled = false
    setAuthLoading(true)

    verifyAdminAccess(storedPin)
      .then(() => {
        if (cancelled) return
        setAuthStatus('ready')
        setAuthError(null)
      })
      .catch(() => {
        if (cancelled) return
        clearStoredAdminPin()
        setAuthStatus('locked')
        setAuthError('Сохранённый PIN больше не подходит. Введите актуальный код.')
      })
      .finally(() => {
        if (cancelled) return
        setAuthLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [])

  React.useEffect(() => {
    if (!draft.dirty) return
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [draft.dirty])

  async function handleTabChange(next: AdminTabId) {
    if (draft.busy || next === selectedTab) return
    if (draft.dirty && !await confirm({
      title: 'Перейти в другой раздел?',
      message: 'В этом разделе есть неопубликованные изменения. При переходе они будут потеряны.',
      confirmText: 'Перейти',
    })) return
    setSelectedTab(next)
    if (scrollRef.current) scrollRef.current.scrollTop = 0
  }

  async function handlePinSubmit(pin: string) {
    setAuthLoading(true)
    setAuthError(null)
    try {
      await verifyAdminAccess(pin)
      storeAdminPin(pin)
      setAuthStatus('ready')
    } catch (error) {
      clearStoredAdminPin()
      setAuthStatus('locked')
      setAuthError(error instanceof Error ? error.message : 'Не удалось проверить PIN')
    } finally {
      setAuthLoading(false)
    }
  }

  async function handleLogout() {
    if (draft.busy || !await confirm({
      title: 'Выйти из админки?',
      message: draft.dirty
        ? 'Неопубликованные изменения будут потеряны. Для нового входа понадобится PIN-код.'
        : 'Для нового входа понадобится PIN-код.',
      confirmText: 'Выйти',
      tone: 'danger',
    })) return
    clearStoredAdminPin()
    setSelectedTab('overview')
    setAuthStatus('locked')
    setAuthError(null)
  }

  if (authStatus !== 'ready') {
    return (
      <div className="app-shell-safe-area mx-auto max-w-7xl">
        {authStatus === 'checking' ? <Loader /> : (
          <PinGate loading={authLoading} error={authError} onSubmit={handlePinSubmit} />
        )}
      </div>
    )
  }

  return (
    <AdminActionSlot.Provider value={actionSlot}>
      <AdminDraftReport.Provider value={setDraft}>
        <div className="admin-shell">
          <div className="admin-scroll" ref={scrollRef}>
            <div className="admin-content">
              <NavTabs value={selectedTab} onChange={handleTabChange} onLock={handleLogout} disabled={draft.busy} />
              <main className="min-w-0">
                <h1 className="mb-4 text-2xl font-bold leading-tight tracking-tight sm:mb-5 sm:text-3xl">
                  {adminTabs[selectedTab]}
                </h1>
                {ActivePage ? <ActivePage /> : <OverviewPage onOpenSection={handleTabChange} />}
              </main>
            </div>
          </div>
          <div id="admin-actions" ref={setActionSlot} />
        </div>
      </AdminDraftReport.Provider>
    </AdminActionSlot.Provider>
  )
}

export default function App() {
  return (
    <ConfirmProvider>
      <AppContent />
    </ConfirmProvider>
  )
}
