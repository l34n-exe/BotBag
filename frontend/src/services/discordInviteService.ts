const DISCORD_OAUTH_AUTHORIZE_URL = 'https://discord.com/oauth2/authorize'
const SNOWFLAKE_PATTERN = /^\d{17,20}$/
const PERMISSIONS_PATTERN = /^\d+$/

export interface DiscordInviteInput {
  clientId: string
  permissions: string
  guildId: string
}

export function generateDiscordInviteUrl({
  clientId,
  permissions,
  guildId,
}: DiscordInviteInput): string {
  if (!SNOWFLAKE_PATTERN.test(clientId))
    throw new Error('El enlace del bot tiene un ID de Discord inválido.')
  if (!SNOWFLAKE_PATTERN.test(guildId))
    throw new Error('El servidor ya no existe o su ID de Discord no es válido.')
  if (!PERMISSIONS_PATTERN.test(permissions)) {
    throw new Error('Los permisos del bot deben ser un número entero no negativo.')
  }

  const query = new URLSearchParams([
    ['client_id', clientId],
    ['permissions', permissions],
    ['scope', 'bot applications.commands'],
    ['guild_id', guildId],
    ['disable_guild_select', 'true'],
  ])
    .toString()
    .replaceAll('+', '%20')

  return `${DISCORD_OAUTH_AUTHORIZE_URL}?${query}`
}
