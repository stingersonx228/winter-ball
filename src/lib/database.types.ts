// Типы схемы из supabase/migrations (init … pairs).
// После создания проекта можно перегенерировать: supabase gen types typescript --linked > src/lib/database.types.ts

export type StaffRole = "admin" | "teacher";
export type RegistrationStatus = "pending" | "verified" | "rejected";
export type Attendance = "pair" | "spectator";

export type Database = {
  public: {
    Tables: {
      classes: {
        Row: { id: string; grade: number; letter: string; created_at: string };
        Insert: { id?: string; grade: number; letter?: string; created_at?: string };
        Update: { id?: string; grade?: number; letter?: string; created_at?: string };
        Relationships: [];
      };
      settings: {
        Row: {
          id: boolean;
          registration_open: boolean;
          runway_open: boolean;
          voting_open: boolean;
          updated_at: string;
          updated_by: string | null;
        };
        Insert: {
          id?: boolean;
          registration_open?: boolean;
          runway_open?: boolean;
          voting_open?: boolean;
          updated_at?: string;
          updated_by?: string | null;
        };
        Update: {
          id?: boolean;
          registration_open?: boolean;
          runway_open?: boolean;
          voting_open?: boolean;
          updated_at?: string;
          updated_by?: string | null;
        };
        Relationships: [];
      };
      runway_entries: {
        Row: {
          id: string;
          full_name: string;
          full_name_key: string;
          class_id: string;
          phone: string;
          look: string | null;
          registration_id: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          full_name: string;
          full_name_key: string;
          class_id: string;
          phone: string;
          look?: string | null;
          registration_id?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          full_name?: string;
          full_name_key?: string;
          class_id?: string;
          phone?: string;
          look?: string | null;
          registration_id?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "runway_entries_class_id_fkey";
            columns: ["class_id"];
            isOneToOne: false;
            referencedRelation: "classes";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "runway_entries_registration_id_fkey";
            columns: ["registration_id"];
            isOneToOne: false;
            referencedRelation: "registrations";
            referencedColumns: ["id"];
          },
        ];
      };
      staff: {
        Row: {
          user_id: string;
          email: string;
          role: StaffRole;
          class_id: string | null;
          created_at: string;
        };
        Insert: {
          user_id: string;
          email: string;
          role: StaffRole;
          class_id?: string | null;
          created_at?: string;
        };
        Update: {
          user_id?: string;
          email?: string;
          role?: StaffRole;
          class_id?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "staff_class_id_fkey";
            columns: ["class_id"];
            isOneToOne: false;
            referencedRelation: "classes";
            referencedColumns: ["id"];
          },
        ];
      };
      registrations: {
        Row: {
          id: string;
          full_name: string;
          full_name_key: string;
          class_id: string;
          phone: string | null;
          source: "site" | "list";
          status: RegistrationStatus;
          rejection_reason: string | null;
          status_changed_at: string | null;
          status_changed_by: string | null;
          paid: boolean;
          paid_at: string | null;
          paid_by: string | null;
          checked_in_at: string | null;
          checked_in_by: string | null;
          partner_name: string | null;
          receipt_path: string | null;
          payer_name: string | null;
          attendance: Attendance;
          partner_class_id: string | null;
          partner_id: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          full_name: string;
          full_name_key: string;
          class_id: string;
          phone?: string | null;
          source?: "site" | "list";
          status?: RegistrationStatus;
          rejection_reason?: string | null;
          status_changed_at?: string | null;
          status_changed_by?: string | null;
          paid?: boolean;
          paid_at?: string | null;
          paid_by?: string | null;
          checked_in_at?: string | null;
          checked_in_by?: string | null;
          partner_name?: string | null;
          receipt_path?: string | null;
          payer_name?: string | null;
          attendance?: Attendance;
          partner_class_id?: string | null;
          partner_id?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          full_name?: string;
          full_name_key?: string;
          class_id?: string;
          phone?: string | null;
          source?: "site" | "list";
          status?: RegistrationStatus;
          rejection_reason?: string | null;
          status_changed_at?: string | null;
          status_changed_by?: string | null;
          paid?: boolean;
          paid_at?: string | null;
          paid_by?: string | null;
          checked_in_at?: string | null;
          checked_in_by?: string | null;
          partner_name?: string | null;
          receipt_path?: string | null;
          payer_name?: string | null;
          attendance?: Attendance;
          partner_class_id?: string | null;
          partner_id?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "registrations_class_id_fkey";
            columns: ["class_id"];
            isOneToOne: false;
            referencedRelation: "classes";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "registrations_partner_class_id_fkey";
            columns: ["partner_class_id"];
            isOneToOne: false;
            referencedRelation: "classes";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "registrations_partner_id_fkey";
            columns: ["partner_id"];
            isOneToOne: true;
            referencedRelation: "registrations";
            referencedColumns: ["id"];
          },
        ];
      };
      photos: {
        Row: {
          id: string;
          number: number;
          thumb_path: string;
          full_path: string;
          width: number;
          height: number;
          source_name: string | null;
          is_visible: boolean;
          featured: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          number?: number;
          thumb_path: string;
          full_path: string;
          width: number;
          height: number;
          source_name?: string | null;
          is_visible?: boolean;
          featured?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          number?: number;
          thumb_path?: string;
          full_path?: string;
          width?: number;
          height?: number;
          source_name?: string | null;
          is_visible?: boolean;
          featured?: boolean;
          created_at?: string;
        };
        Relationships: [];
      };
      votes: {
        Row: { voter_id: string; photo_id: string; created_at: string };
        Insert: { voter_id: string; photo_id: string; created_at?: string };
        Update: { voter_id?: string; photo_id?: string; created_at?: string };
        Relationships: [
          {
            foreignKeyName: "votes_photo_id_fkey";
            columns: ["photo_id"];
            isOneToOne: false;
            referencedRelation: "photos";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: Record<never, never>;
    Functions: {
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean };
      can_manage_class: { Args: { p_class_id: string }; Returns: boolean };
      register_student: {
        Args: {
          p_full_name: string;
          p_class_id: string;
          p_phone: string;
          p_attendance: Attendance;
          p_partner_name: string | null;
          p_partner_class_id: string | null;
          p_receipt_path: string | null;
          p_payer_name?: string | null;
        };
        Returns: { id: string; partner_full_name: string | null }[];
      };
      register_runway: {
        Args: { p_full_name: string; p_class_id: string; p_phone: string; p_look?: string | null };
        Returns: string;
      };
      admit_at_door: { Args: { p_id: string }; Returns: string };
      link_partners: { Args: { p_a: string; p_b: string }; Returns: undefined };
      unlink_partner: { Args: { p_id: string }; Returns: undefined };
      make_spectator: { Args: { p_id: string }; Returns: undefined };
      set_registration_status: {
        Args: { p_id: string; p_status: RegistrationStatus; p_reason?: string | null };
        Returns: undefined;
      };
      set_registration_paid: { Args: { p_id: string; p_paid: boolean }; Returns: undefined };
      set_checked_in: { Args: { p_id: string; p_checked_in: boolean }; Returns: string | null };
      cast_vote: { Args: { p_voter_id: string; p_photo_id: string }; Returns: number };
    };
    Enums: {
      staff_role: StaffRole;
      registration_status: RegistrationStatus;
    };
    CompositeTypes: Record<never, never>;
  };
};
