import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Play, RotateCcw } from 'lucide-react';
import { HistorySidebar } from './components/HistorySidebar';
import { MagiTriangle } from './components/MagiTriangle';
import { NodeBreakdownGrid } from './components/NodeBreakdownGrid';
import { SettingsDrawer } from './components/SettingsDrawer';
import { TopBar } from './components/TopBar';
import {
  ALL_NODE_IDS,
  DEFAULT_NODE_CONFIGS,
  SAMPLE_DILEMMAS,
} from './constants/magiDefaults';
import {
  evaluateNodeRound1,
  evaluateNodeRound2,
  resolveMagiVerdict,
  synthesizeMagiDirective,
} from './services/magiApi';
import { soundEngine } from './services/soundEngine';
import {
  DeliberationMode,
  DeliberationRecord,
  FinalVerdict,
  MagiDirectiveSynthesis,
  NodeConfig,
  NodeId,
  NodeRoundResult,
  NodeRuntimeState,
  VotingMode,
} from './types/magi';

const STORAGE_HISTORY_KEY = 'nerv_magi_directive_history_v2';
const STORAGE_CONFIG_KEY = 'nerv_magi_node_configs_v5';

function createIdleNodes(): Record<NodeId, NodeRuntimeState> {
  return {
    'MELCHIOR-1': {
      id: 'MELCHIOR-1',
      phase: 'IDLE',
      round1: null,
      round2: null,
      flippedVote: false,
      errorMessage: null,
    },
    'BALTHASAR-2': {
      id: 'BALTHASAR-2',
      phase: 'IDLE',
      round1: null,
      round2: null,
      flippedVote: false,
      errorMessage: null,
    },
    'CASPER-3': {
      id: 'CASPER-3',
      phase: 'IDLE',
      round1: null,
      round2: null,
      flippedVote: false,
      errorMessage: null,
    },
  };
}

