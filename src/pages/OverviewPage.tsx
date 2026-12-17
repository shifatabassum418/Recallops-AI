import {
  Activity,
  AlertOctagon,
  ArrowRight,
  BrainCircuit,
  CheckCircle2,
  Flame,
  Sparkles,
} from 'lucide-react';
import {
  CategoryBreakdownChart,
  IncidentTrendsChart,
  SeverityDonutChart,
} from '../components/charts/IncidentCharts';
import { AnimatedCounter } from '../components/ui/AnimatedCounter';
import { DemoBadge, SeverityBadge, StatusBadge } from '../components/ui/Badges';
import { GlassCard } from '../components/ui/GlassCard';
import {
  Incident,
  IncidentCategory,
  IncidentSeverity,
  MemoryRecord,
  PageId,
} from '../types/incident';
import {
  computeCategoryBreakdown,
  computeDailyTrends,
  computeOverviewMetrics,
  computeSeverityDistribution,
  formatShortDate,
} from '../utils/analytics';

interface OverviewPageProps {
  incidents: Incident[];
  memories: MemoryRecord[];
  onNavigate: (page: PageId) => void;
  onSelectIncident: (incident: Incident) => void;
  onFilterIncidents: (opts: { severity?: IncidentSeverity; category?: IncidentCategory }) => void;
}

