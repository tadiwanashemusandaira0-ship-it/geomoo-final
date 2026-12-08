import { MapPin, HeartPulse, Fence, BellRing, X } from 'lucide-react';
import type { NavSection } from '../types';
import { PWAInstallButton } from './InstallPublishModal';

interface SidebarProps {
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  activeAlertCount: number;
  ranchName: string;
  totalAcres: number;
  totalHerd: number;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onOpenDistributionModal: () => void;
}

const NAV_ITEMS: { id: NavSection; label: string; icon: typeof MapPin }[] = [
  { id: 'overview', label: 'Live Pasture Map', icon: MapPin },
  { id: 'herd', label: 'Herd Health', icon: HeartPulse },
  { id: 'pastures', label: 'Pastures & Fences', icon: Fence },
  { id: 'alerts', label: 'Health Alerts', icon: BellRing },
];

export function Sidebar({
  activeSection,
  onSelectSection,
  activeAlertCount,
  ranchName,
  totalAcres,
  totalHerd,
  mobileOpen,
  onCloseMobile,
  onOpenDistributionModal,
}: SidebarProps) {
  const navContent = (
    <div className="flex h-full flex-col justify-between bg-white border-r border-[#E2E6E0] px-4 py-5">
      <div>
        <div className="flex items-center justify-between px-2 pb-6 border-b border-[#E2E6E0]">
          <span className="font-display text-xl font-bold tracking-tight text-[#14201B] whitespace-nowrap shrink-0">
            Geomoo
          </span>
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation"
            className="lg:hidden p-1.5 rounded-md text-[#52605A] hover:text-[#14201B] hover:bg-[#F1F3EF]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav aria-label="Primary navigation" className="mt-5 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectSection(item.id);
                  onCloseMobile();
                }}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-md text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#15803D] ${
                  isActive
                    ? 'bg-[#15803D]/10 text-[#15803D]'
                    : 'text-[#52605A] hover:bg-[#F3F5F2] hover:text-[#14201B]'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </span>
                {item.id === 'alerts' && activeAlertCount > 0 && (
                  <span className="font-mono-tabular text-xs font-semibold text-[#B91C1C]">
                    {activeAlertCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="space-y-4">
        <PWAInstallButton
          onOpenDistributionModal={() => {
            onCloseMobile();
            onOpenDistributionModal();
          }}
        />
        <div className="pt-4 border-t border-[#E2E6E0] px-2 space-y-1">
          <p className="text-sm font-medium text-[#14201B] truncate">{ranchName}</p>
          <p className="text-xs text-[#52605A] tabular-nums">
            {totalAcres} acres · {totalHerd} tracked head
          </p>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block w-64 shrink-0 h-screen sticky top-0">
        {navContent}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#14201B]/30"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-64 max-w-[80vw] h-full">{navContent}</aside>
        </div>
      )}
    </>
  );
}
