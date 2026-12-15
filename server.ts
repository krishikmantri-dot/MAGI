import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const ALLOWED_NODE_IDS = new Set(['MELCHIOR-1', 'BALTHASAR-2', 'CASPER-3']);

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
      description: 'One concise sentence summarizing the verdict.',
    },
    reasoning: {
      type: 'string',
      description:
        'Detailed 2 to 4 sentence analysis strictly in this node voice and cognitive framework.',
    },
    key_factor: {
      type: 'string',
      description: 'The single most decisive factor behind this vote.',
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

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY is not configured on the server. Configure it in Settings > Secrets.'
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

function parseJsonResponse<T>(rawText: string | undefined): T {
  if (!rawText || !rawText.trim()) {
    throw new Error('Empty response returned from Gemini model.');
  }
  const cleaned = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '');
  return JSON.parse(cleaned) as T;
}

function formatApiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  const upper = raw.toUpperCase();

  if (upper.includes('API_KEY_INVALID') || upper.includes('PERMISSION_DENIED') || upper.includes('403')) {
    return {
      status: 403,
      message:
        'Gemini API access denied or key invalid. Check your API key in Settings > Secrets.',
    };
  }
  if (upper.includes('RESOURCE_EXHAUSTED') || upper.includes('429')) {
    return {
      status: 429,
      message:
        'Gemini API quota reached or this model requires a billing-enabled API key in Settings > Secrets.',
    };
  }
  if (upper.includes('NOT_FOUND') || upper.includes('404')) {
    return {
      status: 404,
      message:
        'Requested Gemini model was not found. Select a supported model in Node Config.',
    };
  }
  return {
    status: 500,
    message: raw || 'Unexpected error communicating with Gemini API.',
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
        msg.includes('500') ||
        msg.includes('UNAVAILABLE') ||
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

function buildGenerationConfig(model: string, temperature: number, round: number): Record<string, unknown> {
  const isGemini4 = /^gemini-4-/i.test(model);
  const config: Record<string, unknown> = {};

  if (isGemini4) {
    // Gemini 4 models use thinking_level & seed instead of deprecated temperature/top_p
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

interface NodeEvalBody {
  nodeId?: string;
  archetype?: string;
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

interface SynthesizeBody {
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

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      configured: Boolean(process.env.GEMINI_API_KEY),
    });
  });

  // Single-node independent evaluation endpoint (called 3x in parallel by client)
  app.post('/api/magi/evaluate-node', async (req, res) => {
    const startedAt = Date.now();
    try {
      const body = (req.body || {}) as NodeEvalBody;
      const nodeId = typeof body.nodeId === 'string' ? body.nodeId : '';
      const archetype = typeof body.archetype === 'string' ? body.archetype : 'MAGI Core';
      const proposal = typeof body.proposal === 'string' ? body.proposal.trim() : '';
      const model =
        typeof body.model === 'string' && body.model.trim()
          ? body.model.trim()
          : 'gemini-4-hydrogen';
      const temperature =
        typeof body.temperature === 'number' && Number.isFinite(body.temperature)
          ? Math.max(0, Math.min(1.5, body.temperature))
          : 0.5;
      const systemInstruction =
        typeof body.systemInstruction === 'string' ? body.systemInstruction.trim() : '';
      const round = body.round === 2 ? 2 : 1;

      if (!ALLOWED_NODE_IDS.has(nodeId)) {
        res.status(400).json({ error: 'Invalid MAGI node identifier.' });
        return;
      }
      if (!proposal || proposal.length > 6000) {
        res
          .status(400)
          .json({ error: 'Proposal text is required and must be under 6,000 characters.' });
        return;
      }

      const ai = getAiClient();

      let promptText: string;
      if (round === 2 && body.ownRound1 && Array.isArray(body.peers) && body.peers.length > 0) {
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
          `Critically evaluate your peer nodes' arguments strictly through your own cognitive pattern. If a peer raised a decisive consideration that outweighs your Round 1 basis, FLIP your vote. Otherwise, STAND FIRM and explicitly counter or incorporate the strongest peer point in your 2-4 sentence reasoning. Return valid JSON matching the required schema.`,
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
          `Cast your binary vote ("APPROVE" or "REJECT"), confidence (0-100), one-sentence stance_summary, 2-4 sentence reasoning strictly in your cognitive pattern, and single decisive key_factor. Return valid JSON matching the required schema.`,
        ].join('\n');
      }

      const fullSystemInstruction = [
        systemInstruction,
        '',
        buildTemperatureGuidance(temperature),
      ]
        .filter(Boolean)
        .join('\n');

      const generationConfig = buildGenerationConfig(model, temperature, round);

      const interaction = await callWithRetry(() =>
        ai.interactions.create({
          model,
          input: promptText,
          system_instruction: fullSystemInstruction,
          generation_config: generationConfig,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: VOTE_JSON_SCHEMA,
          },
          store: false,
        })
      );

      const parsed = parseJsonResponse<{
        vote: string;
        confidence: number;
        stance_summary: string;
        reasoning: string;
        key_factor: string;
      }>(interaction.output_text);

      const normalizedVote = String(parsed.vote || '')
        .toUpperCase()
        .includes('APPROVE')
        ? 'APPROVE'
        : 'REJECT';
      const rawConf = Number(parsed.confidence);
      const confidence = Number.isFinite(rawConf)
        ? Math.max(0, Math.min(100, Math.round(rawConf)))
        : 50;

      res.json({
        vote: normalizedVote,
        confidence,
        stance_summary: String(parsed.stance_summary || '').trim(),
        reasoning: String(parsed.reasoning || '').trim(),
        key_factor: String(parsed.key_factor || '').trim(),
        latencyMs: Date.now() - startedAt,
        modelUsed: model,
        temperatureUsed: temperature,
      });
    } catch (err) {
      const { status, message } = formatApiError(err);
      res.status(status).json({ error: message });
    }
  });

  // Post-deliberation synthesis endpoint
  app.post('/api/magi/synthesize', async (req, res) => {
    try {
      const body = (req.body || {}) as SynthesizeBody;
      const proposal = typeof body.proposal === 'string' ? body.proposal.trim() : '';
      const votingMode = body.votingMode === 'UNANIMOUS' ? 'UNANIMOUS' : 'MAJORITY';
      const verdict = body.verdict === 'APPROVED' ? 'APPROVED' : 'DENIED';
      const finalVotes = body.finalVotes || {};
      const model =
        typeof body.model === 'string' && body.model.trim()
          ? body.model.trim()
          : 'gemini-4-hydrogen';

      if (!proposal || Object.keys(finalVotes).length < 3) {
        res.status(400).json({ error: 'Complete triad votes and proposal are required.' });
        return;
      }

      const ai = getAiClient();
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

      const isGemini4 = /^gemini-4-/i.test(model);
      const interaction = await callWithRetry(() =>
        ai.interactions.create({
          model,
          input: prompt,
          system_instruction:
            'You are the NERV MAGI Central Synthesis Bus. Produce a crisp, authoritative final directive reflecting the resolved verdict, summarize the prevailing coalition rationale in 2 sentences, and if any node dissented or triggered a veto, summarize its core warning in 1 sentence (otherwise output "NONE").',
          generation_config: isGemini4 ? { thinking_level: 'low', seed: 7 } : { temperature: 0.2 },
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
      const hasDissent = Object.values(finalVotes).some((v) => v.vote !== targetVote);
      const rawWarning = String(parsed.dissent_warning || '').trim();

      res.json({
        final_directive: String(parsed.final_directive || '').trim(),
        majority_rationale: String(parsed.majority_rationale || '').trim(),
        dissent_warning:
          hasDissent && rawWarning && rawWarning.toUpperCase() !== 'NONE'
            ? rawWarning
            : null,
      });
    } catch (err) {
      const { status, message } = formatApiError(err);
      res.status(status).json({ error: message });
    }
  });

  // Mount Vite in development or static dist in production
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Application build not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`MAGI Supercomputer server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start MAGI server:', err);
  process.exit(1);
});
