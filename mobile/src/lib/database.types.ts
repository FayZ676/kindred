export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      blocks: {
        Row: {
          blocked_id: string
          blocker_id: string
          created_at: string
        }
        Insert: {
          blocked_id: string
          blocker_id: string
          created_at?: string
        }
        Update: {
          blocked_id?: string
          blocker_id?: string
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "blocks_blocked_id_fkey"
            columns: ["blocked_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "blocks_blocker_id_fkey"
            columns: ["blocker_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      connection_reads: {
        Row: {
          connection_id: string
          last_read_at: string
          member_id: string
        }
        Insert: {
          connection_id: string
          last_read_at: string
          member_id: string
        }
        Update: {
          connection_id?: string
          last_read_at?: string
          member_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "connection_reads_connection_id_fkey"
            columns: ["connection_id"]
            isOneToOne: false
            referencedRelation: "connections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "connection_reads_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      connections: {
        Row: {
          created_at: string
          id: string
          parted_at: string | null
          parted_by: string | null
          parting_note: string | null
          recipient_id: string
          requester_id: string
          responded_at: string | null
          status: Database["public"]["Enums"]["connection_status"]
        }
        Insert: {
          created_at?: string
          id?: string
          parted_at?: string | null
          parted_by?: string | null
          parting_note?: string | null
          recipient_id: string
          requester_id: string
          responded_at?: string | null
          status?: Database["public"]["Enums"]["connection_status"]
        }
        Update: {
          created_at?: string
          id?: string
          parted_at?: string | null
          parted_by?: string | null
          parting_note?: string | null
          recipient_id?: string
          requester_id?: string
          responded_at?: string | null
          status?: Database["public"]["Enums"]["connection_status"]
        }
        Relationships: [
          {
            foreignKeyName: "connections_parted_by_fkey"
            columns: ["parted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "connections_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "connections_requester_id_fkey"
            columns: ["requester_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      conversation_starters: {
        Row: {
          id: string
          is_active: boolean
          prompt: string
        }
        Insert: {
          id?: string
          is_active?: boolean
          prompt: string
        }
        Update: {
          id?: string
          is_active?: boolean
          prompt?: string
        }
        Relationships: []
      }
      feedback: {
        Row: {
          app_version: string | null
          body: string
          created_at: string
          id: string
          kind: Database["public"]["Enums"]["feedback_kind"]
          member_id: string | null
          platform: string | null
        }
        Insert: {
          app_version?: string | null
          body: string
          created_at?: string
          id?: string
          kind: Database["public"]["Enums"]["feedback_kind"]
          member_id?: string | null
          platform?: string | null
        }
        Update: {
          app_version?: string | null
          body?: string
          created_at?: string
          id?: string
          kind?: Database["public"]["Enums"]["feedback_kind"]
          member_id?: string | null
          platform?: string | null
        }
        Relationships: []
      }
      memberships: {
        Row: {
          expires_at: string | null
          is_trial: boolean
          member_id: string
          product_id: string | null
          store: string | null
          updated_at: string
          will_renew: boolean
        }
        Insert: {
          expires_at?: string | null
          is_trial?: boolean
          member_id: string
          product_id?: string | null
          store?: string | null
          updated_at?: string
          will_renew?: boolean
        }
        Update: {
          expires_at?: string | null
          is_trial?: boolean
          member_id?: string
          product_id?: string | null
          store?: string | null
          updated_at?: string
          will_renew?: boolean
        }
        Relationships: []
      }
      messages: {
        Row: {
          body: string
          connection_id: string
          created_at: string
          id: string
          sender_id: string
        }
        Insert: {
          body: string
          connection_id: string
          created_at?: string
          id?: string
          sender_id: string
        }
        Update: {
          body?: string
          connection_id?: string
          created_at?: string
          id?: string
          sender_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "messages_connection_id_fkey"
            columns: ["connection_id"]
            isOneToOne: false
            referencedRelation: "connections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profile_answers: {
        Row: {
          answer: string
          profile_id: string
          question_id: string
        }
        Insert: {
          answer: string
          profile_id: string
          question_id: string
        }
        Update: {
          answer?: string
          profile_id?: string
          question_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "profile_answers_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "profile_answers_question_id_fkey"
            columns: ["question_id"]
            isOneToOne: false
            referencedRelation: "questions"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          about: string
          birthday: string
          created_at: string
          gender: Database["public"]["Enums"]["gender"]
          id: string
          is_active: boolean
          location: unknown
          name: string
          photo_paths: string[]
          profile_photo_path: string | null
          seeking_max_age: number
          seeking_max_distance_km: number | null
          seeking_min_age: number
        }
        Insert: {
          about?: string
          birthday: string
          created_at?: string
          gender: Database["public"]["Enums"]["gender"]
          id: string
          is_active?: boolean
          location: unknown
          name: string
          photo_paths?: string[]
          profile_photo_path?: string | null
          seeking_max_age: number
          seeking_max_distance_km?: number | null
          seeking_min_age: number
        }
        Update: {
          about?: string
          birthday?: string
          created_at?: string
          gender?: Database["public"]["Enums"]["gender"]
          id?: string
          is_active?: boolean
          location?: unknown
          name?: string
          photo_paths?: string[]
          profile_photo_path?: string | null
          seeking_max_age?: number
          seeking_max_distance_km?: number | null
          seeking_min_age?: number
        }
        Relationships: []
      }
      push_tokens: {
        Row: {
          member_id: string
          platform: string
          token: string
          updated_at: string
        }
        Insert: {
          member_id: string
          platform: string
          token: string
          updated_at?: string
        }
        Update: {
          member_id?: string
          platform?: string
          token?: string
          updated_at?: string
        }
        Relationships: []
      }
      questionnaire_responses: {
        Row: {
          age_range: string
          created_at: string
          email: string | null
          feedback: string
          gender: string
          how_met: string
          id: string
        }
        Insert: {
          age_range: string
          created_at?: string
          email?: string | null
          feedback: string
          gender: string
          how_met: string
          id?: string
        }
        Update: {
          age_range?: string
          created_at?: string
          email?: string | null
          feedback?: string
          gender?: string
          how_met?: string
          id?: string
        }
        Relationships: []
      }
      questions: {
        Row: {
          category: Database["public"]["Enums"]["question_category"]
          created_at: string
          id: string
          is_active: boolean
          prompt: string
          sort_order: number
        }
        Insert: {
          category: Database["public"]["Enums"]["question_category"]
          created_at?: string
          id?: string
          is_active?: boolean
          prompt: string
          sort_order?: number
        }
        Update: {
          category?: Database["public"]["Enums"]["question_category"]
          created_at?: string
          id?: string
          is_active?: boolean
          prompt?: string
          sort_order?: number
        }
        Relationships: []
      }
      quotes: {
        Row: {
          body: string
          id: string
          is_active: boolean
          source: string | null
        }
        Insert: {
          body: string
          id?: string
          is_active?: boolean
          source?: string | null
        }
        Update: {
          body?: string
          id?: string
          is_active?: boolean
          source?: string | null
        }
        Relationships: []
      }
      reports: {
        Row: {
          created_at: string
          details: string | null
          id: string
          message_body: string | null
          message_id: string | null
          reason: Database["public"]["Enums"]["report_reason"]
          reported_id: string | null
          reporter_id: string | null
          resolution: string | null
          reviewed_at: string | null
        }
        Insert: {
          created_at?: string
          details?: string | null
          id?: string
          message_body?: string | null
          message_id?: string | null
          reason: Database["public"]["Enums"]["report_reason"]
          reported_id?: string | null
          reporter_id?: string | null
          resolution?: string | null
          reviewed_at?: string | null
        }
        Update: {
          created_at?: string
          details?: string | null
          id?: string
          message_body?: string | null
          message_id?: string | null
          reason?: Database["public"]["Enums"]["report_reason"]
          reported_id?: string | null
          reporter_id?: string | null
          resolution?: string | null
          reviewed_at?: string | null
        }
        Relationships: []
      }
      waitlist_signups: {
        Row: {
          created_at: string
          email: string
          id: string
        }
        Insert: {
          created_at?: string
          email: string
          id?: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      can_message: { Args: { connection_id: string }; Returns: boolean }
      can_view_profile: { Args: { profile_id: string }; Returns: boolean }
      get_blocked_members: {
        Args: never
        Returns: {
          age: number
          blocked_at: string
          member_id: string
          name: string
          profile_photo: string
        }[]
      }
      get_connections: {
        Args: never
        Returns: {
          blocked_by_me: boolean
          connection_id: string
          is_incoming: boolean
          last_message: string
          last_message_at: string
          last_message_mine: boolean
          member_age: number
          member_id: string
          member_name: string
          member_photo: string
          parted_by_me: boolean
          parting_note: string
          requested_at: string
          status: Database["public"]["Enums"]["connection_status"]
          unread: number
        }[]
      }
      get_matches: {
        Args: never
        Returns: Database["public"]["CompositeTypes"]["profile_card"][]
        SetofOptions: {
          from: "*"
          to: "profile_card"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      get_profile: {
        Args: { profile_id: string }
        Returns: Database["public"]["CompositeTypes"]["profile_card"]
        SetofOptions: {
          from: "*"
          to: "profile_card"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      get_unread_counts: {
        Args: never
        Returns: {
          connection_id: string
          unread: number
        }[]
      }
      in_own_photo_folder: {
        Args: { member: string; paths: string[] }
        Returns: boolean
      }
      is_blocked: { Args: { a: string; b: string }; Returns: boolean }
      is_member: { Args: { member: string }; Returns: boolean }
      mark_read: { Args: { connection_id: string }; Returns: undefined }
      matches_for: {
        Args: { viewer: string }
        Returns: {
          distance_m: number
          profile_id: string
        }[]
      }
      notify_member: {
        Args: {
          badge?: number
          body: string
          data: Json
          member: string
          title: string
        }
        Returns: undefined
      }
      part_ways: {
        Args: { connection_id: string; note: string }
        Returns: {
          created_at: string
          id: string
          parted_at: string | null
          parted_by: string | null
          parting_note: string | null
          recipient_id: string
          requester_id: string
          responded_at: string | null
          status: Database["public"]["Enums"]["connection_status"]
        }
        SetofOptions: {
          from: "*"
          to: "connections"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      profile_card_for: {
        Args: { target: string; viewer: string }
        Returns: Database["public"]["CompositeTypes"]["profile_card"]
        SetofOptions: {
          from: "*"
          to: "profile_card"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      register_push_token: {
        Args: { platform: string; token: string }
        Returns: undefined
      }
      report_member: {
        Args: {
          details?: string
          member_id: string
          message_id?: string
          reason: Database["public"]["Enums"]["report_reason"]
        }
        Returns: undefined
      }
      request_connection: {
        Args: { recipient_id: string }
        Returns: {
          created_at: string
          id: string
          parted_at: string | null
          parted_by: string | null
          parting_note: string | null
          recipient_id: string
          requester_id: string
          responded_at: string | null
          status: Database["public"]["Enums"]["connection_status"]
        }
        SetofOptions: {
          from: "*"
          to: "connections"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      respond_to_connection: {
        Args: { accept: boolean; connection_id: string }
        Returns: {
          created_at: string
          id: string
          parted_at: string | null
          parted_by: string | null
          parting_note: string | null
          recipient_id: string
          requester_id: string
          responded_at: string | null
          status: Database["public"]["Enums"]["connection_status"]
        }
        SetofOptions: {
          from: "*"
          to: "connections"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      unread_counts_for: {
        Args: { member: string }
        Returns: {
          connection_id: string
          unread: number
        }[]
      }
    }
    Enums: {
      connection_status: "pending" | "accepted" | "declined" | "parted"
      feedback_kind: "bug" | "idea" | "other"
      gender: "male" | "female"
      question_category: "faith" | "family" | "life_goals" | "partnership"
      report_reason:
        | "fake_profile"
        | "inappropriate"
        | "harassment"
        | "scam"
        | "underage"
        | "other"
    }
    CompositeTypes: {
      profile_card: {
        id: string | null
        name: string | null
        age: number | null
        about: string | null
        profile_photo: string | null
        photos: string[] | null
        distance_km: number | null
        answers: Json | null
      }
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
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      connection_status: ["pending", "accepted", "declined", "parted"],
      feedback_kind: ["bug", "idea", "other"],
      gender: ["male", "female"],
      question_category: ["faith", "family", "life_goals", "partnership"],
      report_reason: [
        "fake_profile",
        "inappropriate",
        "harassment",
        "scam",
        "underage",
        "other",
      ],
    },
  },
} as const

