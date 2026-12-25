export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.2"
  }
  public: {
    Tables: {
      archive_invites: {
        Row: {
          code_hash: string
          created_at: string
          id: string
        }
        ComputedFields: never
        Insert: {
          code_hash: string
          created_at?: string
          id?: string
        }
        Update: {
          code_hash?: string
          created_at?: string
          id?: string
        }
        Relationships: []
      }
      comments: {
        Row: {
          author_id: string | null
          body: string
          created_at: string
          display_name: string
          id: string
          is_anonymous: boolean
          memory_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          author_id?: string | null
          body: string
          created_at?: string
          display_name: string
          id?: string
          is_anonymous?: boolean
          memory_id: string
          user_id: string
        }
        Update: {
          author_id?: string | null
          body?: string
          created_at?: string
          display_name?: string
          id?: string
          is_anonymous?: boolean
          memory_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "comments_memory_id_fkey"
            columns: ["memory_id"]
            isOneToOne: false
            referencedRelation: "memories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comments_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "contributor_stats"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comments_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      favourite_people: {
        Row: {
          created_at: string
          favourite_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          favourite_id: string
          user_id?: string
        }
        Update: {
          created_at?: string
          favourite_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "favourite_people_favourite_id_fkey"
            columns: ["favourite_id"]
            isOneToOne: false
            referencedRelation: "contributor_stats"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "favourite_people_favourite_id_fkey"
            columns: ["favourite_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "favourite_people_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "contributor_stats"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "favourite_people_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      likes: {
        Row: {
          created_at: string
          memory_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          memory_id: string
          user_id?: string
        }
        Update: {
          created_at?: string
          memory_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "likes_memory_id_fkey"
            columns: ["memory_id"]
            isOneToOne: false
            referencedRelation: "memories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "likes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "contributor_stats"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "likes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      memories: {
        Row: {
          caption: string | null
          contributor_id: string
          contributor_name: string
          created_at: string
          id: string
          media_type: string
          memory_date: string
          storage_path: string | null
          title: string | null
          visibility: string
        }
        ComputedFields: never
        Insert: {
          caption?: string | null
          contributor_id?: string
          contributor_name: string
          created_at?: string
          id?: string
          media_type?: string
          memory_date: string
          storage_path?: string | null
          title?: string | null
          visibility?: string
        }
        Update: {
          caption?: string | null
          contributor_id?: string
          contributor_name?: string
          created_at?: string
          id?: string
          media_type?: string
          memory_date?: string
          storage_path?: string | null
          title?: string | null
          visibility?: string
        }
        Relationships: [
          {
            foreignKeyName: "memories_contributor_id_fkey"
            columns: ["contributor_id"]
            isOneToOne: false
            referencedRelation: "contributor_stats"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "memories_contributor_id_fkey"
            columns: ["contributor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      memory_media: {
        Row: {
          caption: string | null
          contributor_id: string
          created_at: string
          height: number | null
          id: string
          kind: string
          memory_id: string
          mime_type: string | null
          original_name: string | null
          position: number
          size_bytes: number | null
          storage_path: string
          thumb_path: string | null
          width: number | null
        }
        ComputedFields: never
        Insert: {
          caption?: string | null
          contributor_id?: string
          created_at?: string
          height?: number | null
          id?: string
          kind: string
          memory_id: string
          mime_type?: string | null
          original_name?: string | null
          position?: number
          size_bytes?: number | null
          storage_path: string
          thumb_path?: string | null
          width?: number | null
        }
        Update: {
          caption?: string | null
          contributor_id?: string
          created_at?: string
          height?: number | null
          id?: string
          kind?: string
          memory_id?: string
          mime_type?: string | null
          original_name?: string | null
          position?: number
          size_bytes?: number | null
          storage_path?: string
          thumb_path?: string | null
          width?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "memory_media_contributor_id_fkey"
            columns: ["contributor_id"]
            isOneToOne: false
            referencedRelation: "contributor_stats"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "memory_media_contributor_id_fkey"
            columns: ["contributor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "memory_media_memory_id_fkey"
            columns: ["memory_id"]
            isOneToOne: false
            referencedRelation: "memories"
            referencedColumns: ["id"]
          },
        ]
      }
      memory_viewers: {
        Row: {
          created_at: string
          memory_id: string
          viewer_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          memory_id: string
          viewer_id: string
        }
        Update: {
          created_at?: string
          memory_id?: string
          viewer_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "memory_viewers_memory_id_fkey"
            columns: ["memory_id"]
            isOneToOne: false
            referencedRelation: "memories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "memory_viewers_viewer_id_fkey"
            columns: ["viewer_id"]
            isOneToOne: false
            referencedRelation: "contributor_stats"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "memory_viewers_viewer_id_fkey"
            columns: ["viewer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_path: string | null
          created_at: string
          display_name: string
          id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          avatar_path?: string | null
          created_at?: string
          display_name: string
          id: string
          updated_at?: string
        }
        Update: {
          avatar_path?: string | null
          created_at?: string
          display_name?: string
          id?: string
          updated_at?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      contributor_previews: {
        Row: {
          caption: string | null
          comment_count: number | null
          contributor_id: string | null
          contributor_name: string | null
          created_at: string | null
          height: number | null
          kind: string | null
          like_count: number | null
          media_id: string | null
          memory_date: string | null
          memory_id: string | null
          memory_month: number | null
          mime_type: string | null
          position: number | null
          rank: number | null
          search_text: string | null
          storage_path: string | null
          thumb_path: string | null
          title: string | null
          width: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "memories_contributor_id_fkey"
            columns: ["contributor_id"]
            isOneToOne: false
            referencedRelation: "contributor_stats"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "memories_contributor_id_fkey"
            columns: ["contributor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "memory_media_memory_id_fkey"
            columns: ["memory_id"]
            isOneToOne: false
            referencedRelation: "memories"
            referencedColumns: ["id"]
          },
        ]
      }
      contributor_stats: {
        Row: {
          avatar_path: string | null
          display_name: string | null
          id: string | null
          last_contribution: string | null
          memories: number | null
          photos: number | null
          videos: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      gallery_items: {
        Row: {
          caption: string | null
          comment_count: number | null
          contributor_id: string | null
          contributor_name: string | null
          created_at: string | null
          height: number | null
          item_caption: string | null
          kind: string | null
          like_count: number | null
          media_id: string | null
          memory_date: string | null
          memory_id: string | null
          memory_month: number | null
          mime_type: string | null
          original_name: string | null
          position: number | null
          search_text: string | null
          size_bytes: number | null
          storage_path: string | null
          thumb_path: string | null
          title: string | null
          width: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "memories_contributor_id_fkey"
            columns: ["contributor_id"]
            isOneToOne: false
            referencedRelation: "contributor_stats"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "memories_contributor_id_fkey"
            columns: ["contributor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "memory_media_memory_id_fkey"
            columns: ["memory_id"]
            isOneToOne: false
            referencedRelation: "memories"
            referencedColumns: ["id"]
          },
        ]
      }
      month_previews: {
        Row: {
          caption: string | null
          comment_count: number | null
          contributor_id: string | null
          contributor_name: string | null
          created_at: string | null
          height: number | null
          kind: string | null
          like_count: number | null
          media_id: string | null
          memory_date: string | null
          memory_id: string | null
          memory_month: number | null
          mime_type: string | null
          position: number | null
          rank: number | null
          search_text: string | null
          storage_path: string | null
          thumb_path: string | null
          title: string | null
          width: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "memories_contributor_id_fkey"
            columns: ["contributor_id"]
            isOneToOne: false
            referencedRelation: "contributor_stats"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "memories_contributor_id_fkey"
            columns: ["contributor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "memory_media_memory_id_fkey"
            columns: ["memory_id"]
            isOneToOne: false
            referencedRelation: "memories"
            referencedColumns: ["id"]
          },
        ]
      }
      month_stats: {
        Row: {
          memories: number | null
          month: number | null
          photos: number | null
          videos: number | null
        }
        ComputedFields: never
        Relationships: []
      }
    }
    Functions: {
      add_comment: {
        Args: { _anonymous?: boolean; _body: string; _memory_id: string }
        Returns: string
      }
      archive_member_ids: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      check_invite_code: { Args: { _code: string }; Returns: boolean }
      delete_comment: { Args: { _comment_id: string }; Returns: boolean }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      invite_matches: { Args: { _code: string }; Returns: boolean }
      join_archive: { Args: { _code: string }; Returns: boolean }
      my_comment_ids: { Args: { _memory_id: string }; Returns: string[] }
      set_memory_access: {
        Args: {
          _memory_id: string
          _viewer_ids?: string[]
          _visibility: string
        }
        Returns: undefined
      }
      shared_memory_ids: { Args: Record<PropertyKey, never>; Returns: string[] }
    }
    Enums: {
      app_role: "member" | "admin"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["member", "admin"],
    },
  },
} as const
