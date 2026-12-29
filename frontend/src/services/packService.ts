import { getSupabaseClient } from '../lib/supabase'
import { validatePackDraft } from '../features/packs/validatePackDraft'
import { fetchAllPages } from './fetchAllPages'
import type { BotRecord, PackRecord } from '../types/database'

export interface PackDetail {
  pack: PackRecord
  bots: BotRecord[]
}

export type PackBotIdsByPack = Record<string, string[]>

export async function fetchPacks(): Promise<PackRecord[]> {
  const client = getSupabaseClient()
  return fetchAllPages((from, to) =>
    client
      .from('packs')
      .select('*')
      .order('created_at', { ascending: false })
      .order('id', { ascending: true })
      .range(from, to),
  )
}

export async function fetchPackBotIdsByPack(): Promise<PackBotIdsByPack> {
  const client = getSupabaseClient()
  const data = await fetchAllPages((from, to) =>
    client
      .from('pack_bots')
      .select('pack_id, bot_id')
      .order('pack_id', { ascending: true })
      .order('bot_id', { ascending: true })
      .range(from, to),
  )

  return data.reduce<PackBotIdsByPack>((botIdsByPack, { pack_id, bot_id }) => {
    const packBotIds = botIdsByPack[pack_id] ?? []
    packBotIds.push(bot_id)
    botIdsByPack[pack_id] = packBotIds
    return botIdsByPack
  }, {})
}

export async function createPack(name: string, botIds: string[]): Promise<string> {
  const draft = validatePackDraft(name, botIds)

  const { data, error } = await getSupabaseClient().rpc('create_pack_with_bots', {
    p_name: draft.name,
    p_bot_ids: draft.botIds,
  })

  if (error) throw error
  return data
}

export async function updatePack(packId: string, name: string, botIds: string[]): Promise<string> {
  const draft = validatePackDraft(name, botIds)
  const { data, error } = await getSupabaseClient().rpc('update_pack_with_bots', {
    p_pack_id: packId,
    p_name: draft.name,
    p_bot_ids: draft.botIds,
  })

  if (error) throw error
  return data
}

export async function deletePack(packId: string): Promise<void> {
  const { data, error } = await getSupabaseClient()
    .from('packs')
    .delete()
    .eq('id', packId)
    .select('id')
    .maybeSingle()

  if (error) throw error
  if (!data) throw new Error('El pack ya no existe o no pertenece a tu colección.')
}

export async function fetchPackDetail(packId: string): Promise<PackDetail> {
  const client = getSupabaseClient()
  const { data: pack, error: packError } = await client
    .from('packs')
    .select('*')
    .eq('id', packId)
    .single()

  if (packError) throw packError

  const packBots = await fetchAllPages((from, to) =>
    client
      .from('pack_bots')
      .select('bot_id, sort_order')
      .eq('pack_id', packId)
      .order('sort_order', { ascending: true })
      .order('bot_id', { ascending: true })
      .range(from, to),
  )
  if (packBots.length === 0) return { pack, bots: [] }

  const bots = (
    await Promise.all(
      Array.from({ length: Math.ceil(packBots.length / 100) }, (_, batchIndex) =>
        client
          .from('bots')
          .select('*')
          .in(
            'id',
            packBots.slice(batchIndex * 100, (batchIndex + 1) * 100).map(({ bot_id }) => bot_id),
          ),
      ),
    )
  ).flatMap(({ data, error }) => {
    if (error) throw error
    return data
  })

  const botsById = new Map(bots.map((bot) => [bot.id, bot]))
  const orderedBots = packBots.map(({ bot_id }) => {
    const bot = botsById.get(bot_id)
    if (!bot) throw new Error('No se pudo cargar un bot asociado al pack.')
    return bot
  })

  return { pack, bots: orderedBots }
}
