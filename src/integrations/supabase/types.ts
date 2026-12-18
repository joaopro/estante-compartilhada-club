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
      book_reviews: {
        Row: {
          body: string
          book_id: string
          created_at: string
          group_id: string
          id: string
          rating: number
          reviewer_id: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          body: string
          book_id: string
          created_at?: string
          group_id: string
          id?: string
          rating: number
          reviewer_id: string
          title: string
          updated_at?: string
        }
        Update: {
          body?: string
          book_id?: string
          created_at?: string
          group_id?: string
          id?: string
          rating?: number
          reviewer_id?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "book_reviews_book_id_fkey"
            columns: ["book_id"]
            isOneToOne: false
            referencedRelation: "books"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "book_reviews_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "book_reviews_reviewer_id_fkey"
            columns: ["reviewer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      books: {
        Row: {
          authors: string
          category: string | null
          cover_url: string | null
          created_at: string
          id: string
          is_lent: boolean
          isbn: string
          lendable: boolean
          owner_id: string
          published_year: string
          publisher: string
          reading_duration: string | null
          title: string
        }
        ComputedFields: never
        Insert: {
          authors?: string
          category?: string | null
          cover_url?: string | null
          created_at?: string
          id?: string
          is_lent?: boolean
          isbn?: string
          lendable?: boolean
          owner_id: string
          published_year?: string
          publisher?: string
          reading_duration?: string | null
          title: string
        }
        Update: {
          authors?: string
          category?: string | null
          cover_url?: string | null
          created_at?: string
          id?: string
          is_lent?: boolean
          isbn?: string
          lendable?: boolean
          owner_id?: string
          published_year?: string
          publisher?: string
          reading_duration?: string | null
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "books_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      group_book_discussions: {
        Row: {
          book_id: string
          content: string
          created_at: string
          group_id: string
          id: string
          parent_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          book_id: string
          content: string
          created_at?: string
          group_id: string
          id?: string
          parent_id?: string | null
          user_id: string
        }
        Update: {
          book_id?: string
          content?: string
          created_at?: string
          group_id?: string
          id?: string
          parent_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "group_book_discussions_book_id_fkey"
            columns: ["book_id"]
            isOneToOne: false
            referencedRelation: "books"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "group_book_discussions_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "group_book_discussions_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "group_book_discussions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "group_book_discussions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      group_formation_materials: {
        Row: {
          content: string | null
          created_at: string
          created_by: string
          description: string
          external_url: string | null
          file_name: string | null
          file_path: string | null
          group_id: string
          id: string
          material_type: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          content?: string | null
          created_at?: string
          created_by: string
          description?: string
          external_url?: string | null
          file_name?: string | null
          file_path?: string | null
          group_id: string
          id?: string
          material_type: string
          title: string
          updated_at?: string
        }
        Update: {
          content?: string | null
          created_at?: string
          created_by?: string
          description?: string
          external_url?: string | null
          file_name?: string | null
          file_path?: string | null
          group_id?: string
          id?: string
          material_type?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "group_formation_materials_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "group_formation_materials_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
        ]
      }
      group_members: {
        Row: {
          group_id: string
          joined_at: string
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          group_id: string
          joined_at?: string
          role?: string
          user_id: string
        }
        Update: {
          group_id?: string
          joined_at?: string
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "group_members_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "group_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      group_reading_list_items: {
        Row: {
          book_id: string | null
          created_at: string
          id: string
          list_id: string
          sort_order: number
          title_snapshot: string
        }
        ComputedFields: never
        Insert: {
          book_id?: string | null
          created_at?: string
          id?: string
          list_id: string
          sort_order?: number
          title_snapshot: string
        }
        Update: {
          book_id?: string | null
          created_at?: string
          id?: string
          list_id?: string
          sort_order?: number
          title_snapshot?: string
        }
        Relationships: [
          {
            foreignKeyName: "group_reading_list_items_book_id_fkey"
            columns: ["book_id"]
            isOneToOne: false
            referencedRelation: "books"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "group_reading_list_items_list_id_fkey"
            columns: ["list_id"]
            isOneToOne: false
            referencedRelation: "group_reading_lists"
            referencedColumns: ["id"]
          },
        ]
      }
      group_reading_lists: {
        Row: {
          book_titles: string[]
          created_at: string
          created_by: string
          description: string
          group_id: string
          id: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          book_titles?: string[]
          created_at?: string
          created_by: string
          description?: string
          group_id: string
          id?: string
          title: string
          updated_at?: string
        }
        Update: {
          book_titles?: string[]
          created_at?: string
          created_by?: string
          description?: string
          group_id?: string
          id?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "group_reading_lists_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "group_reading_lists_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
        ]
      }
      group_reading_progress: {
        Row: {
          id: string
          list_item_id: string
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          list_item_id: string
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          id?: string
          list_item_id?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "group_reading_progress_list_item_id_fkey"
            columns: ["list_item_id"]
            isOneToOne: false
            referencedRelation: "group_reading_list_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "group_reading_progress_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      groups: {
        Row: {
          avatar_url: string | null
          created_at: string
          created_by: string
          description: string
          id: string
          invite_code: string
          name: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string
          created_by: string
          description?: string
          id?: string
          invite_code?: string
          name: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          created_by?: string
          description?: string
          id?: string
          invite_code?: string
          name?: string
        }
        Relationships: [
          {
            foreignKeyName: "groups_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      loan_due_reminders: {
        Row: {
          created_at: string
          id: string
          loan_id: string
          reminder_date: string
          reminder_kind: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          loan_id: string
          reminder_date: string
          reminder_kind: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          loan_id?: string
          reminder_date?: string
          reminder_kind?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "loan_due_reminders_loan_id_fkey"
            columns: ["loan_id"]
            isOneToOne: false
            referencedRelation: "loans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "loan_due_reminders_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      loan_extension_requests: {
        Row: {
          borrower_id: string
          created_at: string
          decided_at: string | null
          id: string
          loan_id: string
          message: string
          owner_id: string
          requested_days: number
          status: string
        }
        ComputedFields: never
        Insert: {
          borrower_id: string
          created_at?: string
          decided_at?: string | null
          id?: string
          loan_id: string
          message?: string
          owner_id: string
          requested_days: number
          status?: string
        }
        Update: {
          borrower_id?: string
          created_at?: string
          decided_at?: string | null
          id?: string
          loan_id?: string
          message?: string
          owner_id?: string
          requested_days?: number
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "loan_extension_requests_borrower_id_fkey"
            columns: ["borrower_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "loan_extension_requests_loan_id_fkey"
            columns: ["loan_id"]
            isOneToOne: false
            referencedRelation: "loans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "loan_extension_requests_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      loan_status_history: {
        Row: {
          changed_by: string | null
          created_at: string
          id: string
          loan_id: string
          new_status: string
          note: string | null
          old_status: string | null
        }
        ComputedFields: never
        Insert: {
          changed_by?: string | null
          created_at?: string
          id?: string
          loan_id: string
          new_status: string
          note?: string | null
          old_status?: string | null
        }
        Update: {
          changed_by?: string | null
          created_at?: string
          id?: string
          loan_id?: string
          new_status?: string
          note?: string | null
          old_status?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "loan_status_history_changed_by_fkey"
            columns: ["changed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "loan_status_history_loan_id_fkey"
            columns: ["loan_id"]
            isOneToOne: false
            referencedRelation: "loans"
            referencedColumns: ["id"]
          },
        ]
      }
      loans: {
        Row: {
          agreed_to_care: boolean
          book_id: string
          borrower_id: string
          days: number
          decided_at: string | null
          due_date: string | null
          id: string
          owner_id: string
          purpose: string
          received_at: string | null
          requested_at: string
          returned_at: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          agreed_to_care: boolean
          book_id: string
          borrower_id: string
          days: number
          decided_at?: string | null
          due_date?: string | null
          id?: string
          owner_id: string
          purpose: string
          received_at?: string | null
          requested_at?: string
          returned_at?: string | null
          status?: string
        }
        Update: {
          agreed_to_care?: boolean
          book_id?: string
          borrower_id?: string
          days?: number
          decided_at?: string | null
          due_date?: string | null
          id?: string
          owner_id?: string
          purpose?: string
          received_at?: string | null
          requested_at?: string
          returned_at?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "loans_book_id_fkey"
            columns: ["book_id"]
            isOneToOne: false
            referencedRelation: "books"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "loans_borrower_id_fkey"
            columns: ["borrower_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "loans_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          actor_id: string | null
          created_at: string
          id: string
          loan_id: string | null
          message: string
          read_at: string | null
          type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          created_at?: string
          id?: string
          loan_id?: string | null
          message: string
          read_at?: string | null
          type: string
          user_id: string
        }
        Update: {
          actor_id?: string | null
          created_at?: string
          id?: string
          loan_id?: string | null
          message?: string
          read_at?: string | null
          type?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_loan_id_fkey"
            columns: ["loan_id"]
            isOneToOne: false
            referencedRelation: "loans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      platform_admin_audit: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          id: number
          new_data: Json | null
          old_data: Json | null
          record_id: string | null
          table_name: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          id?: never
          new_data?: Json | null
          old_data?: Json | null
          record_id?: string | null
          table_name: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          id?: never
          new_data?: Json | null
          old_data?: Json | null
          record_id?: string | null
          table_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "platform_admin_audit_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      platform_admins: {
        Row: {
          created_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "platform_admins_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          bio: string
          created_at: string
          display_name: string
          id: string
          onboarded_at: string | null
          whatsapp: string | null
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          bio?: string
          created_at?: string
          display_name?: string
          id: string
          onboarded_at?: string | null
          whatsapp?: string | null
        }
        Update: {
          avatar_url?: string | null
          bio?: string
          created_at?: string
          display_name?: string
          id?: string
          onboarded_at?: string | null
          whatsapp?: string | null
        }
        Relationships: []
      }
      public_shelves: {
        Row: {
          enabled: boolean
          user_id: string
        }
        ComputedFields: never
        Insert: {
          enabled?: boolean
          user_id: string
        }
        Update: {
          enabled?: boolean
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "public_shelves_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      reader_library: {
        Row: {
          authors: string
          book_id: string | null
          category: string | null
          cover_url: string | null
          created_at: string
          finished_at: string | null
          id: string
          personal_collection: string | null
          status: string
          tags: string[]
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          authors?: string
          book_id?: string | null
          category?: string | null
          cover_url?: string | null
          created_at?: string
          finished_at?: string | null
          id?: string
          personal_collection?: string | null
          status?: string
          tags?: string[]
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          authors?: string
          book_id?: string | null
          category?: string | null
          cover_url?: string | null
          created_at?: string
          finished_at?: string | null
          id?: string
          personal_collection?: string | null
          status?: string
          tags?: string[]
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "reader_library_book_id_fkey"
            columns: ["book_id"]
            isOneToOne: false
            referencedRelation: "books"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reader_library_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      reading_goals: {
        Row: {
          target: number
          updated_at: string
          user_id: string
          year: number
        }
        ComputedFields: never
        Insert: {
          target: number
          updated_at?: string
          user_id: string
          year: number
        }
        Update: {
          target?: number
          updated_at?: string
          user_id?: string
          year?: number
        }
        Relationships: [
          {
            foreignKeyName: "reading_goals_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      wisdom_entries: {
        Row: {
          book_id: string
          central_idea: string
          created_at: string
          id: string
          personal_response: string
          questions: string
          teachings: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          book_id: string
          central_idea?: string
          created_at?: string
          id?: string
          personal_response?: string
          questions?: string
          teachings?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          book_id?: string
          central_idea?: string
          created_at?: string
          id?: string
          personal_response?: string
          questions?: string
          teachings?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "wisdom_entries_book_id_fkey"
            columns: ["book_id"]
            isOneToOne: false
            referencedRelation: "books"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wisdom_entries_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      can_manage_group: { Args: { p_group_id: string }; Returns: boolean }
      create_group: {
        Args: { p_description?: string; p_name: string }
        Returns: string
      }
      decide_loan_extension: {
        Args: { p_approve: boolean; p_request_id: string }
        Returns: undefined
      }
      generate_loan_due_reminders: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      group_activity: {
        Args: { p_group_id: string; p_page?: number }
        Returns: {
          actor_name: string
          id: string
          kind: string
          occurred_at: string
          title: string
        }[]
      }
      is_platform_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      join_group: { Args: { p_code: string }; Returns: string }
      platform_admin_action: {
        Args: { p_action: string; p_id: string; p_payload?: Json }
        Returns: Json
      }
      platform_admin_analytics: { Args: { p_days?: number }; Returns: Json }
      platform_admin_global_stats: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      platform_admin_moderate_discussion: {
        Args: { p_discussion_id: string }
        Returns: undefined
      }
      platform_admin_overview: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      platform_admin_overview_page: {
        Args: { p_page?: number; p_page_size?: number; p_search?: string }
        Returns: Json
      }
      platform_admin_recent_audit: {
        Args: { p_limit?: number }
        Returns: Json[]
      }
      platform_admin_recent_discussions: {
        Args: { p_limit?: number }
        Returns: Json[]
      }
      platform_admin_stats: { Args: Record<PropertyKey, never>; Returns: Json }
      platform_admin_update_profile: {
        Args: {
          p_avatar_url: string
          p_display_name: string
          p_user_id: string
          p_whatsapp: string
        }
        Returns: Json
      }
      public_shelf: {
        Args: { p_page?: number; p_user_id: string }
        Returns: Json
      }
      remove_group_member: {
        Args: { p_group_id: string; p_user_id: string }
        Returns: undefined
      }
      request_loan_extension: {
        Args: { p_days: number; p_loan_id: string; p_message?: string }
        Returns: string
      }
      search_library: {
        Args: { p_term: string }
        Returns: {
          group_id: string
          id: string
          kind: string
          subtitle: string
          title: string
        }[]
      }
      set_group_avatar: {
        Args: { p_avatar_url: string; p_group_id: string }
        Returns: undefined
      }
      set_group_description: {
        Args: { p_description: string; p_group_id: string }
        Returns: undefined
      }
      set_group_member_role: {
        Args: { p_group_id: string; p_role: string; p_user_id: string }
        Returns: undefined
      }
      user_accessible_group_ids: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      user_group_ids: { Args: Record<PropertyKey, never>; Returns: string[] }
      visible_user_ids: { Args: Record<PropertyKey, never>; Returns: string[] }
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
