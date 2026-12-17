/**
 * Shared end-to-end learning-loop workflow, used by both the mock and the live scripts.
 * Talks only to the RecallOps HTTP API (the same endpoints the browser uses).
 */
export interface Check {
  name: string;
  pass: boolean;
  detail?: string;
}

export const checks: Check[] = [];

export function check(name: string, pass: boolean, detail?: string): boolean {
  checks.push({ name, pass, detail });
  console.log(`${pass ? '  PASS' : '  FAIL'}  ${name}${detail ? `  -> ${detail}` : ''}`);
  return pass;
}

export function summarize(label: string): boolean {
  const failed = checks.filter((c) => !c.pass);
  console.log(`\n[${label}] ${checks.length - failed.length}/${checks.length} checks passed`);
  if (failed.length) failed.forEach((c) => console.log(`  - FAILED: ${c.name}${c.detail ? ` (${c.detail})` : ''}`));
  return failed.length === 0;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Json = any;

async function call(base: string, method: string, path: string, body?: unknown): Promise<{ status: number; json: Json }> {
  const res = await fetch(`${base}${path}`, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, json: await res.json().catch(() => null) };
}

/** A unique marker lets the live run distinguish this run's memory from anything already in the bank. */
export function scenarioFor(runTag: string) {
  const first = {
    title: `Checkout API 503s after deploy ${runTag}`,
    description:
      `Checkout service returns intermittent 503s right after the ${runTag} release. Postgres connection pool is exhausted ` +
      'and PgBouncer shows many idle-in-transaction sessions held by the new batch job. p99 latency jumped from 180ms to 9s.',
    service: 'checkout-api',
    category: 'Database Failure' as const,
    severity: 'High' as const,
  };
  const similar = {
    title: `Orders API intermittent 503 errors ${runTag}`,
    description:
      'Orders service is throwing 503s under load. Database connections look saturated, PgBouncer reports idle in transaction ' +
      `sessions from a new background job started with the ${runTag} deploy.`,
    service: 'orders-api',
    category: 'Database Failure' as const,
    severity: 'High' as const,
  };
  const confirmed = {
    confirmedRootCause: `The ${runTag} batch job opened transactions and never committed, holding pooled connections idle-in-transaction until the pool was exhausted.`,
    attemptedFixes: ['Restarted checkout pods (no effect)', 'Increased pool size (delayed the failure)'],
    verifiedResolution: `Set idle_in_transaction_session_timeout=30s and fixed the ${runTag} batch job to commit per chunk; 503s stopped within 2 minutes.`,
  };
  return { first, similar, confirmed };
}

export interface WorkflowOptions {
  base: string;
  runTag: string;
  /** Live runs need Groq + Hindsight; abort early if either is not genuinely connected. */
  requireLive: boolean;
}

export async function runLearningLoop(opts: WorkflowOptions): Promise<{ retainedIncidentId: string | null }> {
  const { base, runTag } = opts;
  const { first, similar, confirmed } = scenarioFor(runTag);

  console.log('\n== STEP 0: health (genuine backend checks) ==');
  const health = await call(base, 'GET', '/api/health');
  check('GET /api/health 200', health.status === 200);
  check('Groq connected (verified via models.list)', health.json?.groqAi?.connected === true, health.json?.groqAi?.error ?? '');
  check('Hindsight connected', health.json?.hindsightMemory?.connected === true, health.json?.hindsightMemory?.error ?? '');
  if (opts.requireLive && !(health.json?.groqAi?.connected && health.json?.hindsightMemory?.connected)) {
    console.log('  Aborting: both services must be connected for the learning loop.');
    return { retainedIncidentId: null };
  }

  console.log('\n== STEP 1-5: submit incident #1, recall, diagnose ==');
  const bad = await call(base, 'POST', '/api/investigate', { title: 'x' });
  check('Zod rejects an invalid incident (400)', bad.status === 400);

  const d1 = await call(base, 'POST', '/api/investigate', first);
  check('POST /api/investigate #1 200', d1.status === 200, d1.json?.error ?? '');
  check('Diagnosis has summary, root cause, evidence, actions, confidence', Boolean(
    d1.json?.summary && d1.json?.suspectedRootCause && d1.json?.evidence?.length && d1.json?.recommendedActions?.length && typeof d1.json?.confidenceScore === 'number' && d1.json?.confidenceExplanation,
  ));
  const recalledBefore: Json[] = d1.json?.hindsight?.recalledMemories ?? [];
  check('Run-tagged knowledge is NOT recalled before it is confirmed', !recalledBefore.some((m) => String(m.text).includes(runTag)));
  check('sourceMode is live', d1.json?.sourceMode === 'live');

  console.log('\n== STEP 6-8: engineer confirms, backend retains in Hindsight ==');
  const conf = await call(base, 'POST', '/api/memories/confirm', {
    title: first.title,
    symptoms: first.description,
    service: first.service,
    category: first.category,
    severity: first.severity,
    evidence: d1.json?.evidence ?? [],
    confidenceScore: d1.json?.confidenceScore ?? 80,
    ...confirmed,
  });
  const retention = conf.json?.retention;
  check('POST /api/memories/confirm retained=true', retention?.retained === true, retention?.error ?? '');
  const incidentId: string | null = conf.json?.incident?.id ?? null;
  check('Confirmed incident has a real INC id and no fabricated resolution time', Boolean(incidentId) && conf.json?.incident?.resolutionMinutes === null);

  console.log('\n== Memory Explorer: stored memory is visible ==');
  const mems = await call(base, 'GET', '/api/memories');
  check('GET /api/memories connected', mems.json?.connected === true, mems.json?.error ?? '');
  const stored = (mems.json?.memories ?? []).find((m: Json) => m.incidentId === incidentId);
  check('Retained record is listed with root cause + resolution', Boolean(stored?.confirmedRootCause?.includes(runTag) && stored?.verifiedResolution?.includes(runTag)));

  console.log('\n== STEP 9-10: similar incident benefits from retained memory ==');
  const rc = await call(base, 'POST', '/api/memories/recall', { query: similar.description, service: similar.service, category: similar.category });
  check('POST /api/memories/recall returns the retained incident', (rc.json?.memories ?? []).some((m: Json) => m.incidentId === incidentId), rc.json?.error ?? '');

  const d2 = await call(base, 'POST', '/api/investigate', similar);
  check('POST /api/investigate #2 200', d2.status === 200, d2.json?.error ?? '');
  const recalledAfter: Json[] = d2.json?.hindsight?.recalledMemories ?? [];
  check('Investigation #2 recalled the newly retained incident', recalledAfter.some((m) => m.incidentId === incidentId));
  check('Diagnosis #2 cites the retained incident as related', (d2.json?.relatedIncidents ?? []).some((r: Json) => r.incidentId === incidentId));
  check('No cited incident ID is invented (all appear in recalled memories)', (d2.json?.relatedIncidents ?? []).every((r: Json) => recalledAfter.some((m) => m.incidentId === r.incidentId)));

  console.log('\n== REFLECT ==');
  const rf = await call(base, 'POST', '/api/memories/reflect', { query: 'What recurring root causes appear across database incidents?' });
  check('POST /api/memories/reflect returns synthesized text', rf.status === 200 && typeof rf.json?.reflection === 'string' && rf.json.reflection.length > 0, rf.json?.error ?? '');

  console.log('\n== Incident ledger ==');
  const inc = await call(base, 'GET', '/api/incidents');
  check('GET /api/incidents includes the confirmed incident', (inc.json?.incidents ?? []).some((i: Json) => i.id === incidentId));
  const one = await call(base, 'GET', `/api/incidents/${incidentId}`);
  check('GET /api/incidents/:id 200', one.status === 200);
  const missing = await call(base, 'GET', '/api/incidents/INC-0000');
  check('GET unknown incident 404', missing.status === 404);
  const st = await call(base, 'PATCH', `/api/incidents/${incidentId}/status`, { status: 'Investigating' });
  check('PATCH status 200', st.status === 200 && st.json?.incident?.status === 'Investigating');
  const stBad = await call(base, 'PATCH', `/api/incidents/${incidentId}/status`, { status: 'Nope' });
  check('PATCH invalid status 400', stBad.status === 400);

  return { retainedIncidentId: incidentId };
}
