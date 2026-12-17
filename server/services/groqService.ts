import Groq from 'groq-sdk';
import { z } from 'zod';
import {
  ALLOWED_GROQ_MODELS,
  type AllowedGroqModel,
  isGroqConfigured,
  serverConfig,
} from '../config.ts';
import type { RecalledHindsightMemory } from './hindsightService.ts';

const GroqDiagnosisSchema = z.object({
  summary: z.string().min(10),
  suspectedRootCause: z.string().min(10),
  evidence: z.array(z.string().min(3)).min(1).max(8),
  recommendedActions: z.array(z.string().min(3)).min(1).max(8),
  confidenceScore: z.number().min(0).max(100),
  confidenceExplanation: z.string().min(10),
  relatedIncidents: z
    .array(
      z.object({
        incidentId: z.string().min(1),
        title: z.string().min(1),
        similarity: z.number().min(0).max(100),
        resolutionSummary: z.string().min(1),
      }),
    )
    .max(5),
});

export type GroqDiagnosisOutput = z.infer<typeof GroqDiagnosisSchema>;

/** Confidence ceiling when Hindsight returned no historical context for the incident. */
const NO_MEMORY_CONFIDENCE_CAP = 60;

export interface GroqHealthStatus {
  configured: boolean;
  connected: boolean;
  error: string | null;
}

let cachedGroqHealth: { at: number; value: GroqHealthStatus } | null = null;
const GROQ_HEALTH_TTL_MS = 60_000;

function createGroqClient(): Groq {
  return new Groq({
    apiKey: serverConfig.groqApiKey,
    timeout: serverConfig.groqTimeoutMs,
    maxRetries: 1,
  });
}

/**
 * Verifies the key against the Groq API (models.list) instead of assuming that a present
 * key is a working key. The result is cached briefly so health polling does not hit Groq.
 */
export async function checkGroqHealth(): Promise<GroqHealthStatus> {
  if (!isGroqConfigured()) {
    return { configured: false, connected: false, error: 'GROQ_API_KEY is missing in backend environment.' };
  }
  if (cachedGroqHealth && Date.now() - cachedGroqHealth.at < GROQ_HEALTH_TTL_MS) {
    return cachedGroqHealth.value;
  }

  let value: GroqHealthStatus;
  try {
    const client = new Groq({ apiKey: serverConfig.groqApiKey, timeout: 6000, maxRetries: 0 });
    await client.models.list();
    value = { configured: true, connected: true, error: null };
  } catch (err) {
    const status = (err as { status?: number }).status;
    const detail =
      status === 401
        ? 'Groq rejected the API key (HTTP 401).'
        : status
          ? `Groq API error (HTTP ${status}).`
          : 'Unable to reach the Groq API.';
    value = { configured: true, connected: false, error: detail };
  }
  cachedGroqHealth = { at: Date.now(), value };
  return value;
}

export interface AnalyzeWithGroqInput {
  title: string;
  description: string;
  service: string;
  category: string;
  severity: string;
  modelOverride?: string;
  recalledMemories: RecalledHindsightMemory[];
}

