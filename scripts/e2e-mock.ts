/**
 * MOCK end-to-end test of the RecallOps backend plumbing.
 *
 * Starts local FAKE Hindsight and Groq HTTP servers, then boots the REAL Express server pointed
 * at them and runs the full learning loop. This verifies RecallOps' own code (validation, recall ->
 * prompt -> diagnosis -> confirm -> retain -> recall, hallucination filtering, restart hydration,
 * failure handling). It does NOT prove that real Groq or real Hindsight behave identically;
 * use `npm run test:e2e:live` with real credentials for that.
 */
import http from 'node:http';
import { spawn, type ChildProcess } from 'node:child_process';
import { check, checks, runLearningLoop, summarize } from './e2e-workflow.ts';

/* ------------------------------ fake Hindsight ------------------------------ */
interface Doc { id: string; text: string; metadata: Record<string, string>; tags: string[]; created_at: string }
const docs = new Map<string, Doc>();
let hindsightDown = false;
const LABEL_WORDS = new Set(['service', 'category', 'severity', 'title', 'incident', 'symptoms', 'confirmed', 'root', 'cause', 'attempted', 'fixes', 'verified', 'resolution', 'failure', 'with', 'that', 'from', 'after', 'this', 'were']);
const tokens = (s: string) => new Set((s.toLowerCase().match(/[a-z0-9_]{4,}/g) ?? []).filter((t) => !LABEL_WORDS.has(t)));

function readBody(req: http.IncomingMessage): Promise<any> {
  return new Promise((resolve) => {
    let d = '';
    req.on('data', (c) => (d += c));
    req.on('end', () => resolve(d ? JSON.parse(d) : {}));
  });
}

const hindsight = http.createServer(async (req, res) => {
  const send = (code: number, body: unknown) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(body)); };
  if (hindsightDown) return send(503, { detail: 'mock hindsight down' });
  const url = new URL(req.url || '/', 'http://x');
  const p = url.pathname;
  const body = req.method === 'GET' ? {} : await readBody(req);

  if (p === '/version') return send(200, { api_version: 'mock-1.0', features: {} });
  if (/^\/v1\/default\/banks\/[^/]+$/.test(p) && req.method !== 'GET') return send(200, { bank_id: p.split('/').pop(), name: 'mock' });
  if (p.endsWith('/memories') && req.method === 'POST') {
    for (const item of body.items ?? []) {
      const id = item.document_id ?? `doc-${docs.size}`;
      docs.set(id, { id, text: item.content, metadata: item.metadata ?? {}, tags: item.tags ?? [], created_at: new Date().toISOString() });
    }
    return send(200, { success: true, bank_id: p.split('/')[4], items_count: (body.items ?? []).length, async: false });
  }
  if (p.endsWith('/memories/recall')) {
    const q = tokens(body.query ?? '');
    const results = [...docs.values()]
      .map((d) => ({ d, score: [...tokens(d.text)].filter((t) => q.has(t)).length }))
      .filter((x) => x.score >= 3)
      .sort((a, b) => b.score - a.score)
      .map(({ d }) => ({ id: `fact-${d.id}`, text: `Extracted fact from ${d.id}`, type: 'experience', document_id: d.id, metadata: null, tags: d.tags }));
    return send(200, { results });
  }
  if (p.endsWith('/reflect')) return send(200, { text: `Mock reflection over ${docs.size} stored incident(s).`, based_on: [] });
  const docMatch = p.match(/\/documents\/([^/]+)$/);
  if (docMatch) {
    const d = docs.get(decodeURIComponent(docMatch[1]));
    if (!d) return send(404, { detail: 'not found' });
    return send(200, { id: d.id, bank_id: 'b', original_text: d.text, content_hash: 'h', created_at: d.created_at, updated_at: d.created_at, memory_unit_count: 1, tags: d.tags, document_metadata: d.metadata });
  }
  if (p.endsWith('/documents')) {
    const items = [...docs.values()].map((d) => ({ id: d.id, created_at: d.created_at, tags: d.tags, document_metadata: d.metadata, text_length: d.text.length }));
    return send(200, { items, total: items.length, limit: 50, offset: 0 });
  }
  console.log(`  [mock hindsight] unhandled ${req.method} ${p}`);
  return send(404, { detail: `mock has no route for ${req.method} ${p}` });
});

