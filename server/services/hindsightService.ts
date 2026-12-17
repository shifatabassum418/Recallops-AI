import {
  HindsightClient,
  HindsightError,
  type RecallResult,
} from '@vectorize-io/hindsight-client';
import { isHindsightConfigured, serverConfig } from '../config.ts';

export interface HindsightHealthStatus {
  configured: boolean;
  connected: boolean;
  bankId: string;
  version: string | null;
  error: string | null;
}

export interface RecalledHindsightMemory {
  id: string;
  text: string;
  type: string;
  /** 'document' = the engineer-confirmed record retained by RecallOps; 'fact' = a raw Hindsight-extracted fact/observation. */
  source: 'document' | 'fact';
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
  confirmedAt: string | null;
  tags: string[];
  documentId: string | null;
}

export interface RetainIncidentMemoryInput {
  incidentId: string;
  title: string;
  symptoms: string;
  service: string;
  category: string;
  severity: string;
  confirmedRootCause: string;
  attemptedFixes: string[];
  verifiedResolution: string;
  confirmedAt: string;
}

export interface RetainMemoryOutcome {
  retained: boolean;
  bankId: string;
  documentId: string;
  itemsCount: number;
  async: boolean;
  operationId: string | null;
  error: string | null;
}

type StoredDocument = NonNullable<Awaited<ReturnType<HindsightClient['getDocument']>>>;

const MAX_RECALLED_MEMORIES = 6;
const MAX_DOCUMENTS_LISTED = 50;
const RECALL_QUERY_MAX_CHARS = 1500;

let cachedClient: HindsightClient | null = null;
let bankInitialized = false;
let bankWarningLogged = false;

function getClient(): HindsightClient | null {
  if (!isHindsightConfigured()) return null;
  if (!cachedClient) {
    cachedClient = new HindsightClient({
      baseUrl: serverConfig.hindsightApiUrl,
      ...(serverConfig.hindsightApiKey ? { apiKey: serverConfig.hindsightApiKey } : {}),
    });
  }
  return cachedClient;
}

function describeError(err: unknown, label: string): string {
  if (err instanceof HindsightError) {
    return `Hindsight ${label} error (${err.statusCode ?? 'network'}): ${err.message}`;
  }
  if (err instanceof Error) {
    return err.name === 'AbortError' ? `Hindsight ${label} timed out.` : err.message;
  }
  return `Hindsight ${label} failed.`;
}

async function ensureBankExists(client: HindsightClient, signal?: AbortSignal): Promise<void> {
  if (bankInitialized) return;
  try {
    await client.createBank(serverConfig.hindsightBankId, {
      name: 'RecallOps AI Incident Memory Bank',
      retainMission:
        'Extract structured incident symptoms, affected service, confirmed root cause, attempted fixes, and verified resolutions for engineering recall.',
      reflectMission:
        'Synthesize operational patterns across past software incidents to accelerate root-cause diagnosis and prevent regressions.',
      signal,
    });
    bankInitialized = true;
  } catch (err) {
    // The bank may already exist or bank mutation may be restricted for this key;
    // retain/recall can still work, so do not fail the request, but do not hide it either.
    if (!bankWarningLogged) {
      bankWarningLogged = true;
      console.warn(`[Hindsight] Bank setup warning: ${describeError(err, 'createBank')}`);
    }
  }
}

/* ------------------------------------------------------------------ */
/* Parsing of the structured records RecallOps retains                 */
/* ------------------------------------------------------------------ */

function extractLine(text: string, label: string): string | null {
  const match = text.match(new RegExp(`^${label}:\\s*(.+)$`, 'im'));
  return match ? match[1].trim() : null;
}

