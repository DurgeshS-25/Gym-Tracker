// Database types for the Supabase client.
//
// Hand-written to match migrations 0001–0006, in the same shape the Supabase CLI
// generates. To replace with generated types later:
//   npx supabase login
//   npx supabase gen types typescript --project-id <ref> --schema public > src/lib/database.types.ts
// (<ref> is the subdomain of VITE_SUPABASE_URL.) Keep the helper exports at the bottom.

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string
          email: string
          display_name: string
          password_set: boolean
          created_at: string
          avatar_color: string
          weekly_goal: number
          timezone: string
        }
        Insert: {
          id: string
          email: string
          display_name: string
          password_set?: boolean
          created_at?: string
          avatar_color?: string
          weekly_goal?: number
          timezone?: string
        }
        // Only these columns are granted for update (0003).
        Update: {
          display_name?: string
          avatar_color?: string
          weekly_goal?: number
          timezone?: string
        }
        Relationships: []
      }
      checkins: {
        Row: {
          id: string
          user_id: string
          checkin_date: string // 'YYYY-MM-DD', the user's local date
          photo_path: string
          note: string | null
          created_at: string
        }
        // Only these columns are granted for insert (0004); user_id defaults to auth.uid().
        Insert: {
          user_id?: string
          checkin_date: string
          photo_path: string
          note?: string | null
        }
        // Only the note can be edited (0004).
        Update: {
          note?: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'checkins_user_id_fkey'
            columns: ['user_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
        ]
      }
    }
    Views: { [_ in never]: never }
    Functions: {
      day_status: {
        Args: { p_from: string; p_to: string }
        Returns: {
          day: string
          me: boolean
          partner: boolean
          status: 'both' | 'me' | 'partner' | 'none'
        }[]
      }
      ensure_my_profile: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      is_member: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
    }
    Enums: { [_ in never]: never }
    CompositeTypes: { [_ in never]: never }
  }
}

// ---- Helpers -----------------------------------------------------------------
type PublicSchema = Database['public']

export type Tables<T extends keyof PublicSchema['Tables']> = PublicSchema['Tables'][T]['Row']
export type TablesInsert<T extends keyof PublicSchema['Tables']> = PublicSchema['Tables'][T]['Insert']
export type TablesUpdate<T extends keyof PublicSchema['Tables']> = PublicSchema['Tables'][T]['Update']

export type Profile = Tables<'profiles'>
export type Checkin = Tables<'checkins'>
export type DayStatus = PublicSchema['Functions']['day_status']['Returns'][number]