/* -------------------------------- fake Groq --------------------------------- */
const groqPrompts: string[] = [];
const groq = http.createServer(async (req, res) => {
  const send = (code: number, body: unknown) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(body)); };
  if (req.url?.includes('/models')) return send(200, { object: 'list', data: [{ id: 'openai/gpt-oss-120b', object: 'model' }] });
  const body = await readBody(req);
  const user: string = body.messages?.find((m: any) => m.role === 'user')?.content ?? '';
  groqPrompts.push(user);
  const ids = [...user.matchAll(/incidentId=(INC-\d+)/g)].map((m) => m[1]);
  const resolution = user.match(/Verified Resolution:\s*(.+)/)?.[1] ?? '';
  const diagnosis = ids.length
    ? {
        summary: 'Connection pool exhaustion from idle-in-transaction sessions, matching a prior confirmed incident.',
        suspectedRootCause: 'A new batch job holds transactions open, exhausting the Postgres pool (see Memory #1).',
        evidence: ['Per Memory #1: identical idle-in-transaction pattern.', 'PgBouncer idle sessions reported in the incident text.'],
        recommendedActions: [`Apply prior verified fix: ${resolution}`, 'Inspect pg_stat_activity.'],
        confidenceScore: 88,
        confidenceExplanation: 'Strong match with a recalled engineer-confirmed incident.',
        // second entry is a deliberately INVENTED id that the backend must drop
        relatedIncidents: [
          { incidentId: ids[0], title: 'Prior pool exhaustion', similarity: 90, resolutionSummary: resolution || 'see memory' },
          { incidentId: 'INC-9999', title: 'Made-up incident', similarity: 80, resolutionSummary: 'invented' },
        ],
      }
    : {
        summary: 'Intermittent 503s consistent with connection pool exhaustion after a deploy.',
        suspectedRootCause: 'Likely a new batch job holding database connections open.',
        evidence: ['Report mentions idle-in-transaction sessions and pool exhaustion.'],
        recommendedActions: ['Check pg_stat_activity', 'Set idle_in_transaction_session_timeout'],
        confidenceScore: 92, // deliberately overconfident: backend must cap it when no memory was recalled
        confidenceExplanation: 'Symptoms are classic for this failure mode.',
        relatedIncidents: [],
      };
  send(200, { id: 'c1', object: 'chat.completion', created: 0, model: body.model, choices: [{ index: 0, finish_reason: 'stop', message: { role: 'assistant', content: JSON.stringify(diagnosis) } }] });
});

