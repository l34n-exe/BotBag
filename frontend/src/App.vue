<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import type { Session, Subscription } from '@supabase/supabase-js'
import BotFormModal from './components/BotFormModal.vue'
import PackFormModal from './components/PackFormModal.vue'
import { createRequestGuard } from './features/async/createRequestGuard'
import { filterBots } from './features/bots/filterBots'
import { getSupabaseClient } from './lib/supabase'
import { deleteBotRecord, fetchBotRecords } from './services/botCatalogService'
import { fetchDiscordGuilds, type DiscordGuild } from './services/discordGuildService'
import { generateDiscordInviteUrl } from './services/discordInviteService'
import {
  deletePack,
  fetchPackBotIdsByPack,
  fetchPackDetail,
  fetchPacks,
  type PackBotIdsByPack,
  type PackDetail,
} from './services/packService'
import type { BotRecord, PackRecord } from './types/database'

const session = ref<Session | null>(null)
const bots = ref<BotRecord[]>([])
const searchQuery = ref('')
const selectedCategory = ref('Todas')
const selectedPackId = ref('')
const isLoading = ref(true)
const errorMessage = ref('')
const isBotModalOpen = ref(false)
const editingBot = ref<BotRecord | null>(null)
const isPackModalOpen = ref(false)
const editingPack = ref<PackRecord | null>(null)
const activeView = ref<'inventory' | 'packs'>('inventory')
const packs = ref<PackRecord[]>([])
const packBotIdsByPack = ref<PackBotIdsByPack>({})
const activePackId = ref('')
const activePack = ref<PackDetail | null>(null)
const isPacksLoading = ref(false)
const isPackDetailLoading = ref(false)
const packsError = ref('')
const packDetailError = ref('')
const guilds = ref<DiscordGuild[]>([])
const selectedGuildId = ref('')
const isGuildsLoading = ref(false)
const guildsError = ref('')
const inviteError = ref('')
const inviteMessage = ref('')
const successMessage = ref('')
const accountMessage = ref('')
const searchInput = ref<HTMLInputElement | null>(null)

let authSubscription: Subscription | undefined
const botRequests = createRequestGuard()
const guildRequests = createRequestGuard()
const packRequests = createRequestGuard()
const packDetailRequests = createRequestGuard()
let authInitialized = false
let packEditorUserId: string | null = null

const categories = computed(() => [
  'Todas',
  ...new Set(
    bots.value
      .map((bot) => bot.category || 'Sin categoría')
      .sort((a, b) => a.localeCompare(b, 'es')),
  ),
])
const botCategories = computed(() => categories.value.filter((category) => category !== 'Todas'))
const selectedPackBotIds = computed(() =>
  selectedPackId.value ? (packBotIdsByPack.value[selectedPackId.value] ?? []) : undefined,
)
const packFormBotIds = computed(() =>
  editingPack.value && activePack.value?.pack.id === editingPack.value.id
    ? activePack.value.bots.map((bot) => bot.id)
    : [],
)
const selectedGuildName = computed(
  () => guilds.value.find((guild) => guild.id === selectedGuildId.value)?.name ?? '',
)
const activePackName = computed(
  () =>
    activePack.value?.pack.name ??
    packs.value.find((pack) => pack.id === activePackId.value)?.name ??
    'Pack',
)

const filteredBots = computed(() =>
  filterBots(bots.value, searchQuery.value, selectedCategory.value, selectedPackBotIds.value),
)

function openBotForm(bot: BotRecord | null = null): void {
  editingBot.value = bot
  isBotModalOpen.value = true
}

function onBotSaved(savedBot: BotRecord): void {
  if (savedBot.user_id !== session.value?.user.id) return

  const existingIndex = bots.value.findIndex((bot) => bot.id === savedBot.id)
  successMessage.value =
    existingIndex === -1
      ? `${savedBot.name} se agregó a tu bolso.`
      : `${savedBot.name} se actualizó.`
  if (existingIndex === -1) {
    bots.value.push(savedBot)
  } else {
    bots.value[existingIndex] = savedBot
  }
  bots.value.sort((a, b) => a.name.localeCompare(b.name, 'es'))
}

