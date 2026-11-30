export const adminTabs = {
  menu: { title: 'Фуршетное Меню', shortLabel: 'Меню' },
  'new-year': { title: 'Новый год', shortLabel: 'Новый год' },
  reviews: { title: 'Отзывы', shortLabel: 'Отзывы' },
  cakes: { title: 'Торты', shortLabel: 'Торты' },
  easter: { title: 'Пасха', shortLabel: 'Пасха' },
  services: { title: 'Сопутствующие услуги', shortLabel: 'Услуги' },
  info: { title: 'Инфо', shortLabel: 'Инфо' },
} as const

export type AdminTabId = keyof typeof adminTabs
export type AdminTabPreference = { id: AdminTabId; visible: boolean }

const storageKey = 'tatti-adm.tabs:v1'
const defaultPreferences = (Object.keys(adminTabs) as AdminTabId[]).map((id) => ({ id, visible: true }))

export function loadAdminTabs(): readonly AdminTabPreference[] {
  try {
    const stored: unknown = JSON.parse(window.localStorage.getItem(storageKey) ?? 'null')
    if (!Array.isArray(stored)) return defaultPreferences

    const remaining = [...defaultPreferences]
    const preferences: AdminTabPreference[] = []
    for (const entry of stored as unknown[]) {
      if (!entry || typeof entry !== 'object' || !('id' in entry) || !('visible' in entry)) continue
      const { id, visible } = entry
      if (typeof visible !== 'boolean') continue

      const index = remaining.findIndex((tab) => tab.id === id)
      if (index === -1) continue

      const [tab] = remaining.splice(index, 1)
      preferences.push({ id: tab.id, visible })
    }
    return [...preferences, ...remaining]
  } catch {
    return defaultPreferences
  }
}

export function saveAdminTabs(preferences: readonly AdminTabPreference[]): boolean {
  try {
    window.localStorage.setItem(storageKey, JSON.stringify(preferences))
    return true
  } catch {
    return false
  }
}