function extractJsonObject(rawContent: string): unknown {
  // Strip optional <think>...</think> reasoning tags (common on qwen/qwen3-32b)
  const withoutThink = rawContent.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
  // Strip optional markdown code fences
  const cleaned = withoutThink
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```$/i, '')
    .trim();

  try {
    return JSON.parse(cleaned);
  } catch {
    const firstBrace = cleaned.indexOf('{');
    const lastBrace = cleaned.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      return JSON.parse(cleaned.slice(firstBrace, lastBrace + 1));
    }
    throw new Error('Model response did not contain a valid JSON object.');
  }
}

export function resolveGroqModel(modelOverride?: string): AllowedGroqModel {
  if (
    modelOverride &&
    ALLOWED_GROQ_MODELS.includes(modelOverride as AllowedGroqModel)
  ) {
    return modelOverride as AllowedGroqModel;
  }
  return serverConfig.groqModel;
}

export async function analyzeIncidentWithGroq(
  input: AnalyzeWithGroqInput,
): Promise<{
  diagnosis: GroqDiagnosisOutput;
  modelUsed: AllowedGroqModel;
}> {
  if (!isGroqConfigured()) {
    throw new Error('GROQ_API_KEY is not configured on the backend.');
  }

  const modelUsed = resolveGroqModel(input.modelOverride);
  const client = createGroqClient();

  const memoryContext =
    input.recalledMemories.length > 0
      ? input.recalledMemories
          .map(
            (mem, idx) =>
              `[Memory #${idx + 1}] id=${mem.id}, incidentId=${mem.incidentId ?? 'N/A'}, service=${mem.service ?? 'N/A'}, category=${mem.category ?? 'N/A'}\nText:\n${mem.text}`,
          )
          .join('\n\n---\n\n')
      : 'No prior memories were returned from Hindsight for this query.';

  const systemPrompt = `You are RecallOps AI, a senior Site Reliability Engineer and incident triage specialist.
Analyze the incoming software incident together with the retrieved Hindsight memories.
Rules:
1. Ground your diagnosis strictly in the incident symptoms and the provided Hindsight memories. Do NOT invent fake past incident IDs; only reference incident IDs that appear in the Hindsight memories below. If no memories were returned, set "relatedIncidents" to [].
2. Never present a hypothesis as fact. Evidence bullets must be traceable to the incident text or to a numbered Hindsight memory; say so explicitly (e.g. "per Memory #2"). If the evidence is thin, say so and lower the confidence.
3. If recalled memories describe a different service or failure mode, do not force a match; state that they are only loosely related.
4. Return ONLY a valid JSON object matching this exact schema:
{
  "summary": "1-2 sentence concise incident summary",
  "suspectedRootCause": "Clear technical hypothesis of the root cause",
  "evidence": ["3-5 concrete evidence bullets from the symptoms or recalled memories"],
  "recommendedActions": ["3-5 prioritized remediation or verification steps"],
  "confidenceScore": 0-100 integer,
  "confidenceExplanation": "Why confidence is at this level, explicitly referencing whether Hindsight memories matched",
  "relatedIncidents": [
    {
      "incidentId": "ID from recalled memory",
      "title": "Short title",
      "similarity": 0-100 integer,
      "resolutionSummary": "Verified fix from the memory"
    }
  ]
}`;

  const userPrompt = `Current Incident:
- Title: ${input.title}
- Service: ${input.service}
- Category: ${input.category}
- Severity: ${input.severity}
- Description / Telemetry:
${input.description}

Retrieved Hindsight Memories (bank: ${serverConfig.hindsightBankId}):
${memoryContext}`;

  const isGptOss = modelUsed.startsWith('openai/gpt-oss');
  const buildRequest = (strict: boolean, extraUser?: string) => ({
    model: modelUsed,
    temperature: 0.2,
    // Reasoning models spend completion tokens on thinking; leave headroom for the JSON answer.
    max_completion_tokens: 4096,
    ...(strict
      ? {
          response_format: { type: 'json_object' as const },
          ...(isGptOss
            ? { reasoning_effort: 'low' as const }
            : { reasoning_effort: 'none' as const }),
        }
      : {}),
    messages: [
      { role: 'system' as const, content: systemPrompt },
      { role: 'user' as const, content: extraUser ? `${userPrompt}\n\n${extraUser}` : userPrompt },
    ],
  });

  const requestDiagnosis = async (strict: boolean, extraUser?: string) => {
    const completion = await client.chat.completions.create(buildRequest(strict, extraUser));
    const rawText = completion.choices[0]?.message?.content;
    if (!rawText) throw new Error('Groq returned an empty completion message.');
    const validated = GroqDiagnosisSchema.safeParse(extractJsonObject(rawText));
    if (!validated.success) {
      throw new Error(
        `Groq output failed schema validation: ${validated.error.issues
          .map((i) => `${i.path.join('.')}: ${i.message}`)
          .join('; ')}`,
      );
    }
    return validated.data;
  };

  let diagnosis: GroqDiagnosisOutput;
  try {
    diagnosis = await requestDiagnosis(true);
  } catch (firstErr) {
    const status = (firstErr as { status?: number }).status;
    if (status === 401 || status === 403 || status === 429) throw firstErr;
    // One corrective retry: either the model produced malformed JSON, or the optional
    // response_format / reasoning parameters were rejected for this model.
    diagnosis = await requestDiagnosis(
      status !== 400,
      'Your previous reply was not valid. Reply with ONLY the JSON object described above.',
    );
  }

  // Enforce "never invent history": only incident IDs that were actually recalled may be cited.
  const knownIds = new Set(
    input.recalledMemories.flatMap((m) =>
      [m.incidentId, m.documentId, m.id].filter((v): v is string => Boolean(v)).map((v) => v.toLowerCase()),
    ),
  );
  const relatedIncidents = diagnosis.relatedIncidents.filter((r) =>
    knownIds.has(r.incidentId.toLowerCase()),
  );

  let confidenceScore = Math.round(diagnosis.confidenceScore);
  let confidenceExplanation = diagnosis.confidenceExplanation;
  if (input.recalledMemories.length === 0 && confidenceScore > NO_MEMORY_CONFIDENCE_CAP) {
    confidenceScore = NO_MEMORY_CONFIDENCE_CAP;
    confidenceExplanation = `${confidenceExplanation} (Confidence capped at ${NO_MEMORY_CONFIDENCE_CAP}%: no historical incidents were recalled from Hindsight, so this is a hypothesis based on the report alone.)`;
  }

  return {
    diagnosis: { ...diagnosis, relatedIncidents, confidenceScore, confidenceExplanation },
    modelUsed,
  };
}
