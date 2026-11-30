import type { AdminTabId } from './adminTabs'

export type PublicationState = {
  state: 'published' | 'missing' | 'unavailable'
  publishedAt: string | null
}

export type CatalogSummary = {
  navigation: PublicationState & { visible: number; total: number; newYearVisible: boolean }
  sections: Array<PublicationState & {
    id: Exclude<AdminTabId, 'overview' | 'site-navigation'>
    visible: number
    hidden: number
    total: number
  }>
}
