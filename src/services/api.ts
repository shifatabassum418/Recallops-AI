import {
  DiagnosisResult,
  Incident,
  IncidentCategory,
  IncidentSeverity,
  IncidentStatus,
  InvestigationInput,
  MemoryRecord,
  RecalledMemoryItem,
  RetentionResult,
  ServiceConnectionState,
} from '../types/incident';

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim() || '';

function apiUrl(path: string): string {
  return API_BASE_URL ? `${API_BASE_URL}${path}` : path;
}

export function getOfflineConnectionState(reason?: string): ServiceConnectionState {
  return {
    backendApi: {
      connected: false,
      label: 'Offline (Demo Fallback)',
      detail:
        reason ||
        'Backend API server is not reachable. Displaying synthetic demo dataset and demo responses.',
    },
    groqAi: {
      connected: false,
      label: 'Not Connected (Demo)',
      detail: 'Backend API unavailable. Showing clearly labeled demo diagnoses.',
      defaultModel: 'openai/gpt-oss-120b',
      allowedModels: ['openai/gpt-oss-120b', 'qwen/qwen3-32b'],
    },
    hindsightMemory: {
      connected: false,
      label: 'Sample Memory Only',
      detail: 'Hindsight API unavailable. Displaying sample retained memories.',
      bankId: 'recallops-incidents',
    },
  };
}

interface BackendHealthPayload {
  ok: boolean;
  backendApi: { connected: boolean; port: number };
  groqAi: {
    configured: boolean;
    connected: boolean;
    defaultModel: string;
    allowedModels: string[];
    error: string | null;
  };
  hindsightMemory: {
    configured: boolean;
    connected: boolean;
    bankId: string;
    version: string | null;
    error: string | null;
  };
}

export async function fetchServiceHealth(): Promise<ServiceConnectionState> {
  try {
    const res = await fetch(apiUrl('/api/health'));
    if (!res.ok) {
      return getOfflineConnectionState(`Backend health returned HTTP ${res.status}.`);
    }
    const data = (await res.json()) as BackendHealthPayload;
    return {
      backendApi: {
        connected: Boolean(data.backendApi?.connected),
        label: data.backendApi?.connected ? 'Connected' : 'Offline',
        detail: `Express API server active on port ${data.backendApi?.port ?? 8787}.`,
      },
      groqAi: {
        connected: Boolean(data.groqAi?.connected),
        label: data.groqAi?.connected
          ? `Connected (${data.groqAi.defaultModel})`
          : 'Missing GROQ_API_KEY',
        detail: data.groqAi?.connected
          ? `Live Groq SDK enabled. Default model: ${data.groqAi.defaultModel}.`
          : data.groqAi?.error || 'GROQ_API_KEY not configured on backend.',
        defaultModel: data.groqAi?.defaultModel ?? 'openai/gpt-oss-120b',
        allowedModels: data.groqAi?.allowedModels ?? [
          'openai/gpt-oss-120b',
          'qwen/qwen3-32b',
        ],
      },
      hindsightMemory: {
        connected: Boolean(data.hindsightMemory?.connected),
        label: data.hindsightMemory?.connected
          ? `Connected (${data.hindsightMemory.bankId})`
          : data.hindsightMemory?.configured
            ? 'Unreachable'
            : 'Not Configured',
        detail: data.hindsightMemory?.connected
          ? `Live Hindsight bank "${data.hindsightMemory.bankId}" (${data.hindsightMemory.version ?? 'ready'}).`
          : data.hindsightMemory?.error ||
            'HINDSIGHT_API_URL not configured on backend. Using sample memory fallback.',
        bankId: data.hindsightMemory?.bankId ?? 'recallops-incidents',
      },
    };
  } catch {
    return getOfflineConnectionState();
  }
}

export async function fetchIncidents(): Promise<{
  incidents: Incident[];
  fromBackend: boolean;
}> {
  try {
    const res = await fetch(apiUrl('/api/incidents'));
    if (!res.ok) return { incidents: [], fromBackend: false };
    const data = (await res.json()) as { incidents: Incident[] };
    return { incidents: data.incidents ?? [], fromBackend: true };
  } catch {
    return { incidents: [], fromBackend: false };
  }
}