async function confirmDeleteBot(bot: BotRecord): Promise<void> {
  if (!window.confirm(`¿Eliminar ${bot.name} de tu inventario?`)) return

  const deletingUserId = session.value?.user.id
  errorMessage.value = ''
  try {
    await deleteBotRecord(bot.user_id, bot.id)
    if (session.value?.user.id !== deletingUserId) return
    bots.value = bots.value.filter((savedBot) => savedBot.id !== bot.id)
    for (const botIds of Object.values(packBotIdsByPack.value)) {
      const index = botIds.indexOf(bot.id)
      if (index !== -1) botIds.splice(index, 1)
    }
    const detail = activePack.value
    if (detail) {
      detail.bots = detail.bots.filter((savedBot) => savedBot.id !== bot.id)
    }
    successMessage.value = `${bot.name} se eliminó de tu bolso.`
  } catch (error) {
    errorMessage.value =
      error instanceof Error
        ? `No se pudo eliminar el bot: ${error.message}`
        : 'No se pudo eliminar el bot.'
  }
}

async function loadGuilds(currentSession: Session): Promise<void> {
  const currentRequest = guildRequests.begin()
  const providerToken = currentSession.provider_token
  guildsError.value = ''

  if (!providerToken) {
    guilds.value = []
    selectedGuildId.value = ''
    isGuildsLoading.value = false
    guildsError.value =
      'No hay autorización de Discord para leer tus servidores. Vuelve a conectar tu cuenta.'
    return
  }

  isGuildsLoading.value = true
  try {
    const availableGuilds = await fetchDiscordGuilds(providerToken)
    if (
      !guildRequests.isCurrent(currentRequest) ||
      session.value?.user.id !== currentSession.user.id
    )
      return

    guilds.value = availableGuilds
    if (!availableGuilds.some((guild) => guild.id === selectedGuildId.value)) {
      selectedGuildId.value = availableGuilds[0]?.id ?? ''
    }
  } catch (error) {
    if (guildRequests.isCurrent(currentRequest)) {
      guilds.value = []
      selectedGuildId.value = ''
      guildsError.value =
        error instanceof Error ? error.message : 'No se pudieron cargar tus servidores de Discord.'
    }
  } finally {
    if (guildRequests.isCurrent(currentRequest)) isGuildsLoading.value = false
  }
}

function inviteBot(bot: BotRecord): void {
  inviteError.value = ''
  inviteMessage.value = ''
  try {
    const guild = guilds.value.find((candidate) => candidate.id === selectedGuildId.value)
    if (!selectedGuildId.value || !guild) {
      throw new Error('Elige un servidor administrable en la cabecera antes de invitar el bot.')
    }
    const inviteUrl = generateDiscordInviteUrl({
      clientId: bot.client_id,
      permissions: bot.permissions,
      guildId: selectedGuildId.value,
    })
    const inviteWindow = window.open(inviteUrl, '_blank')
    if (!inviteWindow) {
      throw new Error(
        'Discord no se pudo abrir. Habilita las ventanas emergentes e inténtalo de nuevo.',
      )
    }
    inviteWindow.opener = null
    inviteMessage.value =
      `Se abrió Discord para invitar a ${bot.name} a ${guild.name}. ` +
      'Completa o cancela la autorización allí; Discord no permite confirmar desde BotBag si fue aceptada.'
  } catch (error) {
    inviteError.value =
      error instanceof Error ? error.message : 'No se pudo generar el enlace de invitación.'
  }
}

async function loadPacks(): Promise<void> {
  const userId = session.value?.user.id
  if (!userId) return
  const currentRequest = packRequests.begin()
  packsError.value = ''
  isPacksLoading.value = true
  try {
    const [data, botIdsByPack] = await Promise.all([fetchPacks(), fetchPackBotIdsByPack()])
    if (packRequests.isCurrent(currentRequest) && session.value?.user.id === userId) {
      packs.value = data
      packBotIdsByPack.value = botIdsByPack
      if (!data.some((pack) => pack.id === selectedPackId.value)) {
        selectedPackId.value = ''
      }
    }
  } catch (error) {
    if (packRequests.isCurrent(currentRequest) && session.value?.user.id === userId) {
      packsError.value =
        error instanceof Error
          ? `No se pudieron cargar los packs: ${error.message}`
          : 'No se pudieron cargar los packs.'
    }
  } finally {
    if (packRequests.isCurrent(currentRequest)) isPacksLoading.value = false
  }
}

