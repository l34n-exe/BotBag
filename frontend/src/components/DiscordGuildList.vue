<script setup lang="ts">
import { useDiscordGuilds } from '../composables/useDiscordGuilds'

const props = defineProps<{
  providerToken: string | null
}>()

const { guilds, loading, error, refresh } = useDiscordGuilds(() => props.providerToken)
</script>

<template>
  <section aria-labelledby="discord-guilds-heading">
    <h2 id="discord-guilds-heading">Servidores administrables</h2>

    <p v-if="loading" role="status">Cargando servidores de Discord…</p>

    <div v-else-if="error" role="alert">
      <p>{{ error }}</p>
      <button type="button" @click="refresh">Reintentar</button>
    </div>

    <p v-else-if="guilds.length === 0">No se encontraron servidores administrables.</p>

    <ul v-else>
      <li v-for="guild in guilds" :key="guild.id">
        {{ guild.name }}
      </li>
    </ul>
  </section>
</template>
