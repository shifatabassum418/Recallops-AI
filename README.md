# RecallOps AI

**Incident response that remembers.** When an engineer confirms how an incident was really fixed, RecallOps stores that knowledge in **Hindsight** (Vectorize's long-term agent memory). The next time a similar incident appears, Hindsight recalls it and **Groq** uses it to produce a diagnosis grounded in *your* team's verified history, not generic advice.

## The problem

On-call engineers re-diagnose the same failures (pool exhaustion, cache stampedes, bad rollouts) because the fix lives in someone's head, a stale ticket, or a Slack thread. Generic LLM advice is plausible but ungrounded. RecallOps closes the loop: **diagnose -> engineer confirms -> remember -> next diagnosis is better.**

## Architecture

```
React 19 + Vite (src/)  --/api-->  Express + TypeScript (server/)
                                     |-- Zod validation on every request
                                     |-- Hindsight  (RETAIN / RECALL / REFLECT)   <- persistent memory
                                     '-- Groq SDK   (structured diagnosis, Zod-validated)
```

All secrets live only in the backend. The browser never sees an API key; the only public build-time variable is `VITE_API_BASE_URL`.

## How Hindsight is used (the core of the app)

Bank: `recallops-incidents` (created automatically with retain/reflect missions if it does not exist).

| Operation | Where | What it does |
|---|---|---|
| **RETAIN** | `POST /api/memories/confirm` | Only after an engineer confirms/corrects the diagnosis, stores one document per incident (`incident-inc-<id>`) containing symptoms, service, category, severity, **confirmed root cause**, attempted fixes and **verified resolution**, plus tags and metadata. Retain is synchronous, so the memory is searchable when the call returns. If Hindsight is down, the API says `retained: false`; it never claims a save that did not happen. |
| **RECALL** | `POST /api/investigate`, `POST /api/memories/recall`, `GET /api/memories?q=` | Semantic search over the bank. Hindsight returns extracted facts that point at their source documents; the backend loads those documents so Groq sees the full engineer-confirmed record (root cause + resolution), not paraphrased fragments. |
| **REFLECT** | `POST /api/memories/reflect` | Asks Hindsight to synthesize recurring root causes and proven fixes across all retained incidents. |
| **List** | `GET /api/memories` | Memory Explorer shows the documents actually stored in the bank. |

Grounding rules enforced in code (`server/services/groqService.ts`):

- Groq may only cite incident IDs that Hindsight actually returned; any other ID is dropped.
- If Hindsight returns **no** history, confidence is capped at 60% and the explanation says so.
- The model output must pass a Zod schema; one corrective retry is attempted, then the request fails honestly.

## Demo data vs. real memory vs. disconnected

| State | What you see |
|---|---|
| Hindsight connected | Memory Explorer shows **only real stored memories** (badge "Hindsight Live"). An empty bank shows an empty state, not fake records. |
| Hindsight not configured / unreachable | Explorer shows the 12 clearly labeled **Sample Memory** records; confirming an incident is labeled as *not saved*. |
| Groq missing/invalid key | Investigate falls back to a clearly labeled **Demo** diagnosis. |

Connection status comes from real backend checks: Hindsight `getVersion`, and Groq `models.list` (a key that is merely *present* is not reported as connected). Real Hindsight memories do not display a confidence % or recall count, because Hindsight does not provide them; they show "Engineer-confirmed".

The 19 synthetic incidents are a static seed for the dashboards. They are **not** written to Hindsight.

## Setup

Requires Node >= 20.11.

```bash
npm install
cp .env.example .env     # then fill in real values (never commit .env)
npm run dev:all          # API on :8787, web on :5173 (Vite proxies /api)
```

### Environment variables (backend only)

| Variable | Required | Notes |
|---|---|---|
| `GROQ_API_KEY` | for live AI | Without it the app runs in labeled demo mode. |
| `GROQ_MODEL` | no | `openai/gpt-oss-120b` (default) or `qwen/qwen3-32b`. |
| `GROQ_TIMEOUT_MS` | no | Default 25000. |
| `HINDSIGHT_API_URL` | for memory | Hindsight Cloud: `https://api.hindsight.vectorize.io`. Self-hosted: `http://localhost:8888`. |
| `HINDSIGHT_API_KEY` | Cloud only | If only the key is set, Cloud is used automatically. |
| `HINDSIGHT_BANK_ID` | no | Default `recallops-incidents`. |
| `HINDSIGHT_TIMEOUT_MS` | no | Default 15000 (retain/reflect allow longer). |
| `PORT` | no | Default 8787. |
| `NODE_ENV` | prod | Set `production` when deploying. |
| `CORS_ORIGIN` | split deploys | Comma-separated frontend origin(s). Not needed when Express serves the frontend. |
| `VITE_API_BASE_URL` | split deploys | Public, build-time. Backend URL for the frontend. Leave empty for same-origin. |

Self-hosting Hindsight needs its own LLM key (e.g. `HINDSIGHT_API_LLM_PROVIDER=groq`); see the [Hindsight docs](https://hindsight.vectorize.io/).

## API

`GET /api/health` · `GET /api/incidents` · `GET /api/incidents/:id` · `PATCH /api/incidents/:id/status` · `POST /api/investigate` · `GET /api/memories` · `POST /api/memories/recall` · `POST /api/memories/reflect` · `POST /api/memories/confirm`

## Testing

```bash
npm run build                 # tsc -b && vite build
npm run typecheck:server
npm run test:e2e:mock         # real server vs. FAKE Groq + Hindsight: verifies RecallOps' own plumbing
BASE_URL=http://localhost:8787 npm run test:e2e:live   # real services; needs real keys (writes 1 record)
```

**Important:** the mock test proves RecallOps' logic (validation, recall -> prompt -> confirm -> retain -> recall, anti-hallucination filtering, restart recovery, failure handling). It cannot prove real Groq/Hindsight behavior. Run `test:e2e:live` with your credentials before demoing; it is the actual proof that the learning loop works against real services.

## Demo walkthrough (about 4 minutes)

Start with a fresh/empty bank and both services connected (top-bar badge).

1. **Before memory.** Investigate -> *Scenario 1* -> Analyze. The Hindsight panel shows 0 memories recalled; confidence is capped at 60% and the explanation says no history was found.
2. **Confirm.** Edit the root cause / attempted fixes / verified resolution to what actually fixed it -> *Confirm & Retain to Memory*. Toast: retained in `recallops-incidents`.
3. **Persistence.** Open **Memory Explorer**: the record appears with "Hindsight Live". Restart the backend and refresh; it is still there (stored in Hindsight, not in the app).
4. **Learning.** Submit a *similar* incident on a different service. The recall panel now shows the incident you just confirmed, and the diagnosis cites it and reuses its verified fix.
5. **Reflect.** In Memory Explorer run *Reflect* to see Hindsight's cross-incident synthesis.

To show the disconnected behavior, unset `HINDSIGHT_API_URL`: sample memories appear labeled as demo and confirmations are marked as not saved.

## Deployment

Not yet deployed; these are the instructions.

**Option A, single service (simplest; e.g. Render/Railway/Fly):**
- Build: `npm install && npm run build`
- Start: `npm start` (Express serves `dist/` and `/api` from one origin; no CORS or `VITE_API_BASE_URL` needed)
- Set env: `NODE_ENV=production`, `GROQ_API_KEY`, `HINDSIGHT_API_URL`, `HINDSIGHT_API_KEY`, optionally `GROQ_MODEL`. The host provides `PORT`.

**Option B, split:** deploy the API as above with `CORS_ORIGIN=https://your-frontend`; build the frontend with `VITE_API_BASE_URL=https://your-api` and host `dist/` on any static host.

## Known limitations

- **Not verified against live Groq/Hindsight in this repo's CI/sandbox** (no credentials/network). Only the mock suite has been run; see Testing.
- **No authentication.** Anyone who can reach the API can read/write memories and spend Groq credits. Add auth (and rate limiting) before exposing it beyond a demo.
- The incident ledger is in-memory. Confirmed incidents are rebuilt from Hindsight on restart, but status changes to the synthetic seed incidents are not persisted. Single-instance only.
- Recall quality depends on Hindsight's extraction and the quality of what engineers confirm. Retain runs LLM extraction synchronously and can take several seconds.
- Groq `response_format`/`reasoning_effort` options are model-dependent; on a 400 the backend retries without them.
- The frontend bundle is about 555 kB (not code-split).
