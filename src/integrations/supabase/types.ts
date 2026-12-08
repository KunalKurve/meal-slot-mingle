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
      announcements: {
        Row: {
          body: string
          created_at: string
          created_by: string | null
          expires_at: string | null
          id: string
          outlet_id: string
          published_at: string
          title: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          body?: string
          created_at?: string
          created_by?: string | null
          expires_at?: string | null
          id?: string
          outlet_id: string
          published_at?: string
          title: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          body?: string
          created_at?: string
          created_by?: string | null
          expires_at?: string | null
          id?: string
          outlet_id?: string
          published_at?: string
          title?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "announcements_outlet_id_fkey"
            columns: ["outlet_id"]
            isOneToOne: false
            referencedRelation: "outlets"
            referencedColumns: ["id"]
          },
        ]
      }
      bookings: {
        Row: {
          arrival_time: string
          cancelled_at: string | null
          checked_in_at: string | null
          code: string
          created_at: string
          created_by: string | null
          customer_id: string
          id: string
          left_at: string | null
          outlet_id: string
          party_size: number
          slot_id: string
          status: Database["public"]["Enums"]["booking_status"]
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          arrival_time: string
          cancelled_at?: string | null
          checked_in_at?: string | null
          code?: string
          created_at?: string
          created_by?: string | null
          customer_id: string
          id?: string
          left_at?: string | null
          outlet_id: string
          party_size: number
          slot_id: string
          status?: Database["public"]["Enums"]["booking_status"]
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          arrival_time?: string
          cancelled_at?: string | null
          checked_in_at?: string | null
          code?: string
          created_at?: string
          created_by?: string | null
          customer_id?: string
          id?: string
          left_at?: string | null
          outlet_id?: string
          party_size?: number
          slot_id?: string
          status?: Database["public"]["Enums"]["booking_status"]
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "bookings_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bookings_outlet_id_fkey"
            columns: ["outlet_id"]
            isOneToOne: false
            referencedRelation: "outlets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bookings_slot_id_fkey"
            columns: ["slot_id"]
            isOneToOne: false
            referencedRelation: "slots"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bookings_slot_outlet_fk"
            columns: ["slot_id", "outlet_id"]
            isOneToOne: false
            referencedRelation: "slots"
            referencedColumns: ["id", "outlet_id"]
          },
        ]
      }
      coupons: {
        Row: {
          code: string
          created_at: string
          created_by: string | null
          customer_id: string
          expires_at: string
          id: string
          meals_total: number
          meals_used: number
          outlet_id: string
          plan_id: string
          price_inr: number
          purchased_at: string
          status: Database["public"]["Enums"]["coupon_status"]
          updated_at: string
          updated_by: string | null
          valid_days: number
        }
        ComputedFields: never
        Insert: {
          code?: string
          created_at?: string
          created_by?: string | null
          customer_id: string
          expires_at: string
          id?: string
          meals_total: number
          meals_used?: number
          outlet_id: string
          plan_id: string
          price_inr: number
          purchased_at?: string
          status?: Database["public"]["Enums"]["coupon_status"]
          updated_at?: string
          updated_by?: string | null
          valid_days: number
        }
        Update: {
          code?: string
          created_at?: string
          created_by?: string | null
          customer_id?: string
          expires_at?: string
          id?: string
          meals_total?: number
          meals_used?: number
          outlet_id?: string
          plan_id?: string
          price_inr?: number
          purchased_at?: string
          status?: Database["public"]["Enums"]["coupon_status"]
          updated_at?: string
          updated_by?: string | null
          valid_days?: number
        }
        Relationships: [
          {
            foreignKeyName: "coupons_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "coupons_outlet_id_fkey"
            columns: ["outlet_id"]
            isOneToOne: false
            referencedRelation: "outlets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "coupons_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "plans"
            referencedColumns: ["id"]
          },
        ]
      }
      customers: {
        Row: {
          created_at: string
          created_by: string | null
          customer_code: string
          id: string
          name: string
          no_show_count: number
          phone: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          customer_code?: string
          id?: string
          name: string
          no_show_count?: number
          phone: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          customer_code?: string
          id?: string
          name?: string
          no_show_count?: number
          phone?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      ledger_entries: {
        Row: {
          amount: number
          category: string
          created_at: string
          created_by: string | null
          direction: string
          entry_date: string
          id: string
          method: string
          note: string
          outlet_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          category: string
          created_at?: string
          created_by?: string | null
          direction: string
          entry_date?: string
          id?: string
          method?: string
          note?: string
          outlet_id: string
        }
        Update: {
          amount?: number
          category?: string
          created_at?: string
          created_by?: string | null
          direction?: string
          entry_date?: string
          id?: string
          method?: string
          note?: string
          outlet_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ledger_entries_outlet_id_fkey"
            columns: ["outlet_id"]
            isOneToOne: false
            referencedRelation: "outlets"
            referencedColumns: ["id"]
          },
        ]
      }
      member_payments: {
        Row: {
          amount: number
          created_at: string
          created_by: string | null
          id: string
          member_id: string
          method: string
          month: string
          outlet_id: string
          paid_on: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          created_by?: string | null
          id?: string
          member_id: string
          method?: string
          month: string
          outlet_id: string
          paid_on?: string
        }
        Update: {
          amount?: number
          created_at?: string
          created_by?: string | null
          id?: string
          member_id?: string
          method?: string
          month?: string
          outlet_id?: string
          paid_on?: string
        }
        Relationships: [
          {
            foreignKeyName: "member_payments_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "mess_members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "member_payments_outlet_id_fkey"
            columns: ["outlet_id"]
            isOneToOne: false
            referencedRelation: "outlets"
            referencedColumns: ["id"]
          },
        ]
      }
      menu_days: {
        Row: {
          created_at: string
          created_by: string | null
          date: string
          id: string
          items: string[]
          meal_type: Database["public"]["Enums"]["meal_type"]
          note: string | null
          outlet_id: string
          published_at: string | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          date: string
          id?: string
          items?: string[]
          meal_type: Database["public"]["Enums"]["meal_type"]
          note?: string | null
          outlet_id: string
          published_at?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          date?: string
          id?: string
          items?: string[]
          meal_type?: Database["public"]["Enums"]["meal_type"]
          note?: string | null
          outlet_id?: string
          published_at?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "menu_days_outlet_id_fkey"
            columns: ["outlet_id"]
            isOneToOne: false
            referencedRelation: "outlets"
            referencedColumns: ["id"]
          },
        ]
      }
      mess_members: {
        Row: {
          active: boolean
          created_at: string
          created_by: string | null
          due_day: number
          id: string
          monthly_fee: number
          name: string
          note: string
          outlet_id: string
          phone: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          created_by?: string | null
          due_day?: number
          id?: string
          monthly_fee?: number
          name: string
          note?: string
          outlet_id: string
          phone?: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          created_by?: string | null
          due_day?: number
          id?: string
          monthly_fee?: number
          name?: string
          note?: string
          outlet_id?: string
          phone?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "mess_members_outlet_id_fkey"
            columns: ["outlet_id"]
            isOneToOne: false
            referencedRelation: "outlets"
            referencedColumns: ["id"]
          },
        ]
      }
      outlets: {
        Row: {
          active: boolean
          address: string
          created_at: string
          created_by: string | null
          id: string
          name: string
          seat_capacity: number
          timezone: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          address?: string
          created_at?: string
          created_by?: string | null
          id?: string
          name: string
          seat_capacity?: number
          timezone?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          active?: boolean
          address?: string
          created_at?: string
          created_by?: string | null
          id?: string
          name?: string
          seat_capacity?: number
          timezone?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      plans: {
        Row: {
          active: boolean
          created_at: string
          created_by: string | null
          id: string
          meal_count: number
          name: string
          outlet_id: string
          price_inr: number
          updated_at: string
          updated_by: string | null
          valid_days: number
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          created_by?: string | null
          id?: string
          meal_count: number
          name: string
          outlet_id: string
          price_inr: number
          updated_at?: string
          updated_by?: string | null
          valid_days: number
        }
        Update: {
          active?: boolean
          created_at?: string
          created_by?: string | null
          id?: string
          meal_count?: number
          name?: string
          outlet_id?: string
          price_inr?: number
          updated_at?: string
          updated_by?: string | null
          valid_days?: number
        }
        Relationships: [
          {
            foreignKeyName: "plans_outlet_id_fkey"
            columns: ["outlet_id"]
            isOneToOne: false
            referencedRelation: "outlets"
            referencedColumns: ["id"]
          },
        ]
      }
      redemptions: {
        Row: {
          coupon_id: string
          id: string
          meal_type: Database["public"]["Enums"]["meal_type"]
          outlet_id: string
          redeemed_at: string
          staff_id: string | null
        }
        ComputedFields: never
        Insert: {
          coupon_id: string
          id?: string
          meal_type: Database["public"]["Enums"]["meal_type"]
          outlet_id: string
          redeemed_at?: string
          staff_id?: string | null
        }
        Update: {
          coupon_id?: string
          id?: string
          meal_type?: Database["public"]["Enums"]["meal_type"]
          outlet_id?: string
          redeemed_at?: string
          staff_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "redemptions_coupon_id_fkey"
            columns: ["coupon_id"]
            isOneToOne: false
            referencedRelation: "coupons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "redemptions_outlet_id_fkey"
            columns: ["outlet_id"]
            isOneToOne: false
            referencedRelation: "outlets"
            referencedColumns: ["id"]
          },
        ]
      }
      slot_templates: {
        Row: {
          active: boolean
          capacity: number
          created_at: string
          created_by: string | null
          end_time: string
          id: string
          meal_type: Database["public"]["Enums"]["meal_type"]
          outlet_id: string
          start_time: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          capacity: number
          created_at?: string
          created_by?: string | null
          end_time: string
          id?: string
          meal_type: Database["public"]["Enums"]["meal_type"]
          outlet_id: string
          start_time: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          active?: boolean
          capacity?: number
          created_at?: string
          created_by?: string | null
          end_time?: string
          id?: string
          meal_type?: Database["public"]["Enums"]["meal_type"]
          outlet_id?: string
          start_time?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "slot_templates_outlet_id_fkey"
            columns: ["outlet_id"]
            isOneToOne: false
            referencedRelation: "outlets"
            referencedColumns: ["id"]
          },
        ]
      }
      slots: {
        Row: {
          capacity: number
          created_at: string
          date: string
          end_time: string
          id: string
          meal_type: Database["public"]["Enums"]["meal_type"]
          outlet_id: string
          start_time: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          capacity: number
          created_at?: string
          date: string
          end_time: string
          id?: string
          meal_type: Database["public"]["Enums"]["meal_type"]
          outlet_id: string
          start_time: string
          updated_at?: string
        }
        Update: {
          capacity?: number
          created_at?: string
          date?: string
          end_time?: string
          id?: string
          meal_type?: Database["public"]["Enums"]["meal_type"]
          outlet_id?: string
          start_time?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "slots_outlet_id_fkey"
            columns: ["outlet_id"]
            isOneToOne: false
            referencedRelation: "outlets"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_profiles: {
        Row: {
          created_at: string
          name: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          name?: string
          user_id: string
        }
        Update: {
          created_at?: string
          name?: string
          user_id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          outlet_id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          outlet_id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          outlet_id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_roles_outlet_id_fkey"
            columns: ["outlet_id"]
            isOneToOne: false
            referencedRelation: "outlets"
            referencedColumns: ["id"]
          },
        ]
      }
      walkin_events: {
        Row: {
          created_at: string
          created_by: string | null
          delta: number
          id: string
          outlet_id: string
          slot_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          delta: number
          id?: string
          outlet_id: string
          slot_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          delta?: number
          id?: string
          outlet_id?: string
          slot_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "walkin_events_outlet_id_fkey"
            columns: ["outlet_id"]
            isOneToOne: false
            referencedRelation: "outlets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "walkin_events_slot_id_fkey"
            columns: ["slot_id"]
            isOneToOne: false
            referencedRelation: "slots"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "walkins_slot_outlet_fk"
            columns: ["slot_id", "outlet_id"]
            isOneToOne: false
            referencedRelation: "slots"
            referencedColumns: ["id", "outlet_id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      customer_availability: {
        Args: Record<PropertyKey, never>
        Returns: {
          arrival_time: string
          bookable: boolean
          capacity: number
          date: string
          end_time: string
          meal_type: Database["public"]["Enums"]["meal_type"]
          outlet_id: string
          seats_free: number
          slot_id: string
          start_time: string
        }[]
      }
      customer_book: {
        Args: {
          _arrival: string
          _customer_code?: string
          _name: string
          _party: number
          _phone: string
          _slot: string
        }
        Returns: Json
      }
      customer_booking: { Args: { _code: string }; Returns: Json }
      customer_cancel: {
        Args: { _code: string; _phone: string }
        Returns: Json
      }
      customer_coupons: {
        Args: { _customer_code: string; _phone: string }
        Returns: Json
      }
      ensure_slots: { Args: { _days?: number }; Returns: undefined }
      gen_code: { Args: { len: number }; Returns: string }
      has_outlet_role: {
        Args: {
          _outlet: string
          _role?: Database["public"]["Enums"]["app_role"]
        }
        Returns: boolean
      }
      is_any_staff: { Args: Record<PropertyKey, never>; Returns: boolean }
      owner_access: {
        Args: {
          _outlet: string
          _remove?: boolean
          _role: Database["public"]["Enums"]["app_role"]
          _user: string
        }
        Returns: undefined
      }
      owner_outlet: {
        Args: { _address: string; _capacity: number; _name: string }
        Returns: string
      }
      process_no_shows: { Args: Record<PropertyKey, never>; Returns: number }
      seats_free_at: { Args: { _at: string; _slot: string }; Returns: number }
      staff_booking_action: {
        Args: {
          _id: string
          _status: Database["public"]["Enums"]["booking_status"]
        }
        Returns: undefined
      }
      staff_issue: {
        Args: { _name: string; _outlet: string; _phone: string; _plan: string }
        Returns: Json
      }
      staff_redeem: {
        Args: {
          _coupon: string
          _meal: Database["public"]["Enums"]["meal_type"]
          _outlet: string
        }
        Returns: Json
      }
      staff_walkin: {
        Args: { _delta: number; _slot: string }
        Returns: undefined
      }
    }
    Enums: {
      app_role: "owner" | "staff"
      booking_status: "booked" | "checked_in" | "left" | "no_show" | "cancelled"
      coupon_status: "active" | "exhausted" | "expired" | "void"
      meal_type: "breakfast" | "lunch" | "dinner"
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
      app_role: ["owner", "staff"],
      booking_status: ["booked", "checked_in", "left", "no_show", "cancelled"],
      coupon_status: ["active", "exhausted", "expired", "void"],
      meal_type: ["breakfast", "lunch", "dinner"],
    },
  },
} as const
