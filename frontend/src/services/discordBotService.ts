const DISCORD_API_BASE_URL = 'https://discord.com/api/v10'
const CLIENT_ID_PATTERN = /^\d{17,20}$/
const INVITE_HOSTS = new Set(['discord.com', 'discordapp.com'])
const INVITE_PATHS = new Set(['/oauth2/authorize', '/api/oauth2/authorize'])

export interface ParsedDiscordBotInput {
  clientId: string
  permissions: string
}

export interface DiscordBotMetadata {
  id: string
  name: string
  icon: string | null
  description: string | null
}

export type DiscordBotServiceErrorCode =
  | 'invalid_input'
  | 'not_found'
  | 'http_error'
  | 'network_error'
  | 'invalid_response'

export class DiscordBotServiceError extends Error {
  readonly code: DiscordBotServiceErrorCode
  readonly status?: number

  constructor(
    message: string,
    code: DiscordBotServiceErrorCode,
    status?: number,
  ) {
    super(message)
    this.name = 'DiscordBotServiceError'
    this.code = code
    if (status !== undefined) {
      this.status = status
    }
  }
}

function invalidInput(): DiscordBotServiceError {
  return new DiscordBotServiceError(
    'Ingresa un client_id de 17 a 20 dígitos o un enlace OAuth2 válido de Discord.',
    'invalid_input',
  )
}

function getSingleParameter(url: URL, name: string): string | null {
  const values = url.searchParams.getAll(name)
  if (values.length > 1) {
    throw invalidInput()
  }

  return values[0] ?? null
}

export function parseDiscordBotInput(input: string): ParsedDiscordBotInput {
  const value = input.trim()

  if (CLIENT_ID_PATTERN.test(value)) {
    return { clientId: value, permissions: '0' }
  }

  let url: URL
  try {
    url = new URL(value)
  } catch {
    throw invalidInput()
  }

  if (
    url.protocol !== 'https:' ||
    !INVITE_HOSTS.has(url.hostname) ||
    url.port !== '' ||
    url.username !== '' ||
    url.password !== '' ||
    !INVITE_PATHS.has(url.pathname)
  ) {
    throw invalidInput()
  }

  const clientId = getSingleParameter(url, 'client_id')
  const permissions = getSingleParameter(url, 'permissions') ?? '0'

  if (clientId === null || !CLIENT_ID_PATTERN.test(clientId) || !/^\d+$/.test(permissions)) {
    throw invalidInput()
  }

  return { clientId, permissions }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isNullableString(value: unknown): value is string | null | undefined {
  return value === undefined || value === null || typeof value === 'string'
}

function parseBotMetadata(payload: unknown, requestedId: string): DiscordBotMetadata {
  if (
    !isRecord(payload) ||
    payload.id !== requestedId ||
    typeof payload.name !== 'string' ||
    payload.name.length === 0 ||
    !isNullableString(payload.icon) ||
    !isNullableString(payload.description)
  ) {
    throw new DiscordBotServiceError(
      'Discord devolvió metadatos de bot con un formato inválido.',
      'invalid_response',
    )
  }

  return {
    id: payload.id,
    name: payload.name,
    icon: payload.icon ?? null,
    description: payload.description ?? null,
  }
}

export async function fetchDiscordBotMetadata(
  input: string,
  fetchImpl: typeof fetch = fetch,
): Promise<DiscordBotMetadata> {
  const { clientId } = parseDiscordBotInput(input)
  let response: Response

  try {
    response = await fetchImpl(`${DISCORD_API_BASE_URL}/applications/${clientId}/rpc`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
    })
  } catch (cause) {
    if (cause instanceof Error && cause.name === 'AbortError') {
      throw cause
    }

    throw new DiscordBotServiceError(
      'No se pudieron consultar los metadatos del bot en Discord.',
      'network_error',
    )
  }

  if (response.status === 404) {
    throw new DiscordBotServiceError(
      'No se encontró una aplicación de Discord con ese ID.',
      'not_found',
      404,
    )
  }

  if (!response.ok) {
    throw new DiscordBotServiceError(
      `Discord no pudo completar la consulta (HTTP ${response.status}).`,
      'http_error',
      response.status,
    )
  }

  let payload: unknown
  try {
    payload = await response.json()
  } catch {
    throw new DiscordBotServiceError(
      'Discord devolvió una respuesta que no contiene JSON válido.',
      'invalid_response',
    )
  }

  return parseBotMetadata(payload, clientId)
}
