<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { createPack } from '../services/packService'
import type { BotRecord } from '../types/database'

const props = defineProps<{
  open: boolean
  bots: BotRecord[]
}>()

const emit = defineEmits<{
  close: []
  created: [packId: string]
}>()

const name = ref('')
const selectedBotIds = ref<string[]>([])
const errorMessage = ref('')
const isSaving = ref(false)

const canCreate = computed(() => name.value.trim().length > 0 && selectedBotIds.value.length >= 2)

watch(
  () => props.open,
  (open) => {
    if (open) {
      name.value = ''
      selectedBotIds.value = []
      errorMessage.value = ''
    }
  },
)

async function submit(): Promise<void> {
  if (!canCreate.value || isSaving.value) return

  errorMessage.value = ''
  isSaving.value = true
  try {
    const packId = await createPack(name.value, selectedBotIds.value)
    emit('created', packId)
    emit('close')
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : 'No se pudo crear el pack.'
  } finally {
    isSaving.value = false
  }
}

function close(): void {
  if (!isSaving.value) emit('close')
}
</script>

<template>
  <Teleport to="body">
    <div v-if="open" class="modal-backdrop" @click.self="close" @keydown.esc="close">
      <section
        class="modal-dialog pack-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="pack-modal-title"
      >
        <header class="modal-header">
          <div>
            <div class="eyebrow"><span class="eyebrow-dot"></span> ORGANIZA TU BOLSO</div>
            <h2 id="pack-modal-title">Crear pack</h2>
          </div>
          <button
            class="modal-close-button"
            type="button"
            aria-label="Cerrar"
            :disabled="isSaving"
            @click="close"
          >
            ×
          </button>
        </header>

        <p class="modal-description">
          Agrupa bots para desplegarlos uno por uno en el servidor seleccionado.
        </p>

        <form class="bot-form" @submit.prevent="submit">
          <label class="form-field">
            <span>Nombre del pack</span>
            <input
              v-model="name"
              type="text"
              maxlength="80"
              required
              placeholder="Ej. Moderación básica"
              :disabled="isSaving"
            />
          </label>

          <fieldset class="pack-bot-picker">
            <legend>Selecciona al menos dos bots</legend>
            <p v-if="bots.length === 0" class="pack-empty-selection">
              Primero agrega bots a tu inventario.
            </p>
            <label v-for="bot in bots" :key="bot.id" class="pack-bot-option">
              <input
                v-model="selectedBotIds"
                type="checkbox"
                :value="bot.id"
                :disabled="isSaving"
              />
              <img v-if="bot.avatar_url" :src="bot.avatar_url" :alt="`Avatar de ${bot.name}`" />
              <span v-else class="pack-bot-avatar-fallback" aria-hidden="true">
                {{ bot.name.slice(0, 1).toUpperCase() }}
              </span>
              <span class="pack-bot-copy">
                <strong>{{ bot.name }}</strong>
                <small>{{ bot.category || 'Sin categoría' }}</small>
              </span>
            </label>
          </fieldset>

          <p class="pack-selection-count" aria-live="polite">
            {{ selectedBotIds.length }} seleccionados
          </p>

          <p v-if="errorMessage" class="modal-error" role="alert" aria-live="assertive">
            {{ errorMessage }}
          </p>

          <footer class="modal-footer">
            <button class="secondary-button" type="button" :disabled="isSaving" @click="close">
              Cancelar
            </button>
            <button
              class="primary-button modal-save-button"
              type="submit"
              :disabled="!canCreate || isSaving"
            >
              {{ isSaving ? 'Creando…' : 'Crear pack' }}
            </button>
          </footer>
        </form>
      </section>
    </div>
  </Teleport>
</template>
