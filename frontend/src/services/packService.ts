import { getSupabaseClient } from '../lib/supabase'
import { validatePackDraft } from '../features/packs/validatePackDraft'
import type { BotRecord, PackRecord } from '../types/database'

export interface PackDetail {
  pack: PackRecord
  bots: BotRecord[]
}

export type PackBotIdsByPack = Record<string, string[]>

export async function fetchPacks(): Promise<PackRecord[]> {
  const { data, error } = await getSupabaseClient()
    .from('packs')
    .select('*')
    .order('created_at', { ascending: false })

  if (error) throw error
  return data
}

export async function fetchPackBotIdsByPack(): Promise<PackBotIdsByPack> {
  const { data, error } = await getSupabaseClient()
    .from('pack_bots')
    .select('pack_id, bot_id')

  if (error) throw error

  return data.reduce<PackBotIdsByPack>((botIdsByPack, { pack_id, bot_id }) => {
    const packBotIds = botIdsByPack[pack_id] ?? []
    packBotIds.push(bot_id)
    botIdsByPack[pack_id] = packBotIds
    return botIdsByPack
  }, {})
}

export async function createPack(name: string, botIds: string[]): Promise<string> {
  const draft = validatePackDraft(name, botIds)

  const { data, error } = await getSupabaseClient()
    .rpc('create_pack_with_bots', {
      p_name: draft.name,
      p_bot_ids: draft.botIds,
    })

  if (error) throw error
  return data
}

export async function fetchPackDetail(packId: string): Promise<PackDetail> {
  const client = getSupabaseClient()
  const { data: pack, error: packError } = await client
    .from('packs')
    .select('*')
    .eq('id', packId)
    .single()

  if (packError) throw packError

  const { data: packBots, error: packBotsError } = await client
    .from('pack_bots')
    .select('bot_id, sort_order')
    .eq('pack_id', packId)
    .order('sort_order', { ascending: true })

  if (packBotsError) throw packBotsError
  if (packBots.length === 0) return { pack, bots: [] }

  const { data: bots, error: botsError } = await client
    .from('bots')
    .select('*')
    .in('id', packBots.map(({ bot_id }) => bot_id))

  if (botsError) throw botsError

  const botsById = new Map(bots.map((bot) => [bot.id, bot]))
  const orderedBots = packBots.map(({ bot_id }) => {
    const bot = botsById.get(bot_id)
    if (!bot) throw new Error('No se pudo cargar un bot asociado al pack.')
    return bot
  })

  return { pack, bots: orderedBots }
}
