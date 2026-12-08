import { useState } from 'react';
import {
  Activity,
  BatteryCharging,
  CheckCircle2,
  Compass,
  Heart,
  Navigation,
  Stethoscope,
  Thermometer,
} from 'lucide-react';
import type { CowRecord } from '../types';
import { formatCoordinates, formatRelativePing } from '../utils/ranchGeo.js';

interface CowInspectorProps {
  cow: CowRecord | null;
  onOpenVetModal: (cow: CowRecord) => void;
  onReturnToPaddock: (cowId: string) => Promise<void>;
  actionPending: boolean;
}

const BREED_IMAGES: Record<string, string> = {
  Angus: '/src/assets/images/cattle_angus_portrait_1795644406204.jpg',
  Brahman: '/src/assets/images/cattle_brahman_portrait_1795644407004.jpg',
  Holstein: '/src/assets/images/cattle_holstein_portrait_1795644407287.jpg',
};

const STATUS_TEXT_COLOR: Record<string, string> = {
  Healthy: 'text-[#15803D]',
  Attention: 'text-[#B45309]',
  Critical: 'text-[#B91C1C]',
};

export function CowInspector({
  cow,
  onOpenVetModal,
  onReturnToPaddock,
  actionPending,
}: CowInspectorProps) {
  const [imgErrorForId, setImgErrorForId] = useState<string | null>(null);

  if (!cow) {
    return (
      <section className="bg-white border border-[#E2E6E0] rounded-lg p-6 flex flex-col items-center justify-center text-center min-h-[420px]">
        <Compass className="w-8 h-8 text-[#8FA095] mb-3" />
        <h2 className="text-base font-semibold text-[#14201B]">No Animal Selected</h2>
        <p className="text-sm text-[#52605A] mt-1 max-w-xs">
          Select any ear tag pin on the pasture map to inspect live vitals and GPS history.
        </p>
      </section>
    );
  }

  const rawImageUrl = BREED_IMAGES[cow.breed] || BREED_IMAGES.Angus;
  const imageUrl =
    typeof window !== 'undefined' && window.location.protocol === 'file:'
      ? `.${rawImageUrl}`
      : rawImageUrl;
  const showFallback = imgErrorForId === cow.id;

  // Build 24h Body Temp SVG Sparkline
  const temps = cow.history.length > 0 ? cow.history.map((h) => h.body_temp_c) : [cow.body_temp_c];
  const minT = Math.min(37.5, ...temps);
  const maxT = Math.max(40.8, ...temps);
  const sparkW = 320;
  const sparkH = 72;
  const tempPoints = temps
    .map((t, idx) => {
      const x = temps.length === 1 ? sparkW / 2 : (idx / (temps.length - 1)) * (sparkW - 16) + 8;
      const y = sparkH - 10 - ((t - minT) / (maxT - minT || 1)) * (sparkH - 20);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
  const feverLineY =
    sparkH - 10 - ((39.5 - minT) / (maxT - minT || 1)) * (sparkH - 20);

  return (
    <section
      aria-label="Selected animal telemetry"
      className="bg-white border border-[#E2E6E0] rounded-lg flex flex-col justify-between"
    >
      <div>
        {/* Header Identity Row */}
        <div className="p-4 border-b border-[#E2E6E0] flex items-start gap-3.5">
          {showFallback ? (
            <div className="w-16 h-16 rounded-lg bg-[#EDF2EC] border border-[#E2E6E0] flex items-center justify-center shrink-0">
              <Activity className="w-6 h-6 text-[#15803D]" />
            </div>
          ) : (
            <img
              src={imageUrl}
              alt={`${cow.breed} cow ${cow.name}`}
              referrerPolicy="no-referrer"
              onError={() => setImgErrorForId(cow.id)}
              className="w-16 h-16 rounded-lg object-cover border border-[#E2E6E0] shrink-0"
            />
          )}

          <div className="min-w-0 flex-1">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="text-lg font-semibold text-[#14201B] truncate">
                {cow.name}
              </h2>
              <span
                className={`text-xs font-semibold whitespace-nowrap shrink-0 ${
                  STATUS_TEXT_COLOR[cow.status] || 'text-[#15803D]'
                }`}
              >
                {cow.status}
              </span>
            </div>
            <p className="text-xs text-[#52605A] mt-0.5 tabular-nums">
              <span className="font-mono-tabular font-medium text-[#14201B]">
                {cow.tag_id}
              </span>
              {' · '}
              {cow.breed}
              {' · '}
              {cow.age_years} yrs
              {' · '}
              {cow.weight_kg} kg
            </p>
            <p className="text-xs text-[#6E7C74] mt-1 tabular-nums">
              Collar {cow.collar_id} · {cow.battery_pct}% battery · Ping{' '}
              {formatRelativePing(cow.last_ping_at)}
            </p>
          </div>
        </div>

        {/* Clinical / Geofence Assessment */}
        <div className="px-4 py-3 border-b border-[#E2E6E0] bg-[#FAFBF9]">
          <p className="text-xs font-medium text-[#14201B]">{cow.status_summary}</p>
          <p className="text-xs text-[#52605A] mt-1 leading-relaxed">
            {cow.recommendation}
          </p>
        </div>

        {/* 2x2 Vitals Grid */}
        <div className="grid grid-cols-2 divide-x divide-y divide-[#E2E6E0] border-b border-[#E2E6E0]">
          <div className="p-3.5">
            <div className="flex items-center justify-between text-xs text-[#52605A]">
              <span>Body Temp</span>
              <Thermometer className="w-3.5 h-3.5 text-[#6E7C74]" />
            </div>
            <p
              className={`font-mono-tabular text-xl font-semibold mt-1 ${
                cow.body_temp_c >= 39.5 ? 'text-[#B91C1C]' : 'text-[#14201B]'
              }`}
            >
              {cow.body_temp_c.toFixed(1)} °C
            </p>
            <p className="text-[11px] text-[#6E7C74] mt-0.5">Normal 38.0–39.2 °C</p>
          </div>

          <div className="p-3.5">
            <div className="flex items-center justify-between text-xs text-[#52605A]">
              <span>Heart Rate</span>
              <Heart className="w-3.5 h-3.5 text-[#6E7C74]" />
            </div>
            <p
              className={`font-mono-tabular text-xl font-semibold mt-1 ${
                cow.heart_rate_bpm >= 90 ? 'text-[#B91C1C]' : 'text-[#14201B]'
              }`}
            >
              {cow.heart_rate_bpm} bpm
            </p>
            <p className="text-[11px] text-[#6E7C74] mt-0.5">Baseline 55–82 bpm</p>
          </div>

          <div className="p-3.5">
            <div className="flex items-center justify-between text-xs text-[#52605A]">
              <span>Rumination</span>
              <Activity className="w-3.5 h-3.5 text-[#6E7C74]" />
            </div>
            <p
              className={`font-mono-tabular text-xl font-semibold mt-1 ${
                cow.rumination_min < 380 ? 'text-[#B45309]' : 'text-[#14201B]'
              }`}
            >
              {cow.rumination_min} min/d
            </p>
            <p className="text-[11px] text-[#6E7C74] mt-0.5">Target 420–560 min</p>
          </div>

          <div className="p-3.5">
            <div className="flex items-center justify-between text-xs text-[#52605A]">
              <span>Activity</span>
              <BatteryCharging className="w-3.5 h-3.5 text-[#6E7C74]" />
            </div>
            <p className="font-mono-tabular text-xl font-semibold text-[#14201B] mt-1">
              {cow.activity_steps_hr} /hr
            </p>
            <p className="text-[11px] text-[#6E7C74] mt-0.5">Grazing steps</p>
          </div>
        </div>

        {/* 24h Body Temperature Sparkline */}
        <div className="p-4 border-b border-[#E2E6E0]">
          <div className="flex items-center justify-between text-xs mb-2">
            <span className="font-medium text-[#14201B]">24-Hour Temperature Trend</span>
            <span className="font-mono-tabular text-[#6E7C74]">Threshold 39.5 °C</span>
          </div>
          <svg
            viewBox={`0 0 ${sparkW} ${sparkH}`}
            className="w-full h-[72px] block bg-[#FAFBF9] rounded border border-[#E2E6E0]"
            role="img"
            aria-label="24-hour body temperature trend"
          >
            <line
              x1="0"
              y1={feverLineY}
              x2={sparkW}
              y2={feverLineY}
              stroke="#DC2626"
              strokeWidth="1"
              strokeDasharray="4 4"
              opacity="0.55"
            />
            <polyline
              points={tempPoints}
              fill="none"
              stroke={cow.body_temp_c >= 39.5 ? '#B91C1C' : '#15803D'}
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>

        {/* GPS Location Metadata */}
        <div className="px-4 py-3 text-xs space-y-1.5 border-b border-[#E2E6E0]">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[#52605A]">GPS Fix</span>
            <span className="font-mono-tabular text-[#14201B]">
              {formatCoordinates(cow.lat, cow.lng)}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[#52605A]">Assigned Pasture</span>
            <span className="text-[#14201B] font-medium">
              {cow.pasture_name} ·{' '}
              {cow.inside_geofence ? (
                <span className="text-[#15803D]">Inside Fence</span>
              ) : (
                <span className="text-[#B91C1C] font-mono-tabular">
                  {cow.breach_distance_m}m Outside
                </span>
              )}
            </span>
          </div>
        </div>
      </div>

      {/* Action Footer */}
      <div className="p-4 flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          onClick={() => onOpenVetModal(cow)}
          disabled={actionPending}
          className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium rounded-md bg-[#15803D] text-white hover:bg-[#166534] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
        >
          <Stethoscope className="w-3.5 h-3.5" />
          <span>Log Vet Check</span>
        </button>

        {!cow.inside_geofence ? (
          <button
            type="button"
            onClick={() => onReturnToPaddock(cow.id)}
            disabled={actionPending}
            className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium rounded-md border border-[#B91C1C] text-[#B91C1C] hover:bg-[#B91C1C]/5 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
          >
            <Navigation className="w-3.5 h-3.5" />
            <span>Return to Paddock</span>
          </button>
        ) : (
          <div className="inline-flex items-center gap-1.5 px-3 py-2 text-xs text-[#52605A]">
            <CheckCircle2 className="w-3.5 h-3.5 text-[#15803D]" />
            <span>Geofence Verified</span>
          </div>
        )}
      </div>
    </section>
  );
}
