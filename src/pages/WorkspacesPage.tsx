import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  BarChart3,
  BrainCircuit,
  CheckCircle2,
  Cpu,
  Database,
  FileJson,
  Layers,
  Search,
  Sparkles,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  CategoryBreakdownChart,
  SeverityDonutChart,
} from '../components/charts/IncidentCharts';
import { DemoBadge, SeverityBadge, StatusBadge } from '../components/ui/Badges';
import { FluidTabItem, FluidTabs } from '../components/ui/FluidTabs';
import { GlassCard } from '../components/ui/GlassCard';
import { CATEGORIES } from '../data/incidents';
import { Incident, MemoryRecord, PageId } from '../types/incident';
import {
  computeCategoryBreakdown,
  computeDataQualityMetrics,
  computeOverviewMetrics,
  computeSeverityDistribution,
} from '../utils/analytics';

type WorkspaceTab = 'ai-memory' | 'incident-data' | 'analytics-reporting';

interface WorkspacesPageProps {
  incidents: Incident[];
  memories: MemoryRecord[];
  onNavigate: (page: PageId) => void;
  onSelectIncident: (incident: Incident) => void;
}

export function WorkspacesPage({
  incidents,
  memories,
  onNavigate,
  onSelectIncident,
}: WorkspacesPageProps) {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('ai-memory');
  const [activeStageIdx, setActiveStageIdx] = useState<number>(0);
  const [dataSearch, setDataSearch] = useState('');

  const tabItems: FluidTabItem<WorkspaceTab>[] = [
    {
      id: 'ai-memory',
      label: 'Team 1 — Core AI & Memory',
      icon: <BrainCircuit className="h-4 w-4 text-[#B995F5]" />,
    },
    {
      id: 'incident-data',
      label: 'Team 2 — Incident Data',
      icon: <Database className="h-4 w-4 text-[#55D6E5]" />,
    },
    {
      id: 'analytics-reporting',
      label: 'Team 3 — Analytics & Reporting',
      icon: <BarChart3 className="h-4 w-4 text-[#42D6A0]" />,
    },
  ];

  const metrics = computeOverviewMetrics(incidents, memories);
  const severityData = computeSeverityDistribution(incidents);
  const categoryData = computeCategoryBreakdown(incidents);
  const quality = computeDataQualityMetrics(incidents);

  const filteredDataPreview = useMemo(() => {
    const q = dataSearch.trim().toLowerCase();
    return incidents
      .filter(
        (i) =>
          !q ||
          i.id.toLowerCase().includes(q) ||
          i.title.toLowerCase().includes(q) ||
          i.category.toLowerCase().includes(q) ||
          i.service.toLowerCase().includes(q),
      )
      .slice(0, 6);
  }, [incidents, dataSearch]);

  const coreAiStages = [
    {
      title: '1. Incident Intake & Signal Normalization',
      desc: 'Captures service identifier, severity tier, symptom text, and telemetry timestamps into a typed Incident payload.',
      sample: `${incidents[0]?.id}: ${incidents[0]?.title}`,
    },
    {
      title: '2. Hindsight Memory Recall (Vectorize)',
      desc: 'Embeds symptoms and queries historical confirmed memories to surface matching prior incidents and proven fixes.',
      sample: `Top Recall: ${memories[0]?.id} (${memories[0]?.confidenceScore ?? 'engineer-confirmed'}${memories[0]?.confidenceScore != null ? '% confidence' : ''})`,
    },
    {
      title: '3. Groq Symptom Reasoning',
      desc: 'Combines live telemetry clues with retrieved Hindsight context to propose suspected root cause and ranked actions.',
      sample: 'Inference routed via backend /api/investigate (Demo Mode active when offline)',
    },
    {
      title: '4. Engineer Confirmation & Retention',
      desc: 'Requires human engineer verification before writing confirmed root cause + resolution back into Hindsight memory.',
      sample: `${memories.length} retained sample memories ready for future recall`,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header + Fluid Tabs */}
      <GlassCard className="p-5">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div>
            <div className="flex items-center gap-2">
              <Layers className="h-4 w-4 text-[#B995F5]" />
              <span className="text-xs font-semibold uppercase tracking-wider text-[#B995F5]">
                Workstream Architecture
              </span>
              <DemoBadge label="3 Functional Workstreams" />
            </div>
            <h2 className="mt-1.5 font-display text-xl font-bold text-[#F8F5FF]">
              RecallOps AI Team Workspaces
            </h2>
            <p className="mt-1 text-xs text-[#B9ADC9]">
              Switch between the three core system workstreams to inspect how AI diagnosis, incident data engineering, and reporting connect.
            </p>
          </div>
          <FluidTabs
            items={tabItems}
            activeId={activeTab}
            onChange={setActiveTab}
            layoutId="workspace-fluid-tabs"
          />
        </div>
      </GlassCard>

      {/* Smooth Animated Tab Panels */}
      <AnimatePresence mode="wait">
        {activeTab === 'ai-memory' && (
          <motion.div
            key="ai-memory"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.22 }}
            className="grid gap-6 lg:grid-cols-12"
          >
            <GlassCard className="lg:col-span-7">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-base font-bold text-[#F8F5FF]">
                    Core AI &amp; Hindsight Memory Loop
                  </h3>
                  <p className="text-xs text-[#B9ADC9]">
                    Interactive stage walkthrough of Groq diagnosis + Hindsight retention
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('investigate')}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#9255E9] to-[#D85BBD] px-3 py-1.5 text-xs font-semibold text-[#F8F5FF]"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Launch Workspace
                </button>
              </div>

              <div className="space-y-3">
                {coreAiStages.map((stage, idx) => {
                  const active = activeStageIdx === idx;
                  return (
                    <button
                      key={stage.title}
                      type="button"
                      onClick={() => setActiveStageIdx(idx)}
                      className={`block w-full rounded-2xl border p-4 text-left transition-all ${
                        active
                          ? 'border-[#9255E9]/60 bg-[#2B2140]/85 shadow-[0_0_24px_-10px_rgba(146,85,233,0.7)]'
                          : 'border-[#B995F5]/14 bg-[#171222]/75 hover:border-[#B995F5]/30'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-[#F8F5FF]">
                          {stage.title}
                        </span>
                        <ArrowRight
                          className={`h-4 w-4 ${
                            active ? 'text-[#55D6E5]' : 'text-[#B9ADC9]'
                          }`}
                        />
                      </div>
                      <p className="mt-1 text-xs text-[#B9ADC9]">{stage.desc}</p>
                      <p className="mt-2 rounded-lg bg-[#100D19]/75 px-2.5 py-1.5 font-mono text-[11px] text-[#55D6E5]">
                        {stage.sample}
                      </p>
                    </button>
                  );
                })}
              </div>
            </GlassCard>

            <GlassCard className="space-y-4 lg:col-span-5">
              <div className="flex items-center gap-2">
                <Cpu className="h-4 w-4 text-[#55D6E5]" />
                <h3 className="font-display text-base font-bold text-[#F8F5FF]">
                  Integration Security &amp; Contracts
                </h3>
              </div>
              <p className="text-xs leading-relaxed text-[#B9ADC9]">
                Frontend never stores Groq or Hindsight API credentials. When{' '}
                <code className="rounded bg-[#171222] px-1.5 py-0.5 text-[#55D6E5]">
                  VITE_API_BASE_URL
                </code>{' '}
                is configured, requests route to backend endpoints; otherwise the UI operates transparently in Demo Mode.
              </p>

              <div className="space-y-2.5 font-mono text-xs">
                {[
                  { method: 'POST', path: '/api/investigate', note: 'Groq + Hindsight diagnosis' },
                  { method: 'POST', path: '/api/memories/confirm', note: 'Retain verified resolution' },
                  { method: 'GET', path: '/api/memories', note: 'Search Hindsight bank' },
                  { method: 'GET', path: '/api/incidents', note: 'Fetch incident store' },
                ].map((ep) => (
                  <div
                    key={ep.path}
                    className="flex items-center justify-between rounded-xl border border-[#B995F5]/14 bg-[#171222]/85 px-3 py-2.5"
                  >
                    <div className="flex items-center gap-2">
                      <span className="rounded bg-[#9255E9]/25 px-1.5 py-0.5 text-[10px] font-bold text-[#D9C6FF]">
                        {ep.method}
                      </span>
                      <span className="text-[#F8F5FF]">{ep.path}</span>
                    </div>
                    <span className="text-[10px] text-[#B9ADC9]">{ep.note}</span>
                  </div>
                ))}
              </div>
            </GlassCard>
          </motion.div>
        )}

        {activeTab === 'incident-data' && (
          <motion.div
            key="incident-data"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.22 }}
            className="grid gap-6 lg:grid-cols-12"
          >
            <GlassCard className="lg:col-span-8">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-display text-base font-bold text-[#F8F5FF]">
                    Synthetic Incident Dataset Explorer
                  </h3>
                  <p className="text-xs text-[#B9ADC9]">
                    Live search across {incidents.length} structured records spanning {CATEGORIES.length} failure categories
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('incidents')}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#55D6E5] hover:underline"
                >
                  Full Table View <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="relative mb-4">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#B9ADC9]" />
                <input
                  type="text"
                  value={dataSearch}
                  onChange={(e) => setDataSearch(e.target.value)}
                  placeholder="Filter dataset preview by ID, service, or category..."
                  className="w-full rounded-xl border border-[#B995F5]/20 bg-[#171222]/90 py-2 pl-9 pr-3 text-xs text-[#F8F5FF] focus:border-[#9255E9] focus:outline-none"
                />
              </div>

              <div className="space-y-2.5">
                {filteredDataPreview.map((inc) => (
                  <button
                    key={inc.id}
                    type="button"
                    onClick={() => onSelectIncident(inc)}
                    className="flex w-full flex-wrap items-center justify-between gap-3 rounded-xl border border-[#B995F5]/14 bg-[#171222]/75 p-3 text-left transition-colors hover:border-[#9255E9]/45"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-[#55D6E5]">
                          {inc.id}
                        </span>
                        <span className="font-mono text-[11px] text-[#B9ADC9]">
                          {inc.service}
                        </span>
                      </div>
                      <p className="mt-1 truncate text-xs font-medium text-[#F8F5FF]">
                        {inc.title}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <SeverityBadge severity={inc.severity} />
                      <StatusBadge status={inc.status} />
                    </div>
                  </button>
                ))}
              </div>
            </GlassCard>

            <GlassCard className="space-y-4 lg:col-span-4">
              <div className="flex items-center gap-2">
                <FileJson className="h-4 w-4 text-[#B995F5]" />
                <h3 className="font-display text-base font-bold text-[#F8F5FF]">
                  Dataset Schema &amp; Prep
                </h3>
              </div>
              <p className="text-xs text-[#B9ADC9]">
                Consistent TypeScript schema designed for drop-in backend replacement:
              </p>
              <pre className="overflow-x-auto rounded-xl border border-[#B995F5]/15 bg-[#100D19] p-3 font-mono text-[11px] leading-relaxed text-[#B995F5]">
{`interface Incident {
  id: string;
  title: string;
  service: string;
  category: IncidentCategory;
  severity: "Critical"|"High"|"Medium"|"Low";
  status: "Open"|"Investigating"|"Resolved";
  evidence: string[];
  confirmedRootCause: string | null;
  verifiedResolution: string | null;
  memoryRetained: boolean;
}`}
              </pre>
              <div className="rounded-xl border border-[#42D6A0]/25 bg-[#42D6A0]/10 p-3 text-xs text-[#94F0CE]">
                <CheckCircle2 className="mb-1 h-4 w-4" />
                {quality.overallScore}% overall schema completeness across {incidents.length} records.
              </div>
            </GlassCard>
          </motion.div>
        )}

        {activeTab === 'analytics-reporting' && (
          <motion.div
            key="analytics-reporting"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.22 }}
            className="grid gap-6 lg:grid-cols-12"
          >
            <GlassCard className="lg:col-span-6">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h3 className="font-display text-base font-bold text-[#F8F5FF]">
                    Live Severity Breakdown
                  </h3>
                  <p className="text-xs text-[#B9ADC9]">
                    Synchronized with Overview &amp; Analytics pages
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('analytics')}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#55D6E5] hover:underline"
                >
                  Full Analytics <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
              <SeverityDonutChart data={severityData} />
            </GlassCard>

            <GlassCard className="lg:col-span-6">
              <div className="mb-4">
                <h3 className="font-display text-base font-bold text-[#F8F5FF]">
                  Category Resolution Coverage
                </h3>
                <p className="text-xs text-[#B9ADC9]">
                  Resolved vs. active incidents across all {CATEGORIES.length} domains
                </p>
              </div>
              <CategoryBreakdownChart data={categoryData} />
              <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl border border-[#B995F5]/14 bg-[#171222]/80 p-3 text-center text-xs">
                <div>
                  <p className="text-[#B9ADC9]">Resolution</p>
                  <p className="font-mono text-sm font-bold text-[#42D6A0]">
                    {metrics.resolutionRatePercent}%
                  </p>
                </div>
                <div>
                  <p className="text-[#B9ADC9]">Avg MTTR</p>
                  <p className="font-mono text-sm font-bold text-[#55D6E5]">
                    {metrics.avgResolutionMinutes}m
                  </p>
                </div>
                <div>
                  <p className="text-[#B9ADC9]">Memory Rate</p>
                  <p className="font-mono text-sm font-bold text-[#B995F5]">
                    {metrics.memoryRetentionRatePercent}%
                  </p>
                </div>
              </div>
            </GlassCard>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
