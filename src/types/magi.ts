export type NodeId = 'MELCHIOR-1' | 'BALTHASAR-2' | 'CASPER-3';

export type AiProvider = 'gemini' | 'openai';

export type VoteChoice = 'APPROVE' | 'REJECT';

export type VotingMode = 'MAJORITY' | 'UNANIMOUS';

export type DeliberationMode = 'DIRECT' | 'CROSS_EXAMINATION';

export type NodeExecutionPhase =
  | 'IDLE'
  | 'COMPUTING_R1'
  | 'COMPUTING_R2'
  | 'LOCKED'
  | 'ERROR';

export interface NodeConfig {
  id: NodeId;
  jpLabel: string;
  archetype: string;
  description: string;
  provider: AiProvider;
  model: string;
  temperature: number;
  systemInstruction: string;
}

export interface NodeVotePayload {
  vote: VoteChoice;
  confidence: number;
  stance_summary: string;
  reasoning: string;
  key_factor: string;
}

export interface NodeRoundResult extends NodeVotePayload {
  latencyMs: number;
  providerUsed?: AiProvider;
  modelUsed: string;
  temperatureUsed: number;
}

export interface NodeRuntimeState {
  id: NodeId;
  phase: NodeExecutionPhase;
  round1: NodeRoundResult | null;
  round2: NodeRoundResult | null;
  flippedVote: boolean;
  errorMessage: string | null;
}

export type FinalVerdict = 'APPROVED' | 'DENIED';

export interface MagiDirectiveSynthesis {
  final_directive: string;
  majority_rationale: string;
  dissent_warning: string | null;
}

export interface DeliberationRecord {
  id: string;
  timestamp: number;
  proposal: string;
  votingMode: VotingMode;
  deliberationMode: DeliberationMode;
  verdict: FinalVerdict;
  approveCount: number;
  rejectCount: number;
  nodes: Record<NodeId, NodeRuntimeState>;
  synthesis: MagiDirectiveSynthesis;
}

export interface SampleDilemma {
  id: string;
  tag: string;
  title: string;
  prompt: string;
}

export interface PeerArgumentInput {
  id: NodeId;
  archetype: string;
  result: NodeRoundResult;
}
