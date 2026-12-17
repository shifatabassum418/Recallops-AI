import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  BrainCircuit,
  Check,
  CheckCircle2,
  Cpu,
  FileSearch,
  Inbox,
  Loader2,
  Sparkles,
  Wand2,
} from 'lucide-react';
import { FormEvent, useEffect, useState } from 'react';
import { DemoBadge, SeverityBadge } from '../components/ui/Badges';
import { GlassCard } from '../components/ui/GlassCard';
import { SkeletonBlock } from '../components/ui/Skeleton';
import { CATEGORIES, SERVICES, SEVERITIES } from '../data/incidents';
import { analyzeIncident } from '../services/api';
import {
  DiagnosisResult,
  Incident,
  IncidentCategory,
  IncidentSeverity,
  InvestigationInput,
  MemoryRecord,
  RetentionResult,
  ServiceConnectionState,
} from '../types/incident';

const INVESTIGATION_STEPS = [
  { id: 0, label: 'Incident received', detail: 'Validating payload & extracting telemetry keywords', icon: Inbox },
  { id: 1, label: 'Searching Hindsight memory', detail: 'Querying recallops-incidents bank for prior resolutions', icon: BrainCircuit },
  { id: 2, label: 'Groq analyzing symptoms', detail: 'Synthesizing incident signals + retrieved memories', icon: Cpu },
  { id: 3, label: 'Generating diagnosis', detail: 'Validating structured root cause, evidence & fixes', icon: FileSearch },
  { id: 4, label: 'Awaiting engineer confirmation', detail: 'Human verification required before retaining in Hindsight', icon: CheckCircle2 },
];

const SAMPLE_PRESETS: InvestigationInput[] = [
  {
    title: 'Checkout 503 spike due to Postgres idle-in-transaction pool saturation',
    description:
      'payments-api and checkout-worker began returning HTTP 503 after inventory lock timeouts caused PgBouncer waiting client queue to exceed 400.',
    service: 'postgres-primary',
    category: 'Database Failure',
    severity: 'Critical',
  },
  {
    title: 'SSO login 504 timeouts on JWKS keyset refresh',
    description:
      'auth-gateway pods timed out fetching /.well-known/jwks.json simultaneously after cache TTL expired and upstream IdP returned HTTP 429.',
    service: 'auth-gateway',
    category: 'Authentication',
    severity: 'High',
  },
  {
    title: 'Redis volatile-lru eviction surge after un-TTL’d cache hydration',
    description:
      'Session lookup hit ratio dropped below 60% and evicted_keys jumped to 80k/min after new search autocomplete hydration keys were written without expiration.',
    service: 'redis-cluster',
    category: 'Cache Failure',
    severity: 'High',
  },
];

interface InvestigatePageProps {
  incidents: Incident[];
  memories: MemoryRecord[];
  connections: ServiceConnectionState;
  prefillIncident: Incident | null;
  onClearPrefill: () => void;
  onSelectIncident: (incident: Incident) => void;
  onConfirmResolution: (payload: {
    input: InvestigationInput;
    confirmedRootCause: string;
    attemptedFixes: string[];
    verifiedResolution: string;
    evidence: string[];
    confidenceScore: number;
  }) => Promise<RetentionResult | null>;
}

