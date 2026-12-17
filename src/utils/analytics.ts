import { CATEGORIES, SEVERITIES } from '../data/incidents';
import {
  Incident,
  IncidentCategory,
  IncidentSeverity,
  MemoryRecord,
} from '../types/incident';

export interface OverviewMetrics {
  totalIncidents: number;
  openIncidents: number;
  investigatingIncidents: number;
  resolvedIncidents: number;
  criticalIncidents: number;
  knowledgeMemories: number;
  avgResolutionMinutes: number;
  resolutionRatePercent: number;
  memoryRetentionRatePercent: number;
}

export function computeOverviewMetrics(
  incidents: Incident[],
  memories: MemoryRecord[],
): OverviewMetrics {
  const totalIncidents = incidents.length;
  const openIncidents = incidents.filter((i) => i.status === 'Open').length;
  const investigatingIncidents = incidents.filter((i) => i.status === 'Investigating').length;
  const resolvedList = incidents.filter((i) => i.status === 'Resolved');
  const resolvedIncidents = resolvedList.length;
  const criticalIncidents = incidents.filter((i) => i.severity === 'Critical').length;
  const knowledgeMemories = memories.length;

  const timedResolved = resolvedList.filter((i) => typeof i.resolutionMinutes === 'number');
  const avgResolutionMinutes = timedResolved.length
    ? Math.round(
        timedResolved.reduce((acc, item) => acc + (item.resolutionMinutes ?? 0), 0) /
          timedResolved.length,
      )
    : 0;

  const resolutionRatePercent = totalIncidents
    ? Math.round((resolvedIncidents / totalIncidents) * 100)
    : 0;

  const retainedCount = incidents.filter((i) => i.memoryRetained).length;
  const memoryRetentionRatePercent = resolvedIncidents
    ? Math.round((retainedCount / resolvedIncidents) * 100)
    : 0;

  return {
    totalIncidents,
    openIncidents,
    investigatingIncidents,
    resolvedIncidents,
    criticalIncidents,
    knowledgeMemories,
    avgResolutionMinutes,
    resolutionRatePercent,
    memoryRetentionRatePercent,
  };
}

export interface SeverityStat {
  severity: IncidentSeverity;
  count: number;
  percentage: number;
  color: string;
}

const SEVERITY_COLORS: Record<IncidentSeverity, string> = {
  Critical: '#D85BBD',
  High: '#9255E9',
  Medium: '#55D6E5',
  Low: '#42D6A0',
};

export function computeSeverityDistribution(incidents: Incident[]): SeverityStat[] {
  const total = incidents.length || 1;
  return SEVERITIES.map((severity) => {
    const count = incidents.filter((i) => i.severity === severity).length;
    return {
      severity,
      count,
      percentage: Math.round((count / total) * 100),
      color: SEVERITY_COLORS[severity],
    };
  });
}

export interface CategoryStat {
  category: IncidentCategory;
  total: number;
  open: number;
  resolved: number;
}

export function computeCategoryBreakdown(incidents: Incident[]): CategoryStat[] {
  return CATEGORIES.map((category) => {
    const matching = incidents.filter((i) => i.category === category);
    return {
      category,
      total: matching.length,
      open: matching.filter((i) => i.status !== 'Resolved').length,
      resolved: matching.filter((i) => i.status === 'Resolved').length,
    };
  });
}

export interface DailyTrendPoint {
  dateKey: string;
  label: string;
  total: number;
  resolved: number;
  open: number;
}

export function computeDailyTrends(incidents: Incident[]): DailyTrendPoint[] {
  const map = new Map<string, { total: number; resolved: number; open: number }>();

  for (const incident of incidents) {
    const dateKey = incident.createdAt.slice(0, 10);
    const existing = map.get(dateKey) ?? { total: 0, resolved: 0, open: 0 };
    existing.total += 1;
    if (incident.status === 'Resolved') {
      existing.resolved += 1;
    } else {
      existing.open += 1;
    }
    map.set(dateKey, existing);
  }

  return Array.from(map.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([dateKey, counts]) => {
      const date = new Date(`${dateKey}T00:00:00Z`);
      const label = date.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        timeZone: 'UTC',
      });
      return {
        dateKey,
        label,
        ...counts,
      };
    });
}

export interface DataQualityMetrics {
  rootCauseCoverage: number;
  resolutionCoverage: number;
  evidenceCoverage: number;
  memoryLinkCoverage: number;
  overallScore: number;
}

export function computeDataQualityMetrics(incidents: Incident[]): DataQualityMetrics {
  const total = incidents.length || 1;
  const withRootCause = incidents.filter(
    (i) => Boolean(i.confirmedRootCause || i.suspectedRootCause),
  ).length;
  const resolved = incidents.filter((i) => i.status === 'Resolved');
  const resolvedWithNotes = resolved.filter((i) => Boolean(i.verifiedResolution)).length;
  const withEvidence = incidents.filter((i) => i.evidence.length > 0).length;
  const retained = incidents.filter((i) => i.memoryRetained).length;

  const rootCauseCoverage = Math.round((withRootCause / total) * 100);
  const resolutionCoverage = resolved.length
    ? Math.round((resolvedWithNotes / resolved.length) * 100)
    : 100;
  const evidenceCoverage = Math.round((withEvidence / total) * 100);
  const memoryLinkCoverage = resolved.length
    ? Math.round((retained / resolved.length) * 100)
    : 0;

  const overallScore = Math.round(
    (rootCauseCoverage + resolutionCoverage + evidenceCoverage + memoryLinkCoverage) / 4,
  );

  return {
    rootCauseCoverage,
    resolutionCoverage,
    evidenceCoverage,
    memoryLinkCoverage,
    overallScore,
  };
}

export function formatShortDate(iso: string): string {
  const date = new Date(iso);
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}