function splitFixes(raw: string | null | undefined): string[] {
  if (!raw || /^none recorded$/i.test(raw.trim())) return [];
  return raw
    .split(/\s*;\s*|\s*\|\s*/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function metaString(meta: Record<string, unknown> | null | undefined, key: string): string | null {
  const v = meta?.[key];
  return typeof v === 'string' && v.trim() ? v.trim() : null;
}

/** Whether a stored document is a RecallOps confirmed-incident record. */
function isIncidentText(text: string | null | undefined): boolean {
  return Boolean(text && /^Incident ID:\s*\S+/im.test(text));
}

function documentToMemory(doc: StoredDocument): RecalledHindsightMemory {
  const text = doc.original_text ?? '';
  const meta = (doc.document_metadata ?? null) as Record<string, unknown> | null;
  const field = (label: string, metaKey: string) =>
    extractLine(text, label) ?? metaString(meta, metaKey);

  const symptoms = field('Symptoms', 'symptoms');
  return {
    id: doc.id,
    text,
    type: 'incident_record',
    source: 'document',
    incidentId: field('Incident ID', 'incident_id') ?? doc.id,
    title: field('Title', 'title'),
    service: field('Service', 'service'),
    category: field('Category', 'category'),
    severity: field('Severity', 'severity'),
    confirmedRootCause: field('Confirmed Root Cause', 'confirmed_root_cause'),
    verifiedResolution: field('Verified Resolution', 'verified_resolution'),
    attemptedFixes: splitFixes(field('Attempted Fixes', 'attempted_fixes')),
    symptoms: symptoms ? [symptoms] : [],
    occurredAt: field('Confirmed At', 'confirmed_at') ?? doc.created_at ?? null,
    confirmedAt: field('Confirmed At', 'confirmed_at'),
    tags: doc.tags ?? [],
    documentId: doc.id,
  };
}

function factToMemory(item: RecallResult): RecalledHindsightMemory {
  const meta = item.metadata ?? {};
  return {
    id: item.id,
    text: item.text,
    type: item.type ?? 'fact',
    source: 'fact',
    incidentId: meta.incident_id || extractLine(item.text, 'Incident ID') || item.document_id || null,
    title: meta.title || extractLine(item.text, 'Title'),
    service: meta.service || extractLine(item.text, 'Service'),
    category: meta.category || extractLine(item.text, 'Category'),
    severity: meta.severity || extractLine(item.text, 'Severity'),
    confirmedRootCause: meta.confirmed_root_cause || extractLine(item.text, 'Confirmed Root Cause'),
    verifiedResolution: meta.verified_resolution || extractLine(item.text, 'Verified Resolution'),
    attemptedFixes: splitFixes(meta.attempted_fixes || extractLine(item.text, 'Attempted Fixes')),
    symptoms: [meta.symptoms || item.text],
    occurredAt: item.occurred_start || item.mentioned_at || meta.confirmed_at || null,
    confirmedAt: meta.confirmed_at || null,
    tags: item.tags ?? [],
    documentId: item.document_id ?? null,
  };
}

/* ------------------------------------------------------------------ */
/* Health                                                              */
/* ------------------------------------------------------------------ */

export async function checkHindsightHealth(): Promise<HindsightHealthStatus> {
  const client = getClient();
  if (!client) {
    return {
      configured: false,
      connected: false,
      bankId: serverConfig.hindsightBankId,
      version: null,
      error: 'HINDSIGHT_API_URL (or HINDSIGHT_API_KEY for Hindsight Cloud) is not configured in backend environment.',
    };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), Math.min(serverConfig.hindsightTimeoutMs, 6000));
  try {
    const versionInfo = await client.getVersion({ signal: controller.signal });
    await ensureBankExists(client, controller.signal);
    return {
      configured: true,
      connected: true,
      bankId: serverConfig.hindsightBankId,
      version: versionInfo.api_version ?? 'connected',
      error: null,
    };
  } catch (err) {
    return {
      configured: true,
      connected: false,
      bankId: serverConfig.hindsightBankId,
      version: null,
      error: describeError(err, 'health check'),
    };
  } finally {
    clearTimeout(timer);
  }
}

/* ------------------------------------------------------------------ */
/* RECALL                                                              */
/* ------------------------------------------------------------------ */

interface MemoryListResult {
  connected: boolean;
  bankId: string;
  memories: RecalledHindsightMemory[];
  error: string | null;
}

function disconnected(error: string): MemoryListResult {
  return { connected: false, bankId: serverConfig.hindsightBankId, memories: [], error };
}

const NOT_CONFIGURED = 'Hindsight is not configured (set HINDSIGHT_API_URL / HINDSIGHT_API_KEY).';

/**
 * RECALL: semantic retrieval from the Hindsight bank.
 * Hindsight returns extracted facts; each fact points to the source document. We hydrate those
 * documents so the diagnosis is grounded in the full engineer-confirmed record (root cause,
 * attempted fixes, verified resolution) rather than in paraphrased fragments.
 */
export async function recallIncidentMemories(
  query: string,
  options?: { service?: string; category?: string; maxTokens?: number },
): Promise<MemoryListResult> {
  const client = getClient();
  if (!client) return disconnected(NOT_CONFIGURED);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), serverConfig.hindsightTimeoutMs);

  try {
    await ensureBankExists(client, controller.signal);

    const enrichedQuery = [
      options?.service ? `Service: ${options.service}.` : '',
      options?.category ? `Category: ${options.category}.` : '',
      query,
    ]
      .filter(Boolean)
      .join(' ')
      .slice(0, RECALL_QUERY_MAX_CHARS);

    const response = await client.recall(serverConfig.hindsightBankId, enrichedQuery, {
      budget: 'mid',
      maxTokens: options?.maxTokens ?? 2048,
      signal: controller.signal,
    });
    const results = response.results ?? [];

    const docIds: string[] = [];
    for (const r of results) {
      if (r.document_id && !docIds.includes(r.document_id)) docIds.push(r.document_id);
    }
    const docs = await Promise.all(
      docIds.slice(0, MAX_RECALLED_MEMORIES).map((id) =>
        client
          .getDocument(serverConfig.hindsightBankId, id, { signal: controller.signal })
          .catch(() => null),
      ),
    );
    const hydrated = new Map<string, RecalledHindsightMemory>();
    docs.forEach((doc, i) => {
      if (doc && isIncidentText(doc.original_text)) hydrated.set(docIds[i], documentToMemory(doc));
    });

    const memories: RecalledHindsightMemory[] = [];
    const seen = new Set<string>();
    for (const r of results) {
      const docMem = r.document_id ? hydrated.get(r.document_id) : undefined;
      const mem = docMem ?? factToMemory(r);
      const key = docMem ? `doc:${r.document_id}` : `fact:${r.id}`;
      if (seen.has(key)) continue;
      seen.add(key);
      memories.push(mem);
      if (memories.length >= MAX_RECALLED_MEMORIES) break;
    }

    return { connected: true, bankId: serverConfig.hindsightBankId, memories, error: null };
  } catch (err) {
    return disconnected(describeError(err, 'recall'));
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Lists the confirmed-incident documents actually stored in Hindsight (newest first).
 * Used by Memory Explorer and to rebuild the incident ledger after a server restart.
 */
export async function listRetainedIncidentRecords(): Promise<MemoryListResult> {
  const client = getClient();
  if (!client) return disconnected(NOT_CONFIGURED);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), serverConfig.hindsightTimeoutMs);
  try {
    await ensureBankExists(client, controller.signal);
    const list = await client.listDocuments(serverConfig.hindsightBankId, {
      limit: MAX_DOCUMENTS_LISTED,
      signal: controller.signal,
    });
    const docs = await Promise.all(
      (list.items ?? []).map((item) =>
        client
          .getDocument(serverConfig.hindsightBankId, item.id, { signal: controller.signal })
          .catch(() => null),
      ),
    );
    const memories = docs
      .filter((d): d is StoredDocument => Boolean(d) && isIncidentText(d!.original_text))
      .map(documentToMemory)
      .sort((a, b) => (b.confirmedAt ?? '').localeCompare(a.confirmedAt ?? ''));
    return { connected: true, bankId: serverConfig.hindsightBankId, memories, error: null };
  } catch (err) {
    return disconnected(describeError(err, 'listDocuments'));
  } finally {
    clearTimeout(timer);
  }
}

