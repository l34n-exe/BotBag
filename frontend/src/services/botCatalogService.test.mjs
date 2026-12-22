import assert from 'node:assert/strict'
import test from 'node:test'
import { getBotSaveErrorMessage } from '../features/bots/getBotSaveErrorMessage.ts'

test('maps PostgreSQL unique violations to the duplicate alert', () => {
  assert.equal(
    getBotSaveErrorMessage({ code: '23505', message: 'duplicate key value' }),
    'Bot ya registrado',
  )
})

test('surfaces other database errors instead of reporting a duplicate', () => {
  assert.equal(
    getBotSaveErrorMessage({ code: '42501', message: 'permission denied' }),
    'No se pudo guardar el bot: permission denied',
  )
})

test('provides an explicit message for unexpected save failures', () => {
  assert.equal(
    getBotSaveErrorMessage(null),
    'No se pudo guardar el bot. Inténtalo de nuevo.',
  )
})
