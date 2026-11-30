import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'

jest.mock('./lib/api', () => ({
  verifyAdminAccess: async () => {},
  getMenu: async () => ({ version: 1, lastUpdated: '', currency: 'RUB', categories: [], items: [] }),
  getSeasonalCatalog: async () => ({}),
}))

let container
let root

beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  window.matchMedia = () => ({ matches: false })
  window.localStorage.setItem('tatti-adm.admin-pin', '1234')
  container = document.createElement('div')
  document.body.append(container)
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
  window.localStorage.clear()
  delete globalThis.IS_REACT_ACT_ENVIRONMENT
})

async function mountApp() {
  root = createRoot(container)
  await act(async () => root.render(<App />))
}

function visibleTabs() {
  return Array.from(container.querySelectorAll('nav[aria-label="Разделы админки"] button'),
    (button) => button.getAttribute('aria-label'))
}

async function click(selector) {
  const control = container.querySelector(selector)
  expect(control).not.toBeNull()
  await act(async () => control.click())
}

test('restores the visibility and order of admin tabs after a reload', async () => {
  await mountApp()
  await click('button[aria-label="Настроить вкладки"]')
  await click('button[aria-label="Переместить «Новый год» выше"]')
  expect(visibleTabs().slice(0, 2)).toEqual(['Новый год', 'Фуршетное Меню'])

  await click('nav button[aria-label="Новый год"]')
  await click('input[aria-label="Показывать вкладку «Новый год»"]')
  expect(visibleTabs()).not.toContain('Новый год')
  expect(container.querySelector('nav [aria-current="page"]').getAttribute('aria-label')).toBe('Фуршетное Меню')

  act(() => root.unmount())
  await mountApp()
  expect(visibleTabs()).not.toContain('Новый год')
  await click('button[aria-label="Настроить вкладки"]')
  await click('input[aria-label="Показывать вкладку «Новый год»"]')
  expect(visibleTabs().slice(0, 2)).toEqual(['Новый год', 'Фуршетное Меню'])

  await click('button[aria-label="Переместить «Новый год» ниже"]')
  expect(visibleTabs().slice(0, 2)).toEqual(['Фуршетное Меню', 'Новый год'])
})

test('can restore an admin tab after hiding every tab', async () => {
  await mountApp()
  await click('button[aria-label="Настроить вкладки"]')
  const toggles = Array.from(container.querySelectorAll('input[type="checkbox"][aria-label^="Показывать вкладку"]'))
  expect(toggles).toHaveLength(7)
  for (const toggle of toggles.reverse()) {
    await act(async () => toggle.click())
  }

  act(() => root.unmount())
  await mountApp()
  expect(visibleTabs()).toEqual([])
  await click('button[aria-label="Настроить вкладки"]')
  await click('input[aria-label="Показывать вкладку «Фуршетное Меню»"]')
  expect(visibleTabs()).toEqual(['Фуршетное Меню'])
})
