import assert from 'node:assert/strict'
import test from 'node:test'
import { fetchAllPages, QUERY_PAGE_SIZE } from './fetchAllPages.ts'

test('loads ordered result pages until the final partial page', async () => {
  const calls = []
  const result = await fetchAllPages(async (from, to) => {
    calls.push([from, to])
    return {
      data:
        from === 0
          ? Array.from({ length: QUERY_PAGE_SIZE }, (_, index) => index)
          : [QUERY_PAGE_SIZE],
      error: null,
    }
  })

  assert.deepEqual(calls, [
    [0, QUERY_PAGE_SIZE - 1],
    [QUERY_PAGE_SIZE, QUERY_PAGE_SIZE * 2 - 1],
  ])
  assert.equal(result.length, QUERY_PAGE_SIZE + 1)
  assert.equal(result.at(-1), QUERY_PAGE_SIZE)
})

test('propagates query errors and does not return partial records', async () => {
  const queryError = new Error('permission denied')
  await assert.rejects(
    fetchAllPages(async () => ({ data: [], error: queryError })),
    queryError,
  )
  await assert.rejects(
    fetchAllPages(async () => ({ data: null, error: null })),
    /no devolvió datos/,
  )
})
