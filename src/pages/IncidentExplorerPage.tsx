import { ArrowUpDown, Eye, Filter, RotateCcw, Search, Sparkles } from 'lucide-react';
import { useMemo, useState } from 'react';
import { DemoBadge, SeverityBadge, StatusBadge } from '../components/ui/Badges';
import { GlassCard } from '../components/ui/GlassCard';
import { CATEGORIES, SERVICES, SEVERITIES } from '../data/incidents';
import {
  Incident,
  IncidentCategory,
  IncidentSeverity,
  IncidentStatus,
} from '../types/incident';
import { formatShortDate } from '../utils/analytics';

type SortField = 'createdAt' | 'id' | 'severity' | 'status';

const SEVERITY_RANK: Record<IncidentSeverity, number> = {
  Critical: 4,
  High: 3,
  Medium: 2,
  Low: 1,
};

interface IncidentExplorerPageProps {
  incidents: Incident[];
  initialSeverityFilter?: IncidentSeverity | 'All';
  initialCategoryFilter?: IncidentCategory | 'All';
  onSelectIncident: (incident: Incident) => void;
  onInvestigateIncident: (incident: Incident) => void;
}

export function IncidentExplorerPage({
  incidents,
  initialSeverityFilter = 'All',
  initialCategoryFilter = 'All',
  onSelectIncident,
  onInvestigateIncident,
}: IncidentExplorerPageProps) {
  const [search, setSearch] = useState('');
  const [severityFilter, setSeverityFilter] = useState<IncidentSeverity | 'All'>(
    initialSeverityFilter,
  );
  const [statusFilter, setStatusFilter] = useState<IncidentStatus | 'All'>('All');
  const [categoryFilter, setCategoryFilter] = useState<IncidentCategory | 'All'>(
    initialCategoryFilter,
  );
  const [serviceFilter, setServiceFilter] = useState<string>('All');
  const [sortField, setSortField] = useState<SortField>('createdAt');
  const [sortDesc, setSortDesc] = useState(true);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return incidents
      .filter((inc) => {
        if (severityFilter !== 'All' && inc.severity !== severityFilter) return false;
        if (statusFilter !== 'All' && inc.status !== statusFilter) return false;
        if (categoryFilter !== 'All' && inc.category !== categoryFilter) return false;
        if (serviceFilter !== 'All' && inc.service !== serviceFilter) return false;
        if (q) {
          const hay = `${inc.id} ${inc.title} ${inc.service} ${inc.category} ${inc.tags.join(' ')}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        let cmp = 0;
        if (sortField === 'createdAt') cmp = a.createdAt.localeCompare(b.createdAt);
        else if (sortField === 'id') cmp = a.id.localeCompare(b.id);
        else if (sortField === 'severity')
          cmp = SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity];
        else cmp = a.status.localeCompare(b.status);
        return sortDesc ? -cmp : cmp;
      });
  }, [
    incidents,
    search,
    severityFilter,
    statusFilter,
    categoryFilter,
    serviceFilter,
    sortField,
    sortDesc,
  ]);

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDesc((prev) => !prev);
    } else {
      setSortField(field);
      setSortDesc(true);
    }
  };

  const resetFilters = () => {
    setSearch('');
    setSeverityFilter('All');
    setStatusFilter('All');
    setCategoryFilter('All');
    setServiceFilter('All');
  };

  return (
    <div className="space-y-5">
      {/* Filter Toolbar */}
      <GlassCard className="p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Filter className="h-4 w-4 text-[#B995F5]" />
            <span className="text-xs font-semibold uppercase tracking-wider text-[#F8F5FF]">
              Synthetic Incident Dataset ({filtered.length} of {incidents.length} shown)
            </span>
            <DemoBadge label="Synthetic Demo Data" />
          </div>
          <button
            type="button"
            onClick={resetFilters}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#B995F5]/20 bg-[#171222] px-2.5 py-1 text-xs text-[#B9ADC9] hover:text-[#F8F5FF]"
          >
            <RotateCcw className="h-3 w-3" />
            Reset Filters
          </button>
        </div>

        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-5">
          <div className="relative xl:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#B9ADC9]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search ID, title, service, or tag..."
              aria-label="Filter incidents by keyword"
              className="w-full rounded-xl border border-[#B995F5]/20 bg-[#171222]/90 py-2 pl-9 pr-3 text-xs text-[#F8F5FF] placeholder:text-[#B9ADC9]/60 focus:border-[#9255E9] focus:outline-none"
            />
          </div>

          <select
            aria-label="Filter by severity"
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
            aria-label="Filter by category"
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

          <div className="grid grid-cols-2 gap-2">
            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as IncidentStatus | 'All')}
              className="rounded-xl border border-[#B995F5]/20 bg-[#171222]/90 px-2.5 py-2 text-xs text-[#F8F5FF] focus:border-[#9255E9] focus:outline-none"
            >
              <option value="All">All Statuses</option>
              <option value="Open">Open</option>
              <option value="Investigating">Investigating</option>
              <option value="Resolved">Resolved</option>
            </select>

            <select
              aria-label="Filter by service"
              value={serviceFilter}
              onChange={(e) => setServiceFilter(e.target.value)}
              className="rounded-xl border border-[#B995F5]/20 bg-[#171222]/90 px-2.5 py-2 text-xs text-[#F8F5FF] focus:border-[#9255E9] focus:outline-none"
            >
              <option value="All">All Services</option>
              {SERVICES.map((svc) => (
                <option key={svc} value={svc}>
                  {svc}
                </option>
              ))}
            </select>
          </div>
        </div>
      </GlassCard>

      {/* Table */}
      <GlassCard className="p-0 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[880px] text-left text-xs">
            <thead>
              <tr className="border-b border-[#B995F5]/14 bg-[#171222]/75 text-[11px] uppercase tracking-wider text-[#B9ADC9]">
                <th className="px-4 py-3.5">
                  <button
                    type="button"
                    onClick={() => toggleSort('id')}
                    className="inline-flex items-center gap-1 font-semibold hover:text-[#F8F5FF]"
                  >
                    ID <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-4 py-3.5 font-semibold">Incident Title</th>
                <th className="px-4 py-3.5 font-semibold">Service</th>
                <th className="px-4 py-3.5 font-semibold">Category</th>
                <th className="px-4 py-3.5">
                  <button
                    type="button"
                    onClick={() => toggleSort('severity')}
                    className="inline-flex items-center gap-1 font-semibold hover:text-[#F8F5FF]"
                  >
                    Severity <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-4 py-3.5">
                  <button
                    type="button"
                    onClick={() => toggleSort('status')}
                    className="inline-flex items-center gap-1 font-semibold hover:text-[#F8F5FF]"
                  >
                    Status <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-4 py-3.5">
                  <button
                    type="button"
                    onClick={() => toggleSort('createdAt')}
                    className="inline-flex items-center gap-1 font-semibold hover:text-[#F8F5FF]"
                  >
                    Created <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-4 py-3.5 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#B995F5]/10">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-12 text-center text-sm text-[#B9ADC9]">
                    No synthetic incidents match your current filter selection.
                  </td>
                </tr>
              ) : (
                filtered.map((inc) => (
                  <tr
                    key={inc.id}
                    onClick={() => onSelectIncident(inc)}
                    className="cursor-pointer transition-colors hover:bg-[#2B2140]/55"
                  >
                    <td className="px-4 py-3.5 font-mono font-semibold text-[#55D6E5]">
                      {inc.id}
                    </td>
                    <td className="max-w-xs px-4 py-3.5">
                      <p className="truncate font-medium text-[#F8F5FF]">{inc.title}</p>
                      <p className="mt-0.5 truncate text-[11px] text-[#B9ADC9]">
                        {inc.suspectedRootCause}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 font-mono text-[#B9ADC9]">{inc.service}</td>
                    <td className="px-4 py-3.5 text-[#B9ADC9]">{inc.category}</td>
                    <td className="px-4 py-3.5">
                      <SeverityBadge severity={inc.severity} />
                    </td>
                    <td className="px-4 py-3.5">
                      <StatusBadge status={inc.status} />
                    </td>
                    <td className="px-4 py-3.5 font-mono text-[#B9ADC9]">
                      {formatShortDate(inc.createdAt)}
                    </td>
                    <td
                      className="px-4 py-3.5 text-right"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onSelectIncident(inc)}
                          aria-label={`Inspect ${inc.id}`}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#B995F5]/20 bg-[#171222] px-2.5 py-1 text-[11px] font-medium text-[#F8F5FF] hover:border-[#9255E9]"
                        >
                          <Eye className="h-3 w-3" />
                          Inspect
                        </button>
                        <button
                          type="button"
                          onClick={() => onInvestigateIncident(inc)}
                          aria-label={`Investigate ${inc.id} with AI`}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#9255E9]/40 bg-[#9255E9]/20 px-2.5 py-1 text-[11px] font-medium text-[#D9C6FF] hover:bg-[#9255E9]/35"
                        >
                          <Sparkles className="h-3 w-3" />
                          AI
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </GlassCard>
    </div>
  );
}