async function openPack(packId: string): Promise<void> {
  const currentRequest = packDetailRequests.begin()
  const userId = session.value?.user.id
  activeView.value = 'packs'
  activePackId.value = packId
  activePack.value = null
  packDetailError.value = ''
  isPackDetailLoading.value = true
  try {
    const detail = await fetchPackDetail(packId)
    if (packDetailRequests.isCurrent(currentRequest) && session.value?.user.id === userId) {
      activePack.value = detail
    }
  } catch (error) {
    if (packDetailRequests.isCurrent(currentRequest) && session.value?.user.id === userId) {
      packDetailError.value =
        error instanceof Error
          ? `No se pudo abrir el pack: ${error.message}`
          : 'No se pudo abrir el pack.'
    }
  } finally {
    if (packDetailRequests.isCurrent(currentRequest)) isPackDetailLoading.value = false
  }
}

async function handlePackCreated(packId: string): Promise<void> {
  if (session.value?.user.id !== packEditorUserId) return
  const wasEditing = editingPack.value !== null
  isPackModalOpen.value = false
  editingPack.value = null
  packEditorUserId = null
  await loadPacks()
  await openPack(packId)
  successMessage.value = wasEditing ? 'El pack se actualizó.' : 'El pack se creó correctamente.'
}

function showPackList(): void {
  packDetailRequests.invalidate()
  activePackId.value = ''
  activePack.value = null
  packDetailError.value = ''
  activeView.value = 'packs'
}

function showInventory(): void {
  activeView.value = 'inventory'
  activePack.value = null
}

function clearFilters(): void {
  searchQuery.value = ''
  selectedCategory.value = 'Todas'
  selectedPackId.value = ''
}

function openNextPackAction(): void {
  if (bots.value.length < 2) {
    openBotForm()
  } else {
    openPackEditor(null)
  }
}

function openPackEditor(pack: PackRecord | null): void {
  packEditorUserId = session.value?.user.id ?? null
  editingPack.value = pack
  isPackModalOpen.value = true
}

async function confirmDeletePack(pack: PackRecord): Promise<void> {
  if (!window.confirm(`¿Eliminar el pack “${pack.name}”? Esta acción no se puede deshacer.`)) return

  const deletingUserId = session.value?.user.id
  packsError.value = ''
  try {
    await deletePack(pack.id)
    if (session.value?.user.id !== deletingUserId) return
    packs.value = packs.value.filter((savedPack) => savedPack.id !== pack.id)
    delete packBotIdsByPack.value[pack.id]
    if (selectedPackId.value === pack.id) selectedPackId.value = ''
    if (activePackId.value === pack.id) {
      packDetailRequests.invalidate()
      activePackId.value = ''
      activePack.value = null
      activeView.value = 'packs'
    }
    successMessage.value = `El pack ${pack.name} se eliminó.`
  } catch (error) {
    packsError.value =
      error instanceof Error
        ? `No se pudo eliminar el pack: ${error.message}`
        : 'No se pudo eliminar el pack.'
  }
}

