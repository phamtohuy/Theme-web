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
      attendance: {
        Row: {
          class_id: string | null
          created_at: string | null
          date: string
          id: string
          note: string | null
          status: string
          student_id: string | null
          teacher_id: string | null
          updated_at: string | null
        }
        Insert: {
          class_id?: string | null
          created_at?: string | null
          date: string
          id: string
          note?: string | null
          status: string
          student_id?: string | null
          teacher_id?: string | null
          updated_at?: string | null
        }
        Update: {
          class_id?: string | null
          created_at?: string | null
          date?: string
          id?: string
          note?: string | null
          status?: string
          student_id?: string | null
          teacher_id?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "attendance_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      classes: {
        Row: {
          created_at: string | null
          grade: number | null
          id: string
          name: string
          students: string[] | null
          subject: string | null
          teacher_id: string | null
          teacher_name: string | null
          tuition_fee_per_session: number | null
        }
        Insert: {
          created_at?: string | null
          grade?: number | null
          id: string
          name: string
          students?: string[] | null
          subject?: string | null
          teacher_id?: string | null
          teacher_name?: string | null
          tuition_fee_per_session?: number | null
        }
        Update: {
          created_at?: string | null
          grade?: number | null
          id?: string
          name?: string
          students?: string[] | null
          subject?: string | null
          teacher_id?: string | null
          teacher_name?: string | null
          tuition_fee_per_session?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "classes_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      enrollment_requests: {
        Row: {
          class_id: string | null
          created_at: string | null
          id: string
          status: string
          student_id: string | null
          teacher_id: string | null
        }
        Insert: {
          class_id?: string | null
          created_at?: string | null
          id: string
          status: string
          student_id?: string | null
          teacher_id?: string | null
        }
        Update: {
          class_id?: string | null
          created_at?: string | null
          id?: string
          status?: string
          student_id?: string | null
          teacher_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "enrollment_requests_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "enrollment_requests_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "enrollment_requests_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      exams: {
        Row: {
          answers: Json | null
          created_at: string | null
          created_by: string | null
          grade: number | null
          has_pdf_subcollection: boolean | null
          id: string
          is_auto_generated: boolean | null
          pdf_base64: string | null
          pdf_drive_file_id: string | null
          pdf_drive_url: string | null
          pdf_url: string | null
          pdf_variants: Json | null
          points_config: Json | null
          questions: Json | null
          solution_drive_file_id: string | null
          solution_drive_url: string | null
          time_limit: number | null
          title: string
          type: string | null
        }
        Insert: {
          answers?: Json | null
          created_at?: string | null
          created_by?: string | null
          grade?: number | null
          has_pdf_subcollection?: boolean | null
          id: string
          is_auto_generated?: boolean | null
          pdf_base64?: string | null
          pdf_drive_file_id?: string | null
          pdf_drive_url?: string | null
          pdf_url?: string | null
          pdf_variants?: Json | null
          points_config?: Json | null
          questions?: Json | null
          solution_drive_file_id?: string | null
          solution_drive_url?: string | null
          time_limit?: number | null
          title: string
          type?: string | null
        }
        Update: {
          answers?: Json | null
          created_at?: string | null
          created_by?: string | null
          grade?: number | null
          has_pdf_subcollection?: boolean | null
          id?: string
          is_auto_generated?: boolean | null
          pdf_base64?: string | null
          pdf_drive_file_id?: string | null
          pdf_drive_url?: string | null
          pdf_url?: string | null
          pdf_variants?: Json | null
          points_config?: Json | null
          questions?: Json | null
          solution_drive_file_id?: string | null
          solution_drive_url?: string | null
          time_limit?: number | null
          title?: string
          type?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "exams_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      lessons: {
        Row: {
          assigned_classes: string[] | null
          created_at: string | null
          drive_file_id: string | null
          file_type: string | null
          grade: string | null
          id: string
          is_visible: boolean | null
          teacher_id: string | null
          title: string
        }
        Insert: {
          assigned_classes?: string[] | null
          created_at?: string | null
          drive_file_id?: string | null
          file_type?: string | null
          grade?: string | null
          id: string
          is_visible?: boolean | null
          teacher_id?: string | null
          title: string
        }
        Update: {
          assigned_classes?: string[] | null
          created_at?: string | null
          drive_file_id?: string | null
          file_type?: string | null
          grade?: string | null
          id?: string
          is_visible?: boolean | null
          teacher_id?: string | null
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "lessons_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          created_at: string | null
          id: string
          is_read: boolean | null
          link: string | null
          message: string | null
          title: string
          type: string
          user_id: string | null
        }
        Insert: {
          created_at?: string | null
          id: string
          is_read?: boolean | null
          link?: string | null
          message?: string | null
          title: string
          type: string
          user_id?: string | null
        }
        Update: {
          created_at?: string | null
          id?: string
          is_read?: boolean | null
          link?: string | null
          message?: string | null
          title?: string
          type?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "notifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      rooms: {
        Row: {
          allow_anonymous: boolean | null
          class_id: string | null
          class_ids: string[] | null
          class_name: string
          class_names: string | null
          closes_at: string | null
          code: string
          created_at: string | null
          exam_id: string | null
          exam_ids: string[] | null
          exam_title: string | null
          exam_titles: Json | null
          grade: number | null
          id: string
          max_attempts: number | null
          opens_at: string | null
          settings: Json | null
          show_result_after_submit: boolean | null
          status: string
          submitted_count: number | null
          teacher_id: string | null
          time_limit: number | null
          type: string | null
        }
        Insert: {
          allow_anonymous?: boolean | null
          class_id?: string | null
          class_ids?: string[] | null
          class_name: string
          class_names?: string | null
          closes_at?: string | null
          code: string
          created_at?: string | null
          exam_id?: string | null
          exam_ids?: string[] | null
          exam_title?: string | null
          exam_titles?: Json | null
          grade?: number | null
          id: string
          max_attempts?: number | null
          opens_at?: string | null
          settings?: Json | null
          show_result_after_submit?: boolean | null
          status: string
          submitted_count?: number | null
          teacher_id?: string | null
          time_limit?: number | null
          type?: string | null
        }
        Update: {
          allow_anonymous?: boolean | null
          class_id?: string | null
          class_ids?: string[] | null
          class_name?: string
          class_names?: string | null
          closes_at?: string | null
          code?: string
          created_at?: string | null
          exam_id?: string | null
          exam_ids?: string[] | null
          exam_title?: string | null
          exam_titles?: Json | null
          grade?: number | null
          id?: string
          max_attempts?: number | null
          opens_at?: string | null
          settings?: Json | null
          show_result_after_submit?: boolean | null
          status?: string
          submitted_count?: number | null
          teacher_id?: string | null
          time_limit?: number | null
          type?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "rooms_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rooms_exam_id_fkey"
            columns: ["exam_id"]
            isOneToOne: false
            referencedRelation: "exams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rooms_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      submissions: {
        Row: {
          ai_feedback: string | null
          answered_count: number | null
          answers: Json | null
          assigned_code: string | null
          created_at: string | null
          duration: number | null
          essay_feedback: string | null
          essay_images: string[] | null
          essay_score: number | null
          exam_id: string | null
          focus_status: string | null
          hidden_from_student: boolean
          id: string
          last_active: string | null
          room_code: string | null
          room_id: string | null
          score: number | null
          score_breakdown: Json | null
          status: string | null
          student_id: string | null
          student_hidden_at: string | null
          student_info: Json
          submitted_at: string | null
          tab_switch_count: number | null
          tab_switch_warnings: Json | null
          time_left: number | null
          total_questions: number | null
          total_score: number | null
        }
        Insert: {
          ai_feedback?: string | null
          answered_count?: number | null
          answers?: Json | null
          assigned_code?: string | null
          created_at?: string | null
          duration?: number | null
          essay_feedback?: string | null
          essay_images?: string[] | null
          essay_score?: number | null
          exam_id?: string | null
          focus_status?: string | null
          hidden_from_student?: boolean
          id: string
          last_active?: string | null
          room_code?: string | null
          room_id?: string | null
          score?: number | null
          score_breakdown?: Json | null
          status?: string | null
          student_id?: string | null
          student_hidden_at?: string | null
          student_info: Json
          submitted_at?: string | null
          tab_switch_count?: number | null
          tab_switch_warnings?: Json | null
          time_left?: number | null
          total_questions?: number | null
          total_score?: number | null
        }
        Update: {
          ai_feedback?: string | null
          answered_count?: number | null
          answers?: Json | null
          assigned_code?: string | null
          created_at?: string | null
          duration?: number | null
          essay_feedback?: string | null
          essay_images?: string[] | null
          essay_score?: number | null
          exam_id?: string | null
          focus_status?: string | null
          hidden_from_student?: boolean
          id?: string
          last_active?: string | null
          room_code?: string | null
          room_id?: string | null
          score?: number | null
          score_breakdown?: Json | null
          status?: string | null
          student_id?: string | null
          student_hidden_at?: string | null
          student_info?: Json
          submitted_at?: string | null
          tab_switch_count?: number | null
          tab_switch_warnings?: Json | null
          time_left?: number | null
          total_questions?: number | null
          total_score?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "submissions_exam_id_fkey"
            columns: ["exam_id"]
            isOneToOne: false
            referencedRelation: "exams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "submissions_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "rooms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "submissions_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      users: {
        Row: {
          avatar: string | null
          class_ids: string[] | null
          created_at: string | null
          created_by: string | null
          email: string
          id: string
          is_approved: boolean | null
          is_rejected: boolean | null
          name: string
          raw_password: string | null
          role: string
          updated_at: string | null
          username: string | null
        }
        Insert: {
          avatar?: string | null
          class_ids?: string[] | null
          created_at?: string | null
          created_by?: string | null
          email: string
          id: string
          is_approved?: boolean | null
          is_rejected?: boolean | null
          name: string
          raw_password?: string | null
          role: string
          updated_at?: string | null
          username?: string | null
        }
        Update: {
          avatar?: string | null
          class_ids?: string[] | null
          created_at?: string | null
          created_by?: string | null
          email?: string
          id?: string
          is_approved?: boolean | null
          is_rejected?: boolean | null
          name?: string
          raw_password?: string | null
          role?: string
          updated_at?: string | null
          username?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "users_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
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
    Enums: {},
  },
} as const
