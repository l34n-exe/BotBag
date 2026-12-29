import assert from 'node:assert/strict'
import test from 'node:test'
import { createRequestGuard } from './createRequestGuard.ts'

test('invalidates an older request when a newer request or account change starts', () => {
  const requests = createRequestGuard()
  const first = requests.begin()
  const second = requests.begin()

  assert.equal(requests.isCurrent(first), false)
  assert.equal(requests.isCurrent(second), true)

  requests.invalidate()
  assert.equal(requests.isCurrent(second), false)
})
