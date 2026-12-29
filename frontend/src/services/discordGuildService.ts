const DISCORD_API_BASE_URL = 'https://discord.com/api/v10'
const ADMINISTRATOR_PERMISSION = 1n << 3n
const MANAGE_GUILD_PERMISSION = 1n << 5n

export interface DiscordGuild {
  id: string
  name: string
}

export class DiscordGuildServiceError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'DiscordGuildServiceError'
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function parseDiscordGuilds(payload: unknown): DiscordGuild[] {
  if (!Array.isArray(payload)) {
    throw new DiscordGuildServiceError('Discord devolvió una lista de servidores inválida.')
  }

  const manageableGuilds: DiscordGuild[] = []

  for (const guild of payload) {
    if (
      !isRecord(guild) ||
      typeof guild.id !== 'string' ||
      !/^\d{17,20}$/.test(guild.id) ||
      typeof guild.name !== 'string'
    ) {
      throw new DiscordGuildServiceError('Discord devolvió un servidor con datos inválidos.')
    }

    const permissions = guild.permissions
    if (
      (typeof permissions !== 'string' &&
        (typeof permissions !== 'number' || !Number.isSafeInteger(permissions))) ||
      !/^\d+$/.test(String(permissions))
    ) {
      throw new DiscordGuildServiceError('Discord devolvió permisos de servidor inválidos.')
    }

    const bitfield = BigInt(permissions)
    const canManage = (bitfield & (ADMINISTRATOR_PERMISSION | MANAGE_GUILD_PERMISSION)) !== 0n

    if (canManage) manageableGuilds.push({ id: guild.id, name: guild.name })
  }

  return manageableGuilds.sort((a, b) => a.name.localeCompare(b.name, 'es'))
}

export async function fetchDiscordGuilds(
  providerToken: string,
  fetchImpl: typeof fetch = fetch,
): Promise<DiscordGuild[]> {
  if (!providerToken) {
    throw new DiscordGuildServiceError(
      'No hay autorización de Discord para leer tus servidores. Vuelve a conectar tu cuenta.',
    )
  }

  let response: Response
  try {
    response = await fetchImpl(`${DISCORD_API_BASE_URL}/users/@me/guilds`, {
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${providerToken}`,
      },
    })
  } catch (cause) {
    if (cause instanceof Error && cause.name === 'AbortError') throw cause
    throw new DiscordGuildServiceError('No se pudieron consultar tus servidores de Discord.')
  }

  if (response.status === 401) {
    throw new DiscordGuildServiceError(
      'La autorización de Discord expiró. Vuelve a conectar tu cuenta para cargar los servidores.',
    )
  }
  if (response.status === 403) {
    throw new DiscordGuildServiceError(
      'Discord rechazó el acceso a tus servidores. Confirma el permiso «guilds» al reconectar.',
    )
  }
  if (response.status === 429) {
    throw new DiscordGuildServiceError(
      'Discord está limitando las consultas. Espera un momento y vuelve a cargar los servidores.',
    )
  }
  if (!response.ok) {
    throw new DiscordGuildServiceError(
      `Discord no pudo cargar tus servidores (HTTP ${response.status}).`,
    )
  }

  let payload: unknown
  try {
    payload = await response.json()
  } catch {
    throw new DiscordGuildServiceError('Discord devolvió una respuesta de servidores inválida.')
  }

  return parseDiscordGuilds(payload)
}
