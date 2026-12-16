import React, { useEffect, useState } from 'react';
import { OctagonX } from 'lucide-react';
import {
  AI_PROVIDER_OPTIONS,
  PROVIDER_MODEL_OPTIONS,
} from '../constants/magiDefaults';
import {
  AiProvider,
  DeliberationMode,
  FinalVerdict,
  MagiDirectiveSynthesis,
  NodeConfig,
  NodeId,
  NodeRuntimeState,
  VotingMode,
} from '../types/magi';

interface MagiTriangleProps {
  nodes: Record<NodeId, NodeRuntimeState>;
  configs: Record<NodeId, NodeConfig>;
  onUpdateNodeConfig: (id: NodeId, patch: Partial<NodeConfig>) => void;
  onAbortVote: () => void;
  isRunning: boolean;
  votingMode: VotingMode;
  deliberationMode: DeliberationMode;
  verdict: FinalVerdict | null;
  approveCount: number;
  rejectCount: number;
  synthesis: MagiDirectiveSynthesis | null;
  isSynthesizing: boolean;
  activeRound: 0 | 1 | 2;
}

const TELEMETRY_FRAMES = [
  '0x7F4A · BUS-01',
  '0xC29E · SYN-04',
  '0x1B80 · LOG-09',
  '0x9D3C · EVA-03',
  '0x4A11 · MAG-07',
];

function resolveNodePalette(state: NodeRuntimeState) {
  if (state.phase === 'COMPUTING_R1' || state.phase === 'COMPUTING_R2') {
    return {
      border: '#FF6B00',
      surface: 'rgba(255, 107, 0, 0.08)',
      glow: 'rgba(255, 107, 0, 0.32)',
      statusText:
        state.phase === 'COMPUTING_R2' ? 'R2 CROSS-EXAM' : 'COMPUTING...',
      textColor: '#FF6B00',
    };
  }

  if (state.phase === 'ERROR') {
    return {
      border: '#FF1E2D',
      surface: 'rgba(255, 30, 45, 0.12)',
      glow: 'rgba(255, 30, 45, 0.35)',
      statusText: 'FAULT · ERROR',
      textColor: '#FF1E2D',
    };
  }

  const latest = state.round2 ?? state.round1;
  if (state.phase === 'LOCKED' && latest) {
    if (latest.vote === 'APPROVE') {
      return {
        border: '#00E5A0',
        surface: 'rgba(0, 229, 160, 0.1)',
        glow: 'rgba(0, 229, 160, 0.28)',
        statusText: 'APPROVE',
        textColor: '#00E5A0',
      };
    }
    return {
      border: '#FF1E2D',
      surface: 'rgba(255, 30, 45, 0.12)',
      glow: 'rgba(255, 30, 45, 0.32)',
      statusText: 'REJECT',
      textColor: '#FF1E2D',
    };
  }

  return {
    border: 'rgba(255, 107, 0, 0.38)',
    surface: 'rgba(10, 11, 13, 0.96)',
    glow: 'transparent',
    statusText: 'STANDBY',
    textColor: 'rgba(237, 232, 223, 0.52)',
  };
}

interface MagiNodeChassisProps {
  nodeId: NodeId;
  state: NodeRuntimeState;
  config: NodeConfig;
  onUpdateNodeConfig: (id: NodeId, patch: Partial<NodeConfig>) => void;
  isRunning: boolean;
  clipClass: string;
  tick: number;
}