export function InvestigatePage({
  incidents,
  memories,
  connections,
  prefillIncident,
  onClearPrefill,
  onSelectIncident,
  onConfirmResolution,
}: InvestigatePageProps) {
  const [title, setTitle] = useState(SAMPLE_PRESETS[0].title);
  const [description, setDescription] = useState(SAMPLE_PRESETS[0].description);
  const [service, setService] = useState(SAMPLE_PRESETS[0].service);
  const [category, setCategory] = useState<IncidentCategory>(SAMPLE_PRESETS[0].category);
  const [severity, setSeverity] = useState<IncidentSeverity>(SAMPLE_PRESETS[0].severity);
  const [model, setModel] = useState<'openai/gpt-oss-120b' | 'qwen/qwen3-32b'>(
    (connections.groqAi.defaultModel as 'openai/gpt-oss-120b' | 'qwen/qwen3-32b') ||
      'openai/gpt-oss-120b',
  );

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [currentStep, setCurrentStep] = useState<number>(-1);
  const [diagnosis, setDiagnosis] = useState<DiagnosisResult | null>(null);
  const [checkedActions, setCheckedActions] = useState<Record<number, boolean>>({});

  // Engineer confirmation fields
  const [confirmedRootCause, setConfirmedRootCause] = useState('');
  const [attemptedFixesText, setAttemptedFixesText] = useState('');
  const [verifiedResolution, setVerifiedResolution] = useState('');
  const [isConfirming, setIsConfirming] = useState(false);
  const [retentionResult, setRetentionResult] = useState<RetentionResult | null>(null);
  const [confirmedSaved, setConfirmedSaved] = useState(false);

  useEffect(() => {
    if (!prefillIncident) return;
    setTitle(prefillIncident.title);
    setDescription(prefillIncident.description);
    setService(prefillIncident.service);
    setCategory(prefillIncident.category);
    setSeverity(prefillIncident.severity);
    setDiagnosis(null);
    setCurrentStep(-1);
    setConfirmedSaved(false);
    setRetentionResult(null);
    onClearPrefill();
  }, [prefillIncident, onClearPrefill]);

  const runAnalysis = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !description.trim() || isAnalyzing) return;

    setIsAnalyzing(true);
    setDiagnosis(null);
    setConfirmedSaved(false);
    setRetentionResult(null);
    setCheckedActions({});
    setCurrentStep(0);

    const input: InvestigationInput = {
      title: title.trim(),
      description: description.trim(),
      service,
      category,
      severity,
      model,
    };

    const requestPromise = analyzeIncident(input, incidents, memories);

    // Smoothly advance through stages 1..3 while request is in flight
    for (let step = 0; step <= 2; step++) {
      setCurrentStep(step);
      await new Promise((res) => setTimeout(res, 320));
    }
    setCurrentStep(3);

    const result = await requestPromise;
    setCurrentStep(4);
    setDiagnosis(result);
    setConfirmedRootCause(result.suspectedRootCause);
    setAttemptedFixesText(result.recommendedActions.slice(0, 2).join('; '));
    setVerifiedResolution(result.recommendedActions[0] ?? '');
    setIsAnalyzing(false);
  };

  const handleConfirm = async (e: FormEvent) => {
    e.preventDefault();
    if (
      !diagnosis ||
      !confirmedRootCause.trim() ||
      !verifiedResolution.trim() ||
      isConfirming
    ) {
      return;
    }

    setIsConfirming(true);
    const attemptedFixes = attemptedFixesText
      .split(/\s*[;\n]\s*/)
      .map((s) => s.trim())
      .filter(Boolean);

    const outcome = await onConfirmResolution({
      input: { title, description, service, category, severity, model },
      confirmedRootCause: confirmedRootCause.trim(),
      attemptedFixes,
      verifiedResolution: verifiedResolution.trim(),
      evidence: diagnosis.evidence,
      confidenceScore: diagnosis.confidenceScore,
    });

    setRetentionResult(outcome);
    setConfirmedSaved(true);
    setIsConfirming(false);
  };

  const missingCreds =
    !connections.backendApi.connected ||
    !connections.groqAi.connected ||
    !connections.hindsightMemory.connected;

  return (
    <div className="space-y-6">
      {/* Honest Connectivity & Mode Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#B995F5]/18 bg-[#20192E]/85 px-4 py-3 text-xs">
        <div className="flex items-center gap-2.5 text-[#B9ADC9]">
          <DemoBadge
            label={
              !missingCreds
                ? 'Live Groq + Hindsight Ready'
                : 'Backend / Credentials Partial or Missing'
            }
            tone={!missingCreds ? 'cyan' : 'amber'}
          />
          <span>
            {!missingCreds ? (
              <>
                Connected to backend <strong className="text-[#42D6A0]">Groq ({model})</strong> and{' '}
                <strong className="text-[#55D6E5]">Hindsight ({connections.hindsightMemory.bankId})</strong>.
              </>
            ) : (
              <>
                {!connections.backendApi.connected
                  ? 'Backend API offline — using labeled Demo AI fallback.'
                  : `${!connections.groqAi.connected ? 'GROQ_API_KEY missing. ' : ''}${
                      !connections.hindsightMemory.connected
                        ? 'Hindsight not connected. '
                        : ''
                    }Fallback uses clearly labeled demo responses.`}
              </>
            )}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] text-[#B9ADC9]">Load preset:</span>
          {SAMPLE_PRESETS.map((preset, idx) => (
            <button
              key={preset.service}
              type="button"
              onClick={() => {
                setTitle(preset.title);
                setDescription(preset.description);
                setService(preset.service);
                setCategory(preset.category);
                setSeverity(preset.severity);
                setDiagnosis(null);
                setCurrentStep(-1);
                setConfirmedSaved(false);
                setRetentionResult(null);
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-[#B995F5]/20 bg-[#171222] px-2.5 py-1 text-[11px] font-medium text-[#B995F5] hover:border-[#9255E9] hover:text-[#F8F5FF]"
            >
              <Wand2 className="h-3 w-3" />
              Scenario {idx + 1}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-12">
        {/* Left: Incident Intake Form + Animated Investigation Timeline */}
        <div className="space-y-6 xl:col-span-5">
          <GlassCard>
            <h2 className="font-display text-base font-bold text-[#F8F5FF]">
              Incident Intake
            </h2>
            <p className="mt-1 text-xs text-[#B9ADC9]">
              Describe the symptoms to search Hindsight memory and analyze via Groq.
            </p>

            <form onSubmit={runAnalysis} className="mt-4 space-y-4">
              <div>
                <label
                  htmlFor="inc-title"
                  className="mb-1.5 block text-xs font-medium text-[#B9ADC9]"
                >
                  Incident Title
                </label>
                <input
                  id="inc-title"
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Postgres connection pool exhaustion during surge"
                  className="w-full rounded-xl border border-[#B995F5]/20 bg-[#171222]/90 px-3.5 py-2.5 text-sm text-[#F8F5FF] placeholder:text-[#B9ADC9]/50 focus:border-[#9255E9] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="inc-desc"
                  className="mb-1.5 block text-xs font-medium text-[#B9ADC9]"
                >
                  Symptoms &amp; Telemetry Description
                </label>
                <textarea
                  id="inc-desc"
                  rows={4}
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Paste error logs, latency metrics, affected endpoints, or recent deploy notes..."
                  className="w-full rounded-xl border border-[#B995F5]/20 bg-[#171222]/90 px-3.5 py-2.5 text-sm text-[#F8F5FF] placeholder:text-[#B9ADC9]/50 focus:border-[#9255E9] focus:outline-none"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label
                    htmlFor="inc-service"
                    className="mb-1.5 block text-xs font-medium text-[#B9ADC9]"
                  >
                    Service
                  </label>
                  <select
                    id="inc-service"
                    value={service}
                    onChange={(e) => setService(e.target.value)}
                    className="w-full rounded-xl border border-[#B995F5]/20 bg-[#171222]/90 px-3 py-2 text-xs text-[#F8F5FF] focus:border-[#9255E9] focus:outline-none"
                  >
                    {SERVICES.map((svc) => (
                      <option key={svc} value={svc}>
                        {svc}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="inc-category"
                    className="mb-1.5 block text-xs font-medium text-[#B9ADC9]"
                  >
                    Category
                  </label>
                  <select
                    id="inc-category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value as IncidentCategory)}
                    className="w-full rounded-xl border border-[#B995F5]/20 bg-[#171222]/90 px-3 py-2 text-xs text-[#F8F5FF] focus:border-[#9255E9] focus:outline-none"
                  >
                    {CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="inc-severity"
                    className="mb-1.5 block text-xs font-medium text-[#B9ADC9]"
                  >
                    Severity
                  </label>
                  <select
                    id="inc-severity"
                    value={severity}
                    onChange={(e) => setSeverity(e.target.value as IncidentSeverity)}
                    className="w-full rounded-xl border border-[#B995F5]/20 bg-[#171222]/90 px-3 py-2 text-xs text-[#F8F5FF] focus:border-[#9255E9] focus:outline-none"
                  >
                    {SEVERITIES.map((sev) => (
                      <option key={sev} value={sev}>
                        {sev}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label
                  htmlFor="inc-model"
                  className="mb-1.5 block text-xs font-medium text-[#B9ADC9]"
                >
                  Groq Reasoning Model
                </label>
                <select
                  id="inc-model"
                  value={model}
                  onChange={(e) =>
                    setModel(e.target.value as 'openai/gpt-oss-120b' | 'qwen/qwen3-32b')
                  }
                  className="w-full rounded-xl border border-[#B995F5]/20 bg-[#171222]/90 px-3 py-2 font-mono text-xs text-[#F8F5FF] focus:border-[#9255E9] focus:outline-none"
                >
                  <option value="openai/gpt-oss-120b">
                    openai/gpt-oss-120b (Default)
                  </option>
                  <option value="qwen/qwen3-32b">
                    qwen/qwen3-32b (Alternative)
                  </option>
                </select>
              </div>

              <button
                type="submit"
                disabled={isAnalyzing}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#9255E9] to-[#D85BBD] px-4 py-3 text-sm font-semibold text-[#F8F5FF] shadow-[0_0_28px_-6px_rgba(146,85,233,0.85)] transition-all hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-65"
              >
                {isAnalyzing ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Running Investigation Pipeline...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" />
                    Analyze Incident
                  </>
                )}
              </button>
            </form>
          </GlassCard>

          {/* Animated Investigation Timeline */}
          <GlassCard>
            <div className="mb-3 flex items-center justify-between">
              <h3 className="font-display text-sm font-bold text-[#F8F5FF]">
                Investigation Pipeline Timeline
              </h3>
              <span className="font-mono text-[11px] text-[#B9ADC9]">
                {currentStep === -1
                  ? 'Idle'
                  : confirmedSaved
                    ? 'Confirmed & Retained'
                    : isAnalyzing
                      ? `Stage ${currentStep + 1}/5`
                      : 'Stage 5/5'}
              </span>
            </div>

            <ol className="space-y-3">
              {INVESTIGATION_STEPS.map((step) => {
                const Icon = step.icon;
                const isDone =
                  confirmedSaved ||
                  currentStep > step.id ||
                  (!isAnalyzing && diagnosis && step.id < 4);
                const isActive =
                  (isAnalyzing && currentStep === step.id) ||
                  (!isAnalyzing && diagnosis && !confirmedSaved && step.id === 4);

                return (
                  <motion.li
                    key={step.id}
                    initial={false}
                    animate={{
                      opacity: currentStep === -1 ? 0.55 : isDone || isActive ? 1 : 0.45,
                    }}
                    className={`flex items-start gap-3 rounded-xl border p-3 transition-colors ${
                      isActive
                        ? 'border-[#55D6E5]/50 bg-[#2B2140]/85 shadow-[0_0_24px_-10px_rgba(85,214,229,0.6)]'
                        : isDone
                          ? 'border-[#42D6A0]/30 bg-[#171222]/85'
                          : 'border-[#B995F5]/10 bg-[#171222]/45'
                    }`}
                  >
                    <div
                      className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                        isDone
                          ? 'bg-[#42D6A0]/20 text-[#42D6A0]'
                          : isActive
                            ? 'bg-[#55D6E5]/20 text-[#55D6E5]'
                            : 'bg-[#20192E] text-[#B9ADC9]'
                      }`}
                    >
                      {isDone ? (
                        <Check className="h-4 w-4" />
                      ) : isActive && isAnalyzing ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Icon className="h-4 w-4" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-[#F8F5FF]">
                        {step.id + 1}. {step.label}
                      </p>
                      <p className="mt-0.5 text-[11px] text-[#B9ADC9]">{step.detail}</p>
                    </div>
                  </motion.li>
                );
              })}
            </ol>
          </GlassCard>
        </div>

        {/* Right: Diagnosis Result + Engineer Confirmation */}
        <div className="space-y-6 xl:col-span-7">
          {isAnalyzing && (
            <GlassCard className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-[#F8F5FF]">
                  Querying Hindsight &amp; Running Groq Analysis...
                </span>
                <DemoBadge label={model} tone="cyan" />
              </div>
              <SkeletonBlock className="h-20 w-full" />
              <div className="grid gap-3 sm:grid-cols-2">
                <SkeletonBlock className="h-24 w-full" />
                <SkeletonBlock className="h-24 w-full" />
              </div>
              <SkeletonBlock className="h-32 w-full" />
            </GlassCard>
          )}

          {!isAnalyzing && !diagnosis && (
            <GlassCard className="flex min-h-[420px] flex-col items-center justify-center text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-[#B995F5]/25 bg-gradient-to-br from-[#9255E9]/30 to-[#D85BBD]/20">
                <BrainCircuit className="h-7 w-7 text-[#B995F5]" />
              </div>
              <h3 className="mt-4 font-display text-lg font-bold text-[#F8F5FF]">
                Ready to Investigate
              </h3>
              <p className="mt-2 max-w-md text-sm text-[#B9ADC9]">
                Submit the incident details on the left and click{' '}
                <strong className="text-[#F8F5FF]">Analyze Incident</strong>. The backend searches Hindsight memory bank{' '}
                <code className="text-[#55D6E5]">recallops-incidents</code> first and passes retrieved context to Groq.
              </p>
            </GlassCard>
          )}

          <AnimatePresence>
            {!isAnalyzing && diagnosis && (
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="space-y-6"
              >
                {/* Optional Warning if Demo Fallback was triggered */}
                {diagnosis.warning && (
                  <div className="flex items-start gap-2.5 rounded-2xl border border-[#D85BBD]/40 bg-[#D85BBD]/10 px-4 py-3 text-xs text-[#F6B4E8]">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#D85BBD]" />
                    <div>
                      <p className="font-semibold">Demo Fallback Active</p>
                      <p className="mt-0.5 text-[#F8F5FF]/85">{diagnosis.warning}</p>
                    </div>
                  </div>
                )}

                {/* Diagnosis Panel */}
                <GlassCard className="border-[#9255E9]/35">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#B995F5]/14 pb-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-display text-base font-bold text-[#F8F5FF]">
                          Diagnosis Result
                        </h3>
                        <DemoBadge
                          label={
                            diagnosis.sourceMode === 'live'
                              ? `Live Groq · ${diagnosis.modelUsed ?? model}`
                              : 'Demo AI Response — Backend Not Connected'
                          }
                          tone={diagnosis.sourceMode === 'live' ? 'cyan' : 'amber'}
                        />
                      </div>
                      <p className="mt-1 text-xs text-[#B9ADC9]">
                        Target: <span className="font-mono text-[#F8F5FF]">{service}</span> ·{' '}
                        {category}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 rounded-xl border border-[#42D6A0]/35 bg-[#42D6A0]/12 px-3 py-1.5">
                      <span className="text-[11px] text-[#B9ADC9]">Confidence</span>
                      <span className="font-mono text-sm font-bold text-[#42D6A0]">
                        {diagnosis.confidenceScore}%
                      </span>
                    </div>
                  </div>

                  {diagnosis.summary && (
                    <p className="mt-3 text-xs leading-relaxed text-[#B9ADC9]">
                      <strong className="text-[#F8F5FF]">Summary:</strong> {diagnosis.summary}
                    </p>
                  )}

                  {/* Suspected Root Cause */}
                  <div className="mt-4 rounded-xl border border-[#B995F5]/16 bg-[#171222]/85 p-4">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[#B995F5]">
                      Suspected Root Cause
                    </p>
                    <p className="mt-1.5 text-sm leading-relaxed text-[#F8F5FF]">
                      {diagnosis.suspectedRootCause}
                    </p>
                  </div>

                  {/* Evidence + Recommended Actions */}
                  <div className="mt-4 grid gap-4 md:grid-cols-2">
                    <div className="rounded-xl border border-[#B995F5]/14 bg-[#171222]/70 p-4">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-[#55D6E5]">
                        Supporting Evidence
                      </p>
                      <ul className="mt-2.5 space-y-2 text-xs text-[#F8F5FF]">
                        {diagnosis.evidence.map((item, idx) => (
                          <li key={idx} className="flex items-start gap-2">
                            <span className="mt-0.5 text-[#55D6E5]">•</span>
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="rounded-xl border border-[#B995F5]/14 bg-[#171222]/70 p-4">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-[#42D6A0]">
                        Recommended Actions
                      </p>
                      <ul className="mt-2.5 space-y-2 text-xs">
                        {diagnosis.recommendedActions.map((action, idx) => {
                          const checked = Boolean(checkedActions[idx]);
                          return (
                            <li key={idx}>
                              <label className="flex cursor-pointer items-start gap-2 text-[#F8F5FF]">
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() =>
                                    setCheckedActions((prev) => ({
                                      ...prev,
                                      [idx]: !prev[idx],
                                    }))
                                  }
                                  className="mt-0.5 accent-[#9255E9]"
                                />
                                <span className={checked ? 'line-through opacity-60' : ''}>
                                  {action}
                                </span>
                              </label>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  </div>

                  {/* Confidence Explanation */}
                  <div className="mt-4 rounded-xl border border-[#B995F5]/12 bg-[#20192E]/70 p-3.5 text-xs text-[#B9ADC9]">
                    <strong className="text-[#F8F5FF]">Confidence Explanation:</strong>{' '}
                    {diagnosis.confidenceExplanation}
                  </div>

                  {/* Actual Recalled Hindsight Memories (when Hindsight responded) */}
                  {diagnosis.hindsight && (
                    <div className="mt-4 rounded-xl border border-[#55D6E5]/20 bg-[#171222]/80 p-3.5 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-[#55D6E5]">
                          Hindsight Memory Recall ({diagnosis.hindsight.bankId})
                        </span>
                        <span className="font-mono text-[11px] text-[#B9ADC9]">
                          {diagnosis.hindsight.connected
                            ? `${diagnosis.hindsight.recalledCount} live memory record(s) retrieved`
                            : diagnosis.hindsight.error || 'Hindsight not connected'}
                        </span>
                      </div>
                      {diagnosis.hindsight.recalledMemories.length > 0 && (
                        <div className="mt-2.5 space-y-2">
                          {diagnosis.hindsight.recalledMemories.map((mem) => (
                            <div
                              key={mem.id}
                              className="rounded-lg border border-[#B995F5]/15 bg-[#20192E]/85 p-2.5"
                            >
                              <div className="flex items-center justify-between font-mono text-[10px] text-[#55D6E5]">
                                <span>{mem.incidentId || mem.documentId || mem.id}</span>
                                <span>{mem.service || mem.type}</span>
                              </div>
                              <p className="mt-1 whitespace-pre-line text-[11px] text-[#F8F5FF]">
                                {mem.text}
                              </p>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Related Previous Incidents */}
                  {diagnosis.relatedIncidents.length > 0 && (
                    <div className="mt-4">
                      <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-[#B9ADC9]">
                        Related Previous Incidents (
                        {diagnosis.sourceMode === 'live'
                          ? 'Grounded in Hindsight Recall'
                          : 'Recalled from Sample Memory'}
                        )
                      </p>
                      <div className="grid gap-2.5 sm:grid-cols-3">
                        {diagnosis.relatedIncidents.map((rel) => {
                          const fullInc = incidents.find((i) => i.id === rel.incidentId);
                          return (
                            <button
                              key={rel.incidentId}
                              type="button"
                              onClick={() => fullInc && onSelectIncident(fullInc)}
                              className="rounded-xl border border-[#B995F5]/15 bg-[#171222]/80 p-3 text-left transition-colors hover:border-[#9255E9]/50"
                            >
                              <div className="flex items-center justify-between font-mono text-[11px]">
                                <span className="text-[#55D6E5]">{rel.incidentId}</span>
                                <span className="text-[#42D6A0]">{rel.similarity}% match</span>
                              </div>
                              <p className="mt-1 line-clamp-2 text-xs font-medium text-[#F8F5FF]">
                                {rel.title}
                              </p>
                              <p className="mt-1 line-clamp-2 text-[11px] text-[#B9ADC9]">
                                {rel.resolutionSummary}
                              </p>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </GlassCard>

                {/* Engineer Confirmation & Verified Resolution */}
                <GlassCard className="border-[#42D6A0]/30">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="font-display text-base font-bold text-[#F8F5FF]">
                        Engineer Confirmation &amp; Memory Retention
                      </h3>
                      <p className="text-xs text-[#B9ADC9]">
                        Confirm or edit the root cause, attempted fixes, and verified resolution before retaining in Hindsight.
                      </p>
                    </div>
                    <SeverityBadge severity={severity} />
                  </div>

                  <form onSubmit={handleConfirm} className="mt-4 space-y-3.5">
                    <div>
                      <label
                        htmlFor="confirm-rc"
                        className="mb-1 block text-xs font-medium text-[#B9ADC9]"
                      >
                        Confirmed Root Cause
                      </label>
                      <textarea
                        id="confirm-rc"
                        rows={2}
                        required
                        value={confirmedRootCause}
                        onChange={(e) => setConfirmedRootCause(e.target.value)}
                        className="w-full rounded-xl border border-[#B995F5]/20 bg-[#171222]/90 px-3 py-2 text-xs text-[#F8F5FF] focus:border-[#42D6A0] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="confirm-attempted"
                        className="mb-1 block text-xs font-medium text-[#B9ADC9]"
                      >
                        Attempted Fixes (semicolon-separated)
                      </label>
                      <input
                        id="confirm-attempted"
                        type="text"
                        value={attemptedFixesText}
                        onChange={(e) => setAttemptedFixesText(e.target.value)}
                        placeholder="e.g. Checked PgBouncer logs; Drained checkout-worker queue"
                        className="w-full rounded-xl border border-[#B995F5]/20 bg-[#171222]/90 px-3 py-2 text-xs text-[#F8F5FF] focus:border-[#42D6A0] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="confirm-res"
                        className="mb-1 block text-xs font-medium text-[#B9ADC9]"
                      >
                        Verified Resolution
                      </label>
                      <textarea
                        id="confirm-res"
                        rows={2}
                        required
                        value={verifiedResolution}
                        onChange={(e) => setVerifiedResolution(e.target.value)}
                        className="w-full rounded-xl border border-[#B995F5]/20 bg-[#171222]/90 px-3 py-2 text-xs text-[#F8F5FF] focus:border-[#42D6A0] focus:outline-none"
                      />
                    </div>

                    {confirmedSaved && retentionResult && (
                      <div
                        className={`rounded-xl border p-3 text-xs ${
                          retentionResult.retained
                            ? 'border-[#42D6A0]/35 bg-[#42D6A0]/10 text-[#94F0CE]'
                            : 'border-[#D85BBD]/35 bg-[#D85BBD]/10 text-[#F6B4E8]'
                        }`}
                      >
                        <p className="font-semibold">
                          {retentionResult.retained
                            ? `Retained in Hindsight bank "${retentionResult.bankId}"`
                            : 'Confirmed in session — Hindsight retention skipped/failed'}
                        </p>
                        <p className="mt-1 font-mono text-[11px]">
                          Document ID: {retentionResult.documentId}
                          {retentionResult.operationId
                            ? ` · Operation: ${retentionResult.operationId}`
                            : ''}
                          {retentionResult.error ? ` · ${retentionResult.error}` : ''}
                        </p>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                      {confirmedSaved ? (
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#42D6A0]">
                          <CheckCircle2 className="h-4 w-4" />
                          Incident Confirmed &amp; Updated Across Workspace
                        </span>
                      ) : (
                        <span className="text-[11px] text-[#B9ADC9]">
                          Hindsight retains this knowledge only after you confirm.
                        </span>
                      )}

                      <button
                        type="submit"
                        disabled={confirmedSaved || isConfirming}
                        className="inline-flex items-center gap-2 rounded-xl border border-[#42D6A0]/45 bg-[#42D6A0]/20 px-4 py-2 text-xs font-semibold text-[#94F0CE] transition-colors hover:bg-[#42D6A0]/30 disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {isConfirming ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <BrainCircuit className="h-4 w-4" />
                        )}
                        {confirmedSaved
                          ? 'Confirmed & Retained'
                          : isConfirming
                            ? 'Retaining to Hindsight...'
                            : 'Confirm & Retain to Memory'}
                      </button>
                    </div>
                  </form>
                </GlassCard>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
