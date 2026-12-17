import { AnimatePresence, motion } from 'framer-motion';
import {
  BrainCircuit,
  CheckCircle2,
  Clock,
  RotateCcw,
  Sparkles,
  Tag,
  X,
} from 'lucide-react';
import { useEffect } from 'react';
import { Incident, IncidentStatus } from '../../types/incident';
import { formatShortDate } from '../../utils/analytics';
import { DemoBadge, SeverityBadge, StatusBadge } from '../ui/Badges';

interface IncidentDetailDrawerProps {
  incident: Incident | null;
  onClose: () => void;
  onUpdateStatus: (incidentId: string, status: IncidentStatus) => void;
  onInvestigateIncident: (incident: Incident) => void;
}

export function IncidentDetailDrawer({
  incident,
  onClose,
  onUpdateStatus,
  onInvestigateIncident,
}: IncidentDetailDrawerProps) {
  useEffect(() => {
    if (!incident) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [incident, onClose]);

  return (
    <AnimatePresence>
      {incident && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/65 backdrop-blur-sm"
          />

          <motion.aside
            role="dialog"
            aria-modal="true"
            aria-label={`Incident ${incident.id} details`}
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 350, damping: 34 }}
            className="relative z-10 flex h-full w-full max-w-xl flex-col border-l border-[#B995F5]/20 bg-[#171222]/96 shadow-2xl backdrop-blur-2xl"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-4 border-b border-[#B995F5]/14 p-5">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-semibold text-[#55D6E5]">
                    {incident.id}
                  </span>
                  <SeverityBadge severity={incident.severity} />
                  <StatusBadge status={incident.status} />
                  {incident.isDemo && <DemoBadge label="Synthetic Demo" />}
                </div>
                <h2 className="mt-2 font-display text-lg font-bold text-[#F8F5FF]">
                  {incident.title}
                </h2>
                <p className="mt-1 text-xs text-[#B9ADC9]">
                  Service: <span className="font-mono text-[#F8F5FF]">{incident.service}</span> ·{' '}
                  Category: <span className="text-[#B995F5]">{incident.category}</span> ·{' '}
                  Created {formatShortDate(incident.createdAt)}
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close incident drawer"
                className="rounded-xl border border-[#B995F5]/15 bg-[#20192E] p-2 text-[#B9ADC9] hover:text-[#F8F5FF]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 space-y-5 overflow-y-auto p-5 text-sm">
              <section className="rounded-2xl border border-[#B995F5]/14 bg-[#20192E]/80 p-4">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#B9ADC9]">
                  Incident Summary
                </h3>
                <p className="mt-2 leading-relaxed text-[#F8F5FF]">
                  {incident.description}
                </p>
              </section>

              <section className="rounded-2xl border border-[#B995F5]/14 bg-[#20192E]/80 p-4">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#B9ADC9]">
                  Evidence & Telemetry Signals
                </h3>
                <ul className="mt-2.5 space-y-2">
                  {incident.evidence.map((ev, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-2 rounded-xl bg-[#171222]/80 px-3 py-2 font-mono text-xs text-[#F8F5FF]"
                    >
                      <span className="mt-0.5 text-[#55D6E5]">•</span>
                      <span>{ev}</span>
                    </li>
                  ))}
                </ul>
              </section>

              <section className="rounded-2xl border border-[#9255E9]/25 bg-[#2B2140]/60 p-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-[#B995F5]">
                    Root Cause & Resolution
                  </h3>
                  {incident.memoryRetained && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-[#42D6A0]/35 bg-[#42D6A0]/12 px-2 py-0.5 text-[10px] font-medium text-[#42D6A0]">
                      <BrainCircuit className="h-3 w-3" />
                      Memory Retained
                    </span>
                  )}
                </div>

                <div className="mt-3 space-y-3 text-xs">
                  <div>
                    <p className="font-semibold text-[#B9ADC9]">Suspected Root Cause</p>
                    <p className="mt-1 text-[#F8F5FF]">{incident.suspectedRootCause}</p>
                  </div>

                  {incident.confirmedRootCause && (
                    <div>
                      <p className="font-semibold text-[#42D6A0]">Confirmed Root Cause</p>
                      <p className="mt-1 text-[#F8F5FF]">{incident.confirmedRootCause}</p>
                    </div>
                  )}

                  {incident.verifiedResolution && (
                    <div>
                      <p className="font-semibold text-[#55D6E5]">Verified Resolution</p>
                      <p className="mt-1 text-[#F8F5FF]">{incident.verifiedResolution}</p>
                    </div>
                  )}
                </div>
              </section>

              {/* Timeline */}
              <section className="rounded-2xl border border-[#B995F5]/14 bg-[#20192E]/80 p-4">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#B9ADC9]">
                  Event Timeline
                </h3>
                <ol className="mt-3 space-y-3 border-l border-[#9255E9]/35 pl-4">
                  {incident.timeline.map((event, idx) => (
                    <li key={idx} className="relative">
                      <span className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full border border-[#171222] bg-[#9255E9]" />
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="font-semibold text-[#F8F5FF]">{event.action}</span>
                        <span className="font-mono text-[#B9ADC9]">
                          {formatShortDate(event.timestamp)}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-[#B9ADC9]">{event.detail}</p>
                      <p className="mt-0.5 font-mono text-[10px] text-[#B995F5]">
                        Actor: {event.actor}
                      </p>
                    </li>
                  ))}
                </ol>
              </section>

              {/* Tags */}
              <div className="flex flex-wrap items-center gap-1.5">
                <Tag className="mr-1 h-3.5 w-3.5 text-[#B9ADC9]" />
                {incident.tags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-lg border border-[#B995F5]/15 bg-[#20192E] px-2 py-0.5 font-mono text-[11px] text-[#B9ADC9]"
                  >
                    #{tag}
                  </span>
                ))}
              </div>
            </div>

            {/* Footer Actions */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#B995F5]/14 bg-[#100D19]/75 p-4">
              <div className="flex flex-wrap items-center gap-2">
                {incident.status !== 'Resolved' ? (
                  <>
                    {incident.status === 'Open' && (
                      <button
                        type="button"
                        onClick={() => onUpdateStatus(incident.id, 'Investigating')}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-[#55D6E5]/35 bg-[#55D6E5]/15 px-3 py-2 text-xs font-semibold text-[#9CF0FA] hover:bg-[#55D6E5]/25"
                      >
                        <Clock className="h-3.5 w-3.5" />
                        Mark Investigating
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onUpdateStatus(incident.id, 'Resolved')}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#42D6A0]/40 bg-[#42D6A0]/18 px-3 py-2 text-xs font-semibold text-[#94F0CE] hover:bg-[#42D6A0]/28"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Mark Resolved
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => onUpdateStatus(incident.id, 'Open')}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#D85BBD]/35 bg-[#D85BBD]/15 px-3 py-2 text-xs font-semibold text-[#F5B0E6] hover:bg-[#D85BBD]/25"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Reopen Incident
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => {
                  onInvestigateIncident(incident);
                  onClose();
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#9255E9] to-[#D85BBD] px-3.5 py-2 text-xs font-semibold text-[#F8F5FF] shadow-[0_0_24px_-6px_rgba(146,85,233,0.8)] hover:brightness-110"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Investigate with AI
              </button>
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