const MagiNodeChassis: React.FC<MagiNodeChassisProps> = ({
  nodeId,
  state,
  config,
  onUpdateNodeConfig,
  isRunning,
  clipClass,
  tick,
}) => {
  const palette = resolveNodePalette(state);
  const isComputing =
    state.phase === 'COMPUTING_R1' || state.phase === 'COMPUTING_R2';
  const latest = state.round2 ?? state.round1;
  const barPercent = 28 + ((tick * 17 + nodeId.length * 11) % 64);
  const provider: AiProvider = config.provider === 'openai' ? 'openai' : 'gemini';
  const modelOptions = PROVIDER_MODEL_OPTIONS[provider];
  const isPreset = modelOptions.some((opt) => opt.value === config.model);

  const handleSwitchProvider = (nextProvider: AiProvider) => {
    if (nextProvider === provider || isRunning) return;
    const defaultModel = PROVIDER_MODEL_OPTIONS[nextProvider][0].value;
    onUpdateNodeConfig(nodeId, {
      provider: nextProvider,
      model: defaultModel,
    });
  };

  return (
    <div
      className={`relative p-[1.5px] transition-all duration-200 ${clipClass}`}
      style={{
        backgroundColor: palette.border,
        boxShadow:
          palette.glow !== 'transparent' ? `0 0 26px ${palette.glow}` : 'none',
      }}
    >
      <div
        className={`relative flex min-h-[196px] flex-col justify-between bg-[#08090B] p-4 sm:p-5 ${clipClass}`}
      >
        <div
          className="pointer-events-none absolute inset-0 transition-colors duration-200"
          style={{ backgroundColor: palette.surface }}
          aria-hidden="true"
        />

        {isComputing && (
          <div
            className="pointer-events-none absolute inset-x-0 top-0 h-10 bg-gradient-to-b from-[#FF6B00]/22 to-transparent animate-scan"
            aria-hidden="true"
          />
        )}

        {/* Header Row */}
        <div className="relative z-10 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[11px] font-medium tracking-[0.14em] text-[#FF6B00]/85">
              {config.jpLabel}
            </div>
            <h3 className="font-display text-lg font-bold tracking-[0.12em] text-[#EDE8DF]">
              {nodeId}
            </h3>
            <div className="text-xs text-[#EDE8DF]/55">
              {config.archetype} · T={config.temperature.toFixed(2)}
            </div>
          </div>

          <div className="shrink-0 text-right">
            <div
              className={`text-xs font-bold tracking-[0.12em] whitespace-nowrap ${
                isComputing ? 'animate-telemetry' : ''
              }`}
              style={{ color: palette.textColor }}
            >
              {palette.statusText}
            </div>
            {state.flippedVote && state.phase === 'LOCKED' && (
              <div className="mt-1 text-[11px] font-semibold tracking-wider text-[#FF6B00]">
                ↺ Flipped in R2
              </div>
            )}
          </div>
        </div>

        {/* Center Body */}
        <div className="relative z-10 my-3">
          {isComputing ? (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs tabular-nums text-[#FF6B00]">
                <span>
                  {state.phase === 'COMPUTING_R2'
                    ? 'Cross-examining peer stances'
                    : 'Evaluating proposal'}
                </span>
                <span className="animate-telemetry">
                  {TELEMETRY_FRAMES[(tick + nodeId.length) % TELEMETRY_FRAMES.length]}
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden bg-[#FF6B00]/15">
                <div
                  className="h-full bg-[#FF6B00] transition-all duration-150"
                  style={{ width: `${barPercent}%` }}
                />
              </div>
            </div>
          ) : state.phase === 'LOCKED' && latest ? (
            <p className="line-clamp-2 text-xs leading-relaxed text-[#EDE8DF]/88">
              {latest.stance_summary}
            </p>
          ) : state.phase === 'ERROR' ? (
            <p className="line-clamp-2 text-xs leading-relaxed text-[#FF8A93]">
              {state.errorMessage || 'Node evaluation failed.'}
            </p>
          ) : (
            <p className="line-clamp-2 text-xs leading-relaxed text-[#EDE8DF]/45">
              {config.description}
            </p>
          )}
        </div>

        {/* Inline Provider & Model Bar + Telemetry Footer */}
        <div className="relative z-10 space-y-2 border-t border-white/10 pt-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            {/* Direct Gemini / OpenAI Switch */}
            <div
              role="group"
              aria-label={`${nodeId} AI provider`}
              className="inline-flex border border-[#FF6B00]/40 bg-[#050505]"
            >
              {AI_PROVIDER_OPTIONS.map((opt) => {
                const active = provider === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    disabled={isRunning}
                    onClick={() => handleSwitchProvider(opt.value)}
                    aria-pressed={active}
                    className={`min-h-[30px] px-2.5 py-1 font-display text-[11px] font-bold tracking-wider whitespace-nowrap transition-colors disabled:opacity-50 ${
                      active
                        ? 'bg-[#FF6B00] text-black'
                        : 'text-[#EDE8DF]/65 hover:text-[#FF6B00]'
                    }`}
                  >
                    {opt.value === 'openai' ? 'OPENAI' : 'GEMINI'}
                  </button>
                );
              })}
            </div>

            {/* Inline Model Selector */}
            <select
              aria-label={`${nodeId} model`}
              disabled={isRunning}
              value={isPreset ? config.model : '__custom__'}
              onChange={(e) => {
                if (e.target.value !== '__custom__') {
                  onUpdateNodeConfig(nodeId, { model: e.target.value });
                }
              }}
              className="min-h-[30px] max-w-[175px] truncate border border-white/15 bg-[#050505] px-2 py-1 text-[11px] text-[#EDE8DF]/85 outline-none focus:border-[#FF6B00] disabled:opacity-50"
            >
              {modelOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.value}
                </option>
              ))}
              {!isPreset && (
                <option value="__custom__">{config.model}</option>
              )}
            </select>
          </div>

          <div className="flex items-center justify-between gap-2 text-[11px] tabular-nums text-[#EDE8DF]/50">
            <span className="truncate">
              {provider === 'openai' ? 'OpenAI ChatGPT' : 'Google Gemini'}
            </span>
            {latest ? (
              <span
                className="shrink-0 font-semibold"
                style={{ color: palette.textColor }}
              >
                {latest.confidence}% · {latest.latencyMs}ms
              </span>
            ) : (
              <span className="shrink-0">Ready</span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export const MagiTriangle: React.FC<MagiTriangleProps> = ({
  nodes,
  configs,
  onUpdateNodeConfig,
  onAbortVote,
  isRunning,
  votingMode,
  deliberationMode,
  verdict,
  approveCount,
  rejectCount,
  synthesis,
  isSynthesizing,
  activeRound,
}) => {
  const [tick, setTick] = useState(0);

  const anyComputing = Object.values(nodes).some(
    (n) => n.phase === 'COMPUTING_R1' || n.phase === 'COMPUTING_R2'
  );

  useEffect(() => {
    if (!anyComputing) return;
    const timer = window.setInterval(() => {
      setTick((prev) => prev + 1);
    }, 170);
    return () => window.clearInterval(timer);
  }, [anyComputing]);

  const balthasarStroke = resolveNodePalette(nodes['BALTHASAR-2']).border;
  const melchiorStroke = resolveNodePalette(nodes['MELCHIOR-1']).border;
  const casperStroke = resolveNodePalette(nodes['CASPER-3']).border;
  const verdictStroke =
    verdict === 'APPROVED'
      ? '#00E5A0'
      : verdict === 'DENIED'
        ? '#FF1E2D'
        : anyComputing
          ? '#FF6B00'
          : 'rgba(255, 107, 0, 0.28)';

  return (
    <section
      aria-label="MAGI Triangular Consensus Display"
      className="border border-[#FF6B00]/35 bg-[#090A0C]/95 p-4 sm:p-6"
    >
      {/* Header strip */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-2 border-b border-[#FF6B00]/20 pb-3 text-xs">
        <div className="font-display font-bold tracking-[0.14em] text-[#FF6B00]">
          MAGI TRI-CORE SCHEMATIC · SECTOR 07
        </div>
        <div className="flex flex-wrap items-center gap-3 text-[#EDE8DF]/60">
          <span>
            Protocol:{' '}
            <strong className="text-[#EDE8DF]">
              {votingMode === 'UNANIMOUS' ? 'UNANIMOUS (3/3)' : 'MAJORITY (2/3)'}
            </strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Mode:{' '}
            <strong className="text-[#EDE8DF]">
              {deliberationMode === 'CROSS_EXAMINATION'
                ? 'CROSS-EXAMINATION'
                : 'DIRECT VOTE'}
            </strong>
          </span>
        </div>
      </div>

      {/* Triangular Schematic Formation */}
      <div className="relative mx-auto max-w-5xl py-2">
        {/* Desktop SVG Circuit Bus */}
        <svg
          viewBox="0 0 1000 560"
          className="pointer-events-none absolute inset-0 hidden h-full w-full lg:block"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <line
            x1="445"
            y1="168"
            x2="250"
            y2="365"
            stroke={anyComputing ? '#FF6B00' : balthasarStroke}
            strokeWidth="2"
            strokeOpacity="0.7"
            className={anyComputing ? 'animate-conduit' : ''}
          />
          <line
            x1="555"
            y1="168"
            x2="750"
            y2="365"
            stroke={anyComputing ? '#FF6B00' : casperStroke}
            strokeWidth="2"
            strokeOpacity="0.7"
            className={anyComputing ? 'animate-conduit' : ''}
          />
          <line
            x1="340"
            y1="460"
            x2="660"
            y2="460"
            stroke={anyComputing ? '#FF6B00' : melchiorStroke}
            strokeWidth="2"
            strokeOpacity="0.7"
            className={anyComputing ? 'animate-conduit' : ''}
          />
          <line
            x1="500"
            y1="185"
            x2="500"
            y2="225"
            stroke={verdictStroke}
            strokeWidth="2"
            strokeOpacity="0.75"
          />
          <line
            x1="345"
            y1="380"
            x2="410"
            y2="322"
            stroke={melchiorStroke}
            strokeWidth="1.75"
            strokeOpacity="0.6"
          />
          <line
            x1="655"
            y1="380"
            x2="590"
            y2="322"
            stroke={casperStroke}
            strokeWidth="1.75"
            strokeOpacity="0.6"
          />
          <polygon
            points="500,202 648,395 352,395"
            fill="none"
            stroke={verdictStroke}
            strokeWidth="1.2"
            strokeDasharray="5 6"
            strokeOpacity="0.6"
          />
        </svg>

        <div className="relative z-10 flex flex-col items-center gap-5">
          {/* TOP NODE: BALTHASAR-2 */}
          <div className="w-full max-w-[420px]">
            <MagiNodeChassis
              nodeId="BALTHASAR-2"
              state={nodes['BALTHASAR-2']}
              config={configs['BALTHASAR-2']}
              onUpdateNodeConfig={onUpdateNodeConfig}
              isRunning={isRunning}
              clipClass="clip-balthasar"
              tick={tick}
            />
          </div>

          {/* CENTER FINAL VERDICT BANNER */}
          <div className="flex w-full max-w-[470px] flex-col items-center justify-center py-1">
            {verdict ? (
              <div
                className={`w-full border-2 p-[3px] transition-all duration-300 ${
                  verdict === 'APPROVED'
                    ? 'border-[#00E5A0] shadow-[0_0_32px_rgba(0,229,160,0.24)]'
                    : 'border-[#FF1E2D] shadow-[0_0_32px_rgba(255,30,45,0.28)]'
                }`}
              >
                <div
                  className={`p-2 ${
                    verdict === 'APPROVED' ? 'hazard-cyan' : 'hazard-crimson'
                  }`}
                >
                  <div className="bg-[#050505]/95 px-5 py-3.5 text-center">
                    <div className="text-[11px] font-semibold tracking-[0.22em] text-[#EDE8DF]/65">
                      FINAL VERDICT · RESOLUTION
                    </div>
                    <div
                      className={`mt-1 font-display text-2xl font-bold tracking-[0.18em] sm:text-3xl ${
                        verdict === 'APPROVED'
                          ? 'text-[#00E5A0]'
                          : 'text-[#FF1E2D]'
                      }`}
                    >
                      {verdict === 'APPROVED' ? 'APPROVED' : 'DENIED'}
                    </div>
                    <div className="mt-1.5 flex items-center justify-center gap-3 text-xs font-semibold tabular-nums tracking-wider text-[#EDE8DF]/80">
                      <span>
                        Vote Count: {approveCount} - {rejectCount}
                      </span>
                      <span aria-hidden="true" className="text-[#EDE8DF]/30">
                        ·
                      </span>
                      <span className="text-[#FF6B00]">
                        {votingMode === 'UNANIMOUS'
                          ? '3/3 Required'
                          : '2/3 Majority'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="clip-verdict border border-[#FF6B00]/45 bg-[#0A0B0D] px-10 py-3.5 text-center">
                <div
                  className={`font-display text-xs font-bold tracking-[0.2em] ${
                    anyComputing
                      ? 'animate-telemetry text-[#FF6B00]'
                      : 'text-[#FF6B00]/85'
                  }`}
                >
                  {anyComputing
                    ? activeRound === 2
                      ? 'ROUND 2 CROSS-EXAMINATION'
                      : 'DELIBERATING'
                    : isSynthesizing
                      ? 'SYNTHESIZING DIRECTIVE'
                      : 'CENTRAL VERDICT BUS'}
                </div>
                <div className="mt-0.5 text-xs text-[#EDE8DF]/55">
                  {anyComputing
                    ? 'Parallel node evaluation in progress'
                    : 'Submit a proposal to begin tri-core voting'}
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={onAbortVote}
              disabled={!isRunning}
              className={`mt-3 inline-flex min-h-[38px] items-center gap-2 border px-4 py-1.5 font-display text-xs font-bold uppercase tracking-[0.14em] whitespace-nowrap transition-colors ${
                isRunning
                  ? 'border-[#FF1E2D] bg-[#FF1E2D]/16 text-[#FF1E2D] shadow-[0_0_16px_rgba(255,30,45,0.28)] hover:bg-[#FF1E2D] hover:text-white'
                  : 'cursor-not-allowed border-white/15 bg-[#0A0B0D] text-[#EDE8DF]/30'
              }`}
            >
              <OctagonX className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Abort Vote</span>
            </button>
          </div>

          {/* BOTTOM ROW: MELCHIOR-1 (Left) and CASPER-3 (Right) */}
          <div className="grid w-full grid-cols-1 gap-5 lg:grid-cols-2 lg:gap-14">
            <div className="w-full lg:ml-auto lg:max-w-[420px]">
              <MagiNodeChassis
                nodeId="MELCHIOR-1"
                state={nodes['MELCHIOR-1']}
                config={configs['MELCHIOR-1']}
                onUpdateNodeConfig={onUpdateNodeConfig}
                isRunning={isRunning}
                clipClass="clip-melchior"
                tick={tick}
              />
            </div>
            <div className="w-full lg:mr-auto lg:max-w-[420px]">
              <MagiNodeChassis
                nodeId="CASPER-3"
                state={nodes['CASPER-3']}
                config={configs['CASPER-3']}
                onUpdateNodeConfig={onUpdateNodeConfig}
                isRunning={isRunning}
                clipClass="clip-casper"
                tick={tick}
              />
            </div>
          </div>
        </div>
      </div>

      {/* MAGI Final Directive Synthesis Panel */}
      {(isSynthesizing || synthesis) && (
        <div className="mt-6 border border-[#FF6B00]/35 bg-[#0C0E11] p-4 sm:p-5">
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 text-xs font-semibold tracking-[0.14em] text-[#FF6B00]">
            <span className="font-display">MAGI FINAL DIRECTIVE</span>
            {isSynthesizing && (
              <span className="animate-telemetry">Synthesizing consensus...</span>
            )}
          </div>

          {synthesis ? (
            <div className="space-y-3 text-sm leading-relaxed">
              <p className="font-semibold text-[#EDE8DF]">
                {synthesis.final_directive}
              </p>
              <p className="text-xs leading-relaxed text-[#EDE8DF]/75 sm:text-sm">
                {synthesis.majority_rationale}
              </p>
              {synthesis.dissent_warning && (
                <div className="border border-[#FF1E2D]/45 bg-[#FF1E2D]/10 px-3.5 py-2.5 text-xs leading-relaxed text-[#FFB4BA]">
                  <span className="font-bold tracking-wider text-[#FF1E2D]">
                    Dissenting Core Warning:{' '}
                  </span>
                  {synthesis.dissent_warning}
                </div>
              )}
            </div>
          ) : (
            <p className="text-xs text-[#EDE8DF]/55">
              Consolidating majority rationale and dissenting core alerts...
            </p>
          )}
        </div>
      )}
    </section>
  );
};
