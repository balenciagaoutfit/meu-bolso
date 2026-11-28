import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          email: string | null;
          password_hash: string | null;
          generated_password: string | null;
          quiz_profile: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          email: string | null;
          password_hash: string | null;
          generated_password: string | null;
          quiz_profile: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          email?: string | null;
          password_hash?: string | null;
          generated_password?: string | null;
          quiz_profile?: string | null;
          updated_at?: string;
        };
      };
      expenses: {
        Row: {
          id: string;
          user_id: string;
          description: string;
          value: number;
          category: string | null;
          date: string;
          created_at: string;
        };
        Insert: {
          id: string;
          user_id: string;
          description: string;
          value: number;
          category: string | null;
          date: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          description?: string;
          value?: number;
          category?: string | null;
          date?: string;
          created_at?: string;
        };
      };
      debts: {
        Row: {
          id: string;
          user_id: string;
          name: string;
          total_value: number;
          due_date: string;
          min_monthly_value: number | null;
          created_at: string;
        };
        Insert: {
          id: string;
          user_id: string;
          name: string;
          total_value: number;
          due_date: string;
          min_monthly_value: number | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          name?: string;
          total_value?: number;
          due_date?: string;
          min_monthly_value?: number | null;
          created_at?: string;
        };
      };
      goals: {
        Row: {
          id: string;
          user_id: string;
          title: string;
          target_value: number;
          current_value: number;
          due_date: string | null;
          created_at: string;
        };
        Insert: {
          id: string;
          user_id: string;
          title: string;
          target_value: number;
          current_value?: number;
          due_date?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          title?: string;
          target_value?: number;
          current_value?: number;
          due_date?: string | null;
          created_at?: string;
        };
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      [_ in never]: never;
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};