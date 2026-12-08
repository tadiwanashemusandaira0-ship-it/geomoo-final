import { useState } from 'react';
import { Droplets, Route, RotateCcw } from 'lucide-react';
import type { CowRecord, PastureRecord } from '../types';
import {
  MAP_HEIGHT,
  MAP_WIDTH,
  polygonSvgCenter,
  polygonToSvgPoints,
  projectToMap,
} from '../utils/ranchGeo.js';

interface PastureMapProps {
  pastures: PastureRecord[];
  cattle: CowRecord[];
  selectedCowId: string | null;
  onSelectCow: (cowId: string) => void;
  pastureFilter: string;
  onChangePastureFilter: (pastureId: string) => void;
}

const STATUS_FILL: Record<string, string> = {
  Healthy: '#15803D',
  Attention: '#B45309',
  Critical: '#B91C1C',
};

export function PastureMap({
  pastures,
  cattle,
  selectedCowId,
  onSelectCow,
  pastureFilter,
  onChangePastureFilter,
}: PastureMapProps) {
  const [showTrails, setShowTrails] = useState(true);
  const [hoveredCowId, setHoveredCowId] = useState<string | null>(null);

  const visibleCattle =
    pastureFilter === 'all'
      ? cattle
      : cattle.filter((cow) => cow.pasture_id === pastureFilter);

  const selectedCow = cattle.find((c) => c.id === selectedCowId) ?? null;

  return (
    <section
      aria-label="Live pasture GPS map"
      className="bg-white border border-[#E2E6E0] rounded-lg overflow-hidden flex flex-col"
    >
      <div className="px-4 py-3 border-b border-[#E2E6E0] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto">
          <button
            type="button"
            onClick={() => onChangePastureFilter('all')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              pastureFilter === 'all'
                ? 'bg-[#14201B] text-white'
                : 'text-[#52605A] hover:bg-[#F3F5F2] hover:text-[#14201B]'
            }`}
          >
            All Pastures
          </button>
          {pastures.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => onChangePastureFilter(p.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                pastureFilter === p.id
                  ? 'bg-[#14201B] text-white'
                  : 'text-[#52605A] hover:bg-[#F3F5F2] hover:text-[#14201B]'
              }`}
            >
              {p.name}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowTrails((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
              showTrails
                ? 'border-[#15803D]/40 bg-[#15803D]/8 text-[#15803D]'
                : 'border-[#E2E6E0] text-[#52605A] hover:text-[#14201B]'
            }`}
          >
            <Route className="w-3.5 h-3.5" />
            <span>24h Trails</span>
          </button>
          {pastureFilter !== 'all' && (
            <button
              type="button"
              onClick={() => onChangePastureFilter('all')}
              aria-label="Reset pasture filter"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md border border-[#E2E6E0] text-[#52605A] hover:text-[#14201B] whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
          )}
        </div>
      </div>

      <div className="relative bg-[#F4F6F1]">
        <svg
          viewBox={`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`}
          className="w-full h-auto block select-none"
          role="img"
          aria-label="Interactive ranch paddocks and live cattle GPS positions"
        >
          <defs>
            <pattern id="ranch-grid" width="45" height="45" patternUnits="userSpaceOnUse">
              <path
                d="M 45 0 L 0 0 0 45"
                fill="none"
                stroke="#E5E9E0"
                strokeWidth="1"
              />
            </pattern>
          </defs>

          <rect width={MAP_WIDTH} height={MAP_HEIGHT} fill="#F4F6F1" />
          <rect width={MAP_WIDTH} height={MAP_HEIGHT} fill="url(#ranch-grid)" />

          {/* Subtle elevation contour lines */}
          <path
            d="M 30 120 Q 260 65, 520 140 T 870 110"
            fill="none"
            stroke="#E0E6DA"
            strokeWidth="1.2"
          />
          <path
            d="M 40 310 Q 300 265, 580 340 T 860 295"
            fill="none"
            stroke="#E0E6DA"
            strokeWidth="1.2"
          />
          <path
            d="M 55 460 Q 340 420, 620 475 T 875 445"
            fill="none"
            stroke="#E0E6DA"
            strokeWidth="1.2"
          />

          {/* Pasture geofence polygons */}
          {pastures.map((pasture) => {
            const points = polygonToSvgPoints(pasture.polygon);
            const center = polygonSvgCenter(pasture.polygon);
            const trough = projectToMap(pasture.water_lat, pasture.water_lng);
            const isFilteredOut =
              pastureFilter !== 'all' && pastureFilter !== pasture.id;
            const isResting = pasture.status === 'Rest & Recovery';

            return (
              <g
                key={pasture.id}
                opacity={isFilteredOut ? 0.32 : 1}
                className="transition-opacity duration-150"
              >
                <polygon
                  points={points}
                  fill={isResting ? '#EAECE6' : '#EBF3E8'}
                  stroke={isResting ? '#9AA398' : '#5F8D6B'}
                  strokeWidth="1.75"
                  strokeDasharray={isResting ? '6 4' : undefined}
                />

                {/* Pasture label */}
                <text
                  x={center.x}
                  y={center.y - 68}
                  textAnchor="middle"
                  className="fill-[#3C4B43] text-[12px] font-semibold"
                >
                  {pasture.name}
                </text>
                <text
                  x={center.x}
                  y={center.y - 52}
                  textAnchor="middle"
                  className="fill-[#6E7C74] text-[10px]"
                >
                  {pasture.acres} ac · {pasture.herd_count}/{pasture.capacity} head
                </text>

                {/* Water trough marker */}
                <g transform={`translate(${trough.x}, ${trough.y})`}>
                  <rect
                    x="-7"
                    y="-7"
                    width="14"
                    height="14"
                    rx="3"
                    fill="#FFFFFF"
                    stroke="#0284C7"
                    strokeWidth="1.5"
                  />
                  <circle cx="0" cy="0" r="2.5" fill="#0284C7" />
                  <text
                    x="11"
                    y="3"
                    className="fill-[#0369A1] text-[9px] font-medium"
                  >
                    Trough
                  </text>
                </g>
              </g>
            );
          })}

          {/* 24h Movement trails */}
          {showTrails &&
            visibleCattle.map((cow) => {
              if (!cow.history || cow.history.length < 2) return null;
              const isSelected = cow.id === selectedCowId;
              const pts = cow.history
                .map((h) => {
                  const pt = projectToMap(h.lat, h.lng);
                  return `${pt.x},${pt.y}`;
                })
                .join(' ');
              return (
                <polyline
                  key={`trail-${cow.id}`}
                  points={pts}
                  fill="none"
                  stroke={isSelected ? STATUS_FILL[cow.status] : '#8FA095'}
                  strokeWidth={isSelected ? '2' : '1.2'}
                  strokeDasharray="3 3"
                  opacity={isSelected ? 0.9 : 0.45}
                />
              );
            })}

          {/* Cattle GPS Markers */}
          {visibleCattle.map((cow) => {
            const pt = projectToMap(cow.lat, cow.lng);
            const isSelected = cow.id === selectedCowId;
            const isHovered = cow.id === hoveredCowId;
            const color = STATUS_FILL[cow.status] || '#15803D';

            return (
              <g
                key={cow.id}
                transform={`translate(${pt.x}, ${pt.y})`}
                onClick={() => onSelectCow(cow.id)}
                onMouseEnter={() => setHoveredCowId(cow.id)}
                onMouseLeave={() => setHoveredCowId(null)}
                className="cursor-pointer"
                role="button"
                tabIndex={0}
                aria-label={`${cow.name} (${cow.tag_id}), status ${cow.status}`}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectCow(cow.id);
                  }
                }}
              >
                {isSelected && (
                  <circle
                    r="16"
                    fill="none"
                    stroke={color}
                    strokeWidth="2"
                    opacity="0.35"
                  />
                )}
                {!cow.inside_geofence && (
                  <polygon
                    points="0,-16 14,10 -14,10"
                    fill="none"
                    stroke="#B91C1C"
                    strokeWidth="1.5"
                    strokeDasharray="3 2"
                  />
                )}
                <circle
                  r={isSelected || isHovered ? 9 : 7}
                  fill={color}
                  stroke="#FFFFFF"
                  strokeWidth="2"
                />
                <text
                  x="0"
                  y="21"
                  textAnchor="middle"
                  className="fill-[#14201B] text-[10px] font-semibold"
                  style={{ fontFamily: 'var(--font-mono)' }}
                >
                  {cow.tag_id}
                </text>
              </g>
            );
          })}
        </svg>

        {selectedCow && (
          <div className="px-4 py-2.5 bg-white border-t border-[#E2E6E0] flex flex-wrap items-center justify-between gap-2 text-xs text-[#52605A]">
            <div className="flex items-center gap-2 min-w-0">
              <span className="font-semibold text-[#14201B]">
                {selectedCow.name} ({selectedCow.tag_id})
              </span>
              <span aria-hidden="true">·</span>
              <span>{selectedCow.pasture_name}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular">
                {selectedCow.inside_geofence
                  ? 'Inside Geofence'
                  : `${selectedCow.breach_distance_m}m Outside Fence`}
              </span>
            </div>
            <div className="flex items-center gap-4 shrink-0">
              <span className="inline-flex items-center gap-1">
                <Droplets className="w-3.5 h-3.5 text-[#0284C7]" />
                <span className="font-mono-tabular">
                  {selectedCow.water_distance_m}m to trough
                </span>
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Clean Legend Footer */}
      <div className="px-4 py-2.5 border-t border-[#E2E6E0] bg-white flex flex-wrap items-center justify-between gap-4 text-xs text-[#52605A]">
        <div className="flex flex-wrap items-center gap-5">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#15803D] inline-block" />
            <span>Healthy</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#B45309] inline-block" />
            <span>Attention</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#B91C1C] inline-block" />
            <span>Critical / Geofence Breach</span>
          </span>
        </div>
        <span className="font-mono-tabular text-[#6E7C74]">
          WGS84 Ray-Cast Fence Verification
        </span>
      </div>
    </section>
  );
}
