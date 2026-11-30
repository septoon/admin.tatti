export const adminTabs = {
  overview: 'Обзор',
  menu: 'Фуршетное меню',
  'site-navigation': 'Меню сайта',
  'new-year': 'Новый год',
  cakes: 'Торты',
  easter: 'Пасха',
  services: 'Сопутствующие услуги',
  reviews: 'Отзывы',
  info: 'Инфо',
} as const

export type AdminTabId = keyof typeof adminTabs
