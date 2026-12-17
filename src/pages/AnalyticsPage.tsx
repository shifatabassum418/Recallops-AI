import { motion } from 'framer-motion';
import {
  CheckCircle2,
  Clock,
  Download,
  Filter,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  CategoryBreakdownChart,
  IncidentTrendsChart,
  SeverityDonutChart,
} from '../components/charts/IncidentCharts';
import { AnimatedCounter } from '../components/ui/AnimatedCounter';
import { DemoBadge } from '../components/ui/Badges';
import { GlassCard } from '../components/ui/GlassCard';
import { CATEGORIES, SEVERITIES } from '../data/incidents';
import {
  Incident,
  IncidentCategory,
  IncidentSeverity,
  MemoryRecord,
} from '../types/incident';
import {
  computeCategoryBreakdown,
  computeDailyTrends,
  computeDataQualityMetrics,
  computeOverviewMetrics,
  computeSeverityDistribution,
} from '../utils/analytics';

interface AnalyticsPageProps {
  incidents: Incident[];
  memories: MemoryRecord[];
  onExportSuccess: (format: string) => void;
}

export function AnalyticsPage({
  incidents,
  memories,
  onExportSuccess,
}: AnalyticsPageProps) {
  const [severityFilter, setSeverityFilter] = useState<IncidentSeverity | 'All'>('All');
  const [categoryFilter, setCategoryFilter] = useState<IncidentCategory | 'All'>('All');
  const [statusScope, setStatusScope] = useState<'All' | 'Resolved' | 'Active'>('All');

  const filteredIncidents = useMemo(() => {
    return incidents.filter((inc) => {
      if (severityFilter !== 'All' && inc.severity !== severityFilter) return false;
      if (categoryFilter !== 'All' && inc.category !== categoryFilter) return false;
      if (statusScope === 'Resolved' && inc.status !== 'Resolved') return false;
      if (statusScope === 'Active' && inc.status === 'Resolved') return false;
      return true;
    });
  }, [incidents, severityFilter, categoryFilter, statusScope]);

  const filteredMemories = useMemo(() => {
    const ids = new Set(filteredIncidents.map((i) => i.id));
    return memories.filter((m) => ids.has(m.incidentId));
  }, [filteredIncidents, memories]);

  const metrics = computeOverviewMetrics(filteredIncidents, filteredMemories);
  const severityDist = computeSeverityDistribution(filteredIncidents);
  const categoryDist = computeCategoryBreakdown(filteredIncidents);
  const trends = computeDailyTrends(filteredIncidents);
  const quality = computeDataQualityMetrics(filteredIncidents);

  const resolutionStats = useMemo(() => {
    const durations = filteredIncidents
      .map((i) => i.resolutionMinutes)
      .filter((m): m is number => typeof m === 'number');
    if (!durations.length) {
      return { fastest: 0, slowest: 0, median: 0 };
    }
    const sorted = [...durations].sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    return {
      fastest: sorted[0],
      slowest: sorted[sorted.length - 1],
      median: sorted[mid],
    };
  }, [filteredIncidents]);

  const handleExportJson = () => {
    const payload = {
      generatedAt: new Date().toISOString(),
      mode: 'synthetic_demo_dataset',
      filters: { severityFilter, categoryFilter, statusScope },
      metrics,
      dataQuality: quality,
      incidents: filteredIncidents,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `recallops-analytics-report.json`;
    anchor.click();
    URL.revokeObjectURL(url);
    onExportSuccess('JSON');
  };

  const activeCount = metrics.openIncidents + metrics.investigatingIncidents;
  const resolvedPct = metrics.totalIncidents
    ? Math.round((metrics.resolvedIncidents / metrics.totalIncidents) * 100)
    : 0;

  return (
    <div className="space-y-6">
      {/* Filter & Export Header */}
      <GlassCard className="p-4">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div className="flex flex-wrap items-center gap-2.5">
            <Filter className="h-4 w-4 text-[#B995F5]" />
            <span className="text-xs font-semibold text-[#F8F5FF]">
              Computed from {filteredIncidents.length} matching incident(s)
            </span>
            <DemoBadge label="Dynamic Dataset Calc" tone="cyan" />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              aria-label="Analytics severity filter"
              value={severityFilter}
              onChange={(e) => setSeverityFilter(e.target.value as IncidentSeverity | 'All')}
              className="rounded-xl border border-[#B995F5]/20 bg-[#171222]/90 px-3 py-2 text-xs text-[#F8F5FF] focus:border-[#9255E9] focus:outline-none"
            >
              <option value="All">All Severities</option>
              {SEVERITIES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>

            <select
              aria-label="Analytics category filter"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as IncidentCategory | 'All')}
              className="rounded-xl border border-[#B995F5]/20 bg-[#171222]/90 px-3 py-2 text-xs text-[#F8F5FF] focus:border-[#9255E9] focus:outline-none"
            >
              <option value="All">All Categories</option>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <select
              aria-label="Analytics status filter"
              value={statusScope}
              onChange={(e) =>
                setStatusScope(e.target.value as 'All' | 'Resolved' | 'Active')
              }
              className="rounded-xl border border-[#B995F5]/20 bg-[#171222]/90 px-3 py-2 text-xs text-[#F8F5FF] focus:border-[#9255E9] focus:outline-none"
            >
              <option value="All">All Statuses</option>
              <option value="Resolved">Resolved Only</option>
              <option value="Active">Open &amp; Investigating</option>
            </select>

            <button
              type="button"
              onClick={handleExportJson}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#9255E9] to-[#D85BBD] px-3.5 py-2 text-xs font-semibold text-[#F8F5FF] hover:brightness-110"
            >
              <Download className="h-3.5 w-3.5" />
              Export Report
            </button>
          </div>
        </div>
      </GlassCard>

      {/* Top Stat Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <GlassCard hoverable>
          <p className="text-xs text-[#B9ADC9]">Filtered Incidents</p>
          <p className="mt-2 font-display text-3xl font-bold text-[#F8F5FF]">
            <AnimatedCounter value={metrics.totalIncidents} />
          </p>
          <p className="mt-2 text-[11px] text-[#B9ADC9]">
            {metrics.criticalIncidents} Critical · {activeCount} Active
          </p>
        </GlassCard>

        <GlassCard hoverable>
          <p className="text-xs text-[#B9ADC9]">Resolved vs Open</p>
          <p className="mt-2 font-display text-3xl font-bold text-[#42D6A0]">
            <AnimatedCounter value={resolvedPct} suffix="%" />
          </p>
          <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-[#171222]">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${resolvedPct}%` }}
              transition={{ duration: 0.6 }}
              className="h-full rounded-full bg-gradient-to-r from-[#42D6A0] to-[#55D6E5]"
            />
          </div>
          <p className="mt-1.5 text-[11px] text-[#B9ADC9]">
            {metrics.resolvedIncidents} resolved / {activeCount} open or investigating
          </p>
        </GlassCard>

        <GlassCard hoverable>
          <div className="flex items-center justify-between">
            <p className="text-xs text-[#B9ADC9]">Mean Time to Resolve</p>
            <Clock className="h-4 w-4 text-[#55D6E5]" />
          </div>
          <p className="mt-2 font-display text-3xl font-bold text-[#55D6E5]">
            <AnimatedCounter value={metrics.avgResolutionMinutes} suffix="m" />
          </p>
          <p className="mt-2 text-[11px] text-[#B9ADC9]">
            Median {resolutionStats.median}m · Range {resolutionStats.fastest}m–
            {resolutionStats.slowest}m
          </p>
        </GlassCard>

        <GlassCard hoverable>
          <div className="flex items-center justify-between">
            <p className="text-xs text-[#B9ADC9]">Dataset Quality Score</p>
            <ShieldCheck className="h-4 w-4 text-[#B995F5]" />
          </div>
          <p className="mt-2 font-display text-3xl font-bold text-[#B995F5]">
            <AnimatedCounter value={quality.overallScore} suffix="%" />
          </p>
          <p className="mt-2 text-[11px] text-[#B9ADC9]">
            Root cause, resolution, evidence &amp; memory links
          </p>
        </GlassCard>
      </div>

      {/* Trend + Severity */}
      <div className="grid gap-5 lg:grid-cols-12">
        <GlassCard className="lg:col-span-7">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h3 className="font-display text-base font-semibold text-[#F8F5FF]">
                Incident Trends Over Time
              </h3>
              <p className="text-xs text-[#B9ADC9]">
                Chronological volume &amp; resolution rate
              </p>
            </div>
            <TrendingUp className="h-4 w-4 text-[#55D6E5]" />
          </div>
          <IncidentTrendsChart data={trends} />
        </GlassCard>

        <GlassCard className="lg:col-span-5">
          <div className="mb-4">
            <h3 className="font-display text-base font-semibold text-[#F8F5FF]">
              Severity Distribution
            </h3>
            <p className="text-xs text-[#B9ADC9]">
              Click a severity tier to toggle filter
            </p>
          </div>
          <SeverityDonutChart
            data={severityDist}
            onSelectSeverity={(sev) =>
              setSeverityFilter((prev) => (prev === sev ? 'All' : sev))
            }
          />
        </GlassCard>
      </div>

      {/* Category Breakdown + Data Quality & Resolution Metrics */}
      <div className="grid gap-5 lg:grid-cols-12">
        <GlassCard className="lg:col-span-6">
          <div className="mb-4">
            <h3 className="font-display text-base font-semibold text-[#F8F5FF]">
              Incidents by Category
            </h3>
            <p className="text-xs text-[#B9ADC9]">
              Click a category bar to filter analytics
            </p>
          </div>
          <CategoryBreakdownChart
            data={categoryDist}
            onSelectCategory={(cat) =>
              setCategoryFilter((prev) => (prev === cat ? 'All' : cat))
            }
          />
        </GlassCard>

        <GlassCard className="lg:col-span-6">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="font-display text-base font-semibold text-[#F8F5FF]">
                Data Quality &amp; Resolution Governance
              </h3>
              <p className="text-xs text-[#B9ADC9]">
                Completeness checks across the active synthetic dataset
              </p>
            </div>
            <CheckCircle2 className="h-4 w-4 text-[#42D6A0]" />
          </div>

          <div className="space-y-4">
            {[
              {
                label: 'Root Cause Documented',
                value: quality.rootCauseCoverage,
                color: 'from-[#9255E9] to-[#B995F5]',
              },
              {
                label: 'Verified Resolution on Resolved Incidents',
                value: quality.resolutionCoverage,
                color: 'from-[#42D6A0] to-[#55D6E5]',
              },
              {
                label: 'Telemetry Evidence Attached',
                value: quality.evidenceCoverage,
                color: 'from-[#55D6E5] to-[#9255E9]',
              },
              {
                label: 'Resolved Incidents Retained to Memory',
                value: quality.memoryLinkCoverage,
                color: 'from-[#D85BBD] to-[#9255E9]',
              },
            ].map((bar) => (
              <div key={bar.label}>
                <div className="mb-1.5 flex items-center justify-between text-xs">
                  <span className="text-[#F8F5FF]">{bar.label}</span>
                  <span className="font-mono font-semibold text-[#B995F5]">
                    {bar.value}%
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#171222]">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${bar.value}%` }}
                    transition={{ duration: 0.55 }}
                    className={`h-full rounded-full bg-gradient-to-r ${bar.color}`}
                  />
                </div>
              </div>
            ))}
          </div>
        </GlassCard>
      </div>
    </div>
  );
}
