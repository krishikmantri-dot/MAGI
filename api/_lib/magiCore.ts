import type { IncomingMessage, ServerResponse } from 'node:http';
import { GoogleGenAI } from '@google/genai';

const ALLOWED_NODE_IDS = new Set(['MELCHIOR-1', 'BALTHASAR-2', 'CASPER-3']);
const ALLOWED_PROVIDERS = new Set(['gemini', 'openai']);

const VOTE_JSON_SCHEMA = {
  type: 'object',
  properties: {
    vote: {
      type: 'string',
      enum: ['APPROVE', 'REJECT'],
      description: 'Binary MAGI node decision: strictly APPROVE or REJECT.',
    },
    confidence: {
      type: 'number',
      description: 'Confidence score from 0 to 100.',
    },
    stance_summary: {
      type: 'string',
      description:
        'Ultra-concise 1-sentence verdict summary (strictly 12 words max).',
    },
    reasoning: {
      type: 'string',
      description:
        'Punchy analysis strictly in this node voice (strictly 25 words max so total answer never exceeds 45 words).',
    },
    key_factor: {
      type: 'string',
      description:
        'The single decisive factor behind this vote (strictly 6 words max).',
    },
  },
  required: ['vote', 'confidence', 'stance_summary', 'reasoning', 'key_factor'],
};

const SYNTHESIS_JSON_SCHEMA = {
  type: 'object',
  properties: {
    final_directive: {
      type: 'string',
      description:
        'A sharp 1-sentence executive MAGI directive reflecting the resolved verdict.',
    },
    majority_rationale: {
      type: 'string',
      description:
        'A concise 2-sentence synthesis of the prevailing coalition logic.',
    },
    dissent_warning: {
      type: 'string',
      description:
        'If any node dissented (or triggered a unanimous veto), a concise 1-sentence summary of its core warning; otherwise "NONE".',
    },
  },
  required: ['final_directive', 'majority_rationale', 'dissent_warning'],
};

let sharedAiClient: GoogleGenAI | null = null;

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY is not configured. Add it in your environment variables / Secrets panel.'
    );
  }
  if (!sharedAiClient) {
    sharedAiClient = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }
  return sharedAiClient;
}

export interface RawVoteOutput {
  vote?: string;
  confidence?: number;
  stance_summary?: string;
  reasoning?: string;
  key_factor?: string;
}

export interface NodeEvalBody {
  nodeId?: string;
  archetype?: string;
  provider?: string;
  model?: string;
  temperature?: number;
  systemInstruction?: string;
  proposal?: string;
  round?: 1 | 2;
  ownRound1?: {
    vote: string;
    confidence: number;
    stance_summary: string;
    reasoning: string;
    key_factor: string;
  };
  peers?: Array<{
    id: string;
    archetype: string;
    result: {
      vote: string;
      confidence: number;
      stance_summary: string;
      reasoning: string;
      key_factor: string;
    };
  }>;
}

export interface SynthesizeBody {
  proposal?: string;
  votingMode?: 'MAJORITY' | 'UNANIMOUS';
  verdict?: 'APPROVED' | 'DENIED';
  model?: string;
  finalVotes?: Record<
    string,
    {
      vote: string;
      confidence: number;
      stance_summary: string;
      reasoning: string;
      key_factor: string;
    }
  >;
}

export interface ApiResult {
  status: number;
  body: Record<string, unknown>;
}

function countWords(text: string): number {
  const trimmed = text.trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
}

function truncateWords(text: string, maxWords: number): string {
  const trimmed = text.trim();
  if (!trimmed || maxWords <= 0) return '';
  const words = trimmed.split(/\s+/);
  if (words.length <= maxWords) return trimmed;
  const sliced = words.slice(0, maxWords).join(' ').replace(/[,;:\-]+$/, '');
  return /[.!?]$/.test(sliced) ? sliced : `${sliced}...`;
}

