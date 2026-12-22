import assert from 'node:assert/strict'
import test from 'node:test'
import {
  DiscordGuildServiceError,
  fetchDiscordGuilds,
  parseDiscordGuilds,
} from './discordGuildService.ts'

test('returns only servers with administrator or manage-guild permission bits', () => {
  assert.deepEqual(
    parseDiscordGuilds([
      { id: '12345678901234567', name: 'Community', permissions: '32' },
      { id: '12345678901234568', name: 'Admin', permissions: '8' },
      { id: '12345678901234569', name: 'Owner', owner: true, permissions: '0' },
      { id: '12345678901234570', name: 'Member', permissions: '4' },
    ]),
    [
      { id: '12345678901234568', name: 'Admin' },
      { id: '12345678901234567', name: 'Community' },
    ],
  )
})

test('requires a permission bitfield even when the user owns the server', () => {
  assert.throws(
    () => parseDiscordGuilds([
      { id: '12345678901234569', name: 'Owner', owner: true },
    ]),
    (error) => error instanceof DiscordGuildServiceError,
  )
})

test('rejects malformed guild permission data instead of silently omitting it', () => {
  assert.throws(
    () => parseDiscordGuilds([
      { id: '12345678901234567', name: 'Unknown', permissions: 'not-a-bitfield' },
    ]),
    (error) => error instanceof DiscordGuildServiceError,
  )
})

test('requests the current user guild list with the provider token', async () => {
  const guilds = await fetchDiscordGuilds('provider-token', async (url, options) => {
    assert.equal(url, 'https://discord.com/api/v10/users/@me/guilds')
    assert.equal(options.headers.Authorization, 'Bearer provider-token')
    return Response.json([
      { id: '12345678901234567', name: 'My server', owner: true, permissions: '32' },
    ])
  })

  assert.deepEqual(guilds, [{ id: '12345678901234567', name: 'My server' }])
})

test('reports expired provider tokens explicitly', async () => {
  await assert.rejects(
    fetchDiscordGuilds('expired-token', async () => new Response(null, { status: 401 })),
    (error) => error instanceof DiscordGuildServiceError &&
      error.message.includes('Vuelve a conectar'),
  )
})
