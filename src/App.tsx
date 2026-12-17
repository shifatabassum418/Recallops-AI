import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { IncidentDetailDrawer } from './components/incidents/IncidentDetailDrawer';
import { Sidebar } from './components/layout/Sidebar';
import { TopNav } from './components/layout/TopNav';
import { ToastContainer } from './components/ui/ToastContainer';
import { INITIAL_INCIDENTS } from './data/incidents';
import { INITIAL_MEMORIES } from './data/memories';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { IncidentExplorerPage } from './pages/IncidentExplorerPage';
import { InvestigatePage } from './pages/InvestigatePage';
import { MemoryExplorerPage } from './pages/MemoryExplorerPage';
import { OverviewPage } from './pages/OverviewPage';
import { WorkspacesPage } from './pages/WorkspacesPage';
import {
  confirmResolutionApi,
  fetchIncidents,
  fetchMemoriesFromBackend,
  fetchServiceHealth,
  getOfflineConnectionState,
  updateIncidentStatusApi,
} from './services/api';
import {
  Incident,
  IncidentCategory,
  IncidentSeverity,
  IncidentStatus,
  InvestigationInput,
  MemoryRecord,
  PageId,
  RetentionResult,
  ServiceConnectionState,
  ToastMessage,
} from './types/incident';