function parseJsonResponse<T>(rawText: string | undefined): T {
  if (!rawText || !rawText.trim()) {
    throw new Error('Empty response returned from AI model.');
  }
  const cleaned = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '');
  return JSON.parse(cleaned) as T;
}

function formatApiError(
  err: unknown,
  providerLabel = 'AI'
): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  const upper = raw.toUpperCase();

  if (
    upper.includes('NOT CONFIGURED') ||
    upper.includes('SETTINGS > SECRETS') ||
    upper.includes('ENVIRONMENT VARIABLES')
  ) {
    return { status: 400, message: raw };
  }
  if (
    upper.includes('API_KEY_INVALID') ||
    upper.includes('INVALID_API_KEY') ||
    upper.includes('AUTHENTICATION_ERROR') ||
    upper.includes('PERMISSION_DENIED') ||
    upper.includes('401') ||
    upper.includes('403')
  ) {
    return {
      status: 403,
      message: `${providerLabel} API key was rejected or lacks permission. Check your environment variable configuration.`,
    };
  }
  if (
    upper.includes('RESOURCE_EXHAUSTED') ||
    upper.includes('RATE_LIMIT') ||
    upper.includes('INSUFFICIENT_QUOTA') ||
    upper.includes('429')
  ) {
    return {
      status: 429,
      message: `${providerLabel} API quota reached or this model requires a billing-enabled API key.`,
    };
  }
  if (
    upper.includes('NOT_FOUND') ||
    upper.includes('MODEL_NOT_FOUND') ||
    upper.includes('404')
  ) {
    return {
      status: 404,
      message: `Selected model was not found on ${providerLabel}. Pick a valid model in Node Settings.`,
    };
  }
  return {
    status: 500,
    message: raw || `Unexpected error communicating with ${providerLabel} API.`,
  };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function callWithRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message.toUpperCase() : '';
      const retryable =
        msg.includes('503') ||
        msg.includes('502') ||
        msg.includes('500') ||
        msg.includes('UNAVAILABLE') ||
        msg.includes('OVERLOADED') ||
        msg.includes('FETCH FAILED') ||
        msg.includes('TIMEOUT');
      if (!retryable || attempt === maxRetries) {
        throw err;
      }
      await sleep(500 * Math.pow(2, attempt));
    }
  }
  throw lastError;
}

function buildTemperatureGuidance(temperature: number): string {
  if (temperature <= 0.3) {
    return 'COGNITIVE CALIBRATION (LOW VARIANCE / DETERMINISTIC): Prioritize strict logical rigor, conservative bounds, and zero speculation.';
  }
  if (temperature <= 0.65) {
    return 'COGNITIVE CALIBRATION (BALANCED): Weigh structural realities alongside nuanced second-order human consequences.';
  }
  return 'COGNITIVE CALIBRATION (HIGH DIVERGENCE / LATERAL): Challenge conventional orthodoxy, expose unstated human motives, and weigh bold asymmetric upside.';
}

function buildGeminiGenerationConfig(
  model: string,
  temperature: number,
  round: number
): Record<string, unknown> {
  const isGemini4 = /^gemini-4-/i.test(model);
  const config: Record<string, unknown> = {};

  if (isGemini4) {
    config.thinking_level = round === 2 ? 'medium' : 'low';
    if (temperature <= 0.3) {
      config.seed = 42;
    } else {
      config.seed = Math.floor(Math.random() * 1_000_000);
    }
  } else {
    config.temperature = Math.max(0, Math.min(1.5, temperature));
  }

  return config;
}

async function evaluateWithGemini(
  model: string,
  temperature: number,
  round: number,
  systemInstruction: string,
  promptText: string
): Promise<RawVoteOutput> {
  const ai = getGeminiClient();
  const generationConfig = buildGeminiGenerationConfig(model, temperature, round);

  const interaction = await callWithRetry(() =>
    ai.interactions.create({
      model,
      input: promptText,
      system_instruction: systemInstruction,
      generation_config: generationConfig,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: VOTE_JSON_SCHEMA,
      },
      store: false,
    })
  );

  return parseJsonResponse<RawVoteOutput>(interaction.output_text);
}

