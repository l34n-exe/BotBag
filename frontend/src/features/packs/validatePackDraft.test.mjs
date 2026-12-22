import assert from 'node:assert/strict'
import test from 'node:test'
import { validatePackDraft } from './validatePackDraft.ts'

test('trims the pack name and preserves bot selection order', () => {
  assert.deepEqual(validatePackDraft('  Moderación  ', ['bot-b', 'bot-a']), {
    name: 'Moderación',
    botIds: ['bot-b', 'bot-a'],
  })
})

test('requires a name and at least two unique bots', () => {
  assert.throws(() => validatePackDraft('   ', ['bot-a', 'bot-b']), /nombre/)
  assert.throws(() => validatePackDraft('Pack', ['bot-a']), /al menos dos/)
  assert.throws(() => validatePackDraft('Pack', ['bot-a', 'bot-a']), /una vez/)
})