export function OverviewPage({
  incidents,
  memories,
  onNavigate,
  onSelectIncident,
  onFilterIncidents,
}: OverviewPageProps) {
  const metrics = computeOverviewMetrics(incidents, memories);
  const trends = computeDailyTrends(incidents);
  const severityData = computeSeverityDistribution(incidents);
  const categoryData = computeCategoryBreakdown(incidents);

  const recentIncidents = [...incidents]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 6);

  const recentMemories = [...memories]
    .sort((a, b) => b.retainedAt.localeCompare(a.retainedAt))
    .slice(0, 4);

  const kpis = [
    {
      label: 'Total Incidents',
      value: metrics.totalIncidents,
      sub: 'Synthetic demo dataset',
      icon: Activity,
      accent: 'text-[#B995F5]',
      ring: 'from-[#9255E9]/30 to-[#B995F5]/10',
    },
    {
      label: 'Open Incidents',
      value: metrics.openIncidents + metrics.investigatingIncidents,
      sub: `${metrics.openIncidents} open · ${metrics.investigatingIncidents} investigating`,
      icon: Flame,
      accent: 'text-[#55D6E5]',
      ring: 'from-[#55D6E5]/30 to-[#9255E9]/10',
    },
    {
      label: 'Resolved Incidents',
      value: metrics.resolvedIncidents,
      sub: `${metrics.resolutionRatePercent}% resolution rate`,
      icon: CheckCircle2,
      accent: 'text-[#42D6A0]',
      ring: 'from-[#42D6A0]/30 to-[#55D6E5]/10',
    },
    {
      label: 'Critical Incidents',
      value: metrics.criticalIncidents,
      sub: 'Highest severity tier',
      icon: AlertOctagon,
      accent: 'text-[#D85BBD]',
      ring: 'from-[#D85BBD]/30 to-[#9255E9]/10',
    },
    {
      label: 'Knowledge Memories',
      value: metrics.knowledgeMemories,
      sub: `${metrics.memoryRetentionRatePercent}% of resolved retained`,
      icon: BrainCircuit,
      accent: 'text-[#B995F5]',
      ring: 'from-[#9255E9]/35 to-[#D85BBD]/15',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Hero Command Strip */}
      <GlassCard className="relative overflow-hidden border-[#9255E9]/30 bg-gradient-to-r from-[#20192E]/95 via-[#2B2140]/85 to-[#20192E]/95 p-5 sm:p-6">
        <div className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full bg-[#9255E9]/20 blur-3xl" />
        <div className="relative flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div className="max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <DemoBadge label="Synthetic Demo Workspace" />
              <span className="font-mono text-[11px] text-[#B9ADC9]">
                Avg MTTR: <strong className="text-[#42D6A0]">{metrics.avgResolutionMinutes}m</strong>
              </span>
            </div>
            <h2 className="mt-2 font-display text-xl font-bold text-[#F8F5FF] sm:text-2xl">
              AI Incident Triage &amp; Persistent Memory Command Centre
            </h2>
            <p className="mt-1 text-sm text-[#B9ADC9]">
              Every metric below is calculated live from the shared dataset ({metrics.totalIncidents} incidents,{' '}
              {metrics.knowledgeMemories} sample Hindsight memories). Investigate an incident to test Groq + Hindsight demo retention.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('investigate')}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#9255E9] to-[#D85BBD] px-4 py-2.5 text-sm font-semibold text-[#F8F5FF] shadow-[0_0_28px_-6px_rgba(146,85,233,0.85)] transition-transform hover:scale-[1.02] hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#55D6E5]"
            >
              <Sparkles className="h-4 w-4" />
              Investigate Incident
              <ArrowRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('incidents')}
              className="inline-flex items-center gap-2 rounded-xl border border-[#B995F5]/25 bg-[#171222]/80 px-4 py-2.5 text-sm font-medium text-[#F8F5FF] hover:border-[#9255E9]/55"
            >
              Explore Dataset
            </button>
          </div>
        </div>
      </GlassCard>

      {/* KPI Row */}
      <section aria-label="Key incident metrics" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <GlassCard key={kpi.label} hoverable className="p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-medium text-[#B9ADC9]">{kpi.label}</p>
                  <p className="mt-2 font-display text-3xl font-bold text-[#F8F5FF]">
                    <AnimatedCounter value={kpi.value} />
                  </p>
                </div>
                <div
                  className={`flex h-10 w-10 items-center justify-center rounded-xl border border-[#B995F5]/18 bg-gradient-to-br ${kpi.ring}`}
                >
                  <Icon className={`h-5 w-5 ${kpi.accent}`} />
                </div>
              </div>
              <p className="mt-3 text-[11px] text-[#B9ADC9]">{kpi.sub}</p>
            </GlassCard>
          );
        })}
      </section>

      {/* Charts Grid */}
      <section className="grid gap-5 lg:grid-cols-12">
        <GlassCard className="lg:col-span-7">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-base font-semibold text-[#F8F5FF]">
                Incident Trends Over Time
              </h3>
              <p className="text-xs text-[#B9ADC9]">
                Daily incident volume vs. resolved count from dataset timestamps
              </p>
            </div>
            <DemoBadge label="Live Calc" tone="cyan" />
          </div>
          <IncidentTrendsChart data={trends} />
        </GlassCard>

        <GlassCard className="lg:col-span-5">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-base font-semibold text-[#F8F5FF]">
                Severity Distribution
              </h3>
              <p className="text-xs text-[#B9ADC9]">Click a tier to filter Incident Explorer</p>
            </div>
          </div>
          <SeverityDonutChart
            data={severityData}
            onSelectSeverity={(severity) => onFilterIncidents({ severity })}
          />
        </GlassCard>
      </section>

      {/* Categories + Memory Activity + Recent Table */}
      <section className="grid gap-5 lg:grid-cols-12">
        <GlassCard className="lg:col-span-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="font-display text-base font-semibold text-[#F8F5FF]">
                Incident Categories
              </h3>
              <p className="text-xs text-[#B9ADC9]">
                Distribution across failure domains (click to filter)
              </p>
            </div>
          </div>
          <CategoryBreakdownChart
            data={categoryData}
            onSelectCategory={(category) => onFilterIncidents({ category })}
          />
        </GlassCard>

        <GlassCard className="lg:col-span-7">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-base font-semibold text-[#F8F5FF]">
                Recent Memory-Learning Activity
              </h3>
              <p className="text-xs text-[#B9ADC9]">
                Confirmed resolutions stored in sample Hindsight bank
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('memories')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#B995F5] hover:text-[#F8F5FF]"
            >
              Memory Explorer <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="space-y-3">
            {recentMemories.map((mem) => (
              <div
                key={mem.id}
                onClick={() => onNavigate('memories')}
                className="cursor-pointer rounded-xl border border-[#B995F5]/14 bg-[#171222]/70 p-3.5 transition-colors hover:border-[#9255E9]/45"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-[#55D6E5]">
                      {mem.id}
                    </span>
                    <span className="font-mono text-[11px] text-[#B9ADC9]">
                      from {mem.incidentId}
                    </span>
                    <DemoBadge label={mem.sourceLabel} />
                  </div>
                  <span className="font-mono text-[11px] text-[#42D6A0]">
                    {mem.confidenceScore === null
                      ? 'Engineer-confirmed'
                      : `${mem.confidenceScore}% confidence · ${mem.recallCount ?? 0} recalls`}
                  </span>
                </div>
                <p className="mt-1.5 text-sm font-medium text-[#F8F5FF]">{mem.title}</p>
                <p className="mt-1 line-clamp-1 text-xs text-[#B9ADC9]">
                  Resolution: {mem.confirmedResolution}
                </p>
              </div>
            ))}
          </div>
        </GlassCard>
      </section>

      {/* Recent Incident Activity Table */}
      <GlassCard>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-base font-semibold text-[#F8F5FF]">
              Recent Incident Activity
            </h3>
            <p className="text-xs text-[#B9ADC9]">
              Latest synthetic incidents — click any row to inspect timeline &amp; root cause
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('incidents')}
            className="inline-flex items-center gap-1 text-xs font-medium text-[#B995F5] hover:text-[#F8F5FF]"
          >
            Open Incident Explorer <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-xs">
            <thead>
              <tr className="border-b border-[#B995F5]/14 text-[11px] uppercase tracking-wider text-[#B9ADC9]">
                <th className="pb-3 font-semibold">ID</th>
                <th className="pb-3 font-semibold">Title</th>
                <th className="pb-3 font-semibold">Service</th>
                <th className="pb-3 font-semibold">Category</th>
                <th className="pb-3 font-semibold">Severity</th>
                <th className="pb-3 font-semibold">Status</th>
                <th className="pb-3 font-semibold">Created</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#B995F5]/10">
              {recentIncidents.map((inc) => (
                <tr
                  key={inc.id}
                  onClick={() => onSelectIncident(inc)}
                  className="cursor-pointer transition-colors hover:bg-[#2B2140]/55"
                >
                  <td className="py-3 pr-3 font-mono font-semibold text-[#55D6E5]">
                    {inc.id}
                  </td>
                  <td className="max-w-xs truncate py-3 pr-4 font-medium text-[#F8F5FF]">
                    {inc.title}
                  </td>
                  <td className="py-3 pr-3 font-mono text-[#B9ADC9]">{inc.service}</td>
                  <td className="py-3 pr-3 text-[#B9ADC9]">{inc.category}</td>
                  <td className="py-3 pr-3">
                    <SeverityBadge severity={inc.severity} />
                  </td>
                  <td className="py-3 pr-3">
                    <StatusBadge status={inc.status} />
                  </td>
                  <td className="py-3 font-mono text-[#B9ADC9]">
                    {formatShortDate(inc.createdAt)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </GlassCard>
    </div>
  );
}