async function evaluateWithOpenAI(
  model: string,
  temperature: number,
  systemInstruction: string,
  promptText: string
): Promise<RawVoteOutput> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    throw new Error(
      'OPENAI_API_KEY is not configured. Add it in your environment variables / Secrets panel to use ChatGPT on this core.'
    );
  }

  const isReasoningSeries = /^o[134]/i.test(model);
  const requestBody: Record<string, unknown> = {
    model,
    messages: [
      { role: 'system', content: systemInstruction },
      { role: 'user', content: promptText },
    ],
    response_format: {
      type: 'json_schema',
      json_schema: {
        name: 'magi_node_vote',
        strict: true,
        schema: {
          ...VOTE_JSON_SCHEMA,
          additionalProperties: false,
        },
      },
    },
  };

  if (!isReasoningSeries) {
    requestBody.temperature = Math.max(0, Math.min(1.5, temperature));
  }

  const data = await callWithRetry(async () => {
    const resp = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify(requestBody),
    });

    const json = (await resp.json().catch(() => ({}))) as {
      error?: { message?: string; code?: string };
      choices?: Array<{ message?: { content?: string } }>;
    };

    if (!resp.ok) {
      const errMsg = json.error?.message || `OpenAI HTTP ${resp.status}`;
      throw new Error(`OpenAI (${resp.status}): ${errMsg}`);
    }
    return json;
  });

  const content = data.choices?.[0]?.message?.content;
  return parseJsonResponse<RawVoteOutput>(content);
}

export function getHealthPayload(): ApiResult {
  return {
    status: 200,
    body: {
      ok: true,
      providers: {
        gemini: Boolean(process.env.GEMINI_API_KEY),
        openai: Boolean(process.env.OPENAI_API_KEY),
      },
    },
  };
}

