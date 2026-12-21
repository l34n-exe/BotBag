import assert from 'node:assert/strict'
import test from 'node:test'
import { filterBots } from './filterBots.ts'

const bots = [
  {
    id: '1',
    name: 'Música Bot',
    description: 'Reproduce canciones',
    notes: 'Usar en voz',
    category: 'Música',
  },
  {
    id: '2',
    name: 'Guardia',
    description: 'Modera el servidor',
    notes: 'Canal de alertas',
    category: 'Moderación',
  },
]

test('filters immediately by text in names, descriptions, notes, and category', () => {
  assert.deepEqual(filterBots(bots, 'MÚSICA', 'Todas').map(({ id }) => id), ['1'])
  assert.deepEqual(filterBots(bots, 'alertas', 'Todas').map(({ id }) => id), ['2'])
  assert.deepEqual(filterBots(bots, 'voz', 'Todas').map(({ id }) => id), ['1'])
})

test('combines the text query with the selected category', () => {
  assert.deepEqual(filterBots(bots, 'servidor', 'Moderación').map(({ id }) => id), ['2'])
  assert.deepEqual(filterBots(bots, '', 'Música').map(({ id }) => id), ['1'])
  assert.deepEqual(filterBots(bots, 'música', 'Moderación'), [])
})
