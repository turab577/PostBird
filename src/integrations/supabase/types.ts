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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      ai_generations: {
        Row: {
          audience: string | null
          created_at: string
          generated_content: string
          hashtags: string[]
          id: string
          length: string | null
          model: string | null
          tone: string | null
          topic: string
          user_id: string
        }
        Insert: {
          audience?: string | null
          created_at?: string
          generated_content: string
          hashtags?: string[]
          id?: string
          length?: string | null
          model?: string | null
          tone?: string | null
          topic: string
          user_id: string
        }
        Update: {
          audience?: string | null
          created_at?: string
          generated_content?: string
          hashtags?: string[]
          id?: string
          length?: string | null
          model?: string | null
          tone?: string | null
          topic?: string
          user_id?: string
        }
        Relationships: []
      }
      posts: {
        Row: {
          ai_generated: boolean
          ai_generation_id: string | null
          auto_audience: string | null
          auto_image: boolean
          auto_length: string | null
          auto_tone: string | null
          auto_topic: string | null
          content: string
          created_at: string
          error_message: string | null
          hashtags: string[]
          id: string
          media_urls: string[]
          platform: Database["public"]["Enums"]["social_platform"]
          platform_post_id: string | null
          published_at: string | null
          retry_count: number
          scheduled_at: string | null
          social_account_id: string | null
          status: Database["public"]["Enums"]["post_status"]
          updated_at: string
          user_id: string
        }
        Insert: {
          ai_generated?: boolean
          ai_generation_id?: string | null
          auto_audience?: string | null
          auto_image?: boolean
          auto_length?: string | null
          auto_tone?: string | null
          auto_topic?: string | null
          content?: string
          created_at?: string
          error_message?: string | null
          hashtags?: string[]
          id?: string
          media_urls?: string[]
          platform?: Database["public"]["Enums"]["social_platform"]
          platform_post_id?: string | null
          published_at?: string | null
          retry_count?: number
          scheduled_at?: string | null
          social_account_id?: string | null
          status?: Database["public"]["Enums"]["post_status"]
          updated_at?: string
          user_id: string
        }
        Update: {
          ai_generated?: boolean
          ai_generation_id?: string | null
          auto_audience?: string | null
          auto_image?: boolean
          auto_length?: string | null
          auto_tone?: string | null
          auto_topic?: string | null
          content?: string
          created_at?: string
          error_message?: string | null
          hashtags?: string[]
          id?: string
          media_urls?: string[]
          platform?: Database["public"]["Enums"]["social_platform"]
          platform_post_id?: string | null
          published_at?: string | null
          retry_count?: number
          scheduled_at?: string | null
          social_account_id?: string | null
          status?: Database["public"]["Enums"]["post_status"]
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      post_loops: {
        Row: {
          active: boolean
          audience: string
          auto_image: boolean
          created_at: string
          frequency_count: number
          frequency_unit: string
          id: string
          last_topic: string | null
          length: string
          next_run_at: string
          post_time: string
          recent_topics: string[]
          social_account_id: string | null
          timezone: string
          tone: string
          topics: string[]
          updated_at: string
          user_id: string
        }
        Insert: {
          active?: boolean
          audience?: string
          auto_image?: boolean
          created_at?: string
          frequency_count?: number
          frequency_unit?: string
          id?: string
          last_topic?: string | null
          length?: string
          next_run_at: string
          post_time?: string
          recent_topics?: string[]
          social_account_id?: string | null
          timezone?: string
          tone?: string
          topics?: string[]
          updated_at?: string
          user_id: string
        }
        Update: {
          active?: boolean
          audience?: string
          auto_image?: boolean
          created_at?: string
          frequency_count?: number
          frequency_unit?: string
          id?: string
          last_topic?: string | null
          length?: string
          next_run_at?: string
          post_time?: string
          recent_topics?: string[]
          social_account_id?: string | null
          timezone?: string
          tone?: string
          topics?: string[]
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          email: string | null
          full_name: string | null
          headline: string | null
          id: string
          timezone: string
          updated_at: string
        }
        Insert: {
          avatar_url?: string | null
          created_at?: string
          email?: string | null
          full_name?: string | null
          headline?: string | null
          id: string
          timezone?: string
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          email?: string | null
          full_name?: string | null
          headline?: string | null
          id?: string
          timezone?: string
          updated_at?: string
        }
        Relationships: []
      }
      publishing_logs: {
        Row: {
          created_at: string
          id: string
          message: string | null
          post_id: string
          response: Json | null
          status: Database["public"]["Enums"]["post_status"]
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          message?: string | null
          post_id: string
          response?: Json | null
          status: Database["public"]["Enums"]["post_status"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          message?: string | null
          post_id?: string
          response?: Json | null
          status?: Database["public"]["Enums"]["post_status"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "publishing_logs_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
        ]
      }
      social_accounts: {
        Row: {
          access_token: string | null
          avatar_url: string | null
          connected_at: string
          display_name: string | null
          expires_at: string | null
          id: string
          is_stub: boolean
          platform: Database["public"]["Enums"]["social_platform"]
          platform_user_id: string | null
          refresh_token: string | null
          scope: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          access_token?: string | null
          avatar_url?: string | null
          connected_at?: string
          display_name?: string | null
          expires_at?: string | null
          id?: string
          is_stub?: boolean
          platform: Database["public"]["Enums"]["social_platform"]
          platform_user_id?: string | null
          refresh_token?: string | null
          scope?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          access_token?: string | null
          avatar_url?: string | null
          connected_at?: string
          display_name?: string | null
          expires_at?: string | null
          id?: string
          is_stub?: boolean
          platform?: Database["public"]["Enums"]["social_platform"]
          platform_user_id?: string | null
          refresh_token?: string | null
          scope?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      payment_sessions: {
        Row: {
          amount: number
          created_at: string
          currency: string
          plan: Database["public"]["Enums"]["subscription_plan"]
          status: string
          tracker: string
          updated_at: string
          user_id: string
        }
        Insert: {
          amount: number
          created_at?: string
          currency?: string
          plan: Database["public"]["Enums"]["subscription_plan"]
          status?: string
          tracker: string
          updated_at?: string
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          currency?: string
          plan?: Database["public"]["Enums"]["subscription_plan"]
          status?: string
          tracker?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      subscriptions: {
        Row: {
          created_at: string
          current_period_end: string | null
          id: string
          plan: Database["public"]["Enums"]["subscription_plan"]
          provider: string | null
          provider_tracker: string | null
          status: Database["public"]["Enums"]["subscription_status"]
          stripe_customer_id: string | null
          stripe_subscription_id: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          current_period_end?: string | null
          id?: string
          plan?: Database["public"]["Enums"]["subscription_plan"]
          provider?: string | null
          provider_tracker?: string | null
          status?: Database["public"]["Enums"]["subscription_status"]
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          current_period_end?: string | null
          id?: string
          plan?: Database["public"]["Enums"]["subscription_plan"]
          provider?: string | null
          provider_tracker?: string | null
          status?: Database["public"]["Enums"]["subscription_status"]
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          updated_at?: string
          user_id?: string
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
        Insert: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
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
      [_ in never]: never
    }
    Functions: {
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
    }
    Enums: {
      app_role: "user" | "admin"
      post_status: "draft" | "scheduled" | "publishing" | "published" | "failed"
      social_platform: "linkedin" | "twitter" | "facebook" | "instagram"
      subscription_plan: "free" | "pro_monthly" | "pro_yearly"
      subscription_status:
        | "inactive"
        | "active"
        | "past_due"
        | "canceled"
        | "trialing"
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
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
      app_role: ["user", "admin"],
      post_status: ["draft", "scheduled", "publishing", "published", "failed"],
      social_platform: ["linkedin", "twitter", "facebook", "instagram"],
      subscription_plan: ["free", "pro_monthly", "pro_yearly"],
      subscription_status: [
        "inactive",
        "active",
        "past_due",
        "canceled",
        "trialing",
      ],
    },
  },
} as const
