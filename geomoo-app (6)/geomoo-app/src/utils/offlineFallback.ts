import type { AlertRecord, CowRecord, DashboardData, HealthStatus, PastureRecord } from '../types';

const CACHE_KEY = 'geomoo_cached_dashboard_v1';

export function saveDashboardCache(data: DashboardData): void {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(data));
  } catch {
    // Ignore quota errors
  }
}

export function loadDashboardCache(): DashboardData | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    return raw ? (JSON.parse(raw) as DashboardData) : null;
  } catch {
    return null;
  }
}

export function getInitialOfflineDashboard(): DashboardData {
  const now = new Date().toISOString();
  const pastures: PastureRecord[] = [
    {
      id: 'P-01',
      name: 'North Meadow',
      acres: 145,
      capacity: 25,
      status: 'Active Grazing',
      water_lat: -20.1442,
      water_lng: 28.5724,
      polygon: [
        [-20.1416, 28.5688],
        [-20.1416, 28.576],
        [-20.1466, 28.5758],
        [-20.1466, 28.5688],
      ],
      herd_count: 4,
      inside_count: 3,
    },
    {
      id: 'P-02',
      name: 'Acacia Ridge',
      acres: 160,
      capacity: 28,
      status: 'Active Grazing',
      water_lat: -20.1441,
      water_lng: 28.5798,
      polygon: [
        [-20.1416, 28.5768],
        [-20.1418, 28.5832],
        [-20.1466, 28.5832],
        [-20.1466, 28.5766],
      ],
      herd_count: 4,
      inside_count: 4,
    },
    {
      id: 'P-03',
      name: 'Riverbend Paddock',
      acres: 130,
      capacity: 22,
      status: 'Active Grazing',
      water_lat: -20.1497,
      water_lng: 28.5724,
      polygon: [
        [-20.1474, 28.5688],
        [-20.1474, 28.5758],
        [-20.1524, 28.5756],
        [-20.1524, 28.569],
      ],
      herd_count: 4,
      inside_count: 4,
    },
    {
      id: 'P-04',
      name: 'South Borehole',
      acres: 120,
      capacity: 20,
      status: 'Rest & Recovery',
      water_lat: -20.1496,
      water_lng: 28.5798,
      polygon: [
        [-20.1474, 28.5766],
        [-20.1474, 28.5832],
        [-20.1524, 28.583],
        [-20.1524, 28.5764],
      ],
      herd_count: 0,
      inside_count: 0,
    },
  ];

  const makeHistory = (lat: number, lng: number, temp: number, hr: number, rum: number, steps: number, inside: boolean) => {
    return Array.from({ length: 6 }, (_, i) => ({
      lat: Number((lat + (5 - i) * 0.00008).toFixed(6)),
      lng: Number((lng - (5 - i) * 0.00009).toFixed(6)),
      body_temp_c: Number((i === 5 ? temp : Math.max(38.4, temp - (5 - i) * 0.15)).toFixed(1)),
      heart_rate_bpm: i === 5 ? hr : Math.max(62, hr - (5 - i) * 3),
      rumination_min: i === 5 ? rum : Math.min(520, rum + (5 - i) * 20),
      activity_steps_hr: steps,
      inside_geofence: inside ? 1 : 0,
      recorded_at: new Date(Date.now() - (5 - i) * 7200000).toISOString(),
    }));
  };

  const cattle: CowRecord[] = [
    {
      id: 'cow-101', tag_id: 'GM-101', name: 'Marigold', breed: 'Angus', age_years: 4.2, weight_kg: 540,
      pasture_id: 'P-01', pasture_name: 'North Meadow', collar_id: 'CLR-881', battery_pct: 92,
      lat: -20.1434, lng: 28.5712, body_temp_c: 38.5, heart_rate_bpm: 64, rumination_min: 510, activity_steps_hr: 320,
      inside_geofence: true, breach_distance_m: 0, water_distance_m: 154,
      status: 'Healthy', status_summary: 'All vitals within normal bovine baseline',
      recommendation: 'Routine grazing telemetry normal.', last_ping_at: now,
      history: makeHistory(-20.1434, 28.5712, 38.5, 64, 510, 320, true), vet_logs: [],
    },
    {
      id: 'cow-102', tag_id: 'GM-102', name: 'Atlas', breed: 'Brahman', age_years: 5.0, weight_kg: 680,
      pasture_id: 'P-01', pasture_name: 'North Meadow', collar_id: 'CLR-882', battery_pct: 87,
      lat: -20.1451, lng: 28.5738, body_temp_c: 38.6, heart_rate_bpm: 61, rumination_min: 495, activity_steps_hr: 295,
      inside_geofence: true, breach_distance_m: 0, water_distance_m: 177,
      status: 'Healthy', status_summary: 'All vitals within normal bovine baseline',
      recommendation: 'Routine grazing telemetry normal.', last_ping_at: now,
      history: makeHistory(-20.1451, 28.5738, 38.6, 61, 495, 295, true), vet_logs: [],
    },
    {
      id: 'cow-103', tag_id: 'GM-103', name: 'Daisy', breed: 'Holstein', age_years: 3.5, weight_kg: 585,
      pasture_id: 'P-01', pasture_name: 'North Meadow', collar_id: 'CLR-883', battery_pct: 95,
      lat: -20.1427, lng: 28.5743, body_temp_c: 38.4, heart_rate_bpm: 67, rumination_min: 535, activity_steps_hr: 340,
      inside_geofence: true, breach_distance_m: 0, water_distance_m: 259,
      status: 'Healthy', status_summary: 'All vitals within normal bovine baseline',
      recommendation: 'Routine grazing telemetry normal.', last_ping_at: now,
      history: makeHistory(-20.1427, 28.5743, 38.4, 67, 535, 340, true), vet_logs: [],
    },
    {
      id: 'cow-104', tag_id: 'GM-104', name: 'Bessie', breed: 'Brahman', age_years: 4.8, weight_kg: 520,
      pasture_id: 'P-02', pasture_name: 'Acacia Ridge', collar_id: 'CLR-884', battery_pct: 78,
      lat: -20.1438, lng: 28.5784, body_temp_c: 39.7, heart_rate_bpm: 81, rumination_min: 330, activity_steps_hr: 140,
      inside_geofence: true, breach_distance_m: 0, water_distance_m: 149,
      status: 'Attention', status_summary: 'Elevated temperature (39.7 °C); Reduced rumination (330 min/d)',
      recommendation: 'Monitor rumination and temperature trend over the next 4 hours.', last_ping_at: now,
      history: makeHistory(-20.1438, 28.5784, 39.7, 81, 330, 140, true), vet_logs: [],
    },
    {
      id: 'cow-105', tag_id: 'GM-105', name: 'Juniper', breed: 'Angus', age_years: 2.9, weight_kg: 470,
      pasture_id: 'P-02', pasture_name: 'Acacia Ridge', collar_id: 'CLR-885', battery_pct: 89,
      lat: -20.1452, lng: 28.5812, body_temp_c: 38.7, heart_rate_bpm: 66, rumination_min: 480, activity_steps_hr: 310,
      inside_geofence: true, breach_distance_m: 0, water_distance_m: 190,
      status: 'Healthy', status_summary: 'All vitals within normal bovine baseline',
      recommendation: 'Routine grazing telemetry normal.', last_ping_at: now,
      history: makeHistory(-20.1452, 28.5812, 38.7, 66, 480, 310, true), vet_logs: [],
    },
    {
      id: 'cow-106', tag_id: 'GM-106', name: 'Willow', breed: 'Holstein', age_years: 4.1, weight_kg: 600,
      pasture_id: 'P-02', pasture_name: 'Acacia Ridge', collar_id: 'CLR-886', battery_pct: 91,
      lat: -20.1426, lng: 28.5809, body_temp_c: 38.5, heart_rate_bpm: 63, rumination_min: 520, activity_steps_hr: 355,
      inside_geofence: true, breach_distance_m: 0, water_distance_m: 202,
      status: 'Healthy', status_summary: 'All vitals within normal bovine baseline',
      recommendation: 'Routine grazing telemetry normal.', last_ping_at: now,
      history: makeHistory(-20.1426, 28.5809, 38.5, 63, 520, 355, true), vet_logs: [],
    },
    {
      id: 'cow-107', tag_id: 'GM-107', name: 'Sienna', breed: 'Brahman', age_years: 3.8, weight_kg: 510,
      pasture_id: 'P-03', pasture_name: 'Riverbend Paddock', collar_id: 'CLR-887', battery_pct: 84,
      lat: -20.1489, lng: 28.5711, body_temp_c: 38.6, heart_rate_bpm: 65, rumination_min: 505, activity_steps_hr: 305,
      inside_geofence: true, breach_distance_m: 0, water_distance_m: 162,
      status: 'Healthy', status_summary: 'All vitals within normal bovine baseline',
      recommendation: 'Routine grazing telemetry normal.', last_ping_at: now,
      history: makeHistory(-20.1489, 28.5711, 38.6, 65, 505, 305, true), vet_logs: [],
    },
    {
      id: 'cow-108', tag_id: 'GM-108', name: 'Brutus', breed: 'Angus', age_years: 6.1, weight_kg: 710,
      pasture_id: 'P-03', pasture_name: 'Riverbend Paddock', collar_id: 'CLR-888', battery_pct: 74,
      lat: -20.1508, lng: 28.5739, body_temp_c: 38.8, heart_rate_bpm: 60, rumination_min: 470, activity_steps_hr: 275,
      inside_geofence: true, breach_distance_m: 0, water_distance_m: 199,
      status: 'Healthy', status_summary: 'All vitals within normal bovine baseline',
      recommendation: 'Routine grazing telemetry normal.', last_ping_at: now,
      history: makeHistory(-20.1508, 28.5739, 38.8, 60, 470, 275, true), vet_logs: [],
    },
    {
      id: 'cow-109', tag_id: 'GM-109', name: 'Titan', breed: 'Angus', age_years: 4.5, weight_kg: 665,
      pasture_id: 'P-01', pasture_name: 'North Meadow', collar_id: 'CLR-889', battery_pct: 81,
      lat: -20.1407, lng: 28.5726, body_temp_c: 38.9, heart_rate_bpm: 76, rumination_min: 445, activity_steps_hr: 420,
      inside_geofence: false, breach_distance_m: 100.1, water_distance_m: 389,
      status: 'Critical', status_summary: 'Outside assigned pasture geofence',
      recommendation: 'Dispatch rider to herd animal back inside paddock boundary and inspect fence line.', last_ping_at: now,
      history: makeHistory(-20.1407, 28.5726, 38.9, 76, 445, 420, false), vet_logs: [],
    },
    {
      id: 'cow-110', tag_id: 'GM-110', name: 'Clover', breed: 'Holstein', age_years: 3.2, weight_kg: 560,
      pasture_id: 'P-03', pasture_name: 'Riverbend Paddock', collar_id: 'CLR-890', battery_pct: 90,
      lat: -20.1502, lng: 28.5703, body_temp_c: 38.4, heart_rate_bpm: 68, rumination_min: 515, activity_steps_hr: 330,
      inside_geofence: true, breach_distance_m: 0, water_distance_m: 226,
      status: 'Healthy', status_summary: 'All vitals within normal bovine baseline',
      recommendation: 'Routine grazing telemetry normal.', last_ping_at: now,
      history: makeHistory(-20.1502, 28.5703, 38.4, 68, 515, 330, true), vet_logs: [],
    },
    {
      id: 'cow-111', tag_id: 'GM-111', name: 'Saffron', breed: 'Brahman', age_years: 5.4, weight_kg: 545,
      pasture_id: 'P-02', pasture_name: 'Acacia Ridge', collar_id: 'CLR-891', battery_pct: 63,
      lat: -20.1449, lng: 28.5778, body_temp_c: 38.5, heart_rate_bpm: 62, rumination_min: 490, activity_steps_hr: 288,
      inside_geofence: true, breach_distance_m: 0, water_distance_m: 227,
      status: 'Healthy', status_summary: 'All vitals within normal bovine baseline',
      recommendation: 'Routine grazing telemetry normal.', last_ping_at: now,
      history: makeHistory(-20.1449, 28.5778, 38.5, 62, 490, 288, true), vet_logs: [],
    },
    {
      id: 'cow-112', tag_id: 'GM-112', name: 'Maple', breed: 'Holstein', age_years: 4.6, weight_kg: 590,
      pasture_id: 'P-03', pasture_name: 'Riverbend Paddock', collar_id: 'CLR-892', battery_pct: 86,
      lat: -20.1486, lng: 28.5742, body_temp_c: 40.3, heart_rate_bpm: 95, rumination_min: 275, activity_steps_hr: 82,
      inside_geofence: true, breach_distance_m: 0, water_distance_m: 224,
      status: 'Critical', status_summary: 'High fever (40.3 °C); Tachycardia (95 bpm); Severely low rumination (275 min/d); Lethargy detected (82 steps/hr)',
      recommendation: 'Isolate animal in shade, check hydration, and schedule immediate veterinary fever workup.', last_ping_at: now,
      history: makeHistory(-20.1486, 28.5742, 40.3, 95, 275, 82, true), vet_logs: [],
    },
  ];

  const alerts: AlertRecord[] = [
    {
      id: 3, cow_id: 'cow-112', tag_id: 'GM-112', cow_name: 'Maple',
      alert_type: 'Health Anomaly', severity: 'Critical',
      message: 'High fever (40.3 °C); Tachycardia (95 bpm); Severely low rumination (275 min/d)',
      acknowledged: false, vet_note: '', created_at: now, acknowledged_at: '',
    },
    {
      id: 2, cow_id: 'cow-109', tag_id: 'GM-109', cow_name: 'Titan',
      alert_type: 'Geofence Breach', severity: 'Critical',
      message: 'Outside assigned pasture geofence',
      acknowledged: false, vet_note: '', created_at: now, acknowledged_at: '',
    },
    {
      id: 1, cow_id: 'cow-104', tag_id: 'GM-104', cow_name: 'Bessie',
      alert_type: 'Health Anomaly', severity: 'Attention',
      message: 'Elevated temperature (39.7 °C); Reduced rumination (330 min/d)',
      acknowledged: false, vet_note: '', created_at: now, acknowledged_at: '',
    },
  ];

  const initial: DashboardData = {
    ranch: {
      name: 'Kalahari Ridge Ranch',
      total_acres: 555,
      engine: 'Standalone Local Telemetry Engine',
      updated_at: now,
    },
    summary: {
      total_herd: 12,
      healthy_count: 9,
      attention_count: 1,
      critical_count: 2,
      inside_geofence_count: 11,
      outside_geofence_count: 1,
      avg_temp_c: 38.8,
      avg_rumination_min: 464,
      active_alerts: 3,
    },
    pastures,
    cattle,
    alerts,
  };
  saveDashboardCache(initial);
  return initial;
}

