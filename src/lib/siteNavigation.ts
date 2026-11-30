export const siteLinks = {
  '/': 'Главная',
  '/new-year': 'Новый год',
  '/menu': 'Фуршетное меню',
  '/easter': 'Пасхальное меню',
  '/cakes': 'Торты и десерты',
  '/services': 'Услуги',
  '/related-services': 'Сопутствующие услуги',
  '/delivery': 'Доставка',
  '/contacts': 'Контакты',
} as const

export type SiteLink = keyof typeof siteLinks
export type SiteNavigationItem = { link: SiteLink; visible: boolean }

const defaults: SiteNavigationItem[] = (Object.keys(siteLinks) as SiteLink[])
  .map((link) => ({ link, visible: link !== '/easter' }))

export function normalizeSiteNavigation(raw: unknown): SiteNavigationItem[] {
  const items: SiteNavigationItem[] = []
  const remaining = [...defaults]
  if (Array.isArray(raw)) {
    for (const entry of raw as unknown[]) {
      if (!entry || typeof entry !== 'object' || !('link' in entry) || !('visible' in entry)) continue
      const { link, visible } = entry
      if (typeof visible !== 'boolean') continue
      const index = remaining.findIndex((item) => item.link === link)
      if (index < 0) continue
      const [item] = remaining.splice(index, 1)
      items.push({ ...item, visible })
    }
  }
  return [...items, ...remaining]
}
