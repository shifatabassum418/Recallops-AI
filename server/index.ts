import cors from 'cors';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import { CATEGORIES, SEVERITIES } from '../src/data/incidents.ts';
import type {
  Incident,
  IncidentCategory,
  IncidentSeverity,
  IncidentStatus,
} from '../src/types/incident.ts';
import {
  ALLOWED_GROQ_MODELS,
  isGroqConfigured,
  isHindsightConfigured,
  serverConfig,
} from './config.ts';
import {
  analyzeIncidentWithGroq,
  checkGroqHealth,
  resolveGroqModel,
} from './services/groqService.ts';
import {
  checkHindsightHealth,
  listRetainedIncidentRecords,
  listStoredMemories,
  recallIncidentMemories,
  reflectOnHindsightMemories,
  retainConfirmedIncidentMemory,
} from './services/hindsightService.ts';
import { incidentStore } from './store/incidentStore.ts';

const app = express();
// Same-origin deployments (Vite proxy in dev, or Express serving dist/ in production) need no CORS.
// For split deployments set CORS_ORIGIN to the frontend origin(s). Never default to "*" in production.
if (serverConfig.corsOrigins.length > 0) {
  app.use(cors({ origin: serverConfig.corsOrigins }));
} else if (!serverConfig.isProduction) {
  app.use(cors());
}
app.use(express.json({ limit: '1mb' }));

const InvestigateSchema = z.object({
  title: z.string().trim().min(3, 'Title must be at least 3 characters').max(240),
  description: z
    .string()
    .trim()
    .min(10, 'Description must be at least 10 characters')
    .max(5000),
  service: z.string().trim().min(2).max(100),
  category: z.enum(CATEGORIES as [IncidentCategory, ...IncidentCategory[]]),
  severity: z.enum(SEVERITIES as [IncidentSeverity, ...IncidentSeverity[]]),
  model: z.string().optional(),
});

const ConfirmResolutionSchema = z.object({
  incidentId: z.string().trim().optional(),
  title: z.string().trim().min(3).max(240),
  symptoms: z.string().trim().min(5).max(5000),
  service: z.string().trim().min(2).max(100),
  category: z.enum(CATEGORIES as [IncidentCategory, ...IncidentCategory[]]),
  severity: z.enum(SEVERITIES as [IncidentSeverity, ...IncidentSeverity[]]),
  confirmedRootCause: z.string().trim().min(5).max(3000),
  attemptedFixes: z.array(z.string().trim().min(1)).max(15).default([]),
  verifiedResolution: z.string().trim().min(5).max(3000),
  evidence: z.array(z.string().trim().min(1)).max(15).default([]),
  confidenceScore: z.number().min(0).max(100).default(85),
});

const StatusUpdateSchema = z.object({
  status: z.enum(['Open', 'Investigating', 'Resolved']),
});

const RecallRequestSchema = z.object({
  query: z.string().trim().min(1).max(1000),
  service: z.string().trim().optional(),
  category: z.string().trim().optional(),
});

const ReflectRequestSchema = z.object({
  query: z.string().trim().min(3).max(1000),
});

/**
 * Rebuilds confirmed incidents from the records actually stored in Hindsight, so the incident
 * ledger (and the INC-xxxx counter) survives server restarts instead of silently reusing IDs
 * and overwriting earlier retained documents.
 */
let hydrated = false;
async function ensureHydratedFromHindsight(): Promise<void> {
  if (hydrated || !isHindsightConfigured()) return;
  const result = await listRetainedIncidentRecords();
  if (!result.connected) return; // try again on the next request
  const validCategories = new Set<string>(CATEGORIES);
  const validSeverities = new Set<string>(SEVERITIES);
  for (const mem of result.memories) {
    if (!mem.incidentId || incidentStore.getById(mem.incidentId)) continue;
    if (!mem.category || !validCategories.has(mem.category)) continue;
    const at = mem.confirmedAt ?? new Date().toISOString();
    const symptoms = mem.symptoms[0] ?? mem.title ?? mem.incidentId;
    incidentStore.addConfirmedIncident({
      id: mem.incidentId,
      title: mem.title ?? mem.incidentId,
      description: symptoms,
      service: mem.service ?? 'unknown-service',
      category: mem.category as IncidentCategory,
      severity: (mem.severity && validSeverities.has(mem.severity) ? mem.severity : 'High') as IncidentSeverity,
      status: 'Resolved',
      createdAt: at,
      resolvedAt: at,
      resolutionMinutes: null,
      suspectedRootCause: mem.confirmedRootCause ?? '',
      confirmedRootCause: mem.confirmedRootCause,
      verifiedResolution: mem.verifiedResolution,
      evidence: [symptoms],
      tags: [mem.service ?? 'unknown-service', 'hindsight-retained'],
      memoryRetained: true,
      isDemo: false,
      timeline: [
        {
          timestamp: at,
          actor: 'RecallOps AI',
          action: 'Loaded from Hindsight',
          detail: `Restored from stored document ${mem.documentId} in bank ${result.bankId}.`,
        },
      ],
    });
  }
  hydrated = true;
}

