import assert from 'node:assert/strict'
import test from 'node:test'
import {
  DiscordBotServiceError,
  fetchDiscordBotMetadata,
  parseDiscordBotInput,
} from './discordBotService.ts'

test('parses an OAuth2 invite URL and keeps permissions as a string', () => {
  assert.deepEqual(
    parseDiscordBotInput(
      'https://discord.com/oauth2/authorize?client_id=12345678901234567&permissions=1099511627776',
    ),
    { clientId: '12345678901234567', permissions: '1099511627776' },
  )
})

test('parses a client ID and defaults permissions to zero', () => {
  assert.deepEqual(parseDiscordBotInput(' 12345678901234567890 '), {
    clientId: '12345678901234567890',
    permissions: '0',
  })
})

test('rejects malformed IDs and non-Discord invite URLs', () => {
  assert.throws(() => parseDiscordBotInput('1234567890123456'), {
    code: 'invalid_input',
  })
  assert.throws(
    () => parseDiscordBotInput('https://example.com/oauth2/authorize?client_id=12345678901234567'),
    { code: 'invalid_input' },
  )
})

test('returns only the expected bot metadata', async () => {
  const fetchMock = async (url, options) => {
    assert.equal(
      url,
      'https://discord.com/api/v10/applications/12345678901234567/rpc',
    )
    assert.equal(options.method, 'GET')
    return Response.json({
      id: '12345678901234567',
      name: 'Example Bot',
      icon: 'icon-hash',
      description: 'A test bot',
      extra: 'ignored',
    })
  }

  assert.deepEqual(
    await fetchDiscordBotMetadata('12345678901234567', fetchMock),
    {
      id: '12345678901234567',
      name: 'Example Bot',
      icon: 'icon-hash',
      description: 'A test bot',
    },
  )
})

test('reports a missing Discord application as a controlled not-found error', async () => {
  await assert.rejects(
    fetchDiscordBotMetadata('12345678901234567', async () => new Response(null, { status: 404 })),
    (error) => error instanceof DiscordBotServiceError &&
      error.code === 'not_found' &&
      error.status === 404,
  )
})
