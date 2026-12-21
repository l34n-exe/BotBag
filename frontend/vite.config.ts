import vue from '@vitejs/plugin-vue'
import tailwindcss from '@tailwindcss/vite'
import * as supabase from '@supabase/supabase-js'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [vue(), tailwindcss(), supabase()],
})
