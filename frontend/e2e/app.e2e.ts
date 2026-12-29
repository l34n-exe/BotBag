import { expect, test, type Page } from '@playwright/test'

const SUPABASE_URL = 'https://e2e-project.supabase.co'
const USER_ID = '00000000-0000-4000-8000-000000000001'
const INITIAL_BOT_ID = 'bot-seed'
const INITIAL_BOT_CLIENT_ID = '12345678901234567'
const INITIAL_GUILD_ID = '98765432109876543'

interface MockBot {
  id: string
  user_id: string
  client_id: string
  permissions: string
  name: string
  description: string | null
  avatar_url: string | null
  notes: string
  category: string
  tags: string[]
  created_at: string
}

interface MockPack {
  id: string
  user_id: string
  name: string
  description: string | null
  created_at: string
}

interface MockPackBot {
  pack_id: string
  bot_id: string
  sort_order: number
}

async function installApiMocks(page: Page): Promise<void> {
  const bots: MockBot[] = [
    {
      id: INITIAL_BOT_ID,
      user_id: USER_ID,
      client_id: INITIAL_BOT_CLIENT_ID,
      permissions: '0',
      name: 'A Long Utility Bot Name for Small Screens',
      description: 'Bot de prueba',
      avatar_url: null,
      notes: 'Notas iniciales',
      category: 'Utilidades',
      tags: ['música', 'moderación', 'utilidades'],
      created_at: '2026-01-01T00:00:00.000Z',
    },
  ]
  const packs: MockPack[] = []
  const packBots: MockPackBot[] = []
  let botCount = 0
  let packCount = 0

  await page.route('https://discord.com/**', async (route) => {
    const url = new URL(route.request().url())
    if (url.pathname === '/api/v10/users/@me/guilds') {
      await route.fulfill({
        json: [{ id: INITIAL_GUILD_ID, name: 'Main server', permissions: '32' }],
      })
      return
    }

    if (url.pathname.startsWith('/api/v10/applications/')) {
      const clientId = url.pathname.split('/')[4]
      await route.fulfill({
        json: {
          id: clientId,
          name: 'New Utility Bot',
          description: 'Bot agregado durante la prueba E2E.',
          icon: null,
        },
      })
      return
    }

    await route.fulfill({
      status: 200,
      contentType: 'text/html',
      body: '<title>Discord mock</title>',
    })
  })

  await page.route(`${SUPABASE_URL}/auth/v1/authorize**`, async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'text/html',
      body: '<title>OAuth mock</title>',
    })
  })

  await page.route(`${SUPABASE_URL}/auth/v1/logout**`, async (route) => {
    await route.fulfill({ status: 204 })
  })

  await page.route(`${SUPABASE_URL}/rest/v1/**`, async (route) => {
    const request = route.request()
    const url = new URL(request.url())
    const table = url.pathname.split('/').at(-1)
    const idFilter = url.searchParams.get('id')
    const packFilter = url.searchParams.get('pack_id')
    let result: unknown[] = []

    if (table === 'rpc' || url.pathname.includes('/rpc/')) {
      const functionName = url.pathname.split('/').at(-1)
      const body = request.postDataJSON() as { p_name: string; p_bot_ids: string[] }
      if (functionName === 'create_pack_with_bots') {
        const pack: MockPack = {
          id: `pack-${++packCount}`,
          user_id: USER_ID,
          name: body.p_name,
          description: null,
          created_at: new Date().toISOString(),
        }
        packs.unshift(pack)
        body.p_bot_ids.forEach((botId, index) =>
          packBots.push({ pack_id: pack.id, bot_id: botId, sort_order: index + 1 }),
        )
        await route.fulfill({ json: pack.id })
        return
      }
      if (functionName === 'update_pack_with_bots') {
        const updateBody = request.postDataJSON() as {
          p_pack_id: string
          p_name: string
          p_bot_ids: string[]
        }
        const pack = packs.find((candidate) => candidate.id === updateBody.p_pack_id)
        if (pack) pack.name = updateBody.p_name
        for (let index = packBots.length - 1; index >= 0; index -= 1) {
          if (packBots[index].pack_id === updateBody.p_pack_id) packBots.splice(index, 1)
        }
        updateBody.p_bot_ids.forEach((botId, index) =>
          packBots.push({
            pack_id: updateBody.p_pack_id,
            bot_id: botId,
            sort_order: index + 1,
          }),
        )
        await route.fulfill({ json: updateBody.p_pack_id })
        return
      }
    } else if (table === 'bots') {
      if (request.method() === 'GET') {
        result = [...bots]
        if (idFilter?.startsWith('eq.')) {
          result = result.filter((row) => (row as MockBot).id === idFilter.slice(3))
        } else if (idFilter?.startsWith('in.(')) {
          const ids = idFilter.slice(4, -1).split(',')
          result = result.filter((row) => ids.includes((row as MockBot).id))
        }
      } else if (request.method() === 'POST') {
        const body = request.postDataJSON() as Omit<MockBot, 'id' | 'created_at'>
        const bot = {
          ...body,
          id: `bot-created-${++botCount}`,
          created_at: new Date().toISOString(),
        }
        bots.push(bot)
        result = [bot]
      } else if (request.method() === 'PATCH') {
        const body = request.postDataJSON() as Partial<MockBot>
        const bot = bots.find((candidate) => candidate.id === idFilter?.slice(3))
        if (bot) Object.assign(bot, body)
        result = bot ? [bot] : []
      } else if (request.method() === 'DELETE') {
        const bot = bots.find((candidate) => candidate.id === idFilter?.slice(3))
        if (bot) {
          bots.splice(bots.indexOf(bot), 1)
          for (let index = packBots.length - 1; index >= 0; index -= 1) {
            if (packBots[index].bot_id === bot.id) packBots.splice(index, 1)
          }
          result = [bot]
        }
      }
    } else if (table === 'packs') {
      if (request.method() === 'GET') {
        result = idFilter?.startsWith('eq.')
          ? packs.filter((pack) => pack.id === idFilter.slice(3))
          : [...packs]
      } else if (request.method() === 'DELETE') {
        const pack = packs.find((candidate) => candidate.id === idFilter?.slice(3))
        if (pack) {
          packs.splice(packs.indexOf(pack), 1)
          for (let index = packBots.length - 1; index >= 0; index -= 1) {
            if (packBots[index].pack_id === pack.id) packBots.splice(index, 1)
          }
          result = [pack]
        }
      }
    } else if (table === 'pack_bots') {
      result = packFilter?.startsWith('eq.')
        ? packBots.filter((row) => row.pack_id === packFilter.slice(3))
        : [...packBots]
    }

    const isObjectResponse = request.headers().accept?.includes('vnd.pgrst.object+json')
    const body = isObjectResponse ? (result[0] ?? null) : result
    await route.fulfill({ status: 200, json: body })
  })
}

