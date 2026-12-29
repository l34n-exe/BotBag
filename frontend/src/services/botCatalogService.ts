import { getSupabaseClient } from '../lib/supabase'
import { fetchAllPages } from './fetchAllPages'
import type { BotRecord } from '../types/database'

export type BotDraft = Pick<
  BotRecord,
  | 'client_id'
  | 'permissions'
  | 'name'
  | 'description'
  | 'avatar_url'
  | 'notes'
  | 'category'
  | 'tags'
>

export async function fetchBotRecords(userId: string): Promise<BotRecord[]> {
  const client = getSupabaseClient()
  return fetchAllPages((from, to) =>
    client
      .from('bots')
      .select('*')
      .eq('user_id', userId)
      .order('name', { ascending: true })
      .order('id', { ascending: true })
      .range(from, to),
  )
}

export async function saveBotRecord(
  userId: string,
  draft: BotDraft,
  botId?: string,
): Promise<BotRecord> {
  const client = getSupabaseClient()
  if (botId) {
    const { data, error } = await client
      .from('bots')
      .update(draft)
      .eq('id', botId)
      .eq('user_id', userId)
      .select('*')
      .single()

    if (error) throw error
    return data
  }

  const { data, error } = await client
    .from('bots')
    .insert({ ...draft, user_id: userId })
    .select('*')
    .single()

  if (error) throw error
  return data
}

export async function deleteBotRecord(userId: string, botId: string): Promise<void> {
  const { data, error } = await getSupabaseClient()
    .from('bots')
    .delete()
    .eq('id', botId)
    .eq('user_id', userId)
    .select('id')
    .maybeSingle()

  if (error) throw error
  if (!data) throw new Error('El bot ya no existe o no pertenece a tu inventario.')
}
