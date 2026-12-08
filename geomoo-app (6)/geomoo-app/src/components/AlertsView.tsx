import { useState } from 'react';
import { Check, MapPin } from 'lucide-react';
import type { AlertRecord } from '../types';
import { formatRelativePing } from '../utils/ranchGeo.js';

interface AlertsViewProps {
  alerts: AlertRecord[];
  onAcknowledge: (alertId: number) => Promise<void>;
  onInspectCow: (cowId: string) => void;
  actionPending: boolean;
}

export function AlertsView({
  alerts,
  onAcknowledge,
  onInspectCow,
  actionPending,
}: AlertsViewProps) {
  const [filter, setFilter] = useState<'active' | 'all'>('active');

  const visibleAlerts =
    filter === 'active' ? alerts.filter((a) => !a.acknowledged) : alerts;

  return (
    <section
      aria-label="Herd health and geofence alerts"
      className="bg-white border border-[#E2E6E0] rounded-lg overflow-hidden"
    >
      <div className="p-4 border-b border-[#E2E6E0] flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-[#14201B]">
            Alert Triage Queue
          </h2>
          <p className="text-xs text-[#52605A] mt-0.5">
            Generated automatically by Python physiological and ray-casting geofence checks.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#F3F5F2] rounded-md">
          <button
            type="button"
            onClick={() => setFilter('active')}
            className={`px-3 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
              filter === 'active'
                ? 'bg-white text-[#14201B] border border-[#E2E6E0]'
                : 'text-[#52605A] hover:text-[#14201B]'
            }`}
          >
            Active ({alerts.filter((a) => !a.acknowledged).length})
          </button>
          <button
            type="button"
            onClick={() => setFilter('all')}
            className={`px-3 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
              filter === 'all'
                ? 'bg-white text-[#14201B] border border-[#E2E6E0]'
                : 'text-[#52605A] hover:text-[#14201B]'
            }`}
          >
            All History ({alerts.length})
          </button>
        </div>
      </div>

      {visibleAlerts.length === 0 ? (
        <div className="p-10 text-center">
          <p className="text-sm font-medium text-[#14201B]">
            No active herd alerts
          </p>
          <p className="text-xs text-[#52605A] mt-1">
            All monitored cattle are within normal physiological thresholds and paddock boundaries.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-[#E2E6E0]">
          {visibleAlerts.map((alert) => (
            <div
              key={alert.id}
              className="p-4 flex flex-wrap items-center justify-between gap-4 hover:bg-[#FAFBF9] transition-colors"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span
                    className={`font-semibold ${
                      alert.severity === 'Critical'
                        ? 'text-[#B91C1C]'
                        : 'text-[#B45309]'
                    }`}
                  >
                    {alert.severity}
                  </span>
                  <span aria-hidden="true" className="text-[#8FA095]">
                    ·
                  </span>
                  <span className="font-medium text-[#14201B]">
                    {alert.alert_type}
                  </span>
                  <span aria-hidden="true" className="text-[#8FA095]">
                    ·
                  </span>
                  <span className="font-mono-tabular text-[#52605A]">
                    {alert.tag_id} ({alert.cow_name})
                  </span>
                  <span aria-hidden="true" className="text-[#8FA095]">
                    ·
                  </span>
                  <span className="font-mono-tabular text-[#6E7C74]">
                    {formatRelativePing(alert.created_at)}
                  </span>
                </div>
                <p className="text-sm text-[#14201B] mt-1">{alert.message}</p>
                {alert.acknowledged && alert.vet_note && (
                  <p className="text-xs text-[#52605A] mt-1">
                    Resolution: {alert.vet_note}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onInspectCow(alert.cow_id)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-[#E2E6E0] text-[#14201B] hover:bg-[#F3F5F2] transition-colors whitespace-nowrap shrink-0"
                >
                  <MapPin className="w-3.5 h-3.5" />
                  <span>Locate on Map</span>
                </button>
                {!alert.acknowledged ? (
                  <button
                    type="button"
                    disabled={actionPending}
                    onClick={() => onAcknowledge(alert.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-[#15803D] text-white hover:bg-[#166534] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>Acknowledge</span>
                  </button>
                ) : (
                  <span className="text-xs text-[#6E7C74] px-2">Acknowledged</span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
