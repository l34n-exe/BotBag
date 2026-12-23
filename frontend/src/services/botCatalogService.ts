import { getSupabaseClient } from '../lib/supabase'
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