export async function handleEvaluateNode(rawBody: unknown): Promise<ApiResult> {
  const startedAt = Date.now();
  let providerLabel = 'Gemini';

  try {
    const body = (rawBody || {}) as NodeEvalBody;
    const nodeId = typeof body.nodeId === 'string' ? body.nodeId : '';
    const archetype =
      typeof body.archetype === 'string' ? body.archetype : 'MAGI Core';
    const provider =
      typeof body.provider === 'string' && ALLOWED_PROVIDERS.has(body.provider)
        ? body.provider
        : 'gemini';
    providerLabel = provider === 'openai' ? 'OpenAI' : 'Gemini';

    const proposal =
      typeof body.proposal === 'string' ? body.proposal.trim() : '';
    const defaultModel =
      provider === 'openai' ? 'gpt-4.1-mini' : 'gemini-4-hydrogen';
    const model =
      typeof body.model === 'string' && body.model.trim()
        ? body.model.trim()
        : defaultModel;
    const temperature =
      typeof body.temperature === 'number' && Number.isFinite(body.temperature)
        ? Math.max(0, Math.min(1.5, body.temperature))
        : 0.5;
    const systemInstruction =
      typeof body.systemInstruction === 'string'
        ? body.systemInstruction.trim()
        : '';
    const round = body.round === 2 ? 2 : 1;

    if (!ALLOWED_NODE_IDS.has(nodeId)) {
      return { status: 400, body: { error: 'Invalid MAGI node identifier.' } };
    }
    if (!proposal || proposal.length > 6000) {
      return {
        status: 400,
        body: {
          error:
            'Proposal text is required and must be under 6,000 characters.',
        },
      };
    }

    let promptText: string;
    if (
      round === 2 &&
      body.ownRound1 &&
      Array.isArray(body.peers) &&
      body.peers.length > 0
    ) {
      const peerBriefing = body.peers
        .map(
          (peer) =>
            `[${peer.id} — ${peer.archetype}]
- Round 1 Vote: ${peer.result.vote} (Confidence: ${peer.result.confidence}%)
- Decisive Key Factor: ${peer.result.key_factor}
- Stance Summary: ${peer.result.stance_summary}
- Reasoning: ${peer.result.reasoning}`
        )
        .join('\n\n');

      promptText = [
        `MAGI CROSS-EXAMINATION PROTOCOL (ROUND 2)`,
        `NODE: ${nodeId} (${archetype})`,
        ``,
        `ORIGINAL PROPOSAL:`,
        `"""`,
        proposal,
        `"""`,
        ``,
        `YOUR ROUND 1 POSITION:`,
        `- Vote: ${body.ownRound1.vote} (${body.ownRound1.confidence}%)`,
        `- Key Factor: ${body.ownRound1.key_factor}`,
        `- Reasoning: ${body.ownRound1.reasoning}`,
        ``,
        `OTHER MAGI NODES' ROUND 1 ARGUMENTS:`,
        peerBriefing,
        ``,
        `ROUND 2 TASK:`,
        `Evaluate your peers' arguments through your cognitive lens. Flip your vote if convinced; otherwise stand firm. STRICT LIMIT: Your entire answer across stance_summary + reasoning + key_factor MUST NOT exceed 45 words total (aim for ~10 words stance_summary, ~25 words reasoning, ~6 words key_factor). Return valid JSON.`,
      ].join('\n');
    } else {
      promptText = [
        `MAGI INDEPENDENT EVALUATION PROTOCOL (ROUND 1)`,
        `NODE: ${nodeId} (${archetype})`,
        ``,
        `PROPOSAL / DILEMMA UNDER EVALUATION:`,
        `"""`,
        proposal,
        `"""`,
        ``,
        `Cast your binary vote ("APPROVE" or "REJECT"), confidence (0-100), stance_summary, reasoning in your cognitive pattern, and key_factor. STRICT LIMIT: Your entire answer across stance_summary + reasoning + key_factor MUST NOT exceed 45 words total (aim for ~10 words stance_summary, ~25 words reasoning, ~6 words key_factor). Return valid JSON.`,
      ].join('\n');
    }

    const fullSystemInstruction = [
      systemInstruction,
      '',
      buildTemperatureGuidance(temperature),
      'HARD BREVITY RULE: Total combined words across stance_summary, reasoning, and key_factor must be 45 words or fewer.',
    ]
      .filter(Boolean)
      .join('\n');

    let parsed: RawVoteOutput;
    if (provider === 'openai') {
      parsed = await evaluateWithOpenAI(
        model,
        temperature,
        fullSystemInstruction,
        promptText
      );
    } else {
      parsed = await evaluateWithGemini(
        model,
        temperature,
        round,
        fullSystemInstruction,
        promptText
      );
    }

    const normalizedVote = String(parsed.vote || '')
      .toUpperCase()
      .includes('APPROVE')
      ? 'APPROVE'
      : 'REJECT';
    const rawConf = Number(parsed.confidence);
    const confidence = Number.isFinite(rawConf)
      ? Math.max(0, Math.min(100, Math.round(rawConf)))
      : 50;

    const rawStance = String(parsed.stance_summary || '').trim();
    const rawKeyFactor = String(parsed.key_factor || '').trim();
    const rawReasoning = String(parsed.reasoning || '').trim();

    const cappedKeyFactor = truncateWords(rawKeyFactor, 8);
    const cappedStance = truncateWords(rawStance, 14);
    const remainingForReasoning = Math.max(
      10,
      45 - countWords(cappedKeyFactor) - countWords(cappedStance)
    );
    const cappedReasoning = truncateWords(rawReasoning, remainingForReasoning);

    return {
      status: 200,
      body: {
        vote: normalizedVote,
        confidence,
        stance_summary: cappedStance,
        reasoning: cappedReasoning,
        key_factor: cappedKeyFactor,
        latencyMs: Date.now() - startedAt,
        providerUsed: provider,
        modelUsed: model,
        temperatureUsed: temperature,
      },
    };
  } catch (err) {
    const { status, message } = formatApiError(err, providerLabel);
    return { status, body: { error: message } };
  }
}

