import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  BrainCircuit,
  ChevronDown,
  Database,
  ExternalLink,
  Loader2,
  RefreshCw,
  Search,
  Sparkles,
} from 'lucide-react';
import { FormEvent, useMemo, useState } from 'react';
import { AnimatedCounter } from '../components/ui/AnimatedCounter';
import { DemoBadge, SeverityBadge } from '../components/ui/Badges';
import { GlassCard } from '../components/ui/GlassCard';
import { CATEGORIES } from '../data/incidents';
import { reflectMemoriesApi } from '../services/api';
import { Incident, IncidentCategory, MemoryRecord } from '../types/incident';
import { formatShortDate } from '../utils/analytics';

interface MemoryExplorerPageProps {
  memories: MemoryRecord[];
  incidents: Incident[];
  hindsightConnected: boolean;
  hindsightBankId: string;
  hindsightError?: string | null;
  onSearchLiveMemories: (query: string) => Promise<void>;
  onSelectIncident: (incident: Incident) => void;
}

export function MemoryExplorerPage({
  memories,
  incidents,
  hindsightConnected,
  hindsightBankId,
  hindsightError,
  onSearchLiveMemories,
  onSelectIncident,
}: MemoryExplorerPageProps) {
  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<IncidentCategory | 'All'>('All');
  const [expandedId, setExpandedId] = useState<string | null>(memories[0]?.id ?? null);
  const [isSearchingLive, setIsSearchingLive] = useState(false);

  // Hindsight Reflect state
  const [reflectPrompt, setReflectPrompt] = useState(
    'What recurring root causes and proven fixes exist across recent production incidents?',
  );
  const [isReflecting, setIsReflecting] = useState(false);
  const [reflectionText, setReflectionText] = useState<string | null>(null);
  const [reflectionError, setReflectionError] = useState<string | null>(null);

  const filteredMemories = useMemo(() => {
    const q = query.trim().toLowerCase();
    return memories
      .filter((mem) => {
        if (categoryFilter !== 'All' && mem.category !== categoryFilter) return false;
        if (!q) return true;
        return (
          mem.id.toLowerCase().includes(q) ||
          mem.title.toLowerCase().includes(q) ||
          mem.service.toLowerCase().includes(q) ||
          mem.rootCause.toLowerCase().includes(q) ||
          mem.confirmedResolution.toLowerCase().includes(q) ||
          mem.symptoms.some((s) => s.toLowerCase().includes(q))
        );
      })
      .sort((a, b) => b.retainedAt.localeCompare(a.retainedAt));
  }, [memories, query, categoryFilter]);

  const totalRecalls = useMemo(
    () => memories.reduce((acc, m) => acc + (m.recallCount ?? 0), 0),
    [memories],
  );

  const hasRecallStats = memories.some((m) => m.recallCount !== null);
  const avgConfidence = useMemo(() => {
    const scored = memories.filter((m) => m.confidenceScore !== null);
    if (!scored.length) return null;
    return Math.round(
      scored.reduce((acc, m) => acc + (m.confidenceScore ?? 0), 0) / scored.length,
    );
  }, [memories]);

  const handleLiveRecallSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setIsSearchingLive(true);
    await onSearchLiveMemories(query);
    setIsSearchingLive(false);
  };

  const handleReflect = async (e: FormEvent) => {
    e.preventDefault();
    if (!reflectPrompt.trim() || isReflecting) return;
    setIsReflecting(true);
    setReflectionError(null);
    const res = await reflectMemoriesApi(reflectPrompt.trim());
    if (res.connected && res.reflection) {
      setReflectionText(res.reflection);
    } else {
      setReflectionText(null);
      setReflectionError(res.error || 'Hindsight reflect is unavailable.');
    }
    setIsReflecting(false);
  };

  return (
    <div className="space-y-6">
      {/* Memory Bank Status Banner */}
      <GlassCard className="border-[#9255E9]/30 bg-gradient-to-r from-[#20192E]/95 via-[#2B2140]/75 to-[#171222]/95">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div className="max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <DemoBadge
                label={
                  hindsightConnected
                    ? `Live Hindsight Connected · Bank ${hindsightBankId}`
                    : 'Sample Memory Data — Hindsight Backend Not Connected'
                }
                tone={hindsightConnected ? 'cyan' : 'amber'}
              />
            </div>
            <h2 className="mt-2 font-display text-xl font-bold text-[#F8F5FF]">
              Hindsight Persistent Memory Bank
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[#B9ADC9]">
              {hindsightConnected ? (
                <>
                  Displaying live memories recalled from Hindsight bank{' '}
                  <code className="text-[#55D6E5]">{hindsightBankId}</code>. Confirmed incidents from Investigate Incident are retained directly into this bank.
                </>
              ) : (
                <>
                  Confirmed incident resolutions are indexed as structured memories (symptoms → root cause → verified fix). Because Hindsight is not connected ({hindsightError || 'configure HINDSIGHT_API_URL'}), records below are{' '}
                  <strong className="text-[#F8F5FF]">sample fallback memories</strong>.
                </>
              )}
            </p>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-xl border border-[#B995F5]/16 bg-[#171222]/85 px-3.5 py-2.5 text-center">
              <p className="text-[11px] text-[#B9ADC9]">Retained</p>
              <p className="mt-0.5 font-display text-xl font-bold text-[#F8F5FF]">
                <AnimatedCounter value={memories.length} />
              </p>
            </div>
            <div className="rounded-xl border border-[#B995F5]/16 bg-[#171222]/85 px-3.5 py-2.5 text-center">
              <p className="text-[11px] text-[#B9ADC9]">Recalls</p>
              <p className="mt-0.5 font-display text-xl font-bold text-[#55D6E5]">
                {hasRecallStats ? <AnimatedCounter value={totalRecalls} /> : '—'}
              </p>
            </div>
            <div className="rounded-xl border border-[#B995F5]/16 bg-[#171222]/85 px-3.5 py-2.5 text-center">
              <p className="text-[11px] text-[#B9ADC9]">Avg Conf.</p>
              <p className="mt-0.5 font-display text-xl font-bold text-[#42D6A0]">
                {avgConfidence === null ? '—' : <AnimatedCounter value={avgConfidence} suffix="%" />}
              </p>
            </div>
          </div>
        </div>
      </GlassCard>

      {/* Search & Filter + Hindsight Recall/Reflect */}
      <div className="grid gap-4 lg:grid-cols-12">
        <GlassCard className="p-4 lg:col-span-7">
          <form onSubmit={handleLiveRecallSubmit} className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#B9ADC9]" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search memory bank by symptom, root cause, service, or resolution..."
                aria-label="Search Hindsight memory bank"
                className="w-full rounded-xl border border-[#B995F5]/20 bg-[#171222]/90 py-2 pl-9 pr-3 text-xs text-[#F8F5FF] placeholder:text-[#B9ADC9]/60 focus:border-[#9255E9] focus:outline-none"
              />
            </div>
            <select
              aria-label="Filter memories by category"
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
            <button
              type="submit"
              disabled={isSearchingLive}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#55D6E5]/35 bg-[#55D6E5]/15 px-3 py-2 text-xs font-semibold text-[#9CF0FA] hover:bg-[#55D6E5]/25 disabled:opacity-60"
            >
              {isSearchingLive ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <RefreshCw className="h-3.5 w-3.5" />
              )}
              Recall
            </button>
          </form>
        </GlassCard>

        <GlassCard className="p-4 lg:col-span-5">
          <form onSubmit={handleReflect} className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <input
              type="text"
              value={reflectPrompt}
              onChange={(e) => setReflectPrompt(e.target.value)}
              aria-label="Hindsight reflect prompt"
              placeholder="Ask Hindsight to reflect across memories..."
              className="flex-1 rounded-xl border border-[#B995F5]/20 bg-[#171222]/90 px-3 py-2 text-xs text-[#F8F5FF] focus:border-[#9255E9] focus:outline-none"
            />
            <button
              type="submit"
              disabled={isReflecting}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#9255E9] to-[#D85BBD] px-3.5 py-2 text-xs font-semibold text-[#F8F5FF] hover:brightness-110 disabled:opacity-60"
            >
              {isReflecting ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" />
              )}
              Reflect
            </button>
          </form>
          {reflectionError && (
            <p className="mt-2 flex items-center gap-1.5 text-[11px] text-[#F6B4E8]">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-[#D85BBD]" />
              {reflectionError}
            </p>
          )}
          {reflectionText && (
            <div className="mt-3 rounded-xl border border-[#55D6E5]/30 bg-[#171222]/85 p-3 text-xs text-[#F8F5FF]">
              <p className="mb-1 font-mono text-[10px] uppercase text-[#55D6E5]">
                Hindsight Reflection ({hindsightBankId})
              </p>
              <p className="whitespace-pre-line leading-relaxed">{reflectionText}</p>
            </div>
          )}
        </GlassCard>
      </div>

      {/* Main Grid: Retrieved Memory Cards + Visual Memory-Learning Timeline */}
      <div className="grid gap-6 xl:grid-cols-12">
        <div className="space-y-4 xl:col-span-8">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-sm font-bold uppercase tracking-wider text-[#B9ADC9]">
              Retrieved Incident Memories ({filteredMemories.length})
            </h3>
            <span className="text-[11px] text-[#B9ADC9]">Click a card to expand full context</span>
          </div>

          {filteredMemories.length === 0 ? (
            <GlassCard className="py-12 text-center text-sm text-[#B9ADC9]">
              {hindsightConnected
                ? `No memories found in Hindsight bank "${hindsightBankId}" for "${query || 'this filter'}". Confirm an incident in Investigate Incident to retain your first live memory!`
                : `No sample memories match "${query}".`}
            </GlassCard>
          ) : (
            filteredMemories.map((mem) => {
              const isOpen = expandedId === mem.id;
              const linkedIncident = incidents.find((i) => i.id === mem.incidentId);

              return (
                <GlassCard key={mem.id} hoverable className="overflow-hidden p-0">
                  <button
                    type="button"
                    onClick={() => setExpandedId(isOpen ? null : mem.id)}
                    className="flex w-full items-start justify-between gap-3 p-4 text-left"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-[#55D6E5]">
                          {mem.id}
                        </span>
                        <SeverityBadge severity={mem.severity} />
                        <DemoBadge
                          label={mem.sourceLabel}
                          tone={
                            mem.sourceLabel === 'Hindsight Recall' ||
                            mem.sourceLabel === 'Session Confirmed (Demo)'
                              ? 'cyan'
                              : 'lavender'
                          }
                        />
                        <span className="font-mono text-[11px] text-[#B9ADC9]">
                          {mem.service}
                        </span>
                      </div>
                      <h4 className="mt-2 font-display text-sm font-bold text-[#F8F5FF] sm:text-base">
                        {mem.title}
                      </h4>
                      <p className="mt-1 line-clamp-1 text-xs text-[#B9ADC9]">
                        <strong className="text-[#B995F5]">Root Cause:</strong> {mem.rootCause}
                      </p>
                    </div>

                    <div className="flex shrink-0 items-center gap-3">
                      <div className="hidden text-right sm:block">
                        <p className="font-mono text-xs font-bold text-[#42D6A0]">
                          {mem.confidenceScore === null
                            ? 'Engineer-confirmed'
                            : `${mem.confidenceScore}% conf`}
                        </p>
                        {mem.recallCount !== null && (
                          <p className="font-mono text-[10px] text-[#B9ADC9]">
                            {mem.recallCount} recalls
                          </p>
                        )}
                      </div>
                      <ChevronDown
                        className={`h-4 w-4 text-[#B9ADC9] transition-transform ${
                          isOpen ? 'rotate-180 text-[#F8F5FF]' : ''
                        }`}
                      />
                    </div>
                  </button>

                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.22 }}
                        className="overflow-hidden border-t border-[#B995F5]/14 bg-[#171222]/65"
                      >
                        <div className="space-y-3 p-4 text-xs">
                          <div>
                            <p className="font-semibold uppercase tracking-wider text-[#55D6E5]">
                              Observed Symptoms
                            </p>
                            <ul className="mt-1.5 space-y-1 text-[#F8F5FF]">
                              {mem.symptoms.map((sym, i) => (
                                <li key={i} className="flex items-start gap-2">
                                  <span className="text-[#55D6E5]">•</span>
                                  <span>{sym}</span>
                                </li>
                              ))}
                            </ul>
                          </div>

                          <div className="grid gap-3 md:grid-cols-2">
                            <div className="rounded-xl border border-[#B995F5]/14 bg-[#20192E]/80 p-3">
                              <p className="font-semibold text-[#B995F5]">Confirmed Root Cause</p>
                              <p className="mt-1 leading-relaxed text-[#F8F5FF]">
                                {mem.rootCause}
                              </p>
                            </div>
                            <div className="rounded-xl border border-[#42D6A0]/20 bg-[#20192E]/80 p-3">
                              <p className="font-semibold text-[#42D6A0]">Confirmed Resolution</p>
                              <p className="mt-1 leading-relaxed text-[#F8F5FF]">
                                {mem.confirmedResolution}
                              </p>
                            </div>
                          </div>

                          {mem.attemptedFixes && mem.attemptedFixes.length > 0 && (
                            <div className="rounded-xl border border-[#B995F5]/14 bg-[#20192E]/60 p-3">
                              <p className="font-semibold text-[#B9ADC9]">Attempted Fixes</p>
                              <p className="mt-1 text-[#F8F5FF]">
                                {mem.attemptedFixes.join(' · ')}
                              </p>
                            </div>
                          )}

                          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-[#B9ADC9]">
                            <span>
                              Retained: <span className="font-mono">{formatShortDate(mem.retainedAt)}</span>
                            </span>
                            {linkedIncident && (
                              <button
                                type="button"
                                onClick={() => onSelectIncident(linkedIncident)}
                                className="inline-flex items-center gap-1 rounded-lg border border-[#B995F5]/25 bg-[#2B2140] px-2.5 py-1 font-mono text-[11px] font-medium text-[#F8F5FF] hover:border-[#9255E9]"
                              >
                                Source: {linkedIncident.id}
                                <ExternalLink className="h-3 w-3" />
                              </button>
                            )}
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </GlassCard>
              );
            })
          )}
        </div>

        {/* Visual Memory-Learning Timeline */}
        <div className="xl:col-span-4">
          <GlassCard className="sticky top-24">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <BrainCircuit className="h-4 w-4 text-[#B995F5]" />
                <h3 className="font-display text-sm font-bold text-[#F8F5FF]">
                  Memory-Learning Timeline
                </h3>
              </div>
              <DemoBadge
                label={hindsightConnected ? 'Hindsight Live' : 'Sample Feed'}
                tone={hindsightConnected ? 'cyan' : 'lavender'}
              />
            </div>

            <div className="mb-4 rounded-xl border border-[#B995F5]/14 bg-[#171222]/75 p-3 text-[11px] text-[#B9ADC9]">
              <div className="flex items-center gap-2 font-semibold text-[#F8F5FF]">
                <Database className="h-3.5 w-3.5 text-[#55D6E5]" />
                Retention Loop Activity
              </div>
              <p className="mt-1">
                Each node represents an engineer-confirmed incident stored for future Groq triage recall.
              </p>
            </div>

            <ol className="max-h-[540px] space-y-4 overflow-y-auto border-l border-[#9255E9]/35 pl-4 pr-1">
              {filteredMemories.map((mem, idx) => (
                <motion.li
                  key={mem.id}
                  initial={{ opacity: 0, x: -6 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: idx * 0.03 }}
                  className="relative"
                >
                  <span
                    className={`absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full border border-[#171222] ${
                      !mem.isDemo
                        ? 'bg-[#42D6A0] shadow-[0_0_10px_#42D6A0]'
                        : 'bg-[#9255E9]'
                    }`}
                  />
                  <div className="rounded-xl border border-[#B995F5]/12 bg-[#171222]/70 p-3">
                    <div className="flex items-center justify-between gap-2 font-mono text-[10px]">
                      <span className="text-[#55D6E5]">{mem.id} ← {mem.incidentId}</span>
                      <span className="text-[#B9ADC9]">{formatShortDate(mem.retainedAt)}</span>
                    </div>
                    <p className="mt-1 text-xs font-semibold text-[#F8F5FF]">{mem.title}</p>
                    <div className="mt-1.5 flex items-center gap-2 text-[10px] text-[#42D6A0]">
                      <Sparkles className="h-3 w-3" />
                      <span>{mem.category}{mem.confidenceScore === null ? ' · Engineer-confirmed' : ` · ${mem.confidenceScore}% confidence`}</span>
                    </div>
                  </div>
                </motion.li>
              ))}
            </ol>
          </GlassCard>
        </div>
      </div>
    </div>
  );
}
