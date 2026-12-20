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
      categories: {
        Row: {
          created_at: string
          description: string
          id: string
          image_path: string | null
          is_active: boolean
          name: string
          slug: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string
          id?: string
          image_path?: string | null
          is_active?: boolean
          name: string
          slug: string
          sort_order?: number
        }
        Update: {
          created_at?: string
          description?: string
          id?: string
          image_path?: string | null
          is_active?: boolean
          name?: string
          slug?: string
          sort_order?: number
        }
        Relationships: []
      }
      order_items: {
        Row: {
          id: string
          order_id: string
          product_id: string | null
          product_name: string
          quantity: number
          unit_price: number
        }
        ComputedFields: never
        Insert: {
          id?: string
          order_id: string
          product_id?: string | null
          product_name: string
          quantity: number
          unit_price: number
        }
        Update: {
          id?: string
          order_id?: string
          product_id?: string | null
          product_name?: string
          quantity?: number
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      orders: {
        Row: {
          created_at: string
          customer_chat_id: number | null
          customer_name: string
          delivery_address: string
          id: string
          note: string
          notified_at: string | null
          number: number
          phone: string
          public_token: string
          received_at: string | null
          received_notified_at: string | null
          status: string
          telegram_username: string
          total: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          customer_chat_id?: number | null
          customer_name: string
          delivery_address?: string
          id?: string
          note?: string
          notified_at?: string | null
          number?: never
          phone: string
          public_token?: string
          received_at?: string | null
          received_notified_at?: string | null
          status?: string
          telegram_username?: string
          total?: number
        }
        Update: {
          created_at?: string
          customer_chat_id?: number | null
          customer_name?: string
          delivery_address?: string
          id?: string
          note?: string
          notified_at?: string | null
          number?: never
          phone?: string
          public_token?: string
          received_at?: string | null
          received_notified_at?: string | null
          status?: string
          telegram_username?: string
          total?: number
        }
        Relationships: []
      }
      product_media: {
        Row: {
          created_at: string
          id: string
          kind: string
          path: string
          product_id: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          kind?: string
          path: string
          product_id: string
          sort_order?: number
        }
        Update: {
          created_at?: string
          id?: string
          kind?: string
          path?: string
          product_id?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "product_media_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      products: {
        Row: {
          category_id: string
          created_at: string
          description: string
          id: string
          image_path: string | null
          is_active: boolean
          is_featured: boolean
          name: string
          price: number
        }
        ComputedFields: never
        Insert: {
          category_id: string
          created_at?: string
          description?: string
          id?: string
          image_path?: string | null
          is_active?: boolean
          is_featured?: boolean
          name: string
          price: number
        }
        Update: {
          category_id?: string
          created_at?: string
          description?: string
          id?: string
          image_path?: string | null
          is_active?: boolean
          is_featured?: boolean
          name?: string
          price?: number
        }
        Relationships: [
          {
            foreignKeyName: "products_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
        ]
      }
      shop_settings: {
        Row: {
          address: string
          delivery_note: string
          id: boolean
          latitude: number | null
          longitude: number | null
          phone: string
          required_channels: string
          shop_name: string
          tagline: string
          telegram_username: string
          working_hours: string
        }
        ComputedFields: never
        Insert: {
          address?: string
          delivery_note?: string
          id?: boolean
          latitude?: number | null
          longitude?: number | null
          phone?: string
          required_channels?: string
          shop_name?: string
          tagline?: string
          telegram_username?: string
          working_hours?: string
        }
        Update: {
          address?: string
          delivery_note?: string
          id?: boolean
          latitude?: number | null
          longitude?: number | null
          phone?: string
          required_channels?: string
          shop_name?: string
          tagline?: string
          telegram_username?: string
          working_hours?: string
        }
        Relationships: []
      }
      telegram_admin_sessions: {
        Row: {
          chat_id: number
          created_at: string
          expires_at: string
          token_hash: string
        }
        ComputedFields: never
        Insert: {
          chat_id: number
          created_at?: string
          expires_at: string
          token_hash: string
        }
        Update: {
          chat_id?: number
          created_at?: string
          expires_at?: string
          token_hash?: string
        }
        Relationships: []
      }
      telegram_admins: {
        Row: {
          chat_id: number
          linked_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          chat_id: number
          linked_at?: string
          user_id?: string | null
        }
        Update: {
          chat_id?: number
          linked_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      telegram_drafts: {
        Row: {
          category_id: string | null
          chat_id: number
          created_at: string
          hint: string
          id: string
          media: NonNullable<Json>
          product_id: string | null
          step: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category_id?: string | null
          chat_id: number
          created_at?: string
          hint?: string
          id?: string
          media?: NonNullable<Json>
          product_id?: string | null
          step?: string
          updated_at?: string
        }
        Update: {
          category_id?: string | null
          chat_id?: number
          created_at?: string
          hint?: string
          id?: string
          media?: NonNullable<Json>
          product_id?: string | null
          step?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "telegram_drafts_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "telegram_drafts_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      telegram_link_codes: {
        Row: {
          code: string
          created_at: string
          expires_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          expires_at: string
          user_id?: string | null
        }
        Update: {
          code?: string
          created_at?: string
          expires_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      telegram_updates: {
        Row: {
          created_at: string
          update_id: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          update_id: number
        }
        Update: {
          created_at?: string
          update_id?: number
        }
        Relationships: []
      }
      telegram_users: {
        Row: {
          chat_id: number
          created_at: string
          first_name: string
          referred_by: number | null
          username: string
        }
        ComputedFields: never
        Insert: {
          chat_id: number
          created_at?: string
          first_name?: string
          referred_by?: number | null
          username?: string
        }
        Update: {
          chat_id?: number
          created_at?: string
          first_name?: string
          referred_by?: number | null
          username?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      referral_stats: {
        Row: {
          chat_id: number | null
          first_name: string | null
          invited: number | null
          username: string | null
        }
        ComputedFields: never
        Relationships: []
      }
    }
    Functions: {
      claim_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      confirm_order_received: { Args: { _token: string }; Returns: boolean }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      order_status: { Args: { _token: string }; Returns: Json }
      place_order: {
        Args: {
          _customer_name: string
          _delivery_address: string
          _items: Json
          _note: string
          _phone: string
          _telegram_username: string
        }
        Returns: number
      }
      place_order_v2: {
        Args: {
          _customer_name: string
          _delivery_address: string
          _items: Json
          _note: string
          _phone: string
          _telegram_username: string
        }
        Returns: Json
      }
      sales_report: { Args: Record<PropertyKey, never>; Returns: Json }
      telegram_draft_add_media: {
        Args: { _draft_id: string; _kind: string; _path: string }
        Returns: number
      }
    }
    Enums: {
      app_role: "admin" | "user"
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
      app_role: ["admin", "user"],
    },
  },
} as const
