import {
  FinalVerdict,
  MagiDirectiveSynthesis,
  NodeConfig,
  NodeId,
  NodeRoundResult,
  PeerArgumentInput,
  VotingMode,
} from '../types/magi';

async function postJson<T>(
  url: string,
  body: unknown,
  signal?: AbortSignal
): Promise<T> {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal,
  });

  const payload = (await response.json().catch(() => ({}))) as {
    error?: string;
  } & T;

  if (!response.ok) {
    throw new Error(
      payload.error || `Server request failed with status ${response.status}.`
    );
  }

  return payload;
}

export async function evaluateNodeRound1(
  config: NodeConfig,
  proposal: string,
  signal?: AbortSignal
): Promise<NodeRoundResult> {
  return postJson<NodeRoundResult>(
    '/api/magi/evaluate-node',
    {
      nodeId: config.id,
      archetype: config.archetype,
      provider: config.provider,
      model: config.model,
      temperature: config.temperature,
      systemInstruction: config.systemInstruction,
      proposal,
      round: 1,
    },
    signal
  );
}

export async function evaluateNodeRound2(
  config: NodeConfig,
  proposal: string,
  ownRound1: NodeRoundResult,
  peers: PeerArgumentInput[],
  signal?: AbortSignal
): Promise<NodeRoundResult> {
  return postJson<NodeRoundResult>(
    '/api/magi/evaluate-node',
    {
      nodeId: config.id,
      archetype: config.archetype,
      provider: config.provider,
      model: config.model,
      temperature: config.temperature,
      systemInstruction: config.systemInstruction,
      proposal,
      round: 2,
      ownRound1,
      peers,
    },
    signal
  );
}

export function resolveMagiVerdict(
  votes: Record<NodeId, NodeRoundResult | null>,
  votingMode: VotingMode
): { verdict: FinalVerdict; approveCount: number; rejectCount: number } {
  const valid = Object.values(votes).filter(
    (v): v is NodeRoundResult => v !== null
  );
  const approveCount = valid.filter((v) => v.vote === 'APPROVE').length;
  const rejectCount = valid.filter((v) => v.vote === 'REJECT').length;

  const verdict: FinalVerdict =
    votingMode === 'UNANIMOUS'
      ? approveCount === 3
        ? 'APPROVED'
        : 'DENIED'
      : approveCount >= 2
        ? 'APPROVED'
        : 'DENIED';

  return { verdict, approveCount, rejectCount };
}

export async function synthesizeMagiDirective(
  proposal: string,
  votingMode: VotingMode,
  verdict: FinalVerdict,
  finalVotes: Record<NodeId, NodeRoundResult>,
  model = 'gemini-4-hydrogen',
  signal?: AbortSignal
): Promise<MagiDirectiveSynthesis> {
  try {
    return await postJson<MagiDirectiveSynthesis>(
      '/api/magi/synthesize',
      {
        proposal,
        votingMode,
        verdict,
        finalVotes,
        model,
      },
      signal
    );
  } catch (err) {
    if (signal?.aborted || (err instanceof Error && err.name === 'AbortError')) {
      throw err;
    }
    // Deterministic combiner fallback if synthesis step fails after triad lock-in
    const prevailingVote = verdict === 'APPROVED' ? 'APPROVE' : 'REJECT';
    const nodeIds = Object.keys(finalVotes) as NodeId[];
    const prevailing = nodeIds.filter(
      (id) => finalVotes[id].vote === prevailingVote
    );
    const dissenting = nodeIds.filter(
      (id) => finalVotes[id].vote !== prevailingVote
    );

    return {
      final_directive: `MAGI resolution ${verdict} under ${votingMode === 'UNANIMOUS' ? 'UNANIMOUS (3/3)' : 'MAJORITY (2/3)'} protocol.`,
      majority_rationale: prevailing
        .map((id) => `${id}: ${finalVotes[id].stance_summary}`)
        .join(' '),
      dissent_warning:
        dissenting.length > 0
          ? dissenting
              .map(
                (id) =>
                  `${id} (${finalVotes[id].key_factor}): ${finalVotes[id].stance_summary}`
              )
              .join(' ')
          : null,
    };
  }
}