function pointInPolygon(lat: number, lng: number, polygon: [number, number][]): boolean {
  let inside = false;
  const n = polygon.length;
  if (n < 3) return true;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const [yi, xi] = polygon[i];
    const [yj, xj] = polygon[j];
    const intersect =
      yi > lat !== yj > lat &&
      lng < ((xj - xi) * (lat - yi)) / (yj - yi || 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function polygonCenter(polygon: [number, number][]): [number, number] {
  if (!polygon.length) return [-20.147, 28.576];
  const lat = polygon.reduce((acc, p) => acc + p[0], 0) / polygon.length;
  const lng = polygon.reduce((acc, p) => acc + p[1], 0) / polygon.length;
  return [Number(lat.toFixed(6)), Number(lng.toFixed(6))];
}

function recomputeSummary(data: DashboardData): DashboardData {
  const cattle = data.cattle;
  const pastures: PastureRecord[] = data.pastures.map((p) => {
    const assigned = cattle.filter((c) => c.pasture_id === p.id);
    return {
      ...p,
      herd_count: assigned.length,
      inside_count: assigned.filter((c) => c.inside_geofence).length,
    };
  });

  const total = cattle.length;
  const healthy = cattle.filter((c) => c.status === 'Healthy').length;
  const attention = cattle.filter((c) => c.status === 'Attention').length;
  const critical = cattle.filter((c) => c.status === 'Critical').length;
  const inside = cattle.filter((c) => c.inside_geofence).length;
  const avgTemp = total
    ? Number((cattle.reduce((s, c) => s + c.body_temp_c, 0) / total).toFixed(1))
    : 0;
  const avgRum = total
    ? Math.round(cattle.reduce((s, c) => s + c.rumination_min, 0) / total)
    : 0;
  const activeAlerts = data.alerts.filter((a) => !a.acknowledged).length;

  const next: DashboardData = {
    ...data,
    ranch: {
      ...data.ranch,
      updated_at: new Date().toISOString(),
    },
    pastures,
    summary: {
      total_herd: total,
      healthy_count: healthy,
      attention_count: attention,
      critical_count: critical,
      inside_geofence_count: inside,
      outside_geofence_count: total - inside,
      avg_temp_c: avgTemp,
      avg_rumination_min: avgRum,
      active_alerts: activeAlerts,
    },
  };
  saveDashboardCache(next);
  return next;
}

export function applyOfflineMutation(
  current: DashboardData,
  url: string,
  body: Record<string, unknown>
): DashboardData {
  const now = new Date().toISOString();

  if (url === '/api/simulate') {
    const scenario = String(body.scenario || 'normal');
    const healthyPool = current.cattle.filter((c) => c.status === 'Healthy');
    const targetId =
      scenario !== 'normal'
        ? (healthyPool[0] || current.cattle[0])?.id
        : null;
    const nextAlerts = [...current.alerts];

    const nextCattle: CowRecord[] = current.cattle.map((cow) => {
      const pasture = current.pastures.find((p) => p.id === cow.pasture_id);
      const poly = pasture?.polygon ?? [];
      let lat = cow.lat;
      let lng = cow.lng;
      let temp = cow.body_temp_c;
      let hr = cow.heart_rate_bpm;
      let rum = cow.rumination_min;
      let steps = cow.activity_steps_hr;

      if (scenario === 'geofence_breach' && cow.id === targetId && poly.length) {
        const northLat = Math.max(...poly.map((p) => p[0]));
        lat = Number((northLat + 0.0009).toFixed(6));
      } else if (scenario === 'fever_spike' && cow.id === targetId) {
        temp = 40.1;
        hr = 94;
        rum = 285;
        steps = 92;
      } else {
        const candLat = Number((cow.lat + (Math.random() - 0.5) * 0.0005).toFixed(6));
        const candLng = Number((cow.lng + (Math.random() - 0.5) * 0.0005).toFixed(6));
        if (!cow.inside_geofence || pointInPolygon(candLat, candLng, poly)) {
          lat = candLat;
          lng = candLng;
        }
        if (cow.status === 'Healthy') {
          temp = Number(Math.max(38.1, Math.min(39.1, cow.body_temp_c + (Math.random() - 0.5) * 0.2)).toFixed(1));
        }
      }

      const inside = pointInPolygon(lat, lng, poly);
      let status: HealthStatus = 'Healthy';
      let summary = 'All vitals within normal bovine baseline';
      if (!inside || temp >= 40.0 || hr >= 92 || rum < 300) {
        status = 'Critical';
        summary = !inside ? 'Outside assigned pasture geofence' : `High fever (${temp.toFixed(1)} °C)`;
      } else if (temp >= 39.4 || rum < 380) {
        status = 'Attention';
        summary = `Elevated temperature (${temp.toFixed(1)} °C)`;
      }

      if (status !== 'Healthy' && !nextAlerts.some((a) => a.cow_id === cow.id && !a.acknowledged)) {
        nextAlerts.unshift({
          id: Date.now() + Math.floor(Math.random() * 1000),
          cow_id: cow.id,
          tag_id: cow.tag_id,
          cow_name: cow.name,
          alert_type: !inside ? 'Geofence Breach' : 'Health Anomaly',
          severity: status,
          message: summary,
          acknowledged: false,
          vet_note: '',
          created_at: now,
          acknowledged_at: '',
        });
      }

      return {
        ...cow,
        lat,
        lng,
        body_temp_c: temp,
        heart_rate_bpm: hr,
        rumination_min: rum,
        activity_steps_hr: steps,
        inside_geofence: inside,
        breach_distance_m: inside ? 0 : 88,
        status,
        status_summary: summary,
        last_ping_at: now,
        history: [
          ...cow.history.slice(-11),
          {
            lat,
            lng,
            body_temp_c: temp,
            heart_rate_bpm: hr,
            rumination_min: rum,
            activity_steps_hr: steps,
            inside_geofence: inside ? 1 : 0,
            recorded_at: now,
          },
        ],
      };
    });

    return recomputeSummary({ ...current, cattle: nextCattle, alerts: nextAlerts });
  }

  if (url === '/api/cattle') {
    const pastureId = String(body.pasture_id || 'P-01');
    const pasture = current.pastures.find((p) => p.id === pastureId);
    const [cLat, cLng] = polygonCenter(pasture?.polygon ?? []);
    const tagId = String(body.tag_id || 'GM-NEW').toUpperCase();
    const newCow: CowRecord = {
      id: `cow-${tagId.toLowerCase()}-${Date.now()}`,
      tag_id: tagId,
      name: String(body.name || 'New Cow'),
      breed: String(body.breed || 'Angus'),
      age_years: Number(body.age_years || 3),
      weight_kg: Number(body.weight_kg || 520),
      pasture_id: pastureId,
      pasture_name: pasture?.name || pastureId,
      collar_id: `CLR-${Math.floor(900 + Math.random() * 99)}`,
      battery_pct: 100,
      lat: cLat,
      lng: cLng,
      body_temp_c: 38.5,
      heart_rate_bpm: 64,
      rumination_min: 505,
      activity_steps_hr: 310,
      inside_geofence: true,
      breach_distance_m: 0,
      water_distance_m: 120,
      status: 'Healthy',
      status_summary: 'All vitals within normal bovine baseline',
      recommendation: 'Routine grazing telemetry normal.',
      last_ping_at: now,
      history: [
        {
          lat: cLat,
          lng: cLng,
          body_temp_c: 38.5,
          heart_rate_bpm: 64,
          rumination_min: 505,
          activity_steps_hr: 310,
          inside_geofence: 1,
          recorded_at: now,
        },
      ],
      vet_logs: [],
    };
    return recomputeSummary({ ...current, cattle: [...current.cattle, newCow] });
  }

  if (url.endsWith('/return-paddock')) {
    const cowId = url.split('/')[3];
    const nextCattle = current.cattle.map((cow) => {
      if (cow.id !== cowId) return cow;
      const pasture = current.pastures.find((p) => p.id === cow.pasture_id);
      const [cLat, cLng] = polygonCenter(pasture?.polygon ?? []);
      return {
        ...cow,
        lat: cLat,
        lng: cLng,
        inside_geofence: true,
        breach_distance_m: 0,
        status: (cow.body_temp_c >= 39.5 ? 'Attention' : 'Healthy') as HealthStatus,
        status_summary: 'Returned inside pasture geofence',
        last_ping_at: now,
      };
    });
    const nextAlerts: AlertRecord[] = current.alerts.map((a) =>
      a.cow_id === cowId && a.alert_type === 'Geofence Breach'
        ? { ...a, acknowledged: true, vet_note: 'Returned to paddock (offline)', acknowledged_at: now }
        : a
    );
    return recomputeSummary({ ...current, cattle: nextCattle, alerts: nextAlerts });
  }

  if (url.endsWith('/vet-check')) {
    const cowId = url.split('/')[3];
    const nextCattle = current.cattle.map((cow) =>
      cow.id === cowId && body.normalize_vitals !== false
        ? {
            ...cow,
            body_temp_c: 38.6,
            heart_rate_bpm: 65,
            rumination_min: 495,
            status: (cow.inside_geofence ? 'Healthy' : 'Critical') as HealthStatus,
            status_summary: 'Veterinary check logged',
            last_ping_at: now,
          }
        : cow
    );
    const nextAlerts = current.alerts.map((a) =>
      a.cow_id === cowId && a.alert_type === 'Health Anomaly'
        ? { ...a, acknowledged: true, vet_note: String(body.notes || 'Vet check logged'), acknowledged_at: now }
        : a
    );
    return recomputeSummary({ ...current, cattle: nextCattle, alerts: nextAlerts });
  }

  if (url.endsWith('/acknowledge')) {
    const alertId = Number(url.split('/')[3]);
    const nextAlerts = current.alerts.map((a) =>
      a.id === alertId
        ? { ...a, acknowledged: true, vet_note: String(body.note || 'Acknowledged offline'), acknowledged_at: now }
        : a
    );
    return recomputeSummary({ ...current, alerts: nextAlerts });
  }

  if (url.startsWith('/api/pastures/')) {
    const pastureId = url.split('/')[3];
    const nextPastures = current.pastures.map((p) =>
      p.id === pastureId ? { ...p, status: String(body.status || p.status) } : p
    );
    return recomputeSummary({ ...current, pastures: nextPastures });
  }

  return current;
}
