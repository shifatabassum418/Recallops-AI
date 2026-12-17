import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  BrainCircuit,
  CheckCircle2,
  ChevronDown,
  Menu,
  RefreshCw,
  Search,
  ServerOff,
  Sparkles,
  User,
  WifiOff,
} from 'lucide-react';
import {
  Incident,
  MemoryRecord,
  PageId,
  ServiceConnectionState,
} from '../../types/incident';
import { formatShortDate } from '../../utils/analytics';
import { DemoBadge } from '../ui/Badges';

const PAGE_TITLES: Record<PageId, { title: string; subtitle: string }> = {
  overview: {
    title: 'Incident Command Overview',
    subtitle: 'Real-time operational metrics computed from shared workspace state',
  },
  investigate: {
    title: 'Investigate Incident',
    subtitle: 'Groq symptom analysis & Hindsight recall workflow',
  },
  incidents: {
    title: 'Incident Explorer',
    subtitle: 'Search, filter, sort, and inspect incident timelines',
  },
  memories: {
    title: 'Memory Explorer',
    subtitle: 'Hindsight persistent memory bank & learning timeline',
  },
  analytics: {
    title: 'Analytics & Reports',
    subtitle: 'Live aggregations, resolution stats, and data quality coverage',
  },
  workspaces: {
    title: 'Team Workspaces',
    subtitle: 'Core AI & Memory, Incident Data, and Analytics workstreams',
  },
};

interface TopNavProps {
  activePage: PageId;
  onOpenMobileMenu: () => void;
  incidents: Incident[];
  memories: MemoryRecord[];
  connections: ServiceConnectionState;
  onRefreshHealth?: () => void;
  onSelectIncident: (incident: Incident) => void;
  onNavigate: (page: PageId) => void;
}

