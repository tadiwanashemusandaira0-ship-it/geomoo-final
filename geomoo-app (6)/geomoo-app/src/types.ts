export type HealthStatus = 'Healthy' | 'Attention' | 'Critical';

export type NavSection = 'overview' | 'herd' | 'pastures' | 'alerts';

export interface TelemetryPoint {
  lat: number;
  lng: number;
  body_temp_c: number;
  heart_rate_bpm: number;
  rumination_min: number;
  activity_steps_hr: number;
  inside_geofence: number;
  recorded_at: string;
}

export interface VetLog {
  clinician: string;
  action: string;
  notes: string;
  logged_at: string;
}

export interface CowRecord {
  id: string;
  tag_id: string;
  name: string;
  breed: string;
  age_years: number;
  weight_kg: number;
  pasture_id: string;
  pasture_name: string;
  collar_id: string;
  battery_pct: number;
  lat: number;
  lng: number;
  body_temp_c: number;
  heart_rate_bpm: number;
  rumination_min: number;
  activity_steps_hr: number;
  inside_geofence: boolean;
  breach_distance_m: number;
  water_distance_m: number;
  status: HealthStatus;
  status_summary: string;
  recommendation: string;
  last_ping_at: string;
  history: TelemetryPoint[];
  vet_logs: VetLog[];
}

export interface PastureRecord {
  id: string;
  name: string;
  acres: number;
  capacity: number;
  status: string;
  water_lat: number;
  water_lng: number;
  polygon: [number, number][];
  herd_count: number;
  inside_count: number;
}

export interface AlertRecord {
  id: number;
  cow_id: string;
  tag_id: string;
  cow_name: string;
  alert_type: string;
  severity: HealthStatus;
  message: string;
  acknowledged: boolean;
  vet_note: string;
  created_at: string;
  acknowledged_at: string;
}

export interface DashboardSummary {
  total_herd: number;
  healthy_count: number;
  attention_count: number;
  critical_count: number;
  inside_geofence_count: number;
  outside_geofence_count: number;
  avg_temp_c: number;
  avg_rumination_min: number;
  active_alerts: number;
}

export interface DashboardData {
  ranch: {
    name: string;
    total_acres: number;
    engine: string;
    updated_at: string;
  };
  summary: DashboardSummary;
  pastures: PastureRecord[];
  cattle: CowRecord[];
  alerts: AlertRecord[];
}