/**
 * GET /api/health
 * Returns actual backend, Groq, and Hindsight connectivity without ever faking status.
 */
app.get('/api/health', async (_req, res) => {
  const [hindsightHealth, groqHealth] = await Promise.all([
    checkHindsightHealth(),
    checkGroqHealth(),
  ]);

  res.json({
    ok: true,
    timestamp: new Date().toISOString(),
    backendApi: {
      connected: true,
      port: serverConfig.port,
    },
    groqAi: {
      configured: groqHealth.configured,
      connected: groqHealth.connected,
      defaultModel: serverConfig.groqModel,
      allowedModels: ALLOWED_GROQ_MODELS,
      error: groqHealth.error
        ? `${groqHealth.error} Demo diagnosis fallback is active.`
        : null,
    },
    hindsightMemory: hindsightHealth,
  });
});

/**
 * GET /api/incidents
 */
app.get('/api/incidents', async (req, res) => {
  await ensureHydratedFromHindsight();
  const { severity, status, category, service, q } = req.query;
  const items = incidentStore.list({
    severity: typeof severity === 'string' ? (severity as IncidentSeverity) : undefined,
    status: typeof status === 'string' ? (status as IncidentStatus) : undefined,
    category: typeof category === 'string' ? (category as IncidentCategory) : undefined,
    service: typeof service === 'string' ? service : undefined,
    q: typeof q === 'string' ? q : undefined,
  });

  res.json({
    incidents: items,
    total: items.length,
    source: 'backend-store',
  });
});

/**
 * GET /api/incidents/:id
 */
app.get('/api/incidents/:id', (req, res) => {
  const incident = incidentStore.getById(req.params.id);
  if (!incident) {
    res.status(404).json({ error: `Incident ${req.params.id} not found.` });
    return;
  }
  res.json({ incident });
});

/**
 * PATCH /api/incidents/:id/status
 */
app.patch('/api/incidents/:id/status', (req, res) => {
  const parsed = StatusUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid status payload.', issues: parsed.error.issues });
    return;
  }

  const updated = incidentStore.updateStatus(req.params.id, parsed.data.status);
  if (!updated) {
    res.status(404).json({ error: `Incident ${req.params.id} not found.` });
    return;
  }
  res.json({ incident: updated });
});

/**
 * POST /api/investigate
 * Workflow:
 * 1. Recall relevant past incidents from Hindsight (recallops-incidents)
 * 2. Analyze current incident + actual recalled Hindsight memories via Groq SDK
 * 3. Return structured diagnosis + actual recalled memory records
 */
app.post('/api/investigate', async (req, res) => {
  const parsed = InvestigateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: 'Invalid incident investigation payload.',
      issues: parsed.error.issues,
    });
    return;
  }

  const input = parsed.data;
  const recallQuery = `${input.title} ${input.description}`;

  // Step 1: Recall from Hindsight first (even if Groq fails or is unconfigured)
  const hindsightRecall = await recallIncidentMemories(recallQuery, {
    service: input.service,
    category: input.category,
  });

  if (!isGroqConfigured()) {
    res.status(503).json({
      code: 'GROQ_NOT_CONFIGURED',
      error: 'GROQ_API_KEY is not configured in the backend environment.',
      hindsight: {
        connected: hindsightRecall.connected,
        bankId: hindsightRecall.bankId,
        recalledCount: hindsightRecall.memories.length,
        recalledMemories: hindsightRecall.memories,
        error: hindsightRecall.error,
      },
    });
    return;
  }

  try {
    const selectedModel = resolveGroqModel(input.model);
    const { diagnosis, modelUsed } = await analyzeIncidentWithGroq({
      title: input.title,
      description: input.description,
      service: input.service,
      category: input.category,
      severity: input.severity,
      modelOverride: selectedModel,
      recalledMemories: hindsightRecall.memories,
    });

    res.json({
      ...diagnosis,
      sourceMode: 'live',
      modelUsed,
      generatedAt: new Date().toISOString(),
      hindsight: {
        connected: hindsightRecall.connected,
        bankId: hindsightRecall.bankId,
        recalledCount: hindsightRecall.memories.length,
        recalledMemories: hindsightRecall.memories,
        error: hindsightRecall.error,
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Groq investigation failed.';
    res.status(502).json({
      code: 'GROQ_UPSTREAM_ERROR',
      error: message,
      hindsight: {
        connected: hindsightRecall.connected,
        bankId: hindsightRecall.bankId,
        recalledCount: hindsightRecall.memories.length,
        recalledMemories: hindsightRecall.memories,
        error: hindsightRecall.error,
      },
    });
  }
});

/**
 * GET /api/memories
 * Queries Hindsight memory bank (recallops-incidents) directly. Never fakes Hindsight data.
 */
app.get('/api/memories', async (req, res) => {
  const query = typeof req.query.q === 'string' ? req.query.q : undefined;
  const result = await listStoredMemories(query);

  res.json({
    configured: isHindsightConfigured(),
    connected: result.connected,
    bankId: result.bankId,
    memories: result.memories,
    error: result.error,
  });
});

/**
 * POST /api/memories/recall
 */
app.post('/api/memories/recall', async (req, res) => {
  const parsed = RecallRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid recall query.', issues: parsed.error.issues });
    return;
  }

  const result = await recallIncidentMemories(parsed.data.query, {
    service: parsed.data.service,
    category: parsed.data.category,
  });

  if (!result.connected) {
    res.status(503).json({
      configured: isHindsightConfigured(),
      connected: false,
      bankId: result.bankId,
      memories: [],
      error: result.error || 'Hindsight is not reachable.',
    });
    return;
  }

  res.json({
    configured: true,
    connected: true,
    bankId: result.bankId,
    memories: result.memories,
    error: null,
  });
});