async function signInAsTestUser(page: Page): Promise<void> {
  await page.addInitScript((userId) => {
    const expiresAt = Math.floor(Date.now() / 1000) + 3600
    const payload = btoa(
      JSON.stringify({ sub: userId, exp: expiresAt, aud: 'authenticated', role: 'authenticated' }),
    )
    const session = {
      access_token: `e30.${payload}.signature`,
      token_type: 'bearer',
      expires_in: 3600,
      expires_at: expiresAt,
      refresh_token: 'mock-refresh-token',
      provider_token: 'mock-discord-provider-token',
      user: {
        id: userId,
        aud: 'authenticated',
        role: 'authenticated',
        app_metadata: { provider: 'discord', providers: ['discord'] },
        user_metadata: { name: 'E2E User' },
        created_at: '2026-01-01T00:00:00.000Z',
      },
    }
    localStorage.setItem('sb-e2e-project-auth-token', JSON.stringify(session))
  }, USER_ID)
  await page.goto('/')
  await expect(page.getByLabel('Servidor de destino')).toBeVisible()
}

test('starts the Discord login flow with the required guild scope', async ({ page }) => {
  await installApiMocks(page)
  const authorization = page.waitForRequest((request) =>
    request.url().startsWith(`${SUPABASE_URL}/auth/v1/authorize`),
  )
  await page.goto('/')
  await page.getByRole('button', { name: 'Continuar con Discord' }).click()

  const request = await authorization
  const url = new URL(request.url())
  expect(url.searchParams.get('provider')).toBe('discord')
  expect(url.searchParams.get('scopes')).toContain('guilds')
})