export async function updateIncidentStatusApi(
  id: string,
  status: IncidentStatus,
): Promise<Incident | null> {
  try {
    const res = await fetch(apiUrl(`/api/incidents/${encodeURIComponent(id)}/status`), {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { incident: Incident };
    return data.incident;
  } catch {
    return null;
  }
}

function mapHindsightItemToMemoryRecord(item: RecalledMemoryItem): MemoryRecord {
  const validCategories: IncidentCategory[] = [
    'Database Failure',
    'API Latency',
    'Authentication',
    'Deployment Regression',
    'Network Outage',
    'Cache Failure',
  ];
  const validSeverities: IncidentSeverity[] = ['Critical', 'High', 'Medium', 'Low'];

  const category = validCategories.includes(item.category as IncidentCategory)
    ? (item.category as IncidentCategory)
    : 'API Latency';
  const severity = validSeverities.includes(item.severity as IncidentSeverity)
    ? (item.severity as IncidentSeverity)
    : 'High';

  return {
    id: item.id,
    incidentId: item.incidentId || item.documentId || 'HINDSIGHT',
    title: item.title || item.text.split('\n')[0].slice(0, 90) || 'Retained Hindsight Memory',
    service: item.service || 'unknown-service',
    category,
    severity,
    symptoms: item.symptoms.length ? item.symptoms : [item.text],
    rootCause: item.confirmedRootCause || item.text,
    confirmedResolution:
      item.verifiedResolution || 'Stored in Hindsight persistent memory bank.',
    attemptedFixes: item.attemptedFixes,
    // Hindsight does not report a confidence or recall count; never invent one.
    confidenceScore: null,
    recallCount: null,
    retainedAt: item.confirmedAt || item.occurredAt || new Date().toISOString(),
    sourceLabel: 'Hindsight Recall',
    isDemo: false,
  };
}

export async function fetchMemoriesFromBackend(query?: string): Promise<{
  connected: boolean;
  bankId: string;
  memories: MemoryRecord[];
  error: string | null;
}> {
  try {
    const qs = query && query.trim() ? `?q=${encodeURIComponent(query.trim())}` : '';
    const res = await fetch(apiUrl(`/api/memories${qs}`));
    if (!res.ok) {
      return {
        connected: false,
        bankId: 'recallops-incidents',
        memories: [],
        error: `Backend /api/memories returned HTTP ${res.status}`,
      };
    }
    const data = (await res.json()) as {
      connected: boolean;
      bankId: string;
      memories: RecalledMemoryItem[];
      error: string | null;
    };
    return {
      connected: data.connected,
      bankId: data.bankId,
      memories: (data.memories ?? []).map(mapHindsightItemToMemoryRecord),
      error: data.error,
    };
  } catch {
    return {
      connected: false,
      bankId: 'recallops-incidents',
      memories: [],
      error: 'Backend API is unreachable.',
    };
  }
}

export async function reflectMemoriesApi(query: string): Promise<{
  connected: boolean;
  bankId: string;
  reflection: string | null;
  error: string | null;
}> {
  try {
    const res = await fetch(apiUrl('/api/memories/reflect'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query }),
    });
    const data = (await res.json()) as {
      connected: boolean;
      bankId: string;
      reflection: string | null;
      error: string | null;
    };
    return data;
  } catch {
    return {
      connected: false,
      bankId: 'recallops-incidents',
      reflection: null,
      error: 'Backend API is unreachable.',
    };
  }
}

