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
    tags: ['audio', 'música'],
  },
  {
    id: '2',
    name: 'Guardia',
    description: 'Modera el servidor',
    notes: 'Canal de alertas',
    category: 'Moderación',
    tags: ['moderación', 'seguridad'],
  },
]

test('filters immediately by text in names, descriptions, notes, category, and tags', () => {
  assert.deepEqual(
    filterBots(bots, 'MÚSICA', 'Todas').map(({ id }) => id),
    ['1'],
  )
  assert.deepEqual(
    filterBots(bots, 'alertas', 'Todas').map(({ id }) => id),
    ['2'],
  )
  assert.deepEqual(
    filterBots(bots, 'voz', 'Todas').map(({ id }) => id),
    ['1'],
  )
  assert.deepEqual(
    filterBots(bots, 'SEGURIDAD', 'Todas').map(({ id }) => id),
    ['2'],
  )
})

test('combines the text query with the selected category', () => {
  assert.deepEqual(
    filterBots(bots, 'servidor', 'Moderación').map(({ id }) => id),
    ['2'],
  )
  assert.deepEqual(
    filterBots(bots, '', 'Música').map(({ id }) => id),
    ['1'],
  )
  assert.deepEqual(filterBots(bots, 'música', 'Moderación'), [])
})

test('filters by pack membership and combines it with text and category filters', () => {
  assert.deepEqual(
    filterBots(bots, '', 'Todas', ['2']).map(({ id }) => id),
    ['2'],
  )
  assert.deepEqual(filterBots(bots, 'audio', 'Todas', ['2']), [])
  assert.deepEqual(
    filterBots(bots, 'seguridad', 'Moderación', ['2']).map(({ id }) => id),
    ['2'],
  )
  assert.deepEqual(filterBots(bots, '', 'Todas', []), [])
})