export function TopNav({
  activePage,
  onOpenMobileMenu,
  incidents,
  memories,
  connections,
  onRefreshHealth,
  onSelectIncident,
  onNavigate,
}: TopNavProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [statusOpen, setStatusOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
        setSearchOpen(true);
      }
      if (e.key === 'Escape') {
        setSearchOpen(false);
        setNotifOpen(false);
        setStatusOpen(false);
        setProfileOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return { incidents: [], memories: [] };
    return {
      incidents: incidents
        .filter(
          (i) =>
            i.id.toLowerCase().includes(q) ||
            i.title.toLowerCase().includes(q) ||
            i.service.toLowerCase().includes(q) ||
            i.category.toLowerCase().includes(q),
        )
        .slice(0, 4),
      memories: memories
        .filter(
          (m) =>
            m.id.toLowerCase().includes(q) ||
            m.title.toLowerCase().includes(q) ||
            m.rootCause.toLowerCase().includes(q),
        )
        .slice(0, 3),
    };
  }, [searchQuery, incidents, memories]);

  const recentAlerts = useMemo(
    () => incidents.filter((i) => i.status !== 'Resolved').slice(0, 4),
    [incidents],
  );

  const pageMeta = PAGE_TITLES[activePage];
  const allLiveConnected =
    connections.backendApi.connected &&
    connections.groqAi.connected &&
    connections.hindsightMemory.connected;

  return (
    <header className="sticky top-0 z-30 border-b border-[#B995F5]/12 bg-[#100D19]/80 backdrop-blur-xl">
      <div className="flex h-16 items-center justify-between gap-3 px-4 sm:px-6">
        {/* Left: Mobile Trigger + Brand/Title */}
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Open navigation menu"
            className="inline-flex rounded-xl border border-[#B995F5]/15 bg-[#20192E]/80 p-2 text-[#F8F5FF] hover:border-[#9255E9]/50 lg:hidden"
          >
            <Menu className="h-4 w-4" />
          </button>

          <div className="min-w-0">
            <div className="flex items-center gap-2.5">
              <h1 className="truncate font-display text-base font-bold text-[#F8F5FF] sm:text-lg">
                {pageMeta.title}
              </h1>
              <span className="hidden sm:inline-flex">
                <DemoBadge
                  label={allLiveConnected ? 'Live AI + Hindsight' : connections.backendApi.connected ? 'Partial / Demo Fallback' : 'Demo Mode'}
                  tone={allLiveConnected ? 'cyan' : 'lavender'}
                />
              </span>
            </div>
            <p className="hidden truncate text-xs text-[#B9ADC9] md:block">
              {pageMeta.subtitle}
            </p>
          </div>
        </div>

        {/* Center/Right: Global Search + Connection Indicators + Notifications + Profile */}
        <div className="flex items-center gap-2 sm:gap-3">
          {/* Search Input */}
          <div className="relative hidden md:block">
            <div className="flex items-center gap-2 rounded-xl border border-[#B995F5]/18 bg-[#20192E]/85 px-3 py-1.5 transition-colors focus-within:border-[#9255E9]/60 focus-within:shadow-[0_0_20px_-8px_rgba(146,85,233,0.8)]">
              <Search className="h-3.5 w-3.5 text-[#B9ADC9]" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onFocus={() => setSearchOpen(true)}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setSearchOpen(true);
                }}
                placeholder="Search incidents or memories..."
                aria-label="Search incidents or memories"
                className="w-48 bg-transparent text-xs text-[#F8F5FF] placeholder:text-[#B9ADC9]/70 focus:outline-none xl:w-64"
              />
              <kbd className="rounded border border-[#B995F5]/20 bg-[#171222] px-1.5 py-0.5 font-mono text-[10px] text-[#B9ADC9]">
                Ctrl+K
              </kbd>
            </div>

            {searchOpen && searchQuery.trim() && (
              <div className="glass-panel absolute right-0 top-11 z-40 w-96 rounded-2xl p-3">
                <div className="mb-2 flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-[#B9ADC9]">
                  <span>Search Results</span>
                  <button
                    type="button"
                    onClick={() => setSearchOpen(false)}
                    className="text-[#B995F5] hover:underline"
                  >
                    Close
                  </button>
                </div>

                {searchResults.incidents.length === 0 &&
                searchResults.memories.length === 0 ? (
                  <p className="py-4 text-center text-xs text-[#B9ADC9]">
                    No matches for &ldquo;{searchQuery}&rdquo;
                  </p>
                ) : (
                  <div className="space-y-2">
                    {searchResults.incidents.map((inc) => (
                      <button
                        key={inc.id}
                        type="button"
                        onClick={() => {
                          onSelectIncident(inc);
                          setSearchOpen(false);
                        }}
                        className="flex w-full items-start gap-2.5 rounded-xl border border-transparent bg-[#2B2140]/50 p-2.5 text-left hover:border-[#9255E9]/40"
                      >
                        <span className="mt-0.5 font-mono text-[11px] font-semibold text-[#55D6E5]">
                          {inc.id}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-medium text-[#F8F5FF]">
                            {inc.title}
                          </p>
                          <p className="text-[11px] text-[#B9ADC9]">
                            {inc.service} · {inc.severity}
                          </p>
                        </div>
                      </button>
                    ))}
                    {searchResults.memories.map((mem) => (
                      <button
                        key={mem.id}
                        type="button"
                        onClick={() => {
                          onNavigate('memories');
                          setSearchOpen(false);
                        }}
                        className="flex w-full items-start gap-2.5 rounded-xl border border-transparent bg-[#20192E]/80 p-2.5 text-left hover:border-[#9255E9]/40"
                      >
                        <BrainCircuit className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#B995F5]" />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-medium text-[#F8F5FF]">
                            {mem.id}: {mem.title}
                          </p>
                          <p className="truncate text-[11px] text-[#B9ADC9]">
                            {mem.rootCause}
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Honest Service Connection Indicator */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setStatusOpen((v) => !v);
                setNotifOpen(false);
                setProfileOpen(false);
              }}
              className="flex items-center gap-2 rounded-xl border border-[#B995F5]/18 bg-[#20192E]/85 px-2.5 py-1.5 text-xs text-[#B9ADC9] transition-colors hover:border-[#9255E9]/45 hover:text-[#F8F5FF]"
              aria-label="Service connection status"
            >
              <span className="flex items-center gap-1.5">
                <span
                  className={`h-2 w-2 rounded-full ${
                    connections.backendApi.connected ? 'bg-[#42D6A0]' : 'bg-[#D85BBD]'
                  }`}
                />
                <span className="hidden xl:inline">
                  {connections.backendApi.connected ? 'API: Live' : 'Backend: Offline'}
                </span>
              </span>
              <span className="hidden h-3 w-px bg-[#B995F5]/20 xl:inline-block" />
              <span className="hidden items-center gap-1 text-[11px] text-[#B9ADC9] xl:inline-flex">
                <Sparkles
                  className={`h-3 w-3 ${
                    connections.groqAi.connected ? 'text-[#42D6A0]' : 'text-[#D85BBD]'
                  }`}
                />
                {connections.groqAi.connected ? 'Groq: Live' : 'Groq: Demo'}
              </span>
              <ChevronDown className="h-3 w-3" />
            </button>

            {statusOpen && (
              <div className="glass-panel absolute right-0 top-11 z-40 w-80 rounded-2xl p-4">
                <div className="mb-3 flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#F8F5FF]">
                    Service Connection Status
                  </span>
                  <div className="flex items-center gap-1.5">
                    {onRefreshHealth && (
                      <button
                        type="button"
                        onClick={onRefreshHealth}
                        aria-label="Refresh service health"
                        className="rounded-lg border border-[#B995F5]/20 bg-[#171222] p-1 text-[#B9ADC9] hover:text-[#F8F5FF]"
                      >
                        <RefreshCw className="h-3 w-3" />
                      </button>
                    )}
                    <DemoBadge label="Live Check" tone="cyan" />
                  </div>
                </div>
                <div className="space-y-2.5 text-xs">
                  {[
                    { name: 'Backend API', state: connections.backendApi },
                    { name: 'Groq AI Engine', state: connections.groqAi },
                    { name: 'Hindsight Memory', state: connections.hindsightMemory },
                  ].map((item) => (
                    <div
                      key={item.name}
                      className="rounded-xl border border-[#B995F5]/14 bg-[#171222]/80 p-2.5"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-medium text-[#F8F5FF]">{item.name}</span>
                        <span
                          className={`inline-flex items-center gap-1 font-mono text-[10px] ${
                            item.state.connected ? 'text-[#42D6A0]' : 'text-[#F5B0E6]'
                          }`}
                        >
                          {item.state.connected ? (
                            <>
                              <CheckCircle2 className="h-3 w-3" />
                              {item.state.label}
                            </>
                          ) : (
                            <>
                              <WifiOff className="h-3 w-3" />
                              {item.state.label}
                            </>
                          )}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] leading-relaxed text-[#B9ADC9]">
                        {item.state.detail}
                      </p>
                    </div>
                  ))}
                </div>
                <p className="mt-3 flex items-center gap-1.5 text-[11px] text-[#B9ADC9]">
                  <ServerOff className="h-3.5 w-3.5 shrink-0 text-[#55D6E5]" />
                  Secrets remain strictly on the backend (.env).
                </p>
              </div>
            )}
          </div>

          {/* Notifications */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setNotifOpen((v) => !v);
                setStatusOpen(false);
                setProfileOpen(false);
              }}
              aria-label="Active incident notifications"
              className="relative rounded-xl border border-[#B995F5]/18 bg-[#20192E]/85 p-2 text-[#B9ADC9] transition-colors hover:border-[#9255E9]/45 hover:text-[#F8F5FF]"
            >
              <Bell className="h-4 w-4" />
              {recentAlerts.length > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-[#D85BBD] font-mono text-[9px] font-bold text-[#F8F5FF]">
                  {recentAlerts.length}
                </span>
              )}
            </button>

            {notifOpen && (
              <div className="glass-panel absolute right-0 top-11 z-40 w-80 rounded-2xl p-3.5">
                <div className="mb-2.5 flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#F8F5FF]">
                    Active Incidents ({recentAlerts.length})
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      onNavigate('incidents');
                      setNotifOpen(false);
                    }}
                    className="text-[11px] text-[#B995F5] hover:underline"
                  >
                    View all
                  </button>
                </div>
                <div className="space-y-2">
                  {recentAlerts.length === 0 ? (
                    <p className="py-3 text-center text-xs text-[#B9ADC9]">
                      All incidents are currently resolved.
                    </p>
                  ) : (
                    recentAlerts.map((inc) => (
                      <button
                        key={inc.id}
                        type="button"
                        onClick={() => {
                          onSelectIncident(inc);
                          setNotifOpen(false);
                        }}
                        className="block w-full rounded-xl border border-[#B995F5]/12 bg-[#171222]/75 p-2.5 text-left hover:border-[#9255E9]/45"
                      >
                        <div className="flex items-center justify-between text-[10px] font-mono">
                          <span className="text-[#55D6E5]">{inc.id}</span>
                          <span className="text-[#D85BBD]">{inc.severity}</span>
                        </div>
                        <p className="mt-1 line-clamp-1 text-xs font-medium text-[#F8F5FF]">
                          {inc.title}
                        </p>
                        <p className="mt-0.5 text-[10px] text-[#B9ADC9]">
                          {formatShortDate(inc.createdAt)}
                        </p>
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Profile */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setProfileOpen((v) => !v);
                setNotifOpen(false);
                setStatusOpen(false);
              }}
              aria-label="Engineer profile menu"
              className="flex items-center gap-2 rounded-xl border border-[#B995F5]/18 bg-[#20192E]/85 px-2.5 py-1.5 text-xs text-[#F8F5FF] hover:border-[#9255E9]/45"
            >
              <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-gradient-to-br from-[#9255E9] to-[#55D6E5] text-[#100D19]">
                <User className="h-3.5 w-3.5" />
              </span>
              <span className="hidden font-medium sm:inline">On-Call SRE</span>
            </button>

            {profileOpen && (
              <div className="glass-panel absolute right-0 top-11 z-40 w-60 rounded-2xl p-3 text-xs">
                <p className="font-semibold text-[#F8F5FF]">On-Call Engineer</p>
                <p className="mt-0.5 text-[11px] text-[#B9ADC9]">
                  Hackathon Demo Workspace
                </p>
                <div className="my-2.5 h-px bg-[#B995F5]/12" />
                <button
                  type="button"
                  onClick={() => {
                    onNavigate('workspaces');
                    setProfileOpen(false);
                  }}
                  className="block w-full rounded-lg px-2.5 py-1.5 text-left text-[#B9ADC9] hover:bg-white/5 hover:text-[#F8F5FF]"
                >
                  Open Team Workspaces
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onNavigate('investigate');
                    setProfileOpen(false);
                  }}
                  className="block w-full rounded-lg px-2.5 py-1.5 text-left text-[#B9ADC9] hover:bg-white/5 hover:text-[#F8F5FF]"
                >
                  Start New Investigation
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
