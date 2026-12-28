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
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      accounts: {
        Row: {
          active: boolean
          balance_as_of: string
          created_at: string
          current_balance: number
          id: string
          include_in_net_worth: boolean
          institution: string
          name: string
          opening_balance: number
          type: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          balance_as_of?: string
          created_at?: string
          current_balance?: number
          id?: string
          include_in_net_worth?: boolean
          institution?: string
          name: string
          opening_balance?: number
          type?: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          active?: boolean
          balance_as_of?: string
          created_at?: string
          current_balance?: number
          id?: string
          include_in_net_worth?: boolean
          institution?: string
          name?: string
          opening_balance?: number
          type?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      bill_payments: {
        Row: {
          amount: number
          bill_id: string
          created_at: string
          date: string
          expense_id: string | null
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount?: number
          bill_id: string
          created_at?: string
          date?: string
          expense_id?: string | null
          id?: string
          user_id?: string
        }
        Update: {
          amount?: number
          bill_id?: string
          created_at?: string
          date?: string
          expense_id?: string | null
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      bills: {
        Row: {
          account_id: string | null
          amount_due: number
          autopay: boolean
          category_id: string | null
          created_at: string
          due_date: string
          frequency: string
          id: string
          minimum_payment: number
          name: string
          notes: string
          payee: string
          reminder_days: number
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          account_id?: string | null
          amount_due?: number
          autopay?: boolean
          category_id?: string | null
          created_at?: string
          due_date?: string
          frequency?: string
          id?: string
          minimum_payment?: number
          name?: string
          notes?: string
          payee?: string
          reminder_days?: number
          status?: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          account_id?: string | null
          amount_due?: number
          autopay?: boolean
          category_id?: string | null
          created_at?: string
          due_date?: string
          frequency?: string
          id?: string
          minimum_payment?: number
          name?: string
          notes?: string
          payee?: string
          reminder_days?: number
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      budgets: {
        Row: {
          created_at: string
          id: string
          lines: NonNullable<Json>
          method: string
          month: number
          rollover: boolean
          updated_at: string
          user_id: string
          year: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          lines?: NonNullable<Json>
          method?: string
          month: number
          rollover?: boolean
          updated_at?: string
          user_id?: string
          year: number
        }
        Update: {
          created_at?: string
          id?: string
          lines?: NonNullable<Json>
          method?: string
          month?: number
          rollover?: boolean
          updated_at?: string
          user_id?: string
          year?: number
        }
        Relationships: []
      }
      debt_payments: {
        Row: {
          amount: number
          created_at: string
          date: string
          debt_id: string
          id: string
          interest: number
          principal: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount?: number
          created_at?: string
          date?: string
          debt_id: string
          id?: string
          interest?: number
          principal?: number
          user_id?: string
        }
        Update: {
          amount?: number
          created_at?: string
          date?: string
          debt_id?: string
          id?: string
          interest?: number
          principal?: number
          user_id?: string
        }
        Relationships: []
      }
      debts: {
        Row: {
          apr: number
          created_at: string
          creditor: string
          current_balance: number
          due_date: string
          frequency: string
          id: string
          minimum_payment: number
          nickname: string
          notes: string
          original_balance: number
          term_months: number
          type: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          apr?: number
          created_at?: string
          creditor?: string
          current_balance?: number
          due_date?: string
          frequency?: string
          id?: string
          minimum_payment?: number
          nickname?: string
          notes?: string
          original_balance?: number
          term_months?: number
          type?: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          apr?: number
          created_at?: string
          creditor?: string
          current_balance?: number
          due_date?: string
          frequency?: string
          id?: string
          minimum_payment?: number
          nickname?: string
          notes?: string
          original_balance?: number
          term_months?: number
          type?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      expense_categories: {
        Row: {
          color: string
          created_at: string
          custom: boolean
          essential: boolean
          group: string
          id: string
          name: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          color?: string
          created_at?: string
          custom?: boolean
          essential?: boolean
          group?: string
          id: string
          name: string
          user_id?: string
        }
        Update: {
          color?: string
          created_at?: string
          custom?: boolean
          essential?: boolean
          group?: string
          id?: string
          name?: string
          user_id?: string
        }
        Relationships: []
      }
      expenses: {
        Row: {
          account_id: string | null
          amount: number
          category_id: string
          created_at: string
          date: string
          essential: boolean
          id: string
          merchant: string
          name: string
          notes: string
          payment_method: string
          recurring: boolean
          subcategory: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          account_id?: string | null
          amount?: number
          category_id?: string
          created_at?: string
          date?: string
          essential?: boolean
          id?: string
          merchant?: string
          name?: string
          notes?: string
          payment_method?: string
          recurring?: boolean
          subcategory?: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          account_id?: string | null
          amount?: number
          category_id?: string
          created_at?: string
          date?: string
          essential?: boolean
          id?: string
          merchant?: string
          name?: string
          notes?: string
          payment_method?: string
          recurring?: boolean
          subcategory?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      family_members: {
        Row: {
          created_at: string
          email: string
          id: string
          member_id: string | null
          owner_id: string
          role: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          member_id?: string | null
          owner_id: string
          role?: string
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          member_id?: string | null
          owner_id?: string
          role?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      finance_notifications: {
        Row: {
          acknowledged: boolean
          amount: number | null
          category: string
          created_at: string
          detail: string
          due_date: string | null
          id: string
          ref_id: string | null
          ref_type: string | null
          severity: string
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          acknowledged?: boolean
          amount?: number | null
          category: string
          created_at?: string
          detail?: string
          due_date?: string | null
          id?: string
          ref_id?: string | null
          ref_type?: string | null
          severity?: string
          title: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          acknowledged?: boolean
          amount?: number | null
          category?: string
          created_at?: string
          detail?: string
          due_date?: string | null
          id?: string
          ref_id?: string | null
          ref_type?: string | null
          severity?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      finance_state: {
        Row: {
          data: NonNullable<Json>
          id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          data?: NonNullable<Json>
          id?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          data?: NonNullable<Json>
          id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      income_records: {
        Row: {
          account_id: string | null
          actual_date: string | null
          category: string
          created_at: string
          expected_date: string
          frequency: string
          gross_amount: number
          id: string
          notes: string
          other_deductions: number
          source: string
          status: string
          taxes_withheld: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          account_id?: string | null
          actual_date?: string | null
          category?: string
          created_at?: string
          expected_date?: string
          frequency?: string
          gross_amount?: number
          id?: string
          notes?: string
          other_deductions?: number
          source?: string
          status?: string
          taxes_withheld?: number
          updated_at?: string
          user_id?: string
        }
        Update: {
          account_id?: string | null
          actual_date?: string | null
          category?: string
          created_at?: string
          expected_date?: string
          frequency?: string
          gross_amount?: number
          id?: string
          notes?: string
          other_deductions?: number
          source?: string
          status?: string
          taxes_withheld?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      savings_contributions: {
        Row: {
          amount: number
          created_at: string
          date: string
          goal_id: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount?: number
          created_at?: string
          date?: string
          goal_id: string
          id?: string
          user_id?: string
        }
        Update: {
          amount?: number
          created_at?: string
          date?: string
          goal_id?: string
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      savings_goals: {
        Row: {
          account_id: string | null
          created_at: string
          current_amount: number
          held_amount: number
          id: string
          monthly_contribution: number
          name: string
          notes: string
          priority: number
          target_amount: number
          target_date: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          account_id?: string | null
          created_at?: string
          current_amount?: number
          held_amount?: number
          id?: string
          monthly_contribution?: number
          name?: string
          notes?: string
          priority?: number
          target_amount?: number
          target_date?: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          account_id?: string | null
          created_at?: string
          current_amount?: number
          held_amount?: number
          id?: string
          monthly_contribution?: number
          name?: string
          notes?: string
          priority?: number
          target_amount?: number
          target_date?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      tax_payments: {
        Row: {
          amount: number
          created_at: string
          date: string
          id: string
          type: string
          user_id: string
          year: number
        }
        ComputedFields: never
        Insert: {
          amount?: number
          created_at?: string
          date?: string
          id?: string
          type?: string
          user_id?: string
          year: number
        }
        Update: {
          amount?: number
          created_at?: string
          date?: string
          id?: string
          type?: string
          user_id?: string
          year?: number
        }
        Relationships: []
      }
      transfers: {
        Row: {
          amount: number
          created_at: string
          date: string
          from_account_id: string
          id: string
          notes: string
          to_account_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount?: number
          created_at?: string
          date?: string
          from_account_id: string
          id?: string
          notes?: string
          to_account_id: string
          user_id?: string
        }
        Update: {
          amount?: number
          created_at?: string
          date?: string
          from_account_id?: string
          id?: string
          notes?: string
          to_account_id?: string
          user_id?: string
        }
        Relationships: []
      }
      user_preferences: {
        Row: {
          budget_method: string
          cash_buffer_target: number
          created_at: string
          currency: string
          emergency_fund_months: number
          first_day_of_week: number
          id: string
          state_tax_reserve_percent: number
          tax_reserve_percent: number
          theme: string
          timezone: string
          updated_at: string
          user_id: string
          warning_threshold: number
        }
        ComputedFields: never
        Insert: {
          budget_method?: string
          cash_buffer_target?: number
          created_at?: string
          currency?: string
          emergency_fund_months?: number
          first_day_of_week?: number
          id?: string
          state_tax_reserve_percent?: number
          tax_reserve_percent?: number
          theme?: string
          timezone?: string
          updated_at?: string
          user_id?: string
          warning_threshold?: number
        }
        Update: {
          budget_method?: string
          cash_buffer_target?: number
          created_at?: string
          currency?: string
          emergency_fund_months?: number
          first_day_of_week?: number
          id?: string
          state_tax_reserve_percent?: number
          tax_reserve_percent?: number
          theme?: string
          timezone?: string
          updated_at?: string
          user_id?: string
          warning_threshold?: number
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      claim_family_invitation: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      is_family_editor_of: { Args: { _owner: string }; Returns: boolean }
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
