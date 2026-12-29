<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useModalFocus } from '../composables/useModalFocus'
import { getBotSaveErrorMessage } from '../features/bots/getBotSaveErrorMessage'
import { parseBotTags } from '../features/bots/parseBotTags'
import { saveBotRecord } from '../services/botCatalogService'
import { fetchDiscordBotMetadata, parseDiscordBotInput } from '../services/discordBotService'
import type { BotRecord } from '../types/database'
import type { DiscordBotMetadata } from '../services/discordBotService'

interface BotPreview {
  id: string
  name: string
  description: string | null
  avatarUrl: string | null
}

const props = defineProps<{
  open: boolean
  userId: string
  categories: string[]
  bot: BotRecord | null
}>()

const emit = defineEmits<{
  close: []
  saved: [bot: BotRecord]
}>()

const input = ref('')
const permissions = ref('0')
const selectedCategory = ref('Sin categoría')
const notes = ref('')
const tagsInput = ref('')
const preview = ref<BotPreview | null>(null)
const previewClientId = ref('')
const errorMessage = ref('')
const isLookingUp = ref(false)
const isSaving = ref(false)

const availableCategories = computed(() =>
  [...new Set([...props.categories, 'Sin categoría'])].sort((a, b) => a.localeCompare(b, 'es')),
)
const currentPreview = computed(() => {
  if (!preview.value || !previewClientId.value) return null

  try {
    return parseDiscordBotInput(input.value).clientId === previewClientId.value
      ? preview.value
      : null
  } catch {
    return null
  }
})

watch(
  () => [props.open, props.bot] as const,
  ([open, bot]) => {
    if (!open) return

    input.value = bot?.client_id ?? ''
    permissions.value = bot?.permissions ?? '0'
    selectedCategory.value = bot?.category || 'Sin categoría'
    notes.value = bot?.notes ?? ''
    tagsInput.value = bot?.tags.join(', ') ?? ''
    preview.value = bot
      ? {
          id: bot.client_id,
          name: bot.name,
          description: bot.description,
          avatarUrl: bot.avatar_url,
        }
      : null
    previewClientId.value = bot?.client_id ?? ''
    errorMessage.value = ''
  },
  { immediate: true },
)

function setPreview(metadata: DiscordBotMetadata): void {
  preview.value = {
    id: metadata.id,
    name: metadata.name,
    description: metadata.description,
    avatarUrl: metadata.icon
      ? `https://cdn.discordapp.com/app-icons/${metadata.id}/${metadata.icon}.png?size=128`
      : null,
  }
  previewClientId.value = metadata.id
}

async function lookupBot(): Promise<void> {
  errorMessage.value = ''
  preview.value = null
  previewClientId.value = ''
  isLookingUp.value = true

  try {
    permissions.value = parseDiscordBotInput(input.value).permissions
    const metadata = await fetchDiscordBotMetadata(input.value)
    setPreview(metadata)
  } catch (error) {
    errorMessage.value =
      error instanceof Error
        ? error.message
        : 'No se pudieron consultar los metadatos del bot en Discord.'
  } finally {
    isLookingUp.value = false
  }
}

async function saveBot(): Promise<void> {
  const botPreview = currentPreview.value
  if (!botPreview || isSaving.value) return
  const userId = props.userId

  errorMessage.value = ''
  if (!/^\d+$/.test(permissions.value)) {
    errorMessage.value = 'Los permisos del bot deben ser un número entero no negativo.'
    return
  }
  isSaving.value = true

  try {
    const bot = await saveBotRecord(
      userId,
      {
        client_id: botPreview.id,
        permissions: permissions.value,
        name: botPreview.name,
        description: botPreview.description,
        avatar_url: botPreview.avatarUrl,
        notes: notes.value.trim(),
        category: selectedCategory.value,
        tags: parseBotTags(tagsInput.value),
      },
      props.bot?.id,
    )

    if (props.userId !== userId) return
    emit('saved', bot)
    emit('close')
  } catch (error) {
    errorMessage.value = getBotSaveErrorMessage(error)
  } finally {
    isSaving.value = false
  }
}

function close(): void {
  if (!isSaving.value && !isLookingUp.value) emit('close')
}