export async function handleSynthesize(rawBody: unknown): Promise<ApiResult> {
  try {
    const body = (rawBody || {}) as SynthesizeBody;
    const proposal =
      typeof body.proposal === 'string' ? body.proposal.trim() : '';
    const votingMode =
      body.votingMode === 'UNANIMOUS' ? 'UNANIMOUS' : 'MAJORITY';
    const verdict = body.verdict === 'APPROVED' ? 'APPROVED' : 'DENIED';
    const finalVotes = body.finalVotes || {};
    const requestedModel =
      typeof body.model === 'string' && /^gemini-/i.test(body.model.trim())
        ? body.model.trim()
        : 'gemini-4-hydrogen';

    if (!proposal || Object.keys(finalVotes).length < 3) {
      return {
        status: 400,
        body: { error: 'Complete triad votes and proposal are required.' },
      };
    }

    const ai = getGeminiClient();
    const voteLines = Object.entries(finalVotes)
      .map(
        ([id, v]) =>
          `${id}: ${v.vote} (${v.confidence}%) | Key Factor: ${v.key_factor} | Stance: ${v.stance_summary}`
      )
      .join('\n');

    const prompt = [
      `PROPOSAL: ${proposal}`,
      `VOTING PROTOCOL: ${votingMode === 'UNANIMOUS' ? 'UNANIMOUS (3/3 REQUIRED)' : 'MAJORITY (2/3 REQUIRED)'}`,
      `RESOLVED VERDICT: ${verdict}`,
      ``,
      `FINAL NODE VOTES:`,
      voteLines,
    ].join('\n');

    const isGemini4 = /^gemini-4-/i.test(requestedModel);
    const interaction = await callWithRetry(() =>
      ai.interactions.create({
        model: requestedModel,
        input: prompt,
        system_instruction:
          'You are the NERV MAGI Central Synthesis Bus. Produce a crisp, authoritative final directive reflecting the resolved verdict, summarize the prevailing coalition rationale in 2 sentences, and if any node dissented or triggered a veto, summarize its core warning in 1 sentence (otherwise output "NONE").',
        generation_config: isGemini4
          ? { thinking_level: 'low', seed: 7 }
          : { temperature: 0.2 },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: SYNTHESIS_JSON_SCHEMA,
        },
        store: false,
      })
    );

    const parsed = parseJsonResponse<{
      final_directive: string;
      majority_rationale: string;
      dissent_warning: string;
    }>(interaction.output_text);

    const targetVote = verdict === 'APPROVED' ? 'APPROVE' : 'REJECT';
    const hasDissent = Object.values(finalVotes).some(
      (v) => v.vote !== targetVote
    );
    const rawWarning = String(parsed.dissent_warning || '').trim();

    return {
      status: 200,
      body: {
        final_directive: String(parsed.final_directive || '').trim(),
        majority_rationale: String(parsed.majority_rationale || '').trim(),
        dissent_warning:
          hasDissent && rawWarning && rawWarning.toUpperCase() !== 'NONE'
            ? rawWarning
            : null,
      },
    };
  } catch (err) {
    const { status, message } = formatApiError(err, 'Gemini');
    return { status, body: { error: message } };
  }
}

export interface ServerlessRequest extends IncomingMessage {
  body?: unknown;
}

export async function readJsonBody(req: ServerlessRequest): Promise<unknown> {
  if (req.body !== undefined) {
    if (typeof req.body === 'string') {
      return req.body.trim() ? JSON.parse(req.body) : {};
    }
    return req.body;
  }

  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  return raw ? JSON.parse(raw) : {};
}

export function sendJson(
  res: ServerResponse,
  status: number,
  body: Record<string, unknown>
): void {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(body));
}