/**
 * POST /api/memories/reflect
 */
app.post('/api/memories/reflect', async (req, res) => {
  const parsed = ReflectRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid reflect query.', issues: parsed.error.issues });
    return;
  }

  const result = await reflectOnHindsightMemories(parsed.data.query);
  if (!result.connected) {
    res.status(503).json({
      configured: isHindsightConfigured(),
      connected: false,
      bankId: result.bankId,
      reflection: null,
      error: result.error || 'Hindsight reflect unavailable.',
    });
    return;
  }

  res.json(result);
});

/**
 * POST /api/memories/confirm
 * Retains confirmed incident knowledge in Hindsight ONLY after engineer confirmation.
 */
app.post('/api/memories/confirm', async (req, res) => {
  const parsed = ConfirmResolutionSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: 'Invalid confirmation payload.',
      issues: parsed.error.issues,
    });
    return;
  }

  const data = parsed.data;
  await ensureHydratedFromHindsight();
  const nowIso = new Date().toISOString();
  const incidentId = data.incidentId || incidentStore.nextId();

  const retainOutcome = await retainConfirmedIncidentMemory({
    incidentId,
    title: data.title,
    symptoms: data.symptoms,
    service: data.service,
    category: data.category,
    severity: data.severity,
    confirmedRootCause: data.confirmedRootCause,
    attemptedFixes: data.attemptedFixes,
    verifiedResolution: data.verifiedResolution,
    confirmedAt: nowIso,
  });

  const confirmedIncident: Incident = {
    id: incidentId,
    title: data.title,
    description: data.symptoms,
    service: data.service,
    category: data.category,
    severity: data.severity,
    status: 'Resolved',
    createdAt: nowIso,
    resolvedAt: nowIso,
    resolutionMinutes: null,
    suspectedRootCause: data.confirmedRootCause,
    confirmedRootCause: data.confirmedRootCause,
    verifiedResolution: data.verifiedResolution,
    evidence: data.evidence.length ? data.evidence : [data.symptoms],
    tags: [
      data.service,
      data.category.toLowerCase().replace(/\s+/g, '-'),
      retainOutcome.retained ? 'hindsight-retained' : 'hindsight-pending',
    ],
    memoryRetained: retainOutcome.retained,
    isDemo: false,
    timeline: [
      {
        timestamp: nowIso,
        actor: 'RecallOps AI',
        action: 'Investigation Completed',
        detail: 'Symptoms analyzed and reviewed by engineer.',
      },
      {
        timestamp: nowIso,
        actor: 'On-Call SRE',
        action: retainOutcome.retained
          ? 'Confirmed & Retained in Hindsight'
          : 'Confirmed Locally (Hindsight Offline)',
        detail: retainOutcome.retained
          ? `Stored document ${retainOutcome.documentId} in bank ${retainOutcome.bankId}.`
          : retainOutcome.error || 'Hindsight unavailable during confirmation.',
      },
    ],
  };

  incidentStore.addConfirmedIncident(confirmedIncident);

  res.status(retainOutcome.retained ? 201 : 200).json({
    incident: confirmedIncident,
    retention: retainOutcome,
  });
});

// Unknown API routes return JSON, never the SPA shell.
app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'Unknown API endpoint.' });
});

// Single-service deployment: serve the built frontend (npm run build) from the same Express app.
const distDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist');
if (fs.existsSync(path.join(distDir, 'index.html'))) {
  app.use(express.static(distDir));
  app.use((req, res, next) => {
    if (req.method !== 'GET') return next();
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  const bodyError = err as { type?: string; status?: number };
  if (bodyError?.type === 'entity.parse.failed' || bodyError?.type === 'entity.too.large') {
    res.status(bodyError.status ?? 400).json({ error: 'Invalid or oversized JSON request body.' });
    return;
  }
  console.error('[RecallOps Backend] Unhandled error:', err instanceof Error ? err.message : 'unknown');
  res.status(500).json({ error: 'Internal server error.' });
});

app.listen(serverConfig.port, () => {
  console.log(
    `[RecallOps Backend] Listening on port ${serverConfig.port} | Groq key present=${isGroqConfigured()} (${serverConfig.groqModel}) | Hindsight configured=${isHindsightConfigured()} (bank=${serverConfig.hindsightBankId}) | frontend=${fs.existsSync(path.join(distDir, 'index.html')) ? 'served from dist/' : 'not built (use Vite dev server)'}`,
  );
  void ensureHydratedFromHindsight();
});
