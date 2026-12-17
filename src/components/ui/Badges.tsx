import { AlertTriangle, CheckCircle2, Clock, Sparkles } from 'lucide-react';
import { IncidentSeverity, IncidentStatus } from '../../types/incident';
import { cn } from '../../utils/cn';

const SEVERITY_STYLES: Record<IncidentSeverity, string> = {
  Critical:
    'border-[#D85BBD]/45 bg-[#D85BBD]/15 text-[#F6B4E8] shadow-[0_0_16px_-6px_rgba(216,91,189,0.65)]',
  High: 'border-[#9255E9]/45 bg-[#9255E9]/18 text-[#D8C1FF]',
  Medium: 'border-[#55D6E5]/40 bg-[#55D6E5]/14 text-[#9AF0FA]',
  Low: 'border-[#42D6A0]/40 bg-[#42D6A0]/14 text-[#94F0CE]',
};

export function SeverityBadge({ severity }: { severity: IncidentSeverity }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tracking-wide',
        SEVERITY_STYLES[severity],
      )}
    >
      {severity === 'Critical' && <AlertTriangle className="h-3 w-3 text-[#D85BBD]" />}
      {severity}
    </span>
  );
}

const STATUS_STYLES: Record<IncidentStatus, string> = {
  Open: 'border-[#D85BBD]/35 bg-[#D85BBD]/12 text-[#F5B0E6]',
  Investigating: 'border-[#55D6E5]/35 bg-[#55D6E5]/12 text-[#9CF0FA]',
  Resolved: 'border-[#42D6A0]/35 bg-[#42D6A0]/12 text-[#94F0CE]',
};

export function StatusBadge({ status }: { status: IncidentStatus }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium',
        STATUS_STYLES[status],
      )}
    >
      {status === 'Open' && (
        <span className="relative flex h-2 w-2">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#D85BBD] opacity-75" />
          <span className="relative inline-flex h-2 w-2 rounded-full bg-[#D85BBD]" />
        </span>
      )}
      {status === 'Investigating' && <Clock className="h-3 w-3 text-[#55D6E5]" />}
      {status === 'Resolved' && <CheckCircle2 className="h-3 w-3 text-[#42D6A0]" />}
      {status}
    </span>
  );
}

export function DemoBadge({
  label = 'Demo Data',
  tone = 'lavender',
}: {
  label?: string;
  tone?: 'lavender' | 'cyan' | 'amber';
}) {
  const toneClass =
    tone === 'cyan'
      ? 'border-[#55D6E5]/35 bg-[#55D6E5]/10 text-[#9CF0FA]'
      : tone === 'amber'
        ? 'border-[#D85BBD]/35 bg-[#D85BBD]/10 text-[#F4B8E7]'
        : 'border-[#B995F5]/30 bg-[#9255E9]/14 text-[#D9C6FF]';

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wider',
        toneClass,
      )}
    >
      <Sparkles className="h-2.5 w-2.5" />
      {label}
    </span>
  );
}