test('adds, edits, filters, orders, invites, and deletes bots and packs', async ({ page }) => {
  await installApiMocks(page)
  await signInAsTestUser(page)

  const addBotButton = page.getByRole('button', { name: 'Agregar bot' }).first()
  await addBotButton.click()
  const botDialog = page.getByRole('dialog')
  await expect(botDialog).toBeFocused()
  await page.keyboard.press('Shift+Tab')
  await expect(page.getByRole('button', { name: 'Cancelar' })).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(page.getByRole('button', { name: 'Cerrar' })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(botDialog).toBeHidden()
  await expect(addBotButton).toBeFocused()

  await addBotButton.click()
  await page.getByLabel('ID o URL de invitación').fill('12345678901234568')
  await page.getByRole('button', { name: 'Previsualizar' }).click()
  await expect(page.getByRole('heading', { name: 'New Utility Bot' })).toBeVisible()
  await page.getByRole('textbox', { name: 'Etiquetas' }).fill('pruebas-e2e, moderación, utilidades')
  await page.getByLabel('Notas personales').fill('Configuración E2E')
  await page.getByRole('button', { name: 'Guardar bot' }).click()
  await expect(page.getByRole('heading', { name: 'New Utility Bot' })).toBeVisible()

  await page.getByRole('button', { name: 'Editar New Utility Bot' }).click()
  await page.getByLabel('Notas personales').fill('Notas editadas')
  await page.getByRole('button', { name: 'Guardar cambios' }).click()
  await expect(page.getByText('Notas editadas')).toBeVisible()

  const search = page.getByRole('searchbox', {
    name: 'Buscar bots por nombre, descripción, categoría, notas o etiquetas',
  })
  await search.fill('pruebas-e2e')
  await expect(page.getByRole('heading', { name: 'New Utility Bot' })).toBeVisible()
  await expect(
    page.getByRole('heading', { name: 'A Long Utility Bot Name for Small Screens' }),
  ).toHaveCount(0)
  await search.clear()

  await page.getByRole('button', { name: /Mis packs/ }).click()
  await page.locator('.page-heading').getByRole('button', { name: 'Crear pack' }).click()
  await page.getByLabel('Nombre del pack').fill('Release pack')
  await page
    .locator('label.pack-bot-option')
    .filter({ hasText: 'A Long Utility Bot Name for Small Screens' })
    .locator('input')
    .check()
  await page
    .locator('label.pack-bot-option')
    .filter({ hasText: 'New Utility Bot' })
    .locator('input')
    .check()
  await page.getByRole('button', { name: 'Mover New Utility Bot hacia arriba' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Crear pack' }).click()
  const orderedBots = page.getByRole('list', { name: 'Bots del pack en orden de invitación' })
  await expect(orderedBots.locator('li').first()).toContainText('New Utility Bot')

  await page.getByRole('button', { name: 'Editar orden y bots' }).click()
  await page.getByLabel('Nombre del pack').fill('Updated release pack')
  await page
    .getByRole('button', { name: 'Mover A Long Utility Bot Name for Small Screens hacia arriba' })
    .click()
  await page.getByRole('button', { name: 'Guardar cambios' }).click()
  await expect(page.getByRole('heading', { name: 'Updated release pack.' })).toBeVisible()
  await expect(orderedBots.locator('li').first()).toContainText('A Long Utility Bot Name')

  const invitePopup = page.waitForEvent('popup')
  await page.getByRole('button', { name: /Invitar A Long Utility Bot Name/ }).click()
  await invitePopup
  await expect(
    page.locator('.notice-success').filter({ hasText: 'no permite confirmar' }),
  ).toBeVisible()

  page.once('dialog', (dialog) => dialog.accept())
  await page.getByRole('button', { name: 'Eliminar pack' }).click()
  await expect(page.getByRole('heading', { name: 'Aún no tienes packs' })).toBeVisible()

  await page.getByRole('button', { name: /Mi inventario/ }).click()
  page.once('dialog', (dialog) => dialog.accept())
  await page
    .getByRole('button', {
      name: 'Eliminar A Long Utility Bot Name for Small Screens del inventario',
    })
    .click()
  await expect(
    page.getByRole('heading', { name: 'A Long Utility Bot Name for Small Screens' }),
  ).toHaveCount(0)

  await page.getByRole('button', { name: 'Salir' }).click()
  await expect(page.getByRole('status')).toHaveText('Sesión cerrada correctamente.')
})

test('keeps the server selector and long bot cards within a narrow viewport', async ({ page }) => {
  await installApiMocks(page)
  await page.setViewportSize({ width: 320, height: 760 })
  await signInAsTestUser(page)

  await expect(page.getByLabel('Servidor de destino')).toBeVisible()
  await expect(
    page.getByRole('heading', { name: 'A Long Utility Bot Name for Small Screens' }),
  ).toBeVisible()
  const widths = await page.evaluate(() => ({
    document: document.documentElement.scrollWidth,
    viewport: window.innerWidth,
  }))
  expect(widths.document).toBeLessThanOrEqual(widths.viewport)
})
