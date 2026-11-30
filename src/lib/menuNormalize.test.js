import { denormalizeToLegacy, normalizeMenuLegacy } from './menuNormalize'

test('preserves dish visibility and order across publications', () => {
  const menu = normalizeMenuLegacy({
    Закуски: [
      { id: 11, name: 'Канапе', price: 100 },
      { id: 12, name: 'Брускетта', price: 120 },
    ],
  })
  menu.items[0].isHidden = true
  menu.items[0].sortOrder = 2
  menu.items[1].sortOrder = 1

  const published = denormalizeToLegacy(menu)
  expect(published.Закуски.map(({ name, hidden }) => [name, Boolean(hidden)])).toEqual([
    ['Брускетта', false],
    ['Канапе', true],
  ])
  const reopened = normalizeMenuLegacy(published)
  expect(reopened.items.map(({ title, sortOrder, isHidden }) => [title, sortOrder, isHidden])).toEqual([
    ['Брускетта', 1, false],
    ['Канапе', 2, true],
  ])
})

test('preserves category ordering and visibility, including empty categories', () => {
  const menu = normalizeMenuLegacy({
    '1': [{ id: 1, name: 'Канапе', price: 100 }],
    '2': [],
  })
  menu.categories[0].sortOrder = 2
  menu.categories[1].sortOrder = 1
  menu.categories[1].isHidden = true

  const reopened = normalizeMenuLegacy(denormalizeToLegacy(menu))
  expect(reopened.categories.map(({ name, isHidden }) => [name, isHidden])).toEqual([
    ['2', true],
    ['1', false],
  ])
})
