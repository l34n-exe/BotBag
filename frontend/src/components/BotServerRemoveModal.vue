<script setup lang="ts">
import { ref } from 'vue'
import type { BotRecord, GuildBotMember } from '../types/database'

const props = defineProps<{
  bot?: BotRecord | null
  guilds?: any[] // Array de servidores disponibles
}>()

const emit = defineEmits<{
  remove: [bot: BotRecord]
  cancel: []
}>()

const isRemovable = ref(false)
const selectedGuildId = ref('')
const guildName = ref('')
const instructionsCopied = ref(false)
const permissions = ref<string>('')

// Función para verificar si el bot es eliminable en cada servidor
function checkBotRemovability(bot: BotRecord): boolean {
  // Por defecto, los bots no son eliminables desde OAuth2 estándar
  return false
}

const handleRemoveFromServer = (guildId: string) => {
  // Mostrar instrucciones para eliminación manual
  showInstructions()
}

function showInstructions() {
  const instructions = `
=== INSTRUCCIONES PARA EL ADMINISTRADOR ===

Para eliminar ${props.bot?.name || 'el bot'} del servidor:

1. Abre el servidor de Discord en tu navegador
2. Ve a Settings (⚙️ Configuración) - normalmente en la izquierda
3. Haz clic en Bots (o "Add Bot" → "Delete Bot")
4. Busca ${props.bot?.name || 'el nombre del bot'} en la lista
5. Haz clic en el icono X rojo ("X Manage Bot" o "Eliminar Bot")
6. Confirma la eliminación

⚠️ Nota: Solo los administradores pueden eliminar bots desde esta sección.
   Los usuarios normales solo pueden quitar invites de miembros.
  `.trim()

  // Podrías copiar al portapapeles o mostrar en un modal
  console.log('Instrucciones para el admin:\n', instructions)
}

const copyToClipboard = async (text: string) => {
  try {
    await navigator.clipboard.writeText(text)
    instructionsCopied.value = true
    setTimeout(() => {
      instructionsCopied.value = false
    }, 3000)
  } catch (err) {
    console.error('Error al copiar:', err)
  }
}

const handleCancel = () => {
  emit('cancel')
}

// Comprobar si el bot está presente en algún servidor seleccionado
function checkGuildStatus(bot: BotRecord | null): boolean {
  if (!bot || !props.guilds) return false
  
  const selectedGuild = props.guilds.find((g: any) => g.id === selectedGuildId.value)
  return !!selectedGuild && checkBotRemovability(bot)
}

</script>

<template>
  <div class="server-remove-modal" role="dialog" aria-labelledby="remove-bot-title">
    <!-- Modal Header -->
    <div class="modal-header">
      <h3 id="remove-bot-title">Eliminar del Servidor</h3>
      <button @click="handleCancel" class="close-button">×</button>
    </div>

    <!-- Bot Info Card -->
    <div class="bot-info-card">
      <div class="bot-avatar">
        <img v-if="bot?.icon_url" :src="bot.icon_url" alt="" />
        <span v-else class="bot-avatar-placeholder">{{ bot?.name[0]?.toUpperCase() }}</span>
      </div>
      
      <div class="bot-details">
        <h4>{{ bot?.name }}</h4>
        <p class="bot-description">{{ bot?.description || 'Sin descripción' }}</p>
        
        <!-- Permisos del bot -->
        <div class="permissions-badge" v-if="bot?.permissions">
          <span class="badge-label">Permisos:</span>
          <code class="perm-code">{{ bot.permissions }}</code>
        </div>
      </div>

      <!-- Servidores seleccionados -->
      <div class="server-status">
        <div v-if="selectedGuildId" class="active-server">
          <span class="server-icon">🏠</span>
          <span>{{ guildName }}</span>
          <span class="remove-indicator">● Eliminar de este servidor</span>
        </div>
        <p v-else class="no-selection">
          Selecciona un servidor para ver cómo eliminar el bot
        </p>
      </div>
    </div>

    <!-- Instrucciones del Admin -->
    <div class="admin-instructions">
      <h4>📋 Cómo eliminar manualmente (para el administrador):</h4>
      
      <ol>
        <li>
          Abre tu servidor de Discord
        </li>
        <li>
          Ve a 
          <span class="tooltip" data-tip="Configuración del servidor">
            Settings ⚙️
          </span>
        </li>
        <li>
          Haz clic en "Bots" o "Administrar Bot" (X Manage Bot)
        </li>
        <li>
          Confirma la eliminación haciendo clic en el icono X rojo
        </li>
      </ol>

      <!-- Capturar permisos -->
      <div v-if="bot?.permissions" class="copy-permissions">
        <p><strong>Permisos actuales:</strong></p>
        <code :title="bot.permissions">{{ bot.permissions }}</code>
        <button 
          @click="copyToClipboard(bot.permissions)"
          :disabled="!bot.permissions"
          class="copy-btn"
        >
          📋 Copiar permisos
        </button>
      </div>

      <!-- Nota de seguridad -->
      <div class="security-note">
        <strong>⚠️ Importante:</strong> Discord no permite eliminar bots automáticamente desde la API.
        Solo los administradores del servidor pueden hacerlo manualmente siguiendo los pasos anteriores.
      </div>
    </div>

    <!-- Botón de acción (opcional - solo informativo actualmente) -->
    <div class="modal-actions">
      <button @click="handleCancel" class="btn btn-secondary">Cancelar</button>
      <!-- Botón que muestra instrucciones pero no elimina automáticamente -->
      <button 
        type="button"
        @click="showInstructions()"
        class="btn btn-primary"
        :disabled="!bot"
      >
        Ver Instrucciones de Eliminación
      </button>
    </div>
  </div>
