import { useMemo, useState } from 'react';
import { ArrowUpDown, Download, Plus, Search } from 'lucide-react';
import type { CowRecord, HealthStatus } from '../types';
import { formatRelativePing } from '../utils/ranchGeo.js';

interface HerdTableProps {
  cattle: CowRecord[];
  selectedCowId: string | null;
  onSelectCow: (cowId: string) => void;
  onOpenRegisterModal: () => void;
}

type SortField = 'tag_id' | 'body_temp_c' | 'rumination_min' | 'heart_rate_bpm' | 'battery_pct';

const STATUS_TEXT: Record<HealthStatus, string> = {
  Healthy: 'text-[#15803D]',
  Attention: 'text-[#B45309]',
  Critical: 'text-[#B91C1C]',
};

export function HerdTable({
  cattle,
  selectedCowId,
  onSelectCow,
  onOpenRegisterModal,
}: HerdTableProps) {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | HealthStatus>('all');
  const [sortField, setSortField] = useState<SortField>('tag_id');
  const [sortAsc, setSortAsc] = useState(true);

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortAsc((prev) => !prev);
    } else {
      setSortField(field);
      setSortAsc(field === 'tag_id');
    }
  };

  const filteredCattle = useMemo(() => {
    const q = query.trim().toLowerCase();
    return cattle
      .filter((c) => {
        if (statusFilter !== 'all' && c.status !== statusFilter) return false;
        if (!q) return true;
        return (
          c.tag_id.toLowerCase().includes(q) ||
          c.name.toLowerCase().includes(q) ||
          c.breed.toLowerCase().includes(q) ||
          c.pasture_name.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const valA = a[sortField];
        const valB = b[sortField];
        if (typeof valA === 'string' && typeof valB === 'string') {
          return sortAsc ? valA.localeCompare(valB) : valB.localeCompare(valA);
        }
        const numA = Number(valA);
        const numB = Number(valB);
        return sortAsc ? numA - numB : numB - numA;
      });
  }, [cattle, query, statusFilter, sortField, sortAsc]);

  return (
    <section
      aria-label="Herd health and GPS table"
      className="bg-white border border-[#E2E6E0] rounded-lg overflow-hidden"
    >
      <div className="p-4 border-b border-[#E2E6E0] flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[240px]">
          <div className="relative flex-1 max-w-xs">
            <Search className="w-4 h-4 text-[#6E7C74] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search tag, name, breed, pasture..."
              aria-label="Search cattle directory"
              className="w-full pl-9 pr-3 py-1.5 text-sm bg-[#FAFBF9] border border-[#E2E6E0] rounded-md text-[#14201B] placeholder:text-[#8FA095] focus:outline-none focus:border-[#15803D]"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#F3F5F2] rounded-md">
            {(['all', 'Healthy', 'Attention', 'Critical'] as const).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                  statusFilter === status
                    ? 'bg-white text-[#14201B] border border-[#E2E6E0]'
                    : 'text-[#52605A] hover:text-[#14201B]'
                }`}
              >
                {status === 'all' ? 'All' : status}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              const headers = [
                'Tag ID',
                'Name',
                'Breed',
                'Pasture',
                'Status',
                'Body Temp (C)',
                'Heart Rate (bpm)',
                'Rumination (min/day)',
                'Activity (steps/hr)',
                'Inside Geofence',
                'Breach Distance (m)',
                'Latitude',
                'Longitude',
                'Collar Battery (%)',
                'Last Ping (UTC)',
              ];
              const rows = cattle.map((c) => [
                c.tag_id,
                c.name,
                c.breed,
                c.pasture_name,
                c.status,
                c.body_temp_c.toFixed(1),
                c.heart_rate_bpm,
                c.rumination_min,
                c.activity_steps_hr,
                c.inside_geofence ? 'Yes' : 'No',
                c.breach_distance_m,
                c.lat.toFixed(6),
                c.lng.toFixed(6),
                c.battery_pct,
                c.last_ping_at,
              ]);
              const csv = [headers, ...rows]
                .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(','))
                .join('\n');
              const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
              const url = URL.createObjectURL(blob);
              const link = document.createElement('a');
              link.href = url;
              link.download = 'geomoo_herd_telemetry.csv';
              document.body.appendChild(link);
              link.click();
              link.remove();
              URL.revokeObjectURL(url);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-[#E2E6E0] text-[#14201B] hover:bg-[#F3F5F2] transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download CSV</span>
          </button>
          <button
            type="button"
            onClick={onOpenRegisterModal}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-[#15803D] text-white hover:bg-[#166534] transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Register Cow</span>
          </button>
        </div>
      </div>

      {filteredCattle.length === 0 ? (
        <div className="p-10 text-center">
          <p className="text-sm font-medium text-[#14201B]">No matching cattle records</p>
          <p className="text-xs text-[#52605A] mt-1">
            Adjust your search filter or register a new collar tag to begin tracking.
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setStatusFilter('all');
            }}
            className="mt-4 px-3.5 py-1.5 text-xs font-medium rounded-md border border-[#E2E6E0] text-[#14201B] hover:bg-[#F3F5F2]"
          >
            Clear Filters
          </button>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E2E6E0] bg-[#FAFBF9] text-[12px] font-medium text-[#52605A]">
                <th className="py-2.5 px-4 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort('tag_id')}
                    className="inline-flex items-center gap-1 hover:text-[#14201B]"
                  >
                    <span>Tag / Animal</span>
                    <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-2.5 px-4 whitespace-nowrap">Pasture</th>
                <th className="py-2.5 px-4 whitespace-nowrap">Health Status</th>
                <th className="py-2.5 px-4 whitespace-nowrap text-right">
                  <button
                    type="button"
                    onClick={() => toggleSort('body_temp_c')}
                    className="inline-flex items-center gap-1 hover:text-[#14201B]"
                  >
                    <span>Temp</span>
                    <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-2.5 px-4 whitespace-nowrap text-right">
                  <button
                    type="button"
                    onClick={() => toggleSort('heart_rate_bpm')}
                    className="inline-flex items-center gap-1 hover:text-[#14201B]"
                  >
                    <span>Heart Rate</span>
                    <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-2.5 px-4 whitespace-nowrap text-right">
                  <button
                    type="button"
                    onClick={() => toggleSort('rumination_min')}
                    className="inline-flex items-center gap-1 hover:text-[#14201B]"
                  >
                    <span>Rumination</span>
                    <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-2.5 px-4 whitespace-nowrap">Geofence</th>
                <th className="py-2.5 px-4 whitespace-nowrap text-right">
                  <button
                    type="button"
                    onClick={() => toggleSort('battery_pct')}
                    className="inline-flex items-center gap-1 hover:text-[#14201B]"
                  >
                    <span>Battery</span>
                    <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-2.5 px-4 whitespace-nowrap text-right">Last Ping</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E6E0] text-sm">
              {filteredCattle.map((cow) => {
                const isSelected = cow.id === selectedCowId;
                return (
                  <tr
                    key={cow.id}
                    onClick={() => onSelectCow(cow.id)}
                    className={`cursor-pointer transition-colors ${
                      isSelected ? 'bg-[#15803D]/6' : 'hover:bg-[#FAFBF9]'
                    }`}
                  >
                    <td className="py-2.5 px-4 whitespace-nowrap">
                      <div className="flex items-baseline gap-2">
                        <span className="font-mono-tabular text-xs font-semibold text-[#14201B]">
                          {cow.tag_id}
                        </span>
                        <span className="font-medium text-[#14201B]">{cow.name}</span>
                        <span className="text-xs text-[#6E7C74]">{cow.breed}</span>
                      </div>
                    </td>
                    <td className="py-2.5 px-4 whitespace-nowrap text-xs text-[#52605A]">
                      {cow.pasture_name}
                    </td>
                    <td className="py-2.5 px-4 whitespace-nowrap text-xs font-semibold">
                      <span className={STATUS_TEXT[cow.status]}>{cow.status}</span>
                    </td>
                    <td
                      className={`py-2.5 px-4 whitespace-nowrap text-right font-mono-tabular text-xs ${
                        cow.body_temp_c >= 39.5
                          ? 'text-[#B91C1C] font-semibold'
                          : 'text-[#14201B]'
                      }`}
                    >
                      {cow.body_temp_c.toFixed(1)} °C
                    </td>
                    <td className="py-2.5 px-4 whitespace-nowrap text-right font-mono-tabular text-xs text-[#14201B]">
                      {cow.heart_rate_bpm} bpm
                    </td>
                    <td
                      className={`py-2.5 px-4 whitespace-nowrap text-right font-mono-tabular text-xs ${
                        cow.rumination_min < 380 ? 'text-[#B45309] font-medium' : 'text-[#14201B]'
                      }`}
                    >
                      {cow.rumination_min} min
                    </td>
                    <td className="py-2.5 px-4 whitespace-nowrap text-xs">
                      {cow.inside_geofence ? (
                        <span className="text-[#15803D]">Inside Fence</span>
                      ) : (
                        <span className="text-[#B91C1C] font-mono-tabular font-medium">
                          Out · {cow.breach_distance_m}m
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-4 whitespace-nowrap text-right font-mono-tabular text-xs text-[#52605A]">
                      {cow.battery_pct}%
                    </td>
                    <td className="py-2.5 px-4 whitespace-nowrap text-right font-mono-tabular text-xs text-[#6E7C74]">
                      {formatRelativePing(cow.last_ping_at)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