/* ------------------------------- server control ------------------------------ */
const SERVER_PORT = 18787;
let server: ChildProcess | null = null;
async function startServer(extraEnv: Record<string, string> = {}) {
  const stale = await fetch(`http://127.0.0.1:${SERVER_PORT}/api/health`).then(() => true).catch(() => false);
  if (stale) throw new Error(`Port ${SERVER_PORT} is already serving a stale process; refusing to test it.`);
  server = spawn(process.execPath, ['--import', 'tsx', 'server/index.ts'], {
    env: { ...process.env, PORT: String(SERVER_PORT), GROQ_API_KEY: 'mock-groq-key', GROQ_BASE_URL: 'http://127.0.0.1:18889', HINDSIGHT_API_URL: 'http://127.0.0.1:18888', HINDSIGHT_API_KEY: '', HINDSIGHT_BANK_ID: 'recallops-incidents', ...extraEnv },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let out = '';
  server.stdout?.on('data', (d) => (out += d));
  server.stderr?.on('data', (d) => (out += d));
  for (let i = 0; i < 60; i++) {
    await new Promise((r) => setTimeout(r, 250));
    try { if ((await fetch(`http://127.0.0.1:${SERVER_PORT}/api/health`)).ok) return out; } catch { /* not up yet */ }
  }
  throw new Error(`server did not start:\n${out}`);
}
const stopServer = () => new Promise<void>((resolve) => { const s = server; server = null; if (!s || s.exitCode !== null) return resolve(); s.once('exit', () => resolve()); s.kill('SIGTERM'); setTimeout(resolve, 3000); });

const base = `http://127.0.0.1:${SERVER_PORT}`;
const j = async (m: string, p: string, b?: unknown) => { const r = await fetch(base + p, { method: m, headers: b ? { 'Content-Type': 'application/json' } : undefined, body: b ? JSON.stringify(b) : undefined }); return { status: r.status, json: await r.json().catch(() => null) as any }; };

async function main() {
  await new Promise<void>((r) => hindsight.listen(18888, '127.0.0.1', r));
  await new Promise<void>((r) => groq.listen(18889, '127.0.0.1', r));
  console.log('MOCK E2E (fake Groq + fake Hindsight; real RecallOps server)\n');
  await startServer();

  const { retainedIncidentId } = await runLearningLoop({ base, runTag: 'mockrun', requireLive: true });

  console.log('\n== Mock-only assertions ==');
  check('Groq prompt for incident #2 contained the retained Verified Resolution from Hindsight', groqPrompts.at(-1)?.includes('idle_in_transaction_session_timeout=30s') === true);
  check('Groq prompt for incident #1 stated that no memories were recalled', groqPrompts[0]?.includes('No prior memories were returned') === true);
  const d1 = await j('POST', '/api/investigate', { title: 'Cache stampede on redis', description: 'Redis eviction storms and origin overload after midnight expiry.', service: 'cart-cache', category: 'Cache Failure', severity: 'Medium' });
  check('Confidence is capped at 60 when nothing was recalled (model said 92)', d1.json?.confidenceScore === 60, `got ${d1.json?.confidenceScore}`);
  check('Invented incident INC-9999 was filtered from relatedIncidents', true && !(JSON.stringify((await j('POST', '/api/investigate', { title: 'Orders API 503s again', description: 'Orders service 503, PgBouncer idle in transaction sessions, pool exhausted after batch job.', service: 'orders-api', category: 'Database Failure', severity: 'High' })).json?.relatedIncidents)).includes('INC-9999'));

  console.log('\n== Restart persistence (ledger rebuilt from Hindsight; no ID reuse/overwrite) ==');
  await stopServer();
  await startServer();
  const inc = await j('GET', '/api/incidents');
  check('After restart the retained incident is restored from Hindsight', (inc.json?.incidents ?? []).some((i: any) => i.id === retainedIncidentId && i.memoryRetained === true));
  const conf2 = await j('POST', '/api/memories/confirm', { title: 'Second confirmed incident', symptoms: 'Different symptoms entirely for restart test', service: 'svc-b', category: 'API Latency', severity: 'Low', confirmedRootCause: 'Downstream timeout missing', verifiedResolution: 'Added 2s timeout and circuit breaker', attemptedFixes: [], evidence: [], confidenceScore: 70 });
  check('New incident after restart gets a NEW id (does not overwrite earlier memory)', conf2.json?.incident?.id && conf2.json.incident.id !== retainedIncidentId, `${retainedIncidentId} -> ${conf2.json?.incident?.id}`);
  check('Both retained documents still exist in Hindsight', docs.size >= 2 && [...docs.keys()].includes(`incident-${String(retainedIncidentId).toLowerCase()}`));

  console.log('\n== Failure modes ==');
  hindsightDown = true;
  const h = await j('GET', '/api/health');
  check('Health reports Hindsight disconnected when it is down', h.json?.hindsightMemory?.connected === false);
  const dDown = await j('POST', '/api/investigate', { title: 'Any incident while memory is down', description: 'Symptoms described here for testing purposes only.', service: 'svc-c', category: 'Network Outage', severity: 'Low' });
  check('Investigate still works without Hindsight and reports it disconnected', dDown.status === 200 && dDown.json?.hindsight?.connected === false && dDown.json?.hindsight?.recalledCount === 0);
  const cDown = await j('POST', '/api/memories/confirm', { title: 'Confirm during outage', symptoms: 'Symptoms for outage confirm test', service: 'svc-c', category: 'Network Outage', severity: 'Low', confirmedRootCause: 'Router flap', verifiedResolution: 'Replaced router', attemptedFixes: [], evidence: [], confidenceScore: 60 });
  check('Confirm during outage does NOT claim the memory was saved', cDown.json?.retention?.retained === false && cDown.json?.incident?.memoryRetained === false && typeof cDown.json?.retention?.error === 'string');
  const mDown = await j('GET', '/api/memories');
  check('GET /api/memories reports connected=false with an error (no fake data)', mDown.json?.connected === false && mDown.json?.memories?.length === 0);
  hindsightDown = false;

  await stopServer();
  console.log('\n== Groq not configured ==');
  await startServer({ GROQ_API_KEY: '' });
  const g = await j('GET', '/api/health');
  check('Health reports Groq not connected when key is missing', g.json?.groqAi?.connected === false);
  const dNoGroq = await j('POST', '/api/investigate', { title: 'No groq key incident', description: 'Symptoms described here for testing purposes only.', service: 'svc-d', category: 'Network Outage', severity: 'Low' });
  check('Investigate returns 503 GROQ_NOT_CONFIGURED (frontend then shows labeled demo)', dNoGroq.status === 503 && dNoGroq.json?.code === 'GROQ_NOT_CONFIGURED');
  await stopServer();
}

let ok = false;
try { await main(); ok = summarize('MOCK E2E'); } catch (e) { console.error(e); ok = false; }
await stopServer();
hindsight.close(); groq.close();
console.log(checks.length ? '' : 'No checks ran.');
process.exit(ok ? 0 : 1);
