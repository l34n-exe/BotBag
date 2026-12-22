export type BotRecord = {
  id: string
  user_id: string
  client_id: string
  permissions: string
  name: string
  description: string | null
  avatar_url: string | null
  notes: string
  category: string
  created_at: string
}

export interface Database {
  public: {
    Tables: {
      bots: {
        Row: BotRecord
        Insert: Omit<BotRecord, 'id' | 'created_at'> & {
          id?: string
          created_at?: string
        }
        Update: Partial<Database['public']['Tables']['bots']['Insert']>
        Relationships: []
      }
      packs: {
        Row: {
          id: string
          user_id: string
          name: string
          description: string | null
          created_at: string
        }
        Insert: {
          id?: string
          user_id: string
          name: string
          description?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          name?: string
          description?: string | null
          created_at?: string
        }
        Relationships: []
      }
      pack_bots: {
        Row: {
          pack_id: string
          bot_id: string
          user_id: string
          created_at: string
        }
        Insert: {
          pack_id: string
          bot_id: string
          user_id: string
          created_at?: string
        }
        Update: {
          pack_id?: string
          bot_id?: string
          user_id?: string
          created_at?: string
        }
        Relationships: []
      }
    }
    Views: Record<string, never>
    Functions: Record<string, never>
    Enums: Record<string, never>
    CompositeTypes: Record<string, never>
  }
}
