<script setup lang="ts">
import { ref, watch } from 'vue'
import { deleteBotRecord, fetchBotRecords } from '../services/botCatalogService'
import type { BotRecord } from '../types/database'

const props = defineProps<{
  bot?: BotRecord | null
}>()

const emit = defineEmits<{
  save: [bot: BotRecord]
  cancel: []
}>()

const form = ref({
  client_id: props.bot?.client_id || '',
  permissions: props.bot?.permissions || '',
  name: props.bot?.name || '',
  description: props.bot?.description || '',
  avatar_url: props.bot?.avatar_url || '',
  notes: props.bot?.notes || '',
  category: props.bot?.category || 'Sin categoría',
  tags: props.bot?.tags || [],
})

// Watch para actualizar el form si se reabre con otro bot
watch(
  () => props.bot,
  (newBot) => {
    if (newBot) {
      form.value = {
        client_id: newBot.client_id,
        permissions: newBot.permissions,
        name: newBot.name,
        description: newBot.description,
        avatar_url: newBot.avatar_url,
        notes: newBot.notes,
        category: newBot.category,
        tags: [...newBot.tags],
      }
    }
  },
  { immediate: true },
)

const tagsInput = ref('')
const selectedCategory = ref(props.bot?.category || 'Sin categoría')
</script>

<template>
  <div class="bot-modal" role="dialog" aria-labelledby="bot-form-title">
    <form @submit.prevent="handleSave">
      <!-- Campo oculto para cliente_id (necesario pero no se muestra) -->
      <input type="hidden" name="client_id" v-model="form.client_id" />

      <!-- Nombre del bot -->
      <div class="form-group">
        <label for="bot-name">Nombre del bot</label>
        <input id="bot-name" v-model="form.name" required placeholder="Ej: Miko, Dyno" />
      </div>

      <!-- Descripción (opcional) -->
      <div class="form-group">
        <label for="bot-description">Descripción</label>
        <textarea id="bot-description" v-model="form.description" rows="2" placeholder="Qué hace este bot..."></textarea>
      </div>

      <!-- Avatar URL (opcional) -->
      <div class="form-group">
        <label for="bot-avatar">Avatar URL (opcional)</label>
        <input id="bot-avatar" v-model="form.avatar_url" placeholder="https://cdn.discordapp.com/avatars/..." />
      </div>

      <!-- Notas personales -->
      <div class="form-group">
        <label for="bot-notes">Notas personales</label>
        <textarea id="bot-notes" v-model="form.notes" rows="3" placeholder="Configuración, comandos útiles..."></textarea>
      </div>

      <!-- Categoría -->
      <div class="form-group">
        <label for="bot-category">Categoría</label>
        <select id="bot-category" v-model="selectedCategory">
          <option value="Moderação">Moderación</option>
          <option value="Música">Música</option>
          <option value="Utilidades">Utilidades</option>
          <option value="Economía">Economía</option>
          <option value="Comunidad">Comunidad</option>
          <option value="Gaming">Gaming</option>
          <option value="Sin categoría">Sin categoría</option>
        </select>
      </div>

      <!-- Etiquetas -->
      <div class="form-group">
        <label for="bot-tags">Etiquetas (separadas por comas)</label>
        <input id="bot-tags" v-model="tagsInput" placeholder="ej: nsfw, moderation, music" />
        <span class="tag-list">{{ form.tags.join(', ') || '(sin etiquetas)' }}</span>
      </div>

      <!-- Botón de guardar -->
      <div class="modal-actions">
        <button type="submit" class="btn btn-primary">Guardar bot</button>
        <button type="button" @click="$emit('cancel')" class="btn btn-secondary">Cancelar</button>
      </div>
    </form>
  </div>
</template>

<style scoped>
.bot-modal {
  background: var(--modal-bg);
  border-radius: 12px;
  padding: 24px;
}

.form-group {
  margin-bottom: 16px;
}

.form-group label {
  display: block;
  margin-bottom: 6px;
  font-weight: 500;
  color: var(--text-muted);
}

.form-group input,
.form-group textarea,
.form-group select {
  width: 100%;
  padding: 8px 12px;
  border: 1px solid var(--border-color);
  border-radius: 6px;
  background: var(--modal-bg);
  color: var(--text);
}

.form-group input:focus,
.form-group textarea:focus,
.form-group select:focus {
  outline: none;
  border-color: var(--primary);
}

.tag-list {
  display: block;
  margin-top: 6px;
  font-size: 12px;
  color: var(--text-muted);
}

.modal-actions {
  display: flex;
  gap: 8px;
  justify-content: flex-end;
}

.btn {
  padding: 10px 16px;
  border-radius: 6px;
  border: none;
  cursor: pointer;
  font-size: 14px;
}

.btn-primary {
  background: var(--primary);
  color: white;
}

.btn-secondary {
  background: var(--bg-secondary);
  color: var(--text);
}
</style>
