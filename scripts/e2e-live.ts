/**
 * LIVE end-to-end test. Requires a running backend (npm run dev:server or npm start) that has
 * REAL GROQ_API_KEY and HINDSIGHT_API_URL/HINDSIGHT_API_KEY configured.
 *
 *   BASE_URL=http://localhost:8787 npm run test:e2e:live
 *
 * WARNING: this writes one real incident record into your Hindsight bank (tagged with a unique
 * run id so it is easy to find and delete in the Hindsight console).
 */
import { runLearningLoop, summarize } from './e2e-workflow.ts';

const base = (process.env.BASE_URL || 'http://localhost:8787').replace(/\/$/, '');
const runTag = `live${Date.now().toString(36)}`;

console.log(`LIVE E2E against ${base} (run tag: ${runTag})`);
const { retainedIncidentId } = await runLearningLoop({ base, runTag, requireLive: true });
console.log(`\nRetained incident: ${retainedIncidentId ?? 'none'}`);
process.exit(summarize('LIVE E2E') ? 0 : 1);
