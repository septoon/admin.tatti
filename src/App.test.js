import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { getCatalogSummary, getFile, getSiteNavigation, putFile, saveSiteNavigation } from './lib/api'

jest.mock('./lib/api', () => ({
  verifyAdminAccess: async () => {},
  getMenu: async () => ({ version: 1, lastUpdated: '', currency: 'RUB', categories: [], items: [] }),
  getFile: jest.fn(),
  getCatalogSummary: jest.fn(),
  putFile: jest.fn(),
  getSiteNavigation: jest.fn(),
  saveSiteNavigation: jest.fn(),
}))

let container
let root

beforeEach(async () => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  window.matchMedia = () => Object.assign(new EventTarget(), { matches: false })
  window.localStorage.setItem('tatti-adm.admin-pin', '1234')
  const published = [
    { link: '/', visible: true },
    { link: '/new-year', visible: false },
    { link: '/menu', visible: true },
  ]
  getCatalogSummary.mockResolvedValue({
    navigation: { visible: 7, total: 9, newYearVisible: false, state: 'published', publishedAt: null },
    sections: [{ id: 'menu', total: 3, visible: 2, hidden: 1, state: 'published', publishedAt: null }],
  })
  getSiteNavigation.mockResolvedValue(published)
  saveSiteNavigation.mockResolvedValue(undefined)
  container = document.createElement('div')
  document.body.append(container)
  root = createRoot(container)
  await act(async () => root.render(<App />))
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
  window.localStorage.clear()
  jest.clearAllMocks()
  delete globalThis.IS_REACT_ACT_ENVIRONMENT
})

async function click(selector) {
  const control = container.querySelector(selector)
  expect(control).not.toBeNull()
  await act(async () => control.click())
}

test('publishes website navigation visibility and order through the API', async () => {
  await click('button[data-section="site-navigation"]')
  const toggle = 'input[aria-label="Показывать «Новый год»"]'
  expect(container.querySelector(toggle).checked).toBe(false)
  await click(toggle)
  await click('button[aria-label="Переместить «Новый год» выше"]')
  expect(saveSiteNavigation).not.toHaveBeenCalled()

  await click('#admin-actions button')
  expect(saveSiteNavigation).toHaveBeenCalledWith([
    { link: '/new-year', visible: true },
    { link: '/', visible: true },
    { link: '/menu', visible: true },
  ])
  expect(container.textContent).toContain('Меню сайта опубликовано')
})

test('keeps numeric-keyed cake cards in the published order after reopening', async () => {
  getFile.mockResolvedValue({
    '10': { id: 10, name: 'Медовик', price: 1800 },
    '20': { id: 20, name: 'Наполеон', price: 1900 },
  })
  putFile.mockImplementation(async (_file, payload) => getFile.mockResolvedValue(payload))
  const alert = jest.spyOn(window, 'alert').mockImplementation(() => {})

  try {
    await click('button[data-section="cakes"]')
    await click('button[aria-label="Переместить «Наполеон» выше"]')
    await click('#admin-actions button')
    expect(putFile).toHaveBeenCalledWith('cakes.json', expect.objectContaining({
      '10': expect.objectContaining({ id: 10, sortOrder: 2 }),
      '20': expect.objectContaining({ id: 20, sortOrder: 1 }),
    }))
    await click('button[data-section="menu"]')
    await click('button[data-section="cakes"]')
    const titles = Array.from(container.querySelectorAll('table input[aria-label="Название"]'), (input) => input.value)
    expect(titles).toEqual(['Наполеон', 'Медовик'])
  } finally {
    alert.mockRestore()
  }
})

test('shows publication information and requires confirmation before clearing the PIN', async () => {
  expect(container.textContent).toContain('7 из 9')
  expect(container.textContent).toContain('Новый год скрыт')
  await click('button[aria-label="Выйти из админки"]')
  const dialog = document.querySelector('[role="alertdialog"]')
  expect(dialog.textContent).toContain('Выйти из админки?')
  const cancel = Array.from(dialog.querySelectorAll('button')).find(({ textContent }) => textContent === 'Отмена')
  await act(async () => cancel.click())
  expect(window.localStorage.getItem('tatti-adm.admin-pin')).toBe('1234')

  await click('button[aria-label="Выйти из админки"]')
  const confirm = Array.from(document.querySelectorAll('[role="alertdialog"] button')).find(({ textContent }) => textContent === 'Выйти')
  await act(async () => confirm.click())
  expect(window.localStorage.getItem('tatti-adm.admin-pin')).toBeNull()
  expect(container.textContent).toContain('Вход в админку')
})