</template>

<style scoped>
.server-remove-modal {
  background: var(--modal-bg);
  border-radius: 12px;
  padding: 24px;
  max-width: 500px;
}

.modal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
}

.close-button {
  background: none;
  border: none;
  font-size: 24px;
  cursor: pointer;
  color: var(--text-muted);
  padding: 0;
  line-height: 1;
}

.bot-info-card {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 16px;
  background: var(--bg-secondary);
  border-radius: 8px;
  margin-bottom: 20px;
}

.bot-avatar {
  width: 56px;
  height: 56px;
  border-radius: 50%;
  overflow: hidden;
  background: var(--bg-primary);
}

.bot-avatar img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.bot-avatar-placeholder {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  background: var(--primary);
  color: white;
  font-weight: bold;
}

.bot-details {
  flex: 1;
}

.bot-details h4 {
  margin: 0 0 4px 0;
  font-size: 16px;
}

.bot-description {
  font-size: 13px;
  color: var(--text-muted);
  margin: 0;
}

.permissions-badge {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 8px;
}

.badge-label {
  font-size: 12px;
  color: var(--text-muted);
}

.perm-code {
  font-size: 11px;
  background: var(--bg-primary);
  padding: 4px 8px;
  border-radius: 4px;
  font-family: monospace;
}

.server-status {
  margin-top: 16px;
}

.active-server {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px;
  background: var(--primary);
  color: white;
  border-radius: 8px;
}

.remove-indicator {
  font-size: 12px;
  opacity: 0.9;
}

.no-selection {
  font-size: 13px;
  color: var(--text-muted);
  text-align: center;
}

.admin-instructions {
  margin-top: 24px;
  padding: 16px;
  background: var(--bg-secondary);
  border-radius: 8px;
}

.admin-instructions h4 {
  margin: 0 0 12px 0;
}

.admin-instructions ol {
  padding-left: 24px;
  margin: 0;
}

.admin-instructions li {
  font-size: 13px;
  line-height: 1.6;
  margin-bottom: 8px;
}

.tooltip {
  position: relative;
  cursor: help;
  border-bottom: 1px dashed var(--text-muted);
}

.security-note {
  margin-top: 16px;
  padding: 12px;
  background: var(--error-bg);
  border-radius: 6px;
  font-size: 12px;
  line-height: 1.5;
}

.copy-permissions {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: 12px;
  padding: 12px;
  background: var(--bg-primary);
  border-radius: 6px;
}

.copy-permissions code {
  flex: 1;
  font-size: 12px;
  background: var(--bg-secondary);
  padding: 6px 8px;
  border-radius: 4px;
  overflow-x: auto;
}

.copy-btn {
  font-size: 12px;
  padding: 6px 12px;
  border-radius: 4px;
  border: none;
  background: var(--primary);
  color: white;
  cursor: pointer;
}

.copy-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.modal-actions {
  display: flex;
  gap: 12px;
  margin-top: 24px;
}

.btn {
  padding: 10px 16px;
  border-radius: 6px;
  border: none;
  cursor: pointer;
  font-size: 14px;
  flex: 1;
  text-align: center;
  transition: opacity 0.2s;
}

.btn:hover {
  opacity: 0.9;
}

.btn-secondary {
  background: var(--bg-secondary);
  color: var(--text);
  border: 1px solid var(--border-color);
}

.btn-primary {
  background: var(--primary);
  color: white;
}
</style>
