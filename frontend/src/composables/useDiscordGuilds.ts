import { onScopeDispose, readonly, ref, toValue, watch, type MaybeRefOrGetter } from 'vue'
import type { DiscordGuild } from '../types/discord'

const GUILDS_ENDPOINT = 'https://discord.com/api/v10/users/@me/guilds'

function isDiscordGuild(value: unknown): value is DiscordGuild {
  if (typeof value !== 'object' || value === null) {
    return false
  }

  const guild = value as Record<string, unknown>

  return (
    typeof guild.id === 'string' &&
    typeof guild.name === 'string' &&
    typeof guild.permissions === 'string' &&
    /^\d+$/.test(guild.permissions)
  )
}

function hasManageablePermissions(guild: DiscordGuild): boolean {
  return (
    (BigInt(guild.permissions) & 0x8n) !== 0n ||
    (BigInt(guild.permissions) & 0x20n) !== 0n
  )
}

function parseManageableGuilds(payload: unknown): DiscordGuild[] {
  if (!Array.isArray(payload)) {
    throw new Error('Discord devolvió una respuesta de servidores con formato inválido.')
  }

  const manageableGuilds: DiscordGuild[] = []

  for (const value of payload) {
    if (!isDiscordGuild(value)) {
      throw new Error('Discord devolvió un servidor con datos inválidos.')
    }

    if (hasManageablePermissions(value)) {
      manageableGuilds.push({
        id: value.id,
        name: value.name,
        permissions: value.permissions,
      })
    }
  }

  return manageableGuilds
}

export function useDiscordGuilds(providerToken: MaybeRefOrGetter<string | null | undefined>) {
  const guilds = ref<DiscordGuild[]>([])
  const loading = ref(false)
  const error = ref<string | null>(null)
  let activeRequest: AbortController | undefined

  async function refresh(): Promise<void> {
    activeRequest?.abort()

    const token = toValue(providerToken)
    if (!token) {
      guilds.value = []
      loading.value = false
      error.value = null
      return
    }

    const request = new AbortController()
    activeRequest = request
    guilds.value = []
    loading.value = true
    error.value = null

    try {
      const response = await fetch(GUILDS_ENDPOINT, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
        signal: request.signal,
      })

      if (!response.ok) {
        throw new Error(`No se pudieron cargar los servidores de Discord (HTTP ${response.status}).`)
      }

      const payload: unknown = await response.json()
      if (request.signal.aborted) {
        return
      }

      guilds.value = parseManageableGuilds(payload)
    } catch (cause) {
      if (!request.signal.aborted) {
        guilds.value = []
        error.value =
          cause instanceof Error
            ? cause.message
            : 'Ocurrió un error inesperado al cargar los servidores de Discord.'
      }
    } finally {
      if (!request.signal.aborted) {
        loading.value = false
      }
    }
  }

  watch(() => toValue(providerToken), () => void refresh(), { immediate: true })
  onScopeDispose(() => activeRequest?.abort())

  return {
    guilds: readonly(guilds),
    loading: readonly(loading),
    error: readonly(error),
    refresh,
  }
}