export default function App() {
  const [configs, setConfigs] = useState<Record<NodeId, NodeConfig>>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_CONFIG_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as Partial<Record<NodeId, NodeConfig>>;
        const sanitize = (id: NodeId): NodeConfig => {
          const merged = { ...DEFAULT_NODE_CONFIGS[id], ...parsed[id] };
          if (merged.provider !== 'gemini' && merged.provider !== 'openai') {
            return {
              ...merged,
              provider: 'gemini',
              model: DEFAULT_NODE_CONFIGS[id].model,
            };
          }
          return merged;
        };
        return {
          'MELCHIOR-1': sanitize('MELCHIOR-1'),
          'BALTHASAR-2': sanitize('BALTHASAR-2'),
          'CASPER-3': sanitize('CASPER-3'),
        };
      }
    } catch {
      // Ignore malformed storage
    }
    return DEFAULT_NODE_CONFIGS;
  });

  const [history, setHistory] = useState<DeliberationRecord[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_HISTORY_KEY);
      return saved ? (JSON.parse(saved) as DeliberationRecord[]) : [];
    } catch {
      return [];
    }
  });

  const [proposal, setProposal] = useState<string>(SAMPLE_DILEMMAS[0].prompt);
  const [votingMode, setVotingMode] = useState<VotingMode>('MAJORITY');
  const [deliberationMode, setDeliberationMode] =
    useState<DeliberationMode>('DIRECT');

  const [nodes, setNodes] = useState<Record<NodeId, NodeRuntimeState>>(
    createIdleNodes
  );
  const [activeRound, setActiveRound] = useState<0 | 1 | 2>(0);
  const [verdict, setVerdict] = useState<FinalVerdict | null>(null);
  const [voteTally, setVoteTally] = useState<{ approve: number; reject: number }>(
    { approve: 0, reject: 0 }
  );
  const [synthesis, setSynthesis] = useState<MagiDirectiveSynthesis | null>(
    null
  );
  const [isSynthesizing, setIsSynthesizing] = useState(false);
  const [isRunning, setIsRunning] = useState(false);
  const [globalError, setGlobalError] = useState<string | null>(null);

  const [muted, setMuted] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [activeRecordId, setActiveRecordId] = useState<string | null>(null);
  const [providerAvailability, setProviderAvailability] = useState<{
    gemini: boolean;
    openai: boolean;
  } | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const runIdRef = useRef(0);

  useEffect(() => {
    fetch('/api/health')
      .then((res) => res.json())
      .then((data: { providers?: { gemini?: boolean; openai?: boolean } }) => {
        if (data?.providers) {
          setProviderAvailability({
            gemini: Boolean(data.providers.gemini),
            openai: Boolean(data.providers.openai),
          });
        }
      })
      .catch(() => {
        // Ignore health probe errors
      });
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_CONFIG_KEY, JSON.stringify(configs));
    } catch {
      // Ignore storage quota errors
    }
  }, [configs]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_HISTORY_KEY, JSON.stringify(history));
    } catch {
      // Ignore storage quota errors
    }
  }, [history]);

  // Periodic subtle telemetry beeps during active computation
  useEffect(() => {
    if (!isRunning) return;
    const interval = window.setInterval(() => {
      soundEngine.playTelemetryTick();
    }, 680);
    return () => window.clearInterval(interval);
  }, [isRunning]);

  const handleToggleMute = () => {
    const nextMuted = !muted;
    setMuted(nextMuted);
    soundEngine.setMuted(nextMuted);
  };

  const handleUpdateNodeConfig = (id: NodeId, patch: Partial<NodeConfig>) => {
    setConfigs((prev) => ({
      ...prev,
      [id]: { ...prev[id], ...patch },
    }));
  };

  const handleResetDefaults = () => {
    setConfigs(DEFAULT_NODE_CONFIGS);
  };

  const handleSelectRecord = (rec: DeliberationRecord) => {
    setProposal(rec.proposal);
    setVotingMode(rec.votingMode);
    setDeliberationMode(rec.deliberationMode);
    setNodes(rec.nodes);
    setVerdict(rec.verdict);
    setVoteTally({ approve: rec.approveCount, reject: rec.rejectCount });
    setSynthesis(rec.synthesis);
    setActiveRecordId(rec.id);
    setActiveRound(0);
    setGlobalError(null);
    setHistoryOpen(false);
  };

  const handleClearConsole = () => {
    if (isRunning) return;
    setNodes(createIdleNodes());
    setVerdict(null);
    setVoteTally({ approve: 0, reject: 0 });
    setSynthesis(null);
    setActiveRecordId(null);
    setActiveRound(0);
    setGlobalError(null);
  };

  // Re-evaluate verdict dynamically when toggling MAJORITY <-> UNANIMOUS on a completed run
  const currentFinalVotes = useMemo(() => {
    return {
      'MELCHIOR-1': nodes['MELCHIOR-1'].round2 ?? nodes['MELCHIOR-1'].round1,
      'BALTHASAR-2': nodes['BALTHASAR-2'].round2 ?? nodes['BALTHASAR-2'].round1,
      'CASPER-3': nodes['CASPER-3'].round2 ?? nodes['CASPER-3'].round1,
    };
  }, [nodes]);

  useEffect(() => {
    if (isRunning) return;
    const allLocked = ALL_NODE_IDS.every(
      (id) => nodes[id].phase === 'LOCKED' && currentFinalVotes[id] !== null
    );
    if (!allLocked) return;
    const resolved = resolveMagiVerdict(currentFinalVotes, votingMode);
    setVerdict(resolved.verdict);
    setVoteTally({
      approve: resolved.approveCount,
      reject: resolved.rejectCount,
    });
  }, [votingMode, isRunning, nodes, currentFinalVotes]);

  const handleAbortVote = () => {
    if (!isRunning) return;
    runIdRef.current += 1;
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    soundEngine.playAbort();
    setIsRunning(false);
    setIsSynthesizing(false);
    setActiveRound(0);
    setNodes(createIdleNodes());
    setVerdict(null);
    setVoteTally({ approve: 0, reject: 0 });
    setSynthesis(null);
    setGlobalError('Vote aborted.');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = proposal.trim();
    if (!trimmed) {
      setGlobalError('Enter a question, dilemma, or proposal to evaluate.');
      return;
    }

    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;
    const currentRunId = ++runIdRef.current;

    setGlobalError(null);
    setIsRunning(true);
    setActiveRound(1);
    setVerdict(null);
    setSynthesis(null);
    setActiveRecordId(null);
    setVoteTally({ approve: 0, reject: 0 });
    soundEngine.playInitiate();

    const workingNodes: Record<NodeId, NodeRuntimeState> = {
      'MELCHIOR-1': {
        id: 'MELCHIOR-1',
        phase: 'COMPUTING_R1',
        round1: null,
        round2: null,
        flippedVote: false,
        errorMessage: null,
      },
      'BALTHASAR-2': {
        id: 'BALTHASAR-2',
        phase: 'COMPUTING_R1',
        round1: null,
        round2: null,
        flippedVote: false,
        errorMessage: null,
      },
      'CASPER-3': {
        id: 'CASPER-3',
        phase: 'COMPUTING_R1',
        round1: null,
        round2: null,
        flippedVote: false,
        errorMessage: null,
      },
    };
    setNodes({ ...workingNodes });

    // ROUND 1: 3 parallel independent API calls; each locks in immediately when finished
    const r1Results: Partial<Record<NodeId, NodeRoundResult>> = {};
    let r1Failed = false;

    await Promise.all(
      ALL_NODE_IDS.map(async (id) => {
        try {
          const result = await evaluateNodeRound1(
            configs[id],
            trimmed,
            controller.signal
          );
          if (controller.signal.aborted || runIdRef.current !== currentRunId) {
            return;
          }
          r1Results[id] = result;

          if (deliberationMode === 'DIRECT') {
            soundEngine.playNodeLock(result.vote);
          }

          workingNodes[id] = {
            ...workingNodes[id],
            round1: result,
            phase: deliberationMode === 'DIRECT' ? 'LOCKED' : 'COMPUTING_R1',
          };
          setNodes({ ...workingNodes });
        } catch (err) {
          if (controller.signal.aborted || runIdRef.current !== currentRunId) {
            return;
          }
          r1Failed = true;
          const message =
            err instanceof Error ? err.message : 'Node evaluation failed.';
          workingNodes[id] = {
            ...workingNodes[id],
            phase: 'ERROR',
            errorMessage: message,
          };
          setNodes({ ...workingNodes });
        }
      })
    );

    if (controller.signal.aborted || runIdRef.current !== currentRunId) {
      return;
    }

    if (
      r1Failed ||
      !r1Results['MELCHIOR-1'] ||
      !r1Results['BALTHASAR-2'] ||
      !r1Results['CASPER-3']
    ) {
      setGlobalError(
        'One or more MAGI cores returned an error. Inspect the node breakdown cards below for details.'
      );
      setIsRunning(false);
      setActiveRound(0);
      abortControllerRef.current = null;
      return;
    }

    let finalVotes: Record<NodeId, NodeRoundResult> = {
      'MELCHIOR-1': r1Results['MELCHIOR-1'],
      'BALTHASAR-2': r1Results['BALTHASAR-2'],
      'CASPER-3': r1Results['CASPER-3'],
    };

    // ROUND 2: Cross-Examination (each node sees the other two nodes' Round 1 arguments)
    if (deliberationMode === 'CROSS_EXAMINATION') {
      setActiveRound(2);
      soundEngine.playCrossExamShift();

      ALL_NODE_IDS.forEach((id) => {
        workingNodes[id] = { ...workingNodes[id], phase: 'COMPUTING_R2' };
      });
      setNodes({ ...workingNodes });

      const r2Results: Partial<Record<NodeId, NodeRoundResult>> = {};
      let r2Failed = false;

      await Promise.all(
        ALL_NODE_IDS.map(async (id) => {
          try {
            const peers = ALL_NODE_IDS.filter((peerId) => peerId !== id).map(
              (peerId) => ({
                id: peerId,
                archetype: configs[peerId].archetype,
                result: r1Results[peerId]!,
              })
            );

            const result = await evaluateNodeRound2(
              configs[id],
              trimmed,
              r1Results[id]!,
              peers,
              controller.signal
            );
            if (controller.signal.aborted || runIdRef.current !== currentRunId) {
              return;
            }
            r2Results[id] = result;
            soundEngine.playNodeLock(result.vote);

            const flippedVote = result.vote !== r1Results[id]!.vote;
            workingNodes[id] = {
              ...workingNodes[id],
              round2: result,
              flippedVote,
              phase: 'LOCKED',
            };
            setNodes({ ...workingNodes });
          } catch (err) {
            if (controller.signal.aborted || runIdRef.current !== currentRunId) {
              return;
            }
            r2Failed = true;
            const message =
              err instanceof Error
                ? err.message
                : 'Cross-examination round failed.';
            workingNodes[id] = {
              ...workingNodes[id],
              phase: 'ERROR',
              errorMessage: message,
            };
            setNodes({ ...workingNodes });
          }
        })
      );

      if (controller.signal.aborted || runIdRef.current !== currentRunId) {
        return;
      }

      if (
        r2Failed ||
        !r2Results['MELCHIOR-1'] ||
        !r2Results['BALTHASAR-2'] ||
        !r2Results['CASPER-3']
      ) {
        setGlobalError(
          'Cross-examination interrupted by a node error. Inspect diagnostics below or retry.'
        );
        setIsRunning(false);
        setActiveRound(0);
        abortControllerRef.current = null;
        return;
      }

      finalVotes = {
        'MELCHIOR-1': r2Results['MELCHIOR-1'],
        'BALTHASAR-2': r2Results['BALTHASAR-2'],
        'CASPER-3': r2Results['CASPER-3'],
      };
    }

    // Resolve Final Verdict
    const resolved = resolveMagiVerdict(finalVotes, votingMode);
    setVerdict(resolved.verdict);
    setVoteTally({
      approve: resolved.approveCount,
      reject: resolved.rejectCount,
    });
    soundEngine.playFinalVerdict(resolved.verdict);

    // Final Directive Synthesis
    setIsSynthesizing(true);
    const synthesisModel =
      configs['MELCHIOR-1'].provider === 'gemini'
        ? configs['MELCHIOR-1'].model
        : 'gemini-4-hydrogen';
    try {
      const directive = await synthesizeMagiDirective(
        trimmed,
        votingMode,
        resolved.verdict,
        finalVotes,
        synthesisModel,
        controller.signal
      );
      if (controller.signal.aborted || runIdRef.current !== currentRunId) {
        return;
      }
      setSynthesis(directive);
      setIsSynthesizing(false);
      setIsRunning(false);
      setActiveRound(0);
      abortControllerRef.current = null;

      // Persist record to Directive History
      const record: DeliberationRecord = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        timestamp: Date.now(),
        proposal: trimmed,
        votingMode,
        deliberationMode,
        verdict: resolved.verdict,
        approveCount: resolved.approveCount,
        rejectCount: resolved.rejectCount,
        nodes: { ...workingNodes },
        synthesis: directive,
      };

      setHistory((prev) => [record, ...prev].slice(0, 40));
      setActiveRecordId(record.id);
    } catch {
      if (controller.signal.aborted || runIdRef.current !== currentRunId) {
        return;
      }
      setIsSynthesizing(false);
      setIsRunning(false);
      setActiveRound(0);
      abortControllerRef.current = null;
    }
  };

  return (
    <div className="min-h-screen bg-[#050505] nerv-grid text-[#EDE8DF]">
      <div className="crt-scanlines" aria-hidden="true" />

      <TopBar
        muted={muted}
        onToggleMute={handleToggleMute}
        historyCount={history.length}
        historyOpen={historyOpen}
        onToggleHistory={() => setHistoryOpen((prev) => !prev)}
        settingsOpen={settingsOpen}
        onToggleSettings={() => setSettingsOpen((prev) => !prev)}
        isRunning={isRunning}
      />

      <HistorySidebar
        open={historyOpen}
        records={history}
        activeRecordId={activeRecordId}
        onSelectRecord={handleSelectRecord}
        onDeleteRecord={(id) =>
          setHistory((prev) => prev.filter((item) => item.id !== id))
        }
        onClearAll={() => {
          setHistory([]);
          setActiveRecordId(null);
        }}
        onClose={() => setHistoryOpen(false)}
      />

      <SettingsDrawer
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        configs={configs}
        onUpdateNodeConfig={handleUpdateNodeConfig}
        onResetDefaults={handleResetDefaults}
        providerAvailability={providerAvailability}
      />

      <main className="mx-auto max-w-[1440px] space-y-6 px-4 py-6 sm:px-6">
        {/* PROPOSAL & PROTOCOL CONSOLE */}
        <section
          aria-label="Proposal Input and Protocol Controls"
          className="border border-[#FF6B00]/35 bg-[#090A0C]/95 p-4 sm:p-5"
        >
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#FF6B00]/20 pb-3">
              <label
                htmlFor="proposal-input"
                className="font-display text-xs font-bold tracking-[0.16em] text-[#FF6B00]"
              >
                PROPOSAL · DIRECTIVE INPUT
              </label>

              {/* Sample Dilemma Presets */}
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="mr-1 text-xs text-[#EDE8DF]/50">
                  Samples:
                </span>
                {SAMPLE_DILEMMAS.map((sample) => (
                  <button
                    key={sample.id}
                    type="button"
                    disabled={isRunning}
                    onClick={() => setProposal(sample.prompt)}
                    title={sample.title}
                    className="min-h-[34px] border border-[#FF6B00]/30 bg-[#050505] px-2.5 py-1 text-xs text-[#EDE8DF]/80 whitespace-nowrap transition-colors hover:border-[#FF6B00] hover:text-[#FF6B00] disabled:opacity-40"
                  >
                    {sample.tag}
                  </button>
                ))}
              </div>
            </div>

            <textarea
              id="proposal-input"
              rows={3}
              value={proposal}
              onChange={(e) => setProposal(e.target.value)}
              disabled={isRunning}
              placeholder="Enter any strategic dilemma, technical decision, ethical trade-off, or proposal for parallel evaluation by MELCHIOR-1, BALTHASAR-2, and CASPER-3..."
              className="w-full resize-y border border-[#FF6B00]/35 bg-[#050505] p-3.5 text-sm leading-relaxed text-[#EDE8DF] placeholder-[#EDE8DF]/35 outline-none transition-colors focus:border-[#FF6B00] disabled:opacity-60"
            />

            {globalError && (
              <div
                role="alert"
                className="border border-[#FF1E2D]/60 bg-[#FF1E2D]/12 px-3.5 py-2.5 text-xs font-semibold text-[#FFB4BA]"
              >
                {globalError}
              </div>
            )}

            {/* Protocol Toggles + Actions */}
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-4">
                {/* Voting Mode Toggle */}
                <div className="flex items-center gap-2.5">
                  <span className="text-xs text-[#EDE8DF]/60 whitespace-nowrap">
                    Voting:
                  </span>
                  <div
                    role="group"
                    aria-label="Voting protocol"
                    className="inline-flex border border-[#FF6B00]/40 bg-[#050505]"
                  >
                    <button
                      type="button"
                      disabled={isRunning}
                      onClick={() => setVotingMode('MAJORITY')}
                      aria-pressed={votingMode === 'MAJORITY'}
                      className={`min-h-[40px] px-3.5 py-2 text-xs font-semibold tracking-wider whitespace-nowrap transition-colors ${
                        votingMode === 'MAJORITY'
                          ? 'bg-[#FF6B00] text-black'
                          : 'text-[#EDE8DF]/70 hover:text-[#FF6B00]'
                      }`}
                    >
                      MAJORITY (2/3)
                    </button>
                    <button
                      type="button"
                      disabled={isRunning}
                      onClick={() => setVotingMode('UNANIMOUS')}
                      aria-pressed={votingMode === 'UNANIMOUS'}
                      className={`min-h-[40px] px-3.5 py-2 text-xs font-semibold tracking-wider whitespace-nowrap transition-colors ${
                        votingMode === 'UNANIMOUS'
                          ? 'bg-[#FF6B00] text-black'
                          : 'text-[#EDE8DF]/70 hover:text-[#FF6B00]'
                      }`}
                    >
                      UNANIMOUS (3/3)
                    </button>
                  </div>
                </div>

                {/* Deliberation Mode Toggle */}
                <div className="flex items-center gap-2.5">
                  <span className="text-xs text-[#EDE8DF]/60 whitespace-nowrap">
                    Deliberation:
                  </span>
                  <div
                    role="group"
                    aria-label="Deliberation mode"
                    className="inline-flex border border-[#FF6B00]/40 bg-[#050505]"
                  >
                    <button
                      type="button"
                      disabled={isRunning}
                      onClick={() => setDeliberationMode('DIRECT')}
                      aria-pressed={deliberationMode === 'DIRECT'}
                      className={`min-h-[40px] px-3.5 py-2 text-xs font-semibold tracking-wider whitespace-nowrap transition-colors ${
                        deliberationMode === 'DIRECT'
                          ? 'bg-[#FF6B00] text-black'
                          : 'text-[#EDE8DF]/70 hover:text-[#FF6B00]'
                      }`}
                    >
                      DIRECT VOTE
                    </button>
                    <button
                      type="button"
                      disabled={isRunning}
                      onClick={() => setDeliberationMode('CROSS_EXAMINATION')}
                      aria-pressed={deliberationMode === 'CROSS_EXAMINATION'}
                      className={`min-h-[40px] px-3.5 py-2 text-xs font-semibold tracking-wider whitespace-nowrap transition-colors ${
                        deliberationMode === 'CROSS_EXAMINATION'
                          ? 'bg-[#FF6B00] text-black'
                          : 'text-[#EDE8DF]/70 hover:text-[#FF6B00]'
                      }`}
                    >
                      CROSS-EXAMINATION
                    </button>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  disabled={isRunning}
                  onClick={handleClearConsole}
                  className="inline-flex min-h-[40px] items-center gap-2 border border-[#FF6B00]/35 bg-[#050505] px-4 py-2 text-xs font-semibold tracking-wider text-[#EDE8DF]/75 whitespace-nowrap transition-colors hover:border-[#FF6B00] hover:text-[#FF6B00] disabled:opacity-40"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Reset</span>
                </button>

                <button
                  type="submit"
                  disabled={isRunning}
                  className="inline-flex min-h-[40px] items-center gap-2 border border-[#FF6B00] bg-[#FF6B00] px-5 py-2 text-xs font-bold tracking-[0.12em] text-black whitespace-nowrap shadow-[0_0_20px_rgba(255,107,0,0.28)] transition-colors hover:bg-[#ff852e] disabled:cursor-not-allowed disabled:opacity-55"
                >
                  <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                  <span>
                    {isRunning ? 'DELIBERATING...' : 'Evaluate Proposal'}
                  </span>
                </button>
              </div>
            </div>
          </form>
        </section>

        {/* ICONIC TRIANGULAR MAGI DISPLAY */}
        <MagiTriangle
          nodes={nodes}
          configs={configs}
          onUpdateNodeConfig={handleUpdateNodeConfig}
          onAbortVote={handleAbortVote}
          isRunning={isRunning}
          votingMode={votingMode}
          deliberationMode={deliberationMode}
          verdict={verdict}
          approveCount={voteTally.approve}
          rejectCount={voteTally.reject}
          synthesis={synthesis}
          isSynthesizing={isSynthesizing}
          activeRound={activeRound}
        />

        {/* DETAILED NODE BREAKDOWN CARDS */}
        <NodeBreakdownGrid
          nodes={nodes}
          configs={configs}
          deliberationMode={deliberationMode}
        />
      </main>
    </div>
  );
}