/** Memory Explorer source: semantic recall when a query is given, otherwise the stored documents. */
export async function listStoredMemories(query?: string): Promise<MemoryListResult> {
  if (query && query.trim().length > 0) {
    return recallIncidentMemories(query.trim(), { maxTokens: 4096 });
  }
  return listRetainedIncidentRecords();
}

/* ------------------------------------------------------------------ */
/* RETAIN                                                              */
/* ------------------------------------------------------------------ */

export async function retainConfirmedIncidentMemory(
  input: RetainIncidentMemoryInput,
): Promise<RetainMemoryOutcome> {
  const client = getClient();
  const documentId = `incident-${input.incidentId.toLowerCase()}`;
  const failed = (error: string): RetainMemoryOutcome => ({
    retained: false,
    bankId: serverConfig.hindsightBankId,
    documentId,
    itemsCount: 0,
    async: false,
    operationId: null,
    error,
  });

  if (!client) return failed(NOT_CONFIGURED);

  const controller = new AbortController();
  // Retain runs LLM fact extraction synchronously, so allow more time than a read.
  const timer = setTimeout(() => controller.abort(), serverConfig.hindsightTimeoutMs * 4);

  try {
    await ensureBankExists(client, controller.signal);

    const attemptedFixesText =
      input.attemptedFixes.length > 0 ? input.attemptedFixes.join('; ') : 'None recorded';

    const content = [
      `Incident ID: ${input.incidentId}`,
      `Title: ${input.title}`,
      `Service: ${input.service}`,
      `Category: ${input.category}`,
      `Severity: ${input.severity}`,
      `Symptoms: ${input.symptoms.replace(/\s*\n\s*/g, ' ')}`,
      `Confirmed Root Cause: ${input.confirmedRootCause.replace(/\s*\n\s*/g, ' ')}`,
      `Attempted Fixes: ${attemptedFixesText.replace(/\s*\n\s*/g, ' ')}`,
      `Verified Resolution: ${input.verifiedResolution.replace(/\s*\n\s*/g, ' ')}`,
      `Confirmed At: ${input.confirmedAt}`,
    ].join('\n');

    const result = await client.retain(serverConfig.hindsightBankId, content, {
      documentId,
      timestamp: input.confirmedAt,
      context: `Engineer-confirmed incident resolution for ${input.service} (${input.category})`,
      async: false, // synchronous: the memory is searchable as soon as this call returns
      tags: [
        `service:${input.service}`,
        `category:${input.category.toLowerCase().replace(/\s+/g, '-')}`,
        `severity:${input.severity.toLowerCase()}`,
      ],
      metadata: {
        incident_id: input.incidentId,
        title: input.title,
        service: input.service,
        category: input.category,
        severity: input.severity,
        symptoms: input.symptoms.slice(0, 500),
        confirmed_root_cause: input.confirmedRootCause.slice(0, 500),
        attempted_fixes: attemptedFixesText.slice(0, 500),
        verified_resolution: input.verifiedResolution.slice(0, 500),
        confirmed_at: input.confirmedAt,
      },
      signal: controller.signal,
    });

    if (!result.success) return failed('Hindsight reported that retain was not successful.');

    return {
      retained: true,
      bankId: result.bank_id || serverConfig.hindsightBankId,
      documentId,
      itemsCount: result.items_count ?? 1,
      async: Boolean(result.async),
      operationId: result.operation_id ?? null,
      error: null,
    };
  } catch (err) {
    return failed(describeError(err, 'retain'));
  } finally {
    clearTimeout(timer);
  }
}

/* ------------------------------------------------------------------ */
/* REFLECT                                                             */
/* ------------------------------------------------------------------ */

export async function reflectOnHindsightMemories(query: string): Promise<{
  connected: boolean;
  bankId: string;
  reflection: string | null;
  error: string | null;
}> {
  const client = getClient();
  if (!client) {
    return { connected: false, bankId: serverConfig.hindsightBankId, reflection: null, error: NOT_CONFIGURED };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), serverConfig.hindsightTimeoutMs * 2);

  try {
    await ensureBankExists(client, controller.signal);
    const result = await client.reflect(serverConfig.hindsightBankId, query, {
      budget: 'mid',
      context:
        'You are the RecallOps AI incident response memory engine. Synthesize recurring root causes, failure patterns, and proven fixes across confirmed incidents. Only state what the stored incidents support.',
      includeFacts: true,
      signal: controller.signal,
    });
    return { connected: true, bankId: serverConfig.hindsightBankId, reflection: result.text, error: null };
  } catch (err) {
    return {
      connected: false,
      bankId: serverConfig.hindsightBankId,
      reflection: null,
      error: describeError(err, 'reflect'),
    };
  } finally {
    clearTimeout(timer);
  }
}