export function App() {
  const [activePage, setActivePage] = useState<PageId>('overview');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [incidents, setIncidents] = useState<Incident[]>(INITIAL_INCIDENTS);
  const [memories, setMemories] = useState<MemoryRecord[]>(INITIAL_MEMORIES);
  const [hindsightError, setHindsightError] = useState<string | null>(null);

  const [selectedIncidentId, setSelectedIncidentId] = useState<string | null>(null);
  const [investigatePrefill, setInvestigatePrefill] = useState<Incident | null>(null);
  const [explorerSeverity, setExplorerSeverity] = useState<IncidentSeverity | 'All'>('All');
  const [explorerCategory, setExplorerCategory] = useState<IncidentCategory | 'All'>('All');

  const [connections, setConnections] = useState<ServiceConnectionState>(() =>
    getOfflineConnectionState('Checking backend connectivity...'),
  );
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const pushToast = useCallback((toast: Omit<ToastMessage, 'id'>) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev, { ...toast, id }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const refreshBackendState = useCallback(async (searchQuery?: string) => {
    const health = await fetchServiceHealth();
    setConnections(health);

    if (health.backendApi.connected) {
      const incResp = await fetchIncidents();
      if (incResp.fromBackend && incResp.incidents.length > 0) {
        setIncidents(incResp.incidents);
      }

      const memResp = await fetchMemoriesFromBackend(searchQuery);
      if (memResp.connected) {
        setMemories(memResp.memories);
        setHindsightError(null);
      } else {
        setHindsightError(memResp.error);
        setMemories(INITIAL_MEMORIES);
      }
    }
  }, []);

  useEffect(() => {
    void refreshBackendState();
  }, [refreshBackendState]);

  const handleSearchLiveMemories = useCallback(
    async (query: string) => {
      if (!connections.hindsightMemory.connected) return;
      const memResp = await fetchMemoriesFromBackend(query);
      if (memResp.connected) {
        setMemories(memResp.memories);
        setHindsightError(null);
        pushToast({
          title: `Hindsight Recall Completed`,
          description: `Retrieved ${memResp.memories.length} memory record(s) from ${memResp.bankId}.`,
          variant: 'info',
        });
      } else {
        setHindsightError(memResp.error);
      }
    },
    [connections.hindsightMemory.connected, pushToast],
  );

  const selectedIncident = useMemo(
    () => incidents.find((i) => i.id === selectedIncidentId) ?? null,
    [incidents, selectedIncidentId],
  );

  const openIncidentCount = useMemo(
    () => incidents.filter((i) => i.status !== 'Resolved').length,
    [incidents],
  );

  const handleUpdateStatus = useCallback(
    async (incidentId: string, status: IncidentStatus) => {
      const backendUpdated = await updateIncidentStatusApi(incidentId, status);
      if (backendUpdated) {
        setIncidents((prev) =>
          prev.map((inc) => (inc.id === incidentId ? backendUpdated : inc)),
        );
      } else {
        const nowIso = new Date().toISOString();
        setIncidents((prev) =>
          prev.map((inc) => {
            if (inc.id !== incidentId) return inc;
            const isResolved = status === 'Resolved';
            return {
              ...inc,
              status,
              resolvedAt: isResolved ? nowIso : null,
              resolutionMinutes: isResolved ? inc.resolutionMinutes : null,
              timeline: [
                ...inc.timeline,
                {
                  timestamp: nowIso,
                  actor: 'On-Call SRE',
                  action: `Status Changed → ${status}`,
                  detail: `Incident transitioned to ${status} in local session.`,
                },
              ],
            };
          }),
        );
      }

      pushToast({
        title: `${incidentId} updated to ${status}`,
        description: 'Dashboard metrics and charts recalculated automatically.',
        variant: status === 'Resolved' ? 'success' : 'info',
      });
    },
    [pushToast],
  );

  const handleInvestigateIncident = useCallback((incident: Incident) => {
    setInvestigatePrefill(incident);
    setActivePage('investigate');
  }, []);

  const handleFilterFromOverview = useCallback(
    (opts: { severity?: IncidentSeverity; category?: IncidentCategory }) => {
      setExplorerSeverity(opts.severity ?? 'All');
      setExplorerCategory(opts.category ?? 'All');
      setActivePage('incidents');
    },
    [],
  );

  const handleConfirmResolution = useCallback(
    async (payload: {
      input: InvestigationInput;
      confirmedRootCause: string;
      attemptedFixes: string[];
      verifiedResolution: string;
      evidence: string[];
      confidenceScore: number;
    }): Promise<RetentionResult | null> => {
      const apiRes = await confirmResolutionApi({
        title: payload.input.title,
        symptoms: payload.input.description,
        service: payload.input.service,
        category: payload.input.category,
        severity: payload.input.severity,
        confirmedRootCause: payload.confirmedRootCause,
        attemptedFixes: payload.attemptedFixes,
        verifiedResolution: payload.verifiedResolution,
        evidence: payload.evidence,
        confidenceScore: payload.confidenceScore,
      });

      if (apiRes.incident) {
        setIncidents((prev) => [apiRes.incident!, ...prev]);

        if (apiRes.retention?.retained) {
          // Refresh live Hindsight memories so Memory Explorer shows real persisted Hindsight items
          const liveMems = await fetchMemoriesFromBackend();
          if (liveMems.connected) {
            setMemories(liveMems.memories);
          }
          pushToast({
            title: `Retained ${apiRes.incident.id} in Hindsight`,
            description: `Saved to bank "${apiRes.retention.bankId}" (${apiRes.retention.documentId}).`,
            variant: 'success',
          });
        } else {
          const fallbackMem: MemoryRecord = {
            id: `MEM-DEMO-${Date.now().toString().slice(-4)}`,
            incidentId: apiRes.incident.id,
            title: payload.input.title,
            service: payload.input.service,
            category: payload.input.category,
            severity: payload.input.severity,
            symptoms: [payload.input.description],
            rootCause: payload.confirmedRootCause,
            attemptedFixes: payload.attemptedFixes,
            confirmedResolution: payload.verifiedResolution,
            confidenceScore: payload.confidenceScore,
            recallCount: 1,
            retainedAt: new Date().toISOString(),
            sourceLabel: 'Session Confirmed (Demo)',
            isDemo: true,
          };
          setMemories((prev) => [fallbackMem, ...prev]);
          pushToast({
            title: `Confirmed ${apiRes.incident.id} (Hindsight Not Connected)`,
            description:
              apiRes.retention?.error || 'Recorded in session; configure Hindsight to persist.',
            variant: 'warning',
          });
        }

        return apiRes.retention;
      }

      // Complete offline fallback if backend API itself is not running
      const nowIso = new Date().toISOString();
      const nextIncidentNumber = 2419 + (incidents.length - INITIAL_INCIDENTS.length);
      const newIncidentId = `INC-${nextIncidentNumber}`;
      const newMemoryId = `MEM-${113 + (memories.length - INITIAL_MEMORIES.length)}`;

      const offlineIncident: Incident = {
        id: newIncidentId,
        title: payload.input.title,
        description: payload.input.description,
        service: payload.input.service,
        category: payload.input.category,
        severity: payload.input.severity,
        status: 'Resolved',
        createdAt: nowIso,
        resolvedAt: nowIso,
        resolutionMinutes: null,
        suspectedRootCause: payload.confirmedRootCause,
        confirmedRootCause: payload.confirmedRootCause,
        verifiedResolution: payload.verifiedResolution,
        evidence: payload.evidence,
        tags: [payload.input.service, 'session-demo'],
        memoryRetained: false,
        isDemo: true,
        timeline: [
          {
            timestamp: nowIso,
            actor: 'On-Call SRE',
            action: 'Confirmed in Demo Mode (Backend Offline)',
            detail: 'Backend API unavailable; saved only in active browser session.',
          },
        ],
      };

      const offlineMemory: MemoryRecord = {
        id: newMemoryId,
        incidentId: newIncidentId,
        title: payload.input.title,
        service: payload.input.service,
        category: payload.input.category,
        severity: payload.input.severity,
        symptoms: [payload.input.description],
        rootCause: payload.confirmedRootCause,
        attemptedFixes: payload.attemptedFixes,
        confirmedResolution: payload.verifiedResolution,
        confidenceScore: payload.confidenceScore,
        recallCount: 1,
        retainedAt: nowIso,
        sourceLabel: 'Session Confirmed (Demo)',
        isDemo: true,
      };

      setIncidents((prev) => [offlineIncident, ...prev]);
      setMemories((prev) => [offlineMemory, ...prev]);
      pushToast({
        title: `Confirmed ${newIncidentId} (Offline Demo Mode)`,
        description: apiRes.error || 'Start backend server to retain in Hindsight.',
        variant: 'warning',
      });
      return null;
    },
    [incidents.length, memories.length, pushToast],
  );

  return (
    <MotionConfig reducedMotion="user">
      <div className="relative flex min-h-screen bg-[#100D19] text-[#F8F5FF]">
        {/* Ambient Futuristic Glassmorphism Glows */}
        <div className="pointer-events-none fixed inset-0 overflow-hidden">
          <div className="ambient-orb absolute -left-24 -top-24 h-96 w-96 rounded-full bg-[#9255E9]/18 blur-[120px]" />
          <div className="ambient-orb absolute right-0 top-1/4 h-80 w-80 rounded-full bg-[#D85BBD]/12 blur-[120px]" />
          <div className="ambient-orb absolute bottom-0 left-1/3 h-80 w-80 rounded-full bg-[#55D6E5]/10 blur-[130px]" />
        </div>

        <Sidebar
          activePage={activePage}
          onNavigate={(page) => {
            if (page === 'incidents') {
              setExplorerSeverity('All');
              setExplorerCategory('All');
            }
            setActivePage(page);
          }}
          collapsed={sidebarCollapsed}
          onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
          mobileOpen={mobileMenuOpen}
          onCloseMobile={() => setMobileMenuOpen(false)}
          openCount={openIncidentCount}
          memoryCount={memories.length}
        />

        <div className="relative z-10 flex min-w-0 flex-1 flex-col">
          <TopNav
            activePage={activePage}
            onOpenMobileMenu={() => setMobileMenuOpen(true)}
            incidents={incidents}
            memories={memories}
            connections={connections}
            onRefreshHealth={() => void refreshBackendState()}
            onSelectIncident={(inc) => setSelectedIncidentId(inc.id)}
            onNavigate={setActivePage}
          />

          <main className="mx-auto w-full max-w-[1440px] flex-1 p-4 sm:p-6">
            <AnimatePresence mode="wait">
              <motion.div
                key={activePage}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.2 }}
              >
                {activePage === 'overview' && (
                  <OverviewPage
                    incidents={incidents}
                    memories={memories}
                    onNavigate={setActivePage}
                    onSelectIncident={(inc) => setSelectedIncidentId(inc.id)}
                    onFilterIncidents={handleFilterFromOverview}
                  />
                )}

                {activePage === 'investigate' && (
                  <InvestigatePage
                    incidents={incidents}
                    memories={memories}
                    connections={connections}
                    prefillIncident={investigatePrefill}
                    onClearPrefill={() => setInvestigatePrefill(null)}
                    onSelectIncident={(inc) => setSelectedIncidentId(inc.id)}
                    onConfirmResolution={handleConfirmResolution}
                  />
                )}

                {activePage === 'incidents' && (
                  <IncidentExplorerPage
                    key={`${explorerSeverity}-${explorerCategory}`}
                    incidents={incidents}
                    initialSeverityFilter={explorerSeverity}
                    initialCategoryFilter={explorerCategory}
                    onSelectIncident={(inc) => setSelectedIncidentId(inc.id)}
                    onInvestigateIncident={handleInvestigateIncident}
                  />
                )}

                {activePage === 'memories' && (
                  <MemoryExplorerPage
                    memories={memories}
                    incidents={incidents}
                    hindsightConnected={connections.hindsightMemory.connected}
                    hindsightBankId={connections.hindsightMemory.bankId}
                    hindsightError={hindsightError}
                    onSearchLiveMemories={handleSearchLiveMemories}
                    onSelectIncident={(inc) => setSelectedIncidentId(inc.id)}
                  />
                )}

                {activePage === 'analytics' && (
                  <AnalyticsPage
                    incidents={incidents}
                    memories={memories}
                    onExportSuccess={(format) =>
                      pushToast({
                        title: `Exported ${format} Analytics Report`,
                        description:
                          'Generated directly from the currently filtered incident dataset.',
                        variant: 'success',
                      })
                    }
                  />
                )}

                {activePage === 'workspaces' && (
                  <WorkspacesPage
                    incidents={incidents}
                    memories={memories}
                    onNavigate={setActivePage}
                    onSelectIncident={(inc) => setSelectedIncidentId(inc.id)}
                  />
                )}
              </motion.div>
            </AnimatePresence>
          </main>
        </div>

        <IncidentDetailDrawer
          incident={selectedIncident}
          onClose={() => setSelectedIncidentId(null)}
          onUpdateStatus={(id, status) => void handleUpdateStatus(id, status)}
          onInvestigateIncident={handleInvestigateIncident}
        />

        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      </div>
    </MotionConfig>
  );
}

export default App;
