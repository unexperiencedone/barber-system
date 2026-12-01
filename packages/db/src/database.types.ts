export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  graphql_public: {
    Tables: {
      [_ in never]: never;
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      graphql: {
        Args: { extensions?: Json; operationName?: string; query?: string; variables?: Json };
        Returns: Json;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
  public: {
    Tables: {
      barber_skills: {
        Row: {
          barber_id: string;
          service_id: string;
        };
        ComputedFields: never;
        Insert: {
          barber_id: string;
          service_id: string;
        };
        Update: {
          barber_id?: string;
          service_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'barber_skills_barber_id_fkey';
            columns: ['barber_id'];
            isOneToOne: false;
            referencedRelation: 'barbers';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'barber_skills_service_id_fkey';
            columns: ['service_id'];
            isOneToOne: false;
            referencedRelation: 'services';
            referencedColumns: ['id'];
          },
        ];
      };
      barbers: {
        Row: {
          chair_no: number | null;
          id: string;
          is_active: boolean;
          name: string;
          shop_id: string;
          speed_factor: number;
          speed_samples: number;
        };
        ComputedFields: never;
        Insert: {
          chair_no?: number | null;
          id?: string;
          is_active?: boolean;
          name: string;
          shop_id: string;
          speed_factor?: number;
          speed_samples?: number;
        };
        Update: {
          chair_no?: number | null;
          id?: string;
          is_active?: boolean;
          name?: string;
          shop_id?: string;
          speed_factor?: number;
          speed_samples?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'barbers_shop_id_fkey';
            columns: ['shop_id'];
            isOneToOne: false;
            referencedRelation: 'shops';
            referencedColumns: ['id'];
          },
        ];
      };
      booking_events: {
        Row: {
          actor_id: string | null;
          at: string;
          booking_id: string;
          command: string;
          from_status: Database['public']['Enums']['booking_status'] | null;
          id: string;
          source: Database['public']['Enums']['event_source'];
          to_status: Database['public']['Enums']['booking_status'];
        };
        ComputedFields: never;
        Insert: {
          actor_id?: string | null;
          at?: string;
          booking_id: string;
          command: string;
          from_status?: Database['public']['Enums']['booking_status'] | null;
          id?: string;
          source: Database['public']['Enums']['event_source'];
          to_status: Database['public']['Enums']['booking_status'];
        };
        Update: {
          actor_id?: string | null;
          at?: string;
          booking_id?: string;
          command?: string;
          from_status?: Database['public']['Enums']['booking_status'] | null;
          id?: string;
          source?: Database['public']['Enums']['event_source'];
          to_status?: Database['public']['Enums']['booking_status'];
        };
        Relationships: [
          {
            foreignKeyName: 'booking_events_booking_id_fkey';
            columns: ['booking_id'];
            isOneToOne: false;
            referencedRelation: 'bookings';
            referencedColumns: ['id'];
          },
        ];
      };
      booking_items: {
        Row: {
          added_mid_chair: boolean;
          booking_id: string;
          id: string;
          planned_min: number;
          price_paise: number;
          service_id: string;
        };
        ComputedFields: never;
        Insert: {
          added_mid_chair?: boolean;
          booking_id: string;
          id?: string;
          planned_min: number;
          price_paise: number;
          service_id: string;
        };
        Update: {
          added_mid_chair?: boolean;
          booking_id?: string;
          id?: string;
          planned_min?: number;
          price_paise?: number;
          service_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'booking_items_booking_id_fkey';
            columns: ['booking_id'];
            isOneToOne: false;
            referencedRelation: 'bookings';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'booking_items_service_id_fkey';
            columns: ['service_id'];
            isOneToOne: false;
            referencedRelation: 'services';
            referencedColumns: ['id'];
          },
        ];
      };
      bookings: {
        Row: {
          any_barber: boolean;
          arrived_at: string | null;
          barber_id: string | null;
          billing_pending: boolean;
          checkin_requested_at: string | null;
          code: string;
          created_at: string;
          customer_id: string | null;
          customer_name: string;
          delay_alerts_sent: number;
          ended_at: string | null;
          expected_end: string;
          extensions: number;
          id: string;
          last_notified_delay_min: number;
          late_moves: number;
          leave_reminder_sent_at: string | null;
          payment_missing: boolean;
          planned_end: string;
          shop_id: string;
          slot_start: string;
          source: Database['public']['Enums']['booking_source'];
          started_at: string | null;
          status: Database['public']['Enums']['booking_status'];
          total_paise: number;
          travel_min: number | null;
          watchdog_acked_at: string | null;
        };
        ComputedFields: never;
        Insert: {
          any_barber?: boolean;
          arrived_at?: string | null;
          barber_id?: string | null;
          billing_pending?: boolean;
          checkin_requested_at?: string | null;
          code?: string;
          created_at?: string;
          customer_id?: string | null;
          customer_name?: string;
          delay_alerts_sent?: number;
          ended_at?: string | null;
          expected_end: string;
          extensions?: number;
          id?: string;
          last_notified_delay_min?: number;
          late_moves?: number;
          leave_reminder_sent_at?: string | null;
          payment_missing?: boolean;
          planned_end: string;
          shop_id: string;
          slot_start: string;
          source?: Database['public']['Enums']['booking_source'];
          started_at?: string | null;
          status?: Database['public']['Enums']['booking_status'];
          total_paise?: number;
          travel_min?: number | null;
          watchdog_acked_at?: string | null;
        };
        Update: {
          any_barber?: boolean;
          arrived_at?: string | null;
          barber_id?: string | null;
          billing_pending?: boolean;
          checkin_requested_at?: string | null;
          code?: string;
          created_at?: string;
          customer_id?: string | null;
          customer_name?: string;
          delay_alerts_sent?: number;
          ended_at?: string | null;
          expected_end?: string;
          extensions?: number;
          id?: string;
          last_notified_delay_min?: number;
          late_moves?: number;
          leave_reminder_sent_at?: string | null;
          payment_missing?: boolean;
          planned_end?: string;
          shop_id?: string;
          slot_start?: string;
          source?: Database['public']['Enums']['booking_source'];
          started_at?: string | null;
          status?: Database['public']['Enums']['booking_status'];
          total_paise?: number;
          travel_min?: number | null;
          watchdog_acked_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'bookings_barber_id_fkey';
            columns: ['barber_id'];
            isOneToOne: false;
            referencedRelation: 'barbers';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'bookings_shop_id_fkey';
            columns: ['shop_id'];
            isOneToOne: false;
            referencedRelation: 'shops';
            referencedColumns: ['id'];
          },
        ];
      };
      day_ledgers: {
        Row: {
          chairs_usable: number | null;
          closed_at: string | null;
          date: string;
          id: string;
          keep_open: boolean;
          shop_id: string;
          totals: NonNullable<Json>;
        };
        ComputedFields: never;
        Insert: {
          chairs_usable?: number | null;
          closed_at?: string | null;
          date: string;
          id?: string;
          keep_open?: boolean;
          shop_id: string;
          totals?: NonNullable<Json>;
        };
        Update: {
          chairs_usable?: number | null;
          closed_at?: string | null;
          date?: string;
          id?: string;
          keep_open?: boolean;
          shop_id?: string;
          totals?: NonNullable<Json>;
        };
        Relationships: [
          {
            foreignKeyName: 'day_ledgers_shop_id_fkey';
            columns: ['shop_id'];
            isOneToOne: false;
            referencedRelation: 'shops';
            referencedColumns: ['id'];
          },
        ];
      };
      duty_periods: {
        Row: {
          barber_id: string;
          ends_at: string | null;
          id: string;
          shop_id: string;
          starts_at: string;
          status: Database['public']['Enums']['duty_status'];
        };
        ComputedFields: never;
        Insert: {
          barber_id: string;
          ends_at?: string | null;
          id?: string;
          shop_id: string;
          starts_at: string;
          status: Database['public']['Enums']['duty_status'];
        };
        Update: {
          barber_id?: string;
          ends_at?: string | null;
          id?: string;
          shop_id?: string;
          starts_at?: string;
          status?: Database['public']['Enums']['duty_status'];
        };
        Relationships: [
          {
            foreignKeyName: 'duty_periods_barber_id_fkey';
            columns: ['barber_id'];
            isOneToOne: false;
            referencedRelation: 'barbers';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'duty_periods_shop_id_fkey';
            columns: ['shop_id'];
            isOneToOne: false;
            referencedRelation: 'shops';
            referencedColumns: ['id'];
          },
        ];
      };
      memberships: {
        Row: {
          barber_id: string | null;
          id: string;
          role: Database['public']['Enums']['app_role'];
          shop_id: string | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          barber_id?: string | null;
          id?: string;
          role: Database['public']['Enums']['app_role'];
          shop_id?: string | null;
          user_id: string;
        };
        Update: {
          barber_id?: string | null;
          id?: string;
          role?: Database['public']['Enums']['app_role'];
          shop_id?: string | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'memberships_barber_id_fkey';
            columns: ['barber_id'];
            isOneToOne: false;
            referencedRelation: 'barbers';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'memberships_shop_id_fkey';
            columns: ['shop_id'];
            isOneToOne: false;
            referencedRelation: 'shops';
            referencedColumns: ['id'];
          },
        ];
      };
      payments: {
        Row: {
          amount_paise: number;
          booking_id: string;
          id: string;
          logged_at: string;
          logged_by: string | null;
          method: Database['public']['Enums']['payment_method'];
        };
        ComputedFields: never;
        Insert: {
          amount_paise: number;
          booking_id: string;
          id?: string;
          logged_at?: string;
          logged_by?: string | null;
          method: Database['public']['Enums']['payment_method'];
        };
        Update: {
          amount_paise?: number;
          booking_id?: string;
          id?: string;
          logged_at?: string;
          logged_by?: string | null;
          method?: Database['public']['Enums']['payment_method'];
        };
        Relationships: [
          {
            foreignKeyName: 'payments_booking_id_fkey';
            columns: ['booking_id'];
            isOneToOne: false;
            referencedRelation: 'bookings';
            referencedColumns: ['id'];
          },
        ];
      };
      profiles: {
        Row: {
          created_at: string;
          id: string;
          name: string;
          phone: string | null;
          push_subscriptions: NonNullable<Json>;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id: string;
          name?: string;
          phone?: string | null;
          push_subscriptions?: NonNullable<Json>;
        };
        Update: {
          created_at?: string;
          id?: string;
          name?: string;
          phone?: string | null;
          push_subscriptions?: NonNullable<Json>;
        };
        Relationships: [];
      };
      services: {
        Row: {
          base_min: number;
          buffer_min: number;
          id: string;
          is_active: boolean;
          is_addon_allowed: boolean;
          name: string;
          price_paise: number;
          shop_id: string;
          sort: number;
          station_type: Database['public']['Enums']['station_type'] | null;
        };
        ComputedFields: never;
        Insert: {
          base_min: number;
          buffer_min?: number;
          id?: string;
          is_active?: boolean;
          is_addon_allowed?: boolean;
          name: string;
          price_paise: number;
          shop_id: string;
          sort?: number;
          station_type?: Database['public']['Enums']['station_type'] | null;
        };
        Update: {
          base_min?: number;
          buffer_min?: number;
          id?: string;
          is_active?: boolean;
          is_addon_allowed?: boolean;
          name?: string;
          price_paise?: number;
          shop_id?: string;
          sort?: number;
          station_type?: Database['public']['Enums']['station_type'] | null;
        };
        Relationships: [
          {
            foreignKeyName: 'services_shop_id_fkey';
            columns: ['shop_id'];
            isOneToOne: false;
            referencedRelation: 'shops';
            referencedColumns: ['id'];
          },
        ];
      };
      shops: {
        Row: {
          address: string;
          chairs: number;
          created_at: string;
          geo: unknown;
          google_place_id: string | null;
          id: string;
          is_active: boolean;
          name: string;
          open_hours: NonNullable<Json>;
          photos: string[];
          rating: number | null;
          settings: NonNullable<Json>;
          slug: string;
          timezone: string;
          upi_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          address?: string;
          chairs: number;
          created_at?: string;
          geo: unknown;
          google_place_id?: string | null;
          id?: string;
          is_active?: boolean;
          name: string;
          open_hours?: NonNullable<Json>;
          photos?: string[];
          rating?: number | null;
          settings?: NonNullable<Json>;
          slug: string;
          timezone?: string;
          upi_id?: string | null;
        };
        Update: {
          address?: string;
          chairs?: number;
          created_at?: string;
          geo?: unknown;
          google_place_id?: string | null;
          id?: string;
          is_active?: boolean;
          name?: string;
          open_hours?: NonNullable<Json>;
          photos?: string[];
          rating?: number | null;
          settings?: NonNullable<Json>;
          slug?: string;
          timezone?: string;
          upi_id?: string | null;
        };
        Relationships: [];
      };
      stations: {
        Row: {
          count: number;
          id: string;
          shop_id: string;
          type: Database['public']['Enums']['station_type'];
        };
        ComputedFields: never;
        Insert: {
          count: number;
          id?: string;
          shop_id: string;
          type: Database['public']['Enums']['station_type'];
        };
        Update: {
          count?: number;
          id?: string;
          shop_id?: string;
          type?: Database['public']['Enums']['station_type'];
        };
        Relationships: [
          {
            foreignKeyName: 'stations_shop_id_fkey';
            columns: ['shop_id'];
            isOneToOne: false;
            referencedRelation: 'shops';
            referencedColumns: ['id'];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      apply_changes: { Args: { p_changes: Json; p_events: Json; p_shop: string }; Returns: undefined };
      booking_barber: { Args: { p_booking_id: string }; Returns: string };
      booking_shop: { Args: { p_booking_id: string }; Returns: string };
      close_day: { Args: { p_date: string; p_shop: string }; Returns: undefined };
      gen_booking_code: { Args: Record<PropertyKey, never>; Returns: string };
      has_role: {
        Args: { p_roles: Database['public']['Enums']['app_role'][]; p_shop_id: string };
        Returns: boolean;
      };
      is_my_booking: { Args: { p_booking_id: string }; Returns: boolean };
      is_my_lane: { Args: { p_booking_id: string }; Returns: boolean };
      is_super_admin: { Args: Record<PropertyKey, never>; Returns: boolean };
      my_barber_id: { Args: { p_shop_id: string }; Returns: string };
      shop_day_state: { Args: { p_from: string; p_shop_id: string; p_to: string }; Returns: Json };
      shops_near: {
        Args: { p_lat: number; p_lng: number; p_radius_km: number };
        Returns: {
          distance_km: number;
          id: string;
          lat: number;
          lng: number;
          name: string;
          rating: number;
          slug: string;
        }[];
      };
    };
    Enums: {
      app_role: 'super_admin' | 'owner' | 'manager' | 'barber' | 'customer';
      booking_source: 'app' | 'walk_in' | 'counter';
      booking_status: 'confirmed' | 'arrived' | 'in_service' | 'completed' | 'cancelled' | 'no_show';
      duty_status: 'on_duty' | 'break' | 'off';
      event_source: 'button' | 'voice' | 'watchdog' | 'system';
      payment_method: 'upi' | 'cash';
      station_type: 'wash' | 'facial_room';
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, 'public'>];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    keyof (DefaultSchema['Tables'] & DefaultSchema['Views']) | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    ? (DefaultSchema['Tables'] & DefaultSchema['Views'])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema['Enums'] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums']
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums'][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema['Enums']
    ? DefaultSchema['Enums'][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema['CompositeTypes'] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes']
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes'][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema['CompositeTypes']
    ? DefaultSchema['CompositeTypes'][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      app_role: ['super_admin', 'owner', 'manager', 'barber', 'customer'],
      booking_source: ['app', 'walk_in', 'counter'],
      booking_status: ['confirmed', 'arrived', 'in_service', 'completed', 'cancelled', 'no_show'],
      duty_status: ['on_duty', 'break', 'off'],
      event_source: ['button', 'voice', 'watchdog', 'system'],
      payment_method: ['upi', 'cash'],
      station_type: ['wash', 'facial_room'],
    },
  },
} as const;