const { setDialog, handleKeydown } = useModalFocus(() => props.open, close)
</script>

<template>
  <Teleport to="body">
    <div v-if="open" class="modal-backdrop" @click.self="close">
      <section
        :ref="setDialog"
        class="modal-dialog"
        role="dialog"
        aria-modal="true"
        :aria-labelledby="'bot-modal-title'"
        tabindex="-1"
        @keydown="handleKeydown"
      >
        <header class="modal-header">
          <div>
            <div class="eyebrow"><span class="eyebrow-dot"></span> TU COLECCIÓN PERSONAL</div>
            <h2 id="bot-modal-title">{{ bot ? 'Editar bot' : 'Agregar un bot' }}</h2>
          </div>
          <button
            class="modal-close-button"
            type="button"
            aria-label="Cerrar"
            :disabled="isSaving || isLookingUp"
            @click="close"
          >
            ×
          </button>
        </header>

        <p class="modal-description">
          Pega el ID o el enlace OAuth2 de Discord para revisar los datos antes de guardarlos.
        </p>

        <form class="bot-form" @submit.prevent="saveBot">
          <div class="form-field">
            <label for="bot-client-input">ID o URL de invitación</label>
            <span class="lookup-row">
              <input
                id="bot-client-input"
                v-model="input"
                type="text"
                inputmode="url"
                autocomplete="off"
                placeholder="ID de aplicación o https://discord.com/oauth2/authorize?..."
                required
                :disabled="isLookingUp || isSaving"
              />
              <button
                class="secondary-button"
                type="button"
                :disabled="!input.trim() || isLookingUp || isSaving"
                @click="lookupBot"
              >
                {{ isLookingUp ? 'Buscando…' : 'Previsualizar' }}
              </button>
            </span>
          </div>

          <section v-if="currentPreview" class="bot-preview" aria-label="Previsualización del bot">
            <img
              v-if="currentPreview.avatarUrl"
              class="preview-avatar"
              :src="currentPreview.avatarUrl"
              :alt="`Avatar de ${currentPreview.name}`"
            />
            <span v-else class="preview-avatar preview-avatar-fallback" aria-hidden="true">
              {{ currentPreview.name.slice(0, 1).toUpperCase() }}
            </span>
            <div class="preview-details">
              <h3>{{ currentPreview.name }}</h3>
              <span class="bot-id">ID · {{ currentPreview.id }}</span>
              <p>
                {{ currentPreview.description || 'Este bot no tiene una descripción pública.' }}
              </p>
            </div>
          </section>

          <label class="form-field">
            <span>Permisos de Discord</span>
            <input
              v-model="permissions"
              type="text"
              inputmode="numeric"
              pattern="[0-9]+"
              required
              placeholder="0"
              :disabled="isSaving"
            />
          </label>

          <label class="form-field">
            <span>Categoría</span>
            <select v-model="selectedCategory" :disabled="isSaving">
              <option v-for="category in availableCategories" :key="category" :value="category">
                {{ category }}
              </option>
            </select>
          </label>

          <label class="form-field">
            <span>Etiquetas</span>
            <input
              v-model="tagsInput"
              type="text"
              placeholder="música, moderación, utilidades"
              :disabled="isSaving"
            />
          </label>

          <label class="form-field">
            <span>Notas personales</span>
            <textarea
              v-model="notes"
              rows="3"
              placeholder="Permisos, configuración o recordatorios para tus servidores…"
              :disabled="isSaving"
            ></textarea>
          </label>

          <p v-if="errorMessage" class="modal-error" role="alert" aria-live="assertive">
            {{ errorMessage }}
          </p>

          <footer class="modal-footer">
            <button
              class="secondary-button"
              type="button"
              :disabled="isSaving || isLookingUp"
              @click="close"
            >
              Cancelar
            </button>
            <button
              class="primary-button modal-save-button"
              type="submit"
              :disabled="!currentPreview || isSaving || isLookingUp"
            >
              {{ isSaving ? 'Guardando…' : bot ? 'Guardar cambios' : 'Guardar bot' }}
            </button>
          </footer>
        </form>
      </section>
    </div>
  </Teleport>
</template>