export async function confirmResolutionApi(payload: {
  incidentId?: string;
  title: string;
  symptoms: string;
  service: string;
  category: IncidentCategory;
  severity: IncidentSeverity;
  confirmedRootCause: string;
  attemptedFixes: string[];
  verifiedResolution: string;
  evidence: string[];
  confidenceScore: number;
}): Promise<{
  incident: Incident | null;
  retention: RetentionResult | null;
  error: string | null;
}> {
  try {
    const res = await fetch(apiUrl('/api/memories/confirm'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const errBody = (await res.json().catch(() => ({}))) as { error?: string };
      return {
        incident: null,
        retention: null,
        error: errBody.error || `HTTP ${res.status}`,
      };
    }
    const data = (await res.json()) as {
      incident: Incident;
      retention: RetentionResult;
    };
    return { incident: data.incident, retention: data.retention, error: null };
  } catch {
    return {
      incident: null,
      retention: null,
      error: 'Backend API unreachable.',
    };
  }
}

function buildDemoDiagnosis(
  input: InvestigationInput,
  existingIncidents: Incident[],
  existingMemories: MemoryRecord[],
  warning?: string,
  hindsight?: DiagnosisResult['hindsight'],
): DiagnosisResult {
  const normalizedQuery =
    `${input.title} ${input.description} ${input.service} ${input.category}`.toLowerCase();

  const scoredMemories = existingMemories
    .map((mem) => {
      let score = 48;
      if (mem.category === input.category) score += 26;
      if (mem.service === input.service) score += 16;
      const keywords = mem.title.toLowerCase().split(/\s+/);
      const matches = keywords.filter(
        (word) => word.length > 4 && normalizedQuery.includes(word),
      ).length;
      score += Math.min(9, matches * 3);
      return { mem, score: Math.min(96, score) };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);

  const categoryTemplates: Record<
    IncidentCategory,
    { rootCause: string; evidence: string[]; actions: string[] }
  > = {
    'Database Failure': {
      rootCause: `Probable connection pool saturation or lock contention on ${input.service} triggered by unthrottled query volume or long-running idle transactions.`,
      evidence: [
        `Symptom signature aligns with historical Database Failure patterns on ${input.service}.`,
        'Elevated lock wait / active connection queue depth typically precedes 503 error bursts.',
        scoredMemories[0]
          ? `Sample memory ${scoredMemories[0].mem.id} (${scoredMemories[0].score}% match) documented similar transaction hold behavior.`
          : 'Check pg_stat_activity and WAL replication lag metrics.',
      ],
      actions: [
        'Inspect active/idle-in-transaction sessions and terminate runaway queries exceeding 60s.',
        'Verify PgBouncer / connection pooler max_client_conn and statement_timeout limits.',
        'Compare recent migration or batch job schedules against error onset timestamp.',
      ],
    },
    'API Latency': {
      rootCause: `Tail latency degradation on ${input.service} likely caused by downstream dependency stalls, thread/event-loop blocking, or missing per-route circuit breakers.`,
      evidence: [
        `Reported latency behavior on ${input.service} matches prior head-of-line blocking patterns.`,
        'High p99 divergence relative to p50 indicates queuing or synchronous I/O contention.',
        scoredMemories[0]
          ? `Sample memory ${scoredMemories[0].mem.id} (${scoredMemories[0].score}% match) points to unbounded retry or sync I/O.`
          : 'Review OpenTelemetry span breakdowns across upstream calls.',
      ],
      actions: [
        'Isolate slow spans in distributed traces to separate compute vs. downstream wait time.',
        'Enforce strict per-dependency timeouts and circuit-breaking thresholds.',
        'Check worker pool saturation, GC pauses, and background compaction IOPS.',
      ],
    },
    Authentication: {
      rootCause: `Token verification or session validation failure in ${input.service}, commonly driven by JWKS cache misses, clock skew, or cookie policy mismatches.`,
      evidence: [
        `Auth failure symptoms on ${input.service} match historical token/session regression patterns.`,
        'Sudden 401/504 bursts correlate with key rotation, IdP throttling, or clock drift.',
        scoredMemories[0]
          ? `Sample memory ${scoredMemories[0].mem.id} (${scoredMemories[0].score}% match) captured a related auth failure mode.`
          : 'Inspect IdP /.well-known/jwks.json response codes and pod NTP sync.',
      ],
      actions: [
        'Verify JWKS caching TTL and enable stale-while-revalidate fallback on IdP 429/5xx.',
        'Check NTP synchronization (chronyd) across compute nodes for JWT iat/exp drift.',
        'Audit recent cookie SameSite or CORS header changes on auth callback routes.',
      ],
    },
    'Deployment Regression': {
      rootCause: `Recent release or configuration change on ${input.service} introduced an application, query, or environment schema regression.`,
      evidence: [
        'Error onset closely tracks deployment or Helm/ConfigMap rollout signals.',
        `Category ${input.category} historically resolves fastest via targeted rollback + contract tests.`,
        scoredMemories[0]
          ? `Sample memory ${scoredMemories[0].mem.id} (${scoredMemories[0].score}% match) confirmed rapid recovery after rollback.`
          : 'Diff active deployment manifest and environment keys against last healthy revision.',
      ],
      actions: [
        `Trigger canary abort or rollback of ${input.service} to last verified healthy revision.`,
        'Diff recent PRs for ORM query changes, missing env vars, or asset invalidation order.',
        'Add automated pre-deploy schema / query-count guardrails before re-promoting.',
      ],
    },
    'Network Outage': {
      rootCause: `Transport-layer packet loss, DNS throttling, or SNAT/MTU mismatch impacting traffic routed through ${input.service}.`,
      evidence: [
        'Intermittent connection resets and SYN timeouts indicate path-level or conntrack exhaustion.',
        `Severity (${input.severity}) warrants immediate traffic draining away from degraded AZ/POP.`,
        scoredMemories[0]
          ? `Sample memory ${scoredMemories[0].mem.id} (${scoredMemories[0].score}% match) resolved a similar network path failure.`
          : 'Run mtr/tcpdump and inspect CoreDNS & NAT Gateway ErrorPortAllocation.',
      ],
      actions: [
        'Shift Anycast / load-balancer weights away from the affected AZ or POP.',
        'Inspect TCP retransmissions, path MTU/MSS clamping, and conntrack table utilization.',
        'Verify HTTP keep-alive pooling and NodeLocal DNSCache health.',
      ],
    },
    'Cache Failure': {
      rootCause: `Redis memory pressure, un-TTL’d key growth, or synchronized cache invalidation causing origin overload on ${input.service}.`,
      evidence: [
        'Elevated cache miss rates paired with origin latency indicate eviction or stampede.',
        `Pattern strongly resembles prior Cache Failure incidents on ${input.service}.`,
        scoredMemories[0]
          ? `Sample memory ${scoredMemories[0].mem.id} (${scoredMemories[0].score}% match) resolved via TTL enforcement & singleflight.`
          : 'Check Redis INFO memory, evicted_keys, and key prefix distribution.',
      ],
      actions: [
        'Run non-blocking keyspace prefix scan to identify unbounded keys lacking TTL.',
        'Enable singleflight request coalescing and stale-while-revalidate grace windows.',
        'Add randomized TTL jitter (+/- 15%) to prevent synchronized midnight expirations.',
      ],
    },
  };

  const template = categoryTemplates[input.category];
  const topSimilarity = scoredMemories[0]?.score ?? 74;
  const relatedIncidents = scoredMemories.map(({ mem, score }) => {
    const matchedIncident = existingIncidents.find((inc) => inc.id === mem.incidentId);
    return {
      incidentId: mem.incidentId,
      title: matchedIncident?.title ?? mem.title,
      similarity: score,
      resolutionSummary: mem.confirmedResolution,
    };
  });

  return {
    summary: `Demo diagnosis for ${input.service} (${input.category}).`,
    suspectedRootCause: template.rootCause,
    evidence: template.evidence,
    recommendedActions: template.actions,
    confidenceScore: topSimilarity,
    confidenceExplanation: `Demo confidence (${topSimilarity}%) is estimated from category alignment (${input.category}), service match (${input.service}), and ${relatedIncidents.length} sample memory matches. Configure GROQ_API_KEY and HINDSIGHT_API_URL on the backend for live AI reasoning.`,
    relatedIncidents,
    sourceMode: 'demo',
    warning,
    hindsight,
    generatedAt: new Date().toISOString(),
  };
}

/**
 * Calls POST /api/investigate on the backend.
 * Falls back cleanly to clearly labeled Demo Mode if Groq credentials are missing or backend is offline.
 */
export async function analyzeIncident(
  input: InvestigationInput,
  existingIncidents: Incident[],
  existingMemories: MemoryRecord[],
): Promise<DiagnosisResult> {
  try {
    const response = await fetch(apiUrl('/api/investigate'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });

    if (response.ok) {
      const liveData = (await response.json()) as DiagnosisResult;
      return { ...liveData, sourceMode: 'live' };
    }

    const errData = (await response.json().catch(() => ({}))) as {
      error?: string;
      code?: string;
      hindsight?: DiagnosisResult['hindsight'];
    };

    const warningMsg =
      errData.error || `Backend returned HTTP ${response.status}; showing Demo AI fallback.`;

    return buildDemoDiagnosis(
      input,
      existingIncidents,
      existingMemories,
      warningMsg,
      errData.hindsight,
    );
  } catch {
    return buildDemoDiagnosis(
      input,
      existingIncidents,
      existingMemories,
      'Backend API server is unreachable; showing Demo AI fallback.',
    );
  }
}
