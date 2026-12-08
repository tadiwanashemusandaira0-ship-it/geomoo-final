import { Droplets, MapPin } from 'lucide-react';
import type { PastureRecord } from '../types';
import { formatCoordinates } from '../utils/ranchGeo.js';

interface PasturesViewProps {
  pastures: PastureRecord[];
  onTogglePastureStatus: (pastureId: string, nextStatus: string) => Promise<void>;
  onFilterOnMap: (pastureId: string) => void;
  actionPending: boolean;
}

export function PasturesView({
  pastures,
  onTogglePastureStatus,
  onFilterOnMap,
  actionPending,
}: PasturesViewProps) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {pastures.map((pasture) => {
        const occupancyPct = Math.min(
          100,
          Math.round((pasture.herd_count / pasture.capacity) * 100)
        );
        const isActive = pasture.status === 'Active Grazing';
        const nextStatus = isActive ? 'Rest & Recovery' : 'Active Grazing';

        return (
          <section
            key={pasture.id}
            className="bg-white border border-[#E2E6E0] rounded-lg p-5 flex flex-col justify-between gap-4"
          >
            <div>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold text-[#14201B]">
                    {pasture.name}
                  </h2>
                  <p className="text-xs text-[#52605A] mt-0.5 tabular-nums">
                    {pasture.id} · {pasture.acres} acres · Capacity {pasture.capacity} head
                  </p>
                </div>
                <span
                  className={`text-xs font-semibold whitespace-nowrap shrink-0 ${
                    isActive ? 'text-[#15803D]' : 'text-[#52605A]'
                  }`}
                >
                  {pasture.status}
                </span>
              </div>

              <div className="mt-4 space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#52605A]">Grazing Occupancy</span>
                  <span className="font-mono-tabular font-medium text-[#14201B]">
                    {pasture.herd_count} / {pasture.capacity} head ({occupancyPct}%)
                  </span>
                </div>
                <div className="h-2 w-full bg-[#EFF2ED] rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      occupancyPct > 85 ? 'bg-[#B45309]' : 'bg-[#15803D]'
                    }`}
                    style={{ width: `${occupancyPct}%` }}
                  />
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-[#E2E6E0] space-y-1.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#52605A] inline-flex items-center gap-1.5">
                    <Droplets className="w-3.5 h-3.5 text-[#0284C7]" />
                    <span>Water Trough</span>
                  </span>
                  <span className="font-mono-tabular text-[#14201B]">
                    {formatCoordinates(pasture.water_lat, pasture.water_lng)}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#52605A]">Geofence Compliance</span>
                  <span className="font-mono-tabular text-[#14201B]">
                    {pasture.inside_count} of {pasture.herd_count} inside perimeter
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => onFilterOnMap(pasture.id)}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border border-[#E2E6E0] text-[#14201B] hover:bg-[#F3F5F2] transition-colors whitespace-nowrap shrink-0"
              >
                <MapPin className="w-3.5 h-3.5" />
                <span>View on Map</span>
              </button>
              <button
                type="button"
                disabled={actionPending}
                onClick={() => onTogglePastureStatus(pasture.id, nextStatus)}
                className="flex-1 px-3 py-2 text-xs font-medium rounded-md bg-[#14201B] text-white hover:bg-[#23352E] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
              >
                Set {isActive ? 'Rest Mode' : 'Active Grazing'}
              </button>
            </div>
          </section>
        );
      })}
    </div>
  );
}
