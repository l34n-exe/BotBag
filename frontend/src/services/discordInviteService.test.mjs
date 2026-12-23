import assert from 'node:assert/strict'
import test from 'node:test'
import { generateDiscordInviteUrl } from './discordInviteService.ts'

test('generates the exact Discord OAuth2 invite URL', () => {
  assert.equal(
    generateDiscordInviteUrl({
      clientId: '12345678901234567',
      permissions: '1099511627776',
      guildId: '98765432109876543',
    }),
    'https://discord.com/oauth2/authorize?client_id=12345678901234567&permissions=1099511627776&scope=bot%20applications.commands&guild_id=98765432109876543&disable_guild_select=true',
  )
})

test('rejects invalid IDs and permission bitfields', () => {
  assert.throws(() =>
    generateDiscordInviteUrl({
      clientId: 'not-an-id',
      permissions: '0',
      guildId: '98765432109876543',
    }),
  )
  assert.throws(() =>
    generateDiscordInviteUrl({
      clientId: '12345678901234567',
      permissions: '1.5',
      guildId: '98765432109876543',
    }),
  )
})
