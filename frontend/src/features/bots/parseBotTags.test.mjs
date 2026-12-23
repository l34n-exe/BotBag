import assert from 'node:assert/strict'
import test from 'node:test'
import { parseBotTags } from './parseBotTags.ts'

test('trims tags, removes empty values, and deduplicates without changing their display casing', () => {
  assert.deepEqual(parseBotTags(' música, Moderación, música, , ALERTAS '), [
    'música',
    'Moderación',
    'ALERTAS',
  ])
})
