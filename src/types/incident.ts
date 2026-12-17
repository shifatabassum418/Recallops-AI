export type PageId =
  | 'overview'
  | 'investigate'
  | 'incidents'
  | 'memories'
  | 'analytics'
  | 'workspaces';

export type IncidentSeverity = 'Critical' | 'High' | 'Medium' | 'Low';

export type IncidentStatus = 'Open' | 'Investigating' | 'Resolved';

export type IncidentCategory =
  | 'Database Failure'
  | 'API Latency'
  | 'Authentication'
  | 'Deployment Regression'
  | 'Network Outage'
  | 'Cache Failure';

export interface IncidentTimelineEvent {
  timestamp: string;
  actor: string;
  action: string;
  detail: string;
}

export interface Incident {
  id: string;
  title: string;
  description: string;
  service: string;
  category: IncidentCategory;
  severity: IncidentSeverity;
  status: IncidentStatus;
  createdAt: string; // ISO string
  resolvedAt: string | null;
  resolutionMinutes: number | null;
  suspectedRootCause: string;
  confirmedRootCause: string | null;
  verifiedResolution: string | null;
  evidence: string[];
  tags: string[];
  memoryRetained: boolean;
  isDemo: boolean;
  timeline: IncidentTimelineEvent[];
}

export interface MemoryRecord {
  id: string;
  incidentId: string;
  title: string;
  service: string;
  category: IncidentCategory;
  severity: IncidentSeverity;
  symptoms: string[];
  rootCause: string;
  confirmedResolution: string;
  attemptedFixes?: string[];
  /** 0-100. null for real Hindsight memories: Hindsight does not report a confidence for stored records. */
  confidenceScore: number | null;
  /** null for real Hindsight memories: recall counts are not tracked by the bank. */
  recallCount: number | null;
  retainedAt: string; // ISO string
  sourceLabel:
    | 'Sample Memory'
    | 'Session Confirmed (Demo)'
    | 'Hindsight Recall';
  isDemo: boolean;
}

export interface RecalledMemoryItem {
  id: string;
  text: string;
  type: string;
  source?: 'document' | 'fact';
  confirmedAt?: string | null;
  incidentId: string | null;
  title: string | null;
  service: string | null;
  category: string | null;
  severity: string | null;
  confirmedRootCause: string | null;
  verifiedResolution: string | null;
  attemptedFixes: string[];
  symptoms: string[];
  occurredAt: string | null;
  tags: string[];
  documentId: string | null;
}

export interface InvestigationInput {
  title: string;
  description: string;
  service: string;
  category: IncidentCategory;
  severity: IncidentSeverity;
  model?: 'openai/gpt-oss-120b' | 'qwen/qwen3-32b';
}

export interface DiagnosisResult {
  summary?: string;
  suspectedRootCause: string;
  evidence: string[];
  recommendedActions: string[];
  confidenceScore: number;
  confidenceExplanation: string;
  relatedIncidents: Array<{
    incidentId: string;
    title: string;
    similarity: number;
    resolutionSummary: string;
  }>;
  sourceMode: 'demo' | 'live';
  modelUsed?: string;
  warning?: string;
  hindsight?: {
    connected: boolean;
    bankId: string;
    recalledCount: number;
    recalledMemories: RecalledMemoryItem[];
    error: string | null;
  };
  generatedAt: string;
}

export interface RetentionResult {
  retained: boolean;
  bankId: string;
  documentId: string;
  itemsCount: number;
  async: boolean;
  operationId: string | null;
  error: string | null;
}

export interface ServiceConnectionState {
  backendApi: {
    connected: boolean;
    label: string;
    detail: string;
  };
  groqAi: {
    connected: boolean;
    label: string;
    detail: string;
    defaultModel: string;
    allowedModels: string[];
  };
  hindsightMemory: {
    connected: boolean;
    label: string;
    detail: string;
    bankId: string;
  };
}

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  variant: 'success' | 'info' | 'warning' | 'error';
}
