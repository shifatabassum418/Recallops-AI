import { motion } from 'framer-motion';
import {
  Activity,
  BarChart3,
  BrainCircuit,
  ChevronLeft,
  ChevronRight,
  Database,
  Layers,
  LayoutDashboard,
  Sparkles,
  X,
} from 'lucide-react';
import { PageId } from '../../types/incident';
import { cn } from '../../utils/cn';

interface NavItem {
  id: PageId;
  label: string;
  icon: typeof LayoutDashboard;
  badge?: string | number;
}

interface SidebarProps {
  activePage: PageId;
  onNavigate: (page: PageId) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  openCount: number;
  memoryCount: number;
}

export function Sidebar({
  activePage,
  onNavigate,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  openCount,
  memoryCount,
}: SidebarProps) {
  const navItems: NavItem[] = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'investigate', label: 'Investigate Incident', icon: Sparkles },
    { id: 'incidents', label: 'Incident Explorer', icon: Activity, badge: openCount },
    { id: 'memories', label: 'Memory Explorer', icon: BrainCircuit, badge: memoryCount },
    { id: 'analytics', label: 'Analytics & Reports', icon: BarChart3 },
    { id: 'workspaces', label: 'Team Workspaces', icon: Layers },
  ];

  const handleSelect = (id: PageId) => {
    onNavigate(id);
    onCloseMobile();
  };

  const renderNavContent = (isMobile: boolean) => (
    <div className="flex h-full flex-col bg-[#171222]/95 backdrop-blur-xl">
      {/* Brand Header */}
      <div className="flex h-16 items-center justify-between border-b border-[#B995F5]/12 px-4">
        <div className="flex items-center gap-3 overflow-hidden">
          <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#9255E9] via-[#B995F5] to-[#D85BBD] shadow-[0_0_24px_-4px_rgba(146,85,233,0.85)]">
            <BrainCircuit className="h-5 w-5 text-[#F8F5FF]" />
          </div>
          {(!collapsed || isMobile) && (
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="truncate font-display text-sm font-bold tracking-tight text-[#F8F5FF]">
                  RecallOps AI
                </span>
              </div>
              <p className="truncate font-mono text-[10px] text-[#B9ADC9]">
                Command Centre
              </p>
            </div>
          )}
        </div>

        {isMobile ? (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
            className="rounded-lg p-1.5 text-[#B9ADC9] hover:bg-white/5 hover:text-[#F8F5FF]"
          >
            <X className="h-4 w-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="hidden rounded-lg border border-[#B995F5]/15 bg-[#20192E]/80 p-1.5 text-[#B9ADC9] transition-colors hover:border-[#9255E9]/45 hover:text-[#F8F5FF] lg:inline-flex"
          >
            {collapsed ? (
              <ChevronRight className="h-3.5 w-3.5" />
            ) : (
              <ChevronLeft className="h-3.5 w-3.5" />
            )}
          </button>
        )}
      </div>

      {/* Navigation Links */}
      <nav aria-label="Primary navigation" className="flex-1 space-y-1.5 p-3">
        {(!collapsed || isMobile) && (
          <p className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#B9ADC9]/70">
            Operations
          </p>
        )}
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activePage === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelect(item.id)}
              title={collapsed && !isMobile ? item.label : undefined}
              className={cn(
                'group relative flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9255E9]',
                active
                  ? 'text-[#F8F5FF]'
                  : 'text-[#B9ADC9] hover:bg-[#20192E]/75 hover:text-[#F8F5FF]',
                collapsed && !isMobile && 'justify-center px-2',
              )}
            >
              {active && (
                <motion.span
                  layoutId={isMobile ? 'mobile-nav-pill' : 'sidebar-nav-pill'}
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className="absolute inset-0 rounded-xl border border-[#9255E9]/45 bg-gradient-to-r from-[#9255E9]/28 via-[#9255E9]/16 to-[#D85BBD]/14 shadow-[0_0_24px_-8px_rgba(146,85,233,0.75)]"
                />
              )}
              <Icon
                className={cn(
                  'relative z-10 h-4 w-4 shrink-0 transition-colors',
                  active
                    ? 'text-[#55D6E5]'
                    : 'text-[#B9ADC9] group-hover:text-[#B995F5]',
                )}
              />
              {(!collapsed || isMobile) && (
                <>
                  <span className="relative z-10 flex-1 truncate text-left">
                    {item.label}
                  </span>
                  {item.badge !== undefined && (
                    <span
                      className={cn(
                        'relative z-10 rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold',
                        active
                          ? 'bg-[#9255E9]/35 text-[#F8F5FF]'
                          : 'bg-[#2B2140] text-[#B9ADC9]',
                      )}
                    >
                      {item.badge}
                    </span>
                  )}
                </>
              )}
            </button>
          );
        })}
      </nav>

      {/* Honest Demo Runtime Card */}
      {(!collapsed || isMobile) && (
        <div className="p-3">
          <div className="rounded-2xl border border-[#B995F5]/16 bg-[#20192E]/85 p-3.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#F8F5FF]">
              <Database className="h-3.5 w-3.5 text-[#55D6E5]" />
              <span>Synthetic Demo Mode</span>
            </div>
            <p className="mt-1.5 text-[11px] leading-relaxed text-[#B9ADC9]">
              Using local synthetic incidents & sample memories. Connect FastAPI to enable live Groq + Hindsight.
            </p>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          'hidden shrink-0 border-r border-[#B995F5]/12 transition-[width] duration-200 lg:block',
          collapsed ? 'w-[74px]' : 'w-64',
        )}
      >
        <div className="sticky top-0 h-screen">{renderNavContent(false)}</div>
      </aside>

      {/* Mobile Drawer Overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
            onClick={onCloseMobile}
          />
          <motion.aside
            initial={{ x: -270 }}
            animate={{ x: 0 }}
            exit={{ x: -270 }}
            transition={{ type: 'spring', stiffness: 360, damping: 34 }}
            className="relative z-10 h-full w-72 border-r border-[#B995F5]/20 shadow-2xl"
          >
            {renderNavContent(true)}
          </motion.aside>
        </div>
      )}
    </>
  );
}