function handleSearchShortcut(event: KeyboardEvent): void {
  const target = event.target
  if (
    event.key !== '/' ||
    !searchInput.value ||
    event.ctrlKey ||
    event.metaKey ||
    event.altKey ||
    (target instanceof HTMLElement &&
      (target.isContentEditable ||
        target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT'))
  ) {
    return
  }

  event.preventDefault()
  searchInput.value?.focus()
}

async function loadBots(userId: string): Promise<void> {
  const currentRequest = botRequests.begin()
  isLoading.value = true
  errorMessage.value = ''

  try {
    const data = await fetchBotRecords(userId)
    if (botRequests.isCurrent(currentRequest) && session.value?.user.id === userId) {
      bots.value = data
    }
  } catch (error) {
    if (botRequests.isCurrent(currentRequest)) {
      errorMessage.value =
        error instanceof Error
          ? `No se pudo cargar el bolso: ${error.message}`
          : 'No se pudo cargar el bolso. Inténtalo de nuevo.'
    }
  } finally {
    if (botRequests.isCurrent(currentRequest)) isLoading.value = false
  }
}

function onAuthStateChange(nextSession: Session | null): void {
  const previousSession = session.value
  const previousUserId = previousSession?.user.id
  session.value = nextSession

  if (!authInitialized) return

  if (!nextSession) {
    botRequests.invalidate()
    guildRequests.invalidate()
    bots.value = []
    packRequests.invalidate()
    packDetailRequests.invalidate()
    packs.value = []
    packBotIdsByPack.value = {}
    selectedPackId.value = ''
    activePackId.value = ''
    activePack.value = null
    activeView.value = 'inventory'
    isPackModalOpen.value = false
    packEditorUserId = null
    packsError.value = ''
    packDetailError.value = ''
    guilds.value = []
    selectedGuildId.value = ''
    guildsError.value = ''
    inviteError.value = ''
    inviteMessage.value = ''
    successMessage.value = ''
    accountMessage.value = ''
    isBotModalOpen.value = false
    editingBot.value = null
    isLoading.value = false
    isPacksLoading.value = false
    isGuildsLoading.value = false
    isPackDetailLoading.value = false
    errorMessage.value = ''
    return
  }

  if (nextSession.user.id !== previousUserId) {
    botRequests.invalidate()
    guildRequests.invalidate()
    packRequests.invalidate()
    packDetailRequests.invalidate()
    accountMessage.value = ''
    successMessage.value = ''
    bots.value = []
    void loadBots(nextSession.user.id)
    packs.value = []
    packBotIdsByPack.value = {}
    selectedPackId.value = ''
    activePackId.value = ''
    activePack.value = null
    activeView.value = 'inventory'
    isPackModalOpen.value = false
    editingPack.value = null
    packEditorUserId = null
    isBotModalOpen.value = false
    editingBot.value = null
    searchQuery.value = ''
    selectedCategory.value = 'Todas'
    inviteError.value = ''
    inviteMessage.value = ''
    guildsError.value = ''
    void loadPacks()
    void loadGuilds(nextSession)
  } else if (nextSession.provider_token !== previousSession?.provider_token) {
    if (nextSession.provider_token) {
      void loadGuilds(nextSession)
    } else {
      guildRequests.invalidate()
      guilds.value = []
      selectedGuildId.value = ''
      isGuildsLoading.value = false
      guildsError.value =
        'La autorización de Discord ya no está disponible. Vuelve a conectar tu cuenta para consultar tus servidores.'
    }
  }
}

onMounted(async () => {
  window.addEventListener('keydown', handleSearchShortcut)

  try {
    const client = getSupabaseClient()
    const { data, error } = await client.auth.getSession()
    if (error) throw error

    session.value = data.session
    authInitialized = true
    authSubscription = client.auth.onAuthStateChange((_event, nextSession) => {
      onAuthStateChange(nextSession)
    }).data.subscription

    if (data.session) {
      await loadBots(data.session.user.id)
      await loadPacks()
      await loadGuilds(data.session)
    } else {
      isLoading.value = false
    }
  } catch (error) {
    isLoading.value = false
    errorMessage.value =
      error instanceof Error
        ? error.message
        : 'No se pudo iniciar la aplicación. Revisa la configuración de Supabase.'
  }
})

onUnmounted(() => {
  window.removeEventListener('keydown', handleSearchShortcut)
  authSubscription?.unsubscribe()
})

async function signInWithDiscord(): Promise<void> {
  errorMessage.value = ''
  accountMessage.value = ''
  try {
    const { error } = await getSupabaseClient().auth.signInWithOAuth({
      provider: 'discord',
      options: {
        scopes: 'identify guilds',
        redirectTo: window.location.origin,
      },
    })
    if (error) throw error
  } catch (error) {
    errorMessage.value =
      error instanceof Error
        ? `No se pudo iniciar sesión: ${error.message}`
        : 'No se pudo iniciar sesión con Discord.'
  }
}

async function signOut(): Promise<void> {
  errorMessage.value = ''
  try {
    const { error } = await getSupabaseClient().auth.signOut()
    if (error) throw error
    accountMessage.value = 'Sesión cerrada correctamente.'
  } catch (error) {
    errorMessage.value =
      error instanceof Error
        ? `No se pudo cerrar sesión: ${error.message}`
        : 'No se pudo cerrar sesión.'
  }
}
</script>

<template>
  <div class="app-shell">
    <aside class="sidebar">
      <a class="brand" href="#" aria-label="BotBag, inicio">
        <span class="brand-mark" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none">
            <path d="M5 8.5h14l1 12H4l1-12Z" />
            <path d="M9 9V6a3 3 0 0 1 6 0v3" />
            <path d="M9 14h.01M15 14h.01" />
          </svg>
        </span>
        <span>botbag<span class="brand-period">.</span></span>
      </a>

      <div class="sidebar-label">ESPACIO PERSONAL</div>
      <nav class="side-nav" aria-label="Navegación principal">
        <button
          class="nav-link"
          :class="{ 'nav-link-active': activeView === 'inventory' }"
          type="button"
          :aria-current="activeView === 'inventory' ? 'page' : undefined"
          @click="showInventory"
        >
          <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <rect x="4" y="4" width="6" height="6" rx="1.5" />
            <rect x="14" y="4" width="6" height="6" rx="1.5" />
            <rect x="4" y="14" width="6" height="6" rx="1.5" />
            <rect x="14" y="14" width="6" height="6" rx="1.5" />
          </svg>
          Mi inventario
          <span class="nav-count">{{ bots.length }}</span>
        </button>
        <button
          class="nav-link"
          :class="{ 'nav-link-active': activeView === 'packs' }"
          type="button"
          :aria-current="activeView === 'packs' ? 'page' : undefined"
          @click="showPackList"
        >
          <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M4 7.5h6l2 2h8v9H4v-11Z" />
            <path d="M4 7.5V6a1 1 0 0 1 1-1h5l2 2" />
          </svg>
          Mis packs
          <span class="nav-count">{{ packs.length }}</span>
        </button>
      </nav>

      <div v-if="activeView === 'inventory'" class="sidebar-label category-heading">CATEGORÍAS</div>
      <nav
        v-if="activeView === 'inventory'"
        class="category-nav"
        aria-label="Filtrar por categoría"
      >
        <button
          v-for="category in categories"
          :key="category"
          class="category-link"
          :class="{ 'category-link-active': selectedCategory === category }"
          type="button"
          :aria-pressed="selectedCategory === category"
          @click="selectedCategory = category"
        >
          <span class="category-dot" :class="{ 'category-dot-all': category === 'Todas' }"></span>
          <span class="category-name">{{ category }}</span>
          <span v-if="category === 'Todas'" class="category-count">{{ bots.length }}</span>
        </button>
      </nav>

      <div class="sidebar-bottom">
        <div class="privacy-note">
          <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M12 3 19 6v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6l7-3Z" />
            <path d="m9 12 2 2 4-4" />
          </svg>
          <span>Tu colección es privada</span>
        </div>
        <span class="sidebar-version">BOTBAG · TU COLECCIÓN DE BOTS</span>
      </div>
    </aside>

    <main id="inventario" class="main-content">
      <header class="topbar">
        <div class="breadcrumb">
          <span>Mi espacio</span><span class="breadcrumb-separator">/</span>
          {{ activeView === 'inventory' ? 'Inventario' : activePackId ? activePackName : 'Packs' }}
        </div>
        <div v-if="session" class="account-area">
          <span class="account-name">{{
            session.user.user_metadata.full_name || session.user.user_metadata.name || 'Mi cuenta'
          }}</span>
          <label class="guild-selector">
            <span>INVITAR EN</span>
            <select
              v-model="selectedGuildId"
              aria-label="Servidor de destino"
              :disabled="isGuildsLoading || guilds.length === 0"
              :title="
                guilds.length === 0
                  ? 'Conecta Discord y autoriza el acceso a tus servidores.'
                  : 'Selecciona el servidor de destino.'
              "
            >
              <option value="" disabled>
                {{
                  isGuildsLoading
                    ? 'Cargando servidores…'
                    : guilds.length
                      ? 'Selecciona servidor'
                      : 'Sin servidores'
                }}
              </option>
              <option v-for="guild in guilds" :key="guild.id" :value="guild.id">
                {{ guild.name }}
              </option>
            </select>
          </label>
          <img
            v-if="session.user.user_metadata.avatar_url"
            class="account-avatar"
            :src="session.user.user_metadata.avatar_url"
            alt=""
          />
          <span v-else class="account-avatar account-avatar-fallback" aria-hidden="true">B</span>
          <button class="sign-out-button" type="button" @click="signOut">Salir</button>
        </div>
        <button v-else class="login-link" type="button" @click="signInWithDiscord">
          Conectar Discord
          <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M7 17 17 7M7 7h10v10" />
          </svg>
        </button>
      </header>
      <div
        v-if="session && !guildsError && !isGuildsLoading && guilds.length === 0"
        class="notice notice-info"
        role="status"
      >
        No encontramos servidores que puedas administrar. Revisa tus permisos en Discord o vuelve a
        autorizar el acceso.
        <button type="button" @click="signInWithDiscord">Reconectar Discord</button>
      </div>
      <div v-if="successMessage" class="notice notice-success" role="status" aria-live="polite">
        {{ successMessage }}
      </div>
      <div v-if="accountMessage" class="notice notice-success" role="status" aria-live="polite">
        {{ accountMessage }}
      </div>
      <div v-if="guildsError" class="notice notice-error" role="alert">
        <span>{{ guildsError }}</span>
        <button type="button" @click="signInWithDiscord">Reconectar Discord</button>
      </div>
      <div v-if="inviteError" class="notice notice-error" role="alert">
        {{ inviteError }}
      </div>
      <div v-if="inviteMessage" class="notice notice-success" role="status" aria-live="polite">
        {{ inviteMessage }}
      </div>

      <section v-if="activeView === 'inventory'" class="inventory">
        <div class="page-heading">
          <div>
            <div class="eyebrow"><span class="eyebrow-dot"></span> TU COLECCIÓN PERSONAL</div>
            <h1>Mi bolso<span class="heading-period">.</span></h1>
            <p class="page-description">
              Todos tus bots favoritos, listos para cualquier servidor.
            </p>
            <button v-if="session" class="create-bot-button" type="button" @click="openBotForm()">
              <span aria-hidden="true">+</span>
              Agregar bot
            </button>
          </div>
          <div class="bot-total" aria-live="polite">
            <span class="bot-total-number">{{ bots.length.toString().padStart(2, '0') }}</span>
            <span class="bot-total-label">BOTS<br />GUARDADOS</span>
          </div>
        </div>

        <div class="toolbar">
          <label class="search-box">
            <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <circle cx="10.8" cy="10.8" r="6.8" />
              <path d="m16 16 4 4" />
            </svg>
            <input
              ref="searchInput"
              v-model="searchQuery"
              type="search"
              placeholder="Buscar bots, notas, etiquetas..."
              aria-label="Buscar bots por nombre, descripción, categoría, notas o etiquetas"
            />
            <kbd>/</kbd>
          </label>
          <label class="toolbar-category">
            <span>CATEGORÍA</span>
            <select v-model="selectedCategory" aria-label="Filtrar por categoría">
              <option v-for="category in categories" :key="category" :value="category">
                {{ category }}
              </option>
            </select>
          </label>
          <label v-if="packs.length" class="toolbar-category">
            <span>PACK</span>
            <select v-model="selectedPackId" aria-label="Filtrar por pack">
              <option value="">Todos los packs</option>
              <option v-for="pack in packs" :key="pack.id" :value="pack.id">
                {{ pack.name }}
              </option>
            </select>
          </label>
        </div>

        <div v-if="errorMessage" class="notice notice-error" role="alert">
          <span>{{ errorMessage }}</span>
          <button v-if="session" type="button" @click="loadBots(session.user.id)">
            Reintentar
          </button>
        </div>
        <div v-if="!session && !isLoading && !errorMessage" class="status-panel sign-in-panel">
          <span class="status-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none">
              <path d="M12 3 19 6v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6l7-3Z" />
              <path d="M12 10v4m0 3h.01" />
            </svg>
          </span>
          <h2>Conecta tu cuenta para abrir el bolso</h2>
          <p>Inicia sesión con Discord para ver tu colección privada de bots.</p>
          <button class="primary-button" type="button" @click="signInWithDiscord">
            Continuar con Discord
          </button>
        </div>

        <div v-else-if="isLoading" class="status-panel" role="status" aria-live="polite">
          <span class="loading-spinner" aria-hidden="true"></span>
          <p>Cargando tu colección...</p>
        </div>

        <div v-else-if="session && bots.length === 0 && !errorMessage" class="status-panel">
          <span class="status-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none">
              <path d="M5 8.5h14l1 12H4l1-12Z" />
              <path d="M9 9V6a3 3 0 0 1 6 0v3" />
            </svg>
          </span>
          <h2>Tu bolso está listo</h2>
          <p>Agrega tu primer bot y quedará disponible para buscarlos e invitarlos.</p>
          <button class="primary-button" type="button" @click="openBotForm()">Agregar bot</button>
        </div>

        <div
          v-else-if="session && filteredBots.length === 0 && !errorMessage"
          class="status-panel compact-status"
        >
          <h2>No encontramos bots</h2>
          <p>Prueba con otra búsqueda, categoría o pack.</p>
          <button class="text-button" type="button" @click="clearFilters">Limpiar filtros</button>
        </div>

        <section v-else-if="session && !errorMessage" class="bot-grid" aria-label="Bots guardados">
          <article v-for="(bot, index) in filteredBots" :key="bot.id" class="bot-card">
            <div class="card-topline">
              <span class="card-index">{{ String(index + 1).padStart(2, '0') }}</span>
              <div class="card-actions">
                <span class="card-category">{{ bot.category || 'Sin categoría' }}</span>
                <button
                  class="card-invite-button"
                  type="button"
                  :disabled="!selectedGuildId"
                  :title="
                    !selectedGuildId
                      ? 'Selecciona un servidor administrable en la cabecera.'
                      : 'Abre Discord para invitar este bot.'
                  "
                  :aria-label="`Invitar ${bot.name} al servidor seleccionado`"
                  @click="inviteBot(bot)"
                >
                  Invitar
                </button>
                <button
                  class="card-edit-button"
                  type="button"
                  :aria-label="`Editar ${bot.name}`"
                  @click="openBotForm(bot)"
                >
                  Editar
                </button>
                <button
                  class="card-delete-button"
                  type="button"
                  :aria-label="`Eliminar ${bot.name} del inventario`"
                  @click="confirmDeleteBot(bot)"
                >
                  Eliminar
                </button>
              </div>
            </div>
            <div class="bot-identity">
              <img
                v-if="bot.avatar_url"
                class="bot-avatar"
                :src="bot.avatar_url"
                :alt="`Avatar de ${bot.name}`"
              />
              <span v-else class="bot-avatar bot-avatar-fallback" aria-hidden="true">{{
                bot.name.slice(0, 1).toUpperCase()
              }}</span>
              <div class="bot-name-wrap">
                <h2 class="bot-name">{{ bot.name }}</h2>
                <span class="bot-id">ID · {{ bot.client_id }}</span>
              </div>
              <span class="bot-status-dot" title="Guardado en tu bolso"></span>
            </div>
            <p v-if="bot.description" class="bot-description">{{ bot.description }}</p>
            <div v-if="bot.tags.length" class="bot-tags" :aria-label="`Etiquetas de ${bot.name}`">
              <span v-for="tag in bot.tags" :key="tag" class="bot-tag">{{ tag }}</span>
            </div>
            <div class="card-divider"></div>
            <div class="notes-label">
              <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9l-6-6Z" />
                <path d="M14 3v6h6m-11 5h6m-6 4h6" />
              </svg>
              NOTAS
            </div>
            <p class="bot-notes" :class="{ 'bot-notes-empty': !bot.notes.trim() }">
              {{ bot.notes.trim() || 'Sin notas de configuración' }}
            </p>
          </article>
        </section>

        <footer v-if="session && !isLoading && bots.length > 0" class="inventory-footer">
          <span>MOSTRANDO {{ filteredBots.length }} DE {{ bots.length }} BOTS</span>
          <span>BOTBAG <span class="footer-period">●</span> HECHO PARA TU SERVIDOR</span>
        </footer>
      </section>

      <section v-else class="inventory packs-view">
        <template v-if="activePackId">
          <div class="packs-detail-heading">
            <button class="text-button pack-back-button" type="button" @click="showPackList">
              ← Volver a packs
            </button>
            <div class="page-heading">
              <div>
                <div class="eyebrow"><span class="eyebrow-dot"></span> DESPLIEGUE SECUENCIAL</div>
                <h1>{{ activePackName }}<span class="heading-period">.</span></h1>
                <p class="page-description">
                  {{ activePack?.bots.length ?? 0 }} bots ·
                  {{
                    selectedGuildName
                      ? `Destino: ${selectedGuildName}`
                      : 'Selecciona un servidor en la cabecera'
                  }}
                </p>
              </div>
              <div class="bot-total">
                <span class="bot-total-number">{{
                  (activePack?.bots.length ?? 0).toString().padStart(2, '0')
                }}</span>
                <span class="bot-total-label">BOTS<br />EN EL PACK</span>
              </div>
            </div>
          </div>

          <div v-if="isPackDetailLoading" class="status-panel" role="status">
            <span class="loading-spinner" aria-hidden="true"></span>
            <p>Cargando el pack...</p>
          </div>
          <div v-else-if="packDetailError" class="notice notice-error" role="alert">
            {{ packDetailError }}
            <button
              v-if="packs.length"
              class="text-button"
              type="button"
              @click="openPack(activePackId)"
            >
              Reintentar
            </button>
          </div>
          <template v-else-if="activePack">
            <div class="pack-management-actions">
              <button
                class="secondary-button"
                type="button"
                @click="openPackEditor(activePack.pack)"
              >
                Editar orden y bots
              </button>
              <button
                class="card-delete-button"
                type="button"
                @click="confirmDeletePack(activePack.pack)"
              >
                Eliminar pack
              </button>
            </div>
            <ol class="pack-detail-list" aria-label="Bots del pack en orden de invitación">
              <li v-for="(bot, index) in activePack.bots" :key="bot.id" class="pack-detail-item">
                <span class="pack-step-number">{{ String(index + 1).padStart(2, '0') }}</span>
                <img
                  v-if="bot.avatar_url"
                  class="pack-detail-avatar"
                  :src="bot.avatar_url"
                  :alt="`Avatar de ${bot.name}`"
                />
                <span v-else class="pack-detail-avatar pack-bot-avatar-fallback" aria-hidden="true">
                  {{ bot.name.slice(0, 1).toUpperCase() }}
                </span>
                <div class="pack-detail-copy">
                  <h2>{{ bot.name }}</h2>
                  <span class="bot-id">ID · {{ bot.client_id }}</span>
                  <p>{{ bot.description || 'Sin descripción disponible.' }}</p>
                </div>
                <button
                  class="primary-button pack-invite-button"
                  type="button"
                  :disabled="!selectedGuildId"
                  :title="
                    !selectedGuildId
                      ? 'Selecciona un servidor administrable en la cabecera.'
                      : 'Abre Discord para invitar este bot.'
                  "
                  :aria-label="`Invitar ${bot.name} al servidor ${selectedGuildName || 'seleccionado'}`"
                  @click="inviteBot(bot)"
                >
                  Invitar
                </button>
              </li>
            </ol>
          </template>
        </template>

        <template v-else>
          <div class="page-heading">
            <div>
              <div class="eyebrow"><span class="eyebrow-dot"></span> ORGANIZA TU BOLSO</div>
              <h1>Mis packs<span class="heading-period">.</span></h1>
              <p class="page-description">
                Agrupa bots y despliega cada uno en orden en tu servidor.
              </p>
            </div>
            <button
              class="create-bot-button"
              type="button"
              :disabled="bots.length < 2"
              :title="
                bots.length < 2
                  ? 'Agrega al menos dos bots para crear un pack.'
                  : 'Crear un pack con bots en el orden que elijas.'
              "
              @click="openPackEditor(null)"
            >
              <span aria-hidden="true">+</span>
              Crear pack
            </button>
          </div>

          <div v-if="packsError" class="notice notice-error" role="alert">
            {{ packsError }}
            <button class="text-button" type="button" @click="loadPacks">Reintentar</button>
          </div>

          <div v-if="isPacksLoading" class="status-panel" role="status">
            <span class="loading-spinner" aria-hidden="true"></span>
            <p>Cargando tus packs...</p>
          </div>
          <div v-else-if="packs.length === 0" class="status-panel">
            <span class="status-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none">
                <path d="M4 7.5h6l2 2h8v9H4v-11Z" />
                <path d="M4 7.5V6a1 1 0 0 1 1-1h5l2 2" />
              </svg>
            </span>
            <h2>Aún no tienes packs</h2>
            <p>
              {{
                bots.length < 2
                  ? 'Guarda al menos dos bots para crear tu primer pack.'
                  : 'Agrupa bots para invitarlos uno por uno al servidor elegido.'
              }}
            </p>
            <button class="primary-button" type="button" @click="openNextPackAction">
              {{ bots.length < 2 ? 'Agregar bot' : 'Crear pack' }}
            </button>
          </div>
          <section v-else class="packs-grid" aria-label="Packs guardados">
            <article v-for="pack in packs" :key="pack.id" class="pack-card">
              <div class="pack-card-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none">
                  <path d="M4 7.5h6l2 2h8v9H4v-11Z" />
                  <path d="M4 7.5V6a1 1 0 0 1 1-1h5l2 2" />
                </svg>
              </div>
              <div class="pack-card-copy">
                <h2>{{ pack.name }}</h2>
                <p>{{ new Date(pack.created_at).toLocaleDateString('es') }}</p>
              </div>
              <button class="secondary-button" type="button" @click="openPack(pack.id)">
                Ver pack
              </button>
              <button
                class="card-delete-button"
                type="button"
                :aria-label="`Eliminar pack ${pack.name}`"
                @click="confirmDeletePack(pack)"
              >
                Eliminar
              </button>
            </article>
          </section>
        </template>
      </section>
    </main>
  </div>
  <BotFormModal
    v-if="session"
    :open="isBotModalOpen"
    :user-id="session.user.id"
    :categories="botCategories"
    :bot="editingBot"
    @close="isBotModalOpen = false"
    @saved="onBotSaved"
  />
  <PackFormModal
    v-if="session"
    :open="isPackModalOpen"
    :bots="bots"
    :pack="editingPack"
    :initial-bot-ids="packFormBotIds"
    @close="isPackModalOpen = false"
    @created="handlePackCreated"
  />
</template>
