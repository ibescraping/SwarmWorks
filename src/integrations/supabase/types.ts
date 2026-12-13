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
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      beacon_events: {
        Row: {
          created_at: string
          event_type: string
          id: number
          idempotency_key: string
          message_id: string | null
          mission_id: string | null
          mission_seq: number | null
          owner_id: string
          payload: NonNullable<Json>
          project_id: string | null
          worker_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_type: string
          id?: never
          idempotency_key: string
          message_id?: string | null
          mission_id?: string | null
          mission_seq?: number | null
          owner_id?: string
          payload?: NonNullable<Json>
          project_id?: string | null
          worker_id?: string | null
        }
        Update: {
          created_at?: string
          event_type?: string
          id?: never
          idempotency_key?: string
          message_id?: string | null
          mission_id?: string | null
          mission_seq?: number | null
          owner_id?: string
          payload?: NonNullable<Json>
          project_id?: string | null
          worker_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "beacon_events_message_fk"
            columns: ["message_id", "owner_id"]
            isOneToOne: false
            referencedRelation: "beacon_messages"
            referencedColumns: ["id", "owner_id"]
          },
          {
            foreignKeyName: "beacon_events_mission_fk"
            columns: ["mission_id", "owner_id"]
            isOneToOne: false
            referencedRelation: "beacon_missions"
            referencedColumns: ["id", "owner_id"]
          },
          {
            foreignKeyName: "beacon_events_project_fk"
            columns: ["project_id", "owner_id"]
            isOneToOne: false
            referencedRelation: "beacon_projects"
            referencedColumns: ["id", "owner_id"]
          },
          {
            foreignKeyName: "beacon_events_worker_fk"
            columns: ["worker_id", "owner_id"]
            isOneToOne: false
            referencedRelation: "beacon_workers"
            referencedColumns: ["id", "owner_id"]
          },
        ]
      }
      beacon_messages: {
        Row: {
          acknowledged_at: string | null
          body: string
          created_at: string
          delivery_state: string
          handoff: NonNullable<Json>
          id: string
          idempotency_key: string
          mission_id: string
          owner_id: string
          project_id: string
          recipient_worker_id: string
          sender_worker_id: string
        }
        ComputedFields: never
        Insert: {
          acknowledged_at?: string | null
          body: string
          created_at?: string
          delivery_state?: string
          handoff?: NonNullable<Json>
          id?: string
          idempotency_key: string
          mission_id: string
          owner_id?: string
          project_id: string
          recipient_worker_id: string
          sender_worker_id: string
        }
        Update: {
          acknowledged_at?: string | null
          body?: string
          created_at?: string
          delivery_state?: string
          handoff?: NonNullable<Json>
          id?: string
          idempotency_key?: string
          mission_id?: string
          owner_id?: string
          project_id?: string
          recipient_worker_id?: string
          sender_worker_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "beacon_messages_mission_fk"
            columns: ["mission_id", "owner_id"]
            isOneToOne: false
            referencedRelation: "beacon_missions"
            referencedColumns: ["id", "owner_id"]
          },
          {
            foreignKeyName: "beacon_messages_project_fk"
            columns: ["project_id", "owner_id"]
            isOneToOne: false
            referencedRelation: "beacon_projects"
            referencedColumns: ["id", "owner_id"]
          },
          {
            foreignKeyName: "beacon_messages_recipient_fk"
            columns: ["recipient_worker_id", "owner_id"]
            isOneToOne: false
            referencedRelation: "beacon_workers"
            referencedColumns: ["id", "owner_id"]
          },
          {
            foreignKeyName: "beacon_messages_sender_fk"
            columns: ["sender_worker_id", "owner_id"]
            isOneToOne: false
            referencedRelation: "beacon_workers"
            referencedColumns: ["id", "owner_id"]
          },
        ]
      }
      beacon_missions: {
        Row: {
          acceptance_criteria: string
          base_commit: string | null
          completed_at: string | null
          created_at: string
          id: string
          objective: string
          owner_id: string
          priority: number
          project_id: string
          result_commit: string | null
          result_summary: string | null
          started_at: string | null
          status: string
          status_note: string | null
          title: string
          updated_at: string
          worker_id: string | null
        }
        ComputedFields: never
        Insert: {
          acceptance_criteria?: string
          base_commit?: string | null
          completed_at?: string | null
          created_at?: string
          id?: string
          objective: string
          owner_id?: string
          priority?: number
          project_id: string
          result_commit?: string | null
          result_summary?: string | null
          started_at?: string | null
          status?: string
          status_note?: string | null
          title: string
          updated_at?: string
          worker_id?: string | null
        }
        Update: {
          acceptance_criteria?: string
          base_commit?: string | null
          completed_at?: string | null
          created_at?: string
          id?: string
          objective?: string
          owner_id?: string
          priority?: number
          project_id?: string
          result_commit?: string | null
          result_summary?: string | null
          started_at?: string | null
          status?: string
          status_note?: string | null
          title?: string
          updated_at?: string
          worker_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "beacon_missions_project_fk"
            columns: ["project_id", "owner_id"]
            isOneToOne: false
            referencedRelation: "beacon_projects"
            referencedColumns: ["id", "owner_id"]
          },
          {
            foreignKeyName: "beacon_missions_worker_fk"
            columns: ["worker_id", "owner_id"]
            isOneToOne: false
            referencedRelation: "beacon_workers"
            referencedColumns: ["id", "owner_id"]
          },
        ]
      }
      beacon_projects: {
        Row: {
          base_commit: string | null
          created_at: string
          display_name: string
          editor_url: string | null
          id: string
          latest_commit: string | null
          lovable_project_id: string
          owner_id: string
          parent_lovable_project_id: string | null
          preview_url: string | null
          status: string
          sync_status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          base_commit?: string | null
          created_at?: string
          display_name: string
          editor_url?: string | null
          id?: string
          latest_commit?: string | null
          lovable_project_id: string
          owner_id?: string
          parent_lovable_project_id?: string | null
          preview_url?: string | null
          status?: string
          sync_status?: string
          updated_at?: string
        }
        Update: {
          base_commit?: string | null
          created_at?: string
          display_name?: string
          editor_url?: string | null
          id?: string
          latest_commit?: string | null
          lovable_project_id?: string
          owner_id?: string
          parent_lovable_project_id?: string | null
          preview_url?: string | null
          status?: string
          sync_status?: string
          updated_at?: string
        }
        Relationships: []
      }
      beacon_workers: {
        Row: {
          chat_url: string | null
          connection_state: string
          created_at: string
          current_mission_id: string | null
          display_name: string
          id: string
          owner_id: string
          project_id: string | null
          role: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          chat_url?: string | null
          connection_state?: string
          created_at?: string
          current_mission_id?: string | null
          display_name: string
          id?: string
          owner_id?: string
          project_id?: string | null
          role: string
          status?: string
          updated_at?: string
        }
        Update: {
          chat_url?: string | null
          connection_state?: string
          created_at?: string
          current_mission_id?: string | null
          display_name?: string
          id?: string
          owner_id?: string
          project_id?: string | null
          role?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "beacon_workers_mission_fk"
            columns: ["current_mission_id", "owner_id"]
            isOneToOne: false
            referencedRelation: "beacon_missions"
            referencedColumns: ["id", "owner_id"]
          },
          {
            foreignKeyName: "beacon_workers_project_fk"
            columns: ["project_id", "owner_id"]
            isOneToOne: false
            referencedRelation: "beacon_projects"
            referencedColumns: ["id", "owner_id"]
          },
        ]
      }
      swarm_commands: {
        Row: {
          command: string
          completed_at: string | null
          created_at: string
          dispatched_at: string | null
          exit_code: number | null
          id: string
          node_id: string
          output: string | null
          owner_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          command: string
          completed_at?: string | null
          created_at?: string
          dispatched_at?: string | null
          exit_code?: number | null
          id?: string
          node_id: string
          output?: string | null
          owner_id: string
          status?: string
        }
        Update: {
          command?: string
          completed_at?: string | null
          created_at?: string
          dispatched_at?: string | null
          exit_code?: number | null
          id?: string
          node_id?: string
          output?: string | null
          owner_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "swarm_commands_node_id_fkey"
            columns: ["node_id"]
            isOneToOne: false
            referencedRelation: "swarm_nodes"
            referencedColumns: ["id"]
          },
        ]
      }
      swarm_node_credentials: {
        Row: {
          node_id: string
          token_hash: string
        }
        ComputedFields: never
        Insert: {
          node_id: string
          token_hash: string
        }
        Update: {
          node_id?: string
          token_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "swarm_node_credentials_node_id_fkey"
            columns: ["node_id"]
            isOneToOne: true
            referencedRelation: "swarm_nodes"
            referencedColumns: ["id"]
          },
        ]
      }
      swarm_nodes: {
        Row: {
          cpu_percent: number | null
          created_at: string
          hostname: string | null
          id: string
          last_seen: string | null
          memory_percent: number | null
          name: string
          owner_id: string
          platform: string
          region: string
          revoked: boolean
        }
        ComputedFields: never
        Insert: {
          cpu_percent?: number | null
          created_at?: string
          hostname?: string | null
          id?: string
          last_seen?: string | null
          memory_percent?: number | null
          name: string
          owner_id: string
          platform?: string
          region?: string
          revoked?: boolean
        }
        Update: {
          cpu_percent?: number | null
          created_at?: string
          hostname?: string | null
          id?: string
          last_seen?: string | null
          memory_percent?: number | null
          name?: string
          owner_id?: string
          platform?: string
          region?: string
          revoked?: boolean
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      beacon_contains_secret: { Args: { value: string }; Returns: boolean }
      beacon_ensure_workers: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      beacon_is_service: { Args: Record<PropertyKey, never>; Returns: boolean }
      beacon_log_event: {
        Args: {
          p_message: string
          p_mission: string
          p_owner: string
          p_payload: Json
          p_project: string
          p_type: string
          p_worker: string
        }
        Returns: undefined
      }
      beacon_transition_allowed: {
        Args: { from_status: string; to_status: string }
        Returns: boolean
      }
      claim_swarm_commands: {
        Args: { target_node: string }
        Returns: {
          command: string
          completed_at: string | null
          created_at: string
          dispatched_at: string | null
          exit_code: number | null
          id: string
          node_id: string
          output: string | null
          owner_id: string
          status: string
        }[]
        SetofOptions: {
          from: "*"
          to: "swarm_commands"
          isOneToOne: false
          isSetofReturn: true
        }
      }
    }
    Enums: {
      [_ in never]: never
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
    Enums: {},
  },
} as const