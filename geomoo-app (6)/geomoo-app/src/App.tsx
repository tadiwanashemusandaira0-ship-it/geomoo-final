import { useCallback, useEffect, useState } from 'react';
import { Menu, Plus, Radio } from 'lucide-react';
import { AlertsView } from './components/AlertsView';
import { CowInspector } from './components/CowInspector';
import { HerdTable } from './components/HerdTable';
import {
  InstallBar,
  InstallPublishModal,
  OfflineIndicator,
} from './components/InstallPublishModal';
import { RegisterCowModal, VetCheckModal } from './components/Modals';
import { PastureMap } from './components/PastureMap';
import { PasturesView } from './components/PasturesView';
import { Sidebar } from './components/Sidebar';
import type { CowRecord, DashboardData, NavSection } from './types';
import {
  applyOfflineMutation,
  getInitialOfflineDashboard,
  loadDashboardCache,
  saveDashboardCache,
} from './utils/offlineFallback';

const SECTION_TITLES: Record<NavSection, string> = {
  overview: 'Live Pasture Map',
  herd: 'Herd Health Directory',
  pastures: 'Pastures & Geofences',
  alerts: 'Health & Fence Alerts',
};

export default function App() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeSection, setActiveSection] = useState<NavSection>('overview');
  const [selectedCowId, setSelectedCowId] = useState<string | null>(null);
  const [pastureFilter, setPastureFilter] = useState<string>('all');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [registerOpen, setRegisterOpen] = useState(false);
  const [distributionOpen, setDistributionOpen] = useState(false);
  const [vetTargetCow, setVetTargetCow] = useState<CowRecord | null>(null);
  const [actionPending, setActionPending] = useState(false);

  const loadDashboard = useCallback(async () => {
    if (typeof window !== 'undefined' && window.location.protocol === 'file:') {
      const localData = loadDashboardCache() ?? getInitialOfflineDashboard();
      setData(localData);
      setError(null);
      setSelectedCowId((prev) => {
        if (prev && localData.cattle.some((c) => c.id === prev)) return prev;
        const flagged = localData.cattle.find((c) => c.status !== 'Healthy');
        return flagged ? flagged.id : localData.cattle[0]?.id ?? null;
      });
      setLoading(false);
      return;
    }

    try {
      const res = await fetch('/api/dashboard');
      if (!res.ok) {
        throw new Error(`Server returned ${res.status}`);
      }
      const json: DashboardData = await res.json();
      saveDashboardCache(json);
      setData(json);
      setError(null);
      setSelectedCowId((prev) => {
        if (prev && json.cattle.some((c) => c.id === prev)) return prev;
        const flagged = json.cattle.find((c) => c.status !== 'Healthy');
        return flagged ? flagged.id : json.cattle[0]?.id ?? null;
      });
    } catch (err) {
      const cached = loadDashboardCache() ?? getInitialOfflineDashboard();
      if (cached) {
        setData(cached);
        setError(null);
        setSelectedCowId((prev) => {
          if (prev && cached.cattle.some((c) => c.id === prev)) return prev;
          return cached.cattle[0]?.id ?? null;
        });
      } else {
        setError(err instanceof Error ? err.message : 'Unable to reach Geomoo server');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const postAndUpdate = async (url: string, body: Record<string, unknown> = {}) => {
    setActionPending(true);
    try {
      if (typeof window !== 'undefined' && window.location.protocol === 'file:' && data) {
        const offlineNext = applyOfflineMutation(data, url, body);
        setData(offlineNext);
        setError(null);
        return offlineNext;
      }
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || `Request failed (${res.status})`);
      }
      const next = json as DashboardData;
      saveDashboardCache(next);
      setData(next);
      setError(null);
      return next;
    } catch (err) {
      if (data && (!navigator.onLine || err instanceof TypeError)) {
        const offlineNext = applyOfflineMutation(data, url, body);
        setData(offlineNext);
        setError(null);
        return offlineNext;
      }
      throw err;
    } finally {
      setActionPending(false);
    }
  };

  const handleSimulate = async (scenario: 'normal' | 'fever_spike' | 'geofence_breach') => {
    await postAndUpdate('/api/simulate', { scenario });
  };

  const handleRegisterCow = async (payload: {
    tag_id: string;
    name: string;
    breed: string;
    pasture_id: string;
    age_years: number;
    weight_kg: number;
  }) => {
    const updated = await postAndUpdate('/api/cattle', payload);
    const created = updated.cattle.find((c) => c.tag_id === payload.tag_id);
    if (created) {
      setSelectedCowId(created.id);
    }
  };

  const handleVetCheck = async (
    cowId: string,
    payload: {
      clinician: string;
      action: string;
      notes: string;
      normalize_vitals: boolean;
    }
  ) => {
    await postAndUpdate(`/api/cattle/${cowId}/vet-check`, payload);
  };

  const handleReturnToPaddock = async (cowId: string) => {
    await postAndUpdate(`/api/cattle/${cowId}/return-paddock`);
  };

  const handleAcknowledgeAlert = async (alertId: number) => {
    await postAndUpdate(`/api/alerts/${alertId}/acknowledge`, {
      note: 'Reviewed in Geomoo triage console',
    });
  };

  const handleTogglePastureStatus = async (pastureId: string, nextStatus: string) => {
    await postAndUpdate(`/api/pastures/${pastureId}`, { status: nextStatus });
  };

  const handleLocateCow = (cowId: string) => {
    setSelectedCowId(cowId);
    setPastureFilter('all');
    setActiveSection('overview');
  };

  const selectedCow = data?.cattle.find((c) => c.id === selectedCowId) ?? null;

  return (
    <div className="min-h-screen flex bg-[#F6F7F5] text-[#14201B]">
      <Sidebar
        activeSection={activeSection}
        onSelectSection={setActiveSection}
        activeAlertCount={data?.summary.active_alerts ?? 0}
        ranchName={data?.ranch.name ?? 'Kalahari Ridge Ranch'}
        totalAcres={data?.ranch.total_acres ?? 555}
        totalHerd={data?.summary.total_herd ?? 0}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onOpenDistributionModal={() => setDistributionOpen(true)}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Workspace Header */}
        <header className="bg-white border-b border-[#E2E6E0] px-4 sm:px-6 h-14 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation"
              className="lg:hidden p-1.5 rounded-md text-[#52605A] hover:text-[#14201B] hover:bg-[#F3F5F2]"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm truncate">
              <span className="text-[#6E7C74] hidden sm:inline">Geomoo</span>
              <span className="text-[#8FA095] hidden sm:inline" aria-hidden="true">
                /
              </span>
              <h1 className="font-semibold text-[#14201B] truncate">
                {SECTION_TITLES[activeSection]}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => void handleSimulate('normal')}
              disabled={actionPending || loading}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md border border-[#E2E6E0] bg-white text-[#14201B] hover:bg-[#F3F5F2] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
            >
              <Radio className="w-3.5 h-3.5 text-[#15803D]" />
              <span>Simulate Ping</span>
            </button>

            <button
              type="button"
              onClick={() => setRegisterOpen(true)}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md bg-[#15803D] text-white hover:bg-[#166534] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Register Cow</span>
            </button>
          </div>
        </header>

        {/* Main Workspace Content */}
        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto space-y-5">
          <InstallBar onOpenDistributionModal={() => setDistributionOpen(true)} />

          {error && (
            <div className="bg-white border border-[#B91C1C]/40 rounded-lg p-4 flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-[#B91C1C]">{error}</p>
              <button
                type="button"
                onClick={() => void loadDashboard()}
                className="px-3 py-1.5 text-xs font-medium rounded-md border border-[#E2E6E0] text-[#14201B] hover:bg-[#F3F5F2]"
              >
                Retry Connection
              </button>
            </div>
          )}

          {loading || !data ? (
            <div className="space-y-5" aria-busy="true" aria-label="Loading herd telemetry">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {[0, 1, 2, 3].map((k) => (
                  <div
                    key={k}
                    className="h-24 bg-white border border-[#E2E6E0] rounded-lg animate-pulse"
                  />
                ))}
              </div>
              <div className="h-[460px] bg-white border border-[#E2E6E0] rounded-lg animate-pulse" />
            </div>
          ) : (
            <>
              {/* 4-Column KPI Summary Strip */}
              <section
                aria-label="Herd health and location summary"
                className="grid grid-cols-2 lg:grid-cols-4 gap-4"
              >
                <div className="bg-white border border-[#E2E6E0] rounded-lg p-4">
                  <p className="text-xs font-medium text-[#52605A]">Tracked Herd</p>
                  <p className="font-mono-tabular text-2xl font-semibold text-[#14201B] mt-1">
                    {data.summary.total_herd}
                  </p>
                  <p className="text-xs text-[#6E7C74] mt-1 tabular-nums">
                    Avg temp {data.summary.avg_temp_c.toFixed(1)} °C
                  </p>
                </div>

                <div className="bg-white border border-[#E2E6E0] rounded-lg p-4">
                  <p className="text-xs font-medium text-[#52605A]">Healthy Baseline</p>
                  <p className="font-mono-tabular text-2xl font-semibold text-[#15803D] mt-1">
                    {data.summary.healthy_count}
                  </p>
                  <p className="text-xs text-[#6E7C74] mt-1 tabular-nums">
                    Avg rumination {data.summary.avg_rumination_min} min/d
                  </p>
                </div>

                <div className="bg-white border border-[#E2E6E0] rounded-lg p-4">
                  <p className="text-xs font-medium text-[#52605A]">Active Alerts</p>
                  <p
                    className={`font-mono-tabular text-2xl font-semibold mt-1 ${
                      data.summary.active_alerts > 0
                        ? 'text-[#B91C1C]'
                        : 'text-[#14201B]'
                    }`}
                  >
                    {data.summary.active_alerts}
                  </p>
                  <p className="text-xs text-[#6E7C74] mt-1 tabular-nums">
                    {data.summary.critical_count} critical · {data.summary.attention_count}{' '}
                    attention
                  </p>
                </div>

                <div className="bg-white border border-[#E2E6E0] rounded-lg p-4">
                  <p className="text-xs font-medium text-[#52605A]">
                    Geofence Compliance
                  </p>
                  <p className="font-mono-tabular text-2xl font-semibold text-[#14201B] mt-1">
                    {data.summary.inside_geofence_count}/{data.summary.total_herd}
                  </p>
                  <p className="text-xs text-[#6E7C74] mt-1 tabular-nums">
                    {data.summary.outside_geofence_count === 0
                      ? 'All animals inside paddocks'
                      : `${data.summary.outside_geofence_count} outside boundary`}
                  </p>
                </div>
              </section>

              {activeSection === 'overview' && (
                <>
                  {/* Telemetry Scenario Bar */}
                  <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-[#E2E6E0] rounded-lg px-4 py-2.5">
                    <p className="text-xs text-[#52605A]">
                      Select any animal pin on the map to inspect GPS coordinates, 24h fever curves, and veterinary notes.
                    </p>
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={actionPending}
                        onClick={() => void handleSimulate('fever_spike')}
                        className="px-2.5 py-1 text-xs font-medium rounded border border-[#E2E6E0] text-[#B45309] hover:bg-[#B45309]/6 disabled:opacity-50 whitespace-nowrap shrink-0"
                      >
                        Test Fever Alert
                      </button>
                      <button
                        type="button"
                        disabled={actionPending}
                        onClick={() => void handleSimulate('geofence_breach')}
                        className="px-2.5 py-1 text-xs font-medium rounded border border-[#E2E6E0] text-[#B91C1C] hover:bg-[#B91C1C]/6 disabled:opacity-50 whitespace-nowrap shrink-0"
                      >
                        Test Fence Breach
                      </button>
                    </div>
                  </div>

                  {/* Primary Map + Cow Inspector Split */}
                  <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
                    <div className="xl:col-span-7">
                      <PastureMap
                        pastures={data.pastures}
                        cattle={data.cattle}
                        selectedCowId={selectedCowId}
                        onSelectCow={setSelectedCowId}
                        pastureFilter={pastureFilter}
                        onChangePastureFilter={setPastureFilter}
                      />
                    </div>
                    <div className="xl:col-span-5">
                      <CowInspector
                        cow={selectedCow}
                        onOpenVetModal={setVetTargetCow}
                        onReturnToPaddock={handleReturnToPaddock}
                        actionPending={actionPending}
                      />
                    </div>
                  </div>

                  {/* Herd Telemetry Table */}
                  <HerdTable
                    cattle={data.cattle}
                    selectedCowId={selectedCowId}
                    onSelectCow={setSelectedCowId}
                    onOpenRegisterModal={() => setRegisterOpen(true)}
                  />
                </>
              )}

              {activeSection === 'herd' && (
                <div className="space-y-5">
                  <HerdTable
                    cattle={data.cattle}
                    selectedCowId={selectedCowId}
                    onSelectCow={(id) => {
                      setSelectedCowId(id);
                    }}
                    onOpenRegisterModal={() => setRegisterOpen(true)}
                  />
                  <CowInspector
                    cow={selectedCow}
                    onOpenVetModal={setVetTargetCow}
                    onReturnToPaddock={handleReturnToPaddock}
                    actionPending={actionPending}
                  />
                </div>
              )}

              {activeSection === 'pastures' && (
                <PasturesView
                  pastures={data.pastures}
                  onTogglePastureStatus={handleTogglePastureStatus}
                  onFilterOnMap={(pastureId) => {
                    setPastureFilter(pastureId);
                    setActiveSection('overview');
                  }}
                  actionPending={actionPending}
                />
              )}

              {activeSection === 'alerts' && (
                <AlertsView
                  alerts={data.alerts}
                  onAcknowledge={handleAcknowledgeAlert}
                  onInspectCow={handleLocateCow}
                  actionPending={actionPending}
                />
              )}
            </>
          )}
        </main>
      </div>

      {registerOpen && data && (
        <RegisterCowModal
          pastures={data.pastures}
          onClose={() => setRegisterOpen(false)}
          onSubmit={handleRegisterCow}
          submitting={actionPending}
        />
      )}

      {vetTargetCow && (
        <VetCheckModal
          cow={vetTargetCow}
          onClose={() => setVetTargetCow(null)}
          onSubmit={handleVetCheck}
          submitting={actionPending}
        />
      )}

      {distributionOpen && (
        <InstallPublishModal onClose={() => setDistributionOpen(false)} />
      )}

      <OfflineIndicator />
    </div>
  );
}
