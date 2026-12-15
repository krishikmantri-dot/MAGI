import React, { useEffect, useState } from 'react';
import {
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
        state.phase === 'COMPUTING_R2'
          ? 'R2 CROSS-EXAM'
          : 'COMPUTING...',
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
  clipClass: string;
  tick: number;
}

const MagiNodeChassis: React.FC<MagiNodeChassisProps> = ({
  nodeId,
  state,
  config,
  clipClass,
  tick,
}) => {
  const palette = resolveNodePalette(state);
  const isComputing =
    state.phase === 'COMPUTING_R1' || state.phase === 'COMPUTING_R2';
  const latest = state.round2 ?? state.round1;
  const barPercent = 28 + ((tick * 17 + nodeId.length * 11) % 64);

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
        className={`relative flex min-h-[164px] flex-col justify-between bg-[#08090B] p-4 sm:p-5 ${clipClass}`}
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
            <p className="text-xs leading-relaxed text-[#EDE8DF]/45">
              {config.description}
            </p>
          )}
        </div>

        {/* Footer Metadata */}
        <div className="relative z-10 flex items-center justify-between gap-2 border-t border-white/10 pt-2.5 text-[11px] tabular-nums text-[#EDE8DF]/55">
          <span className="truncate">
            {config.provider === 'openai' ? 'CHATGPT' : 'GEMINI'} ·{' '}
            {config.model}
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
  );
};

export const MagiTriangle: React.FC<MagiTriangleProps> = ({
  nodes,
  configs,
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
          viewBox="0 0 1000 540"
          className="pointer-events-none absolute inset-0 hidden h-full w-full lg:block"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          {/* Top -> Bottom-Left conduit */}
          <line
            x1="445"
            y1="158"
            x2="250"
            y2="352"
            stroke={anyComputing ? '#FF6B00' : balthasarStroke}
            strokeWidth="2"
            strokeOpacity="0.7"
            className={anyComputing ? 'animate-conduit' : ''}
          />
          {/* Top -> Bottom-Right conduit */}
          <line
            x1="555"
            y1="158"
            x2="750"
            y2="352"
            stroke={anyComputing ? '#FF6B00' : casperStroke}
            strokeWidth="2"
            strokeOpacity="0.7"
            className={anyComputing ? 'animate-conduit' : ''}
          />
          {/* Bottom-Left <-> Bottom-Right conduit */}
          <line
            x1="340"
            y1="445"
            x2="660"
            y2="445"
            stroke={anyComputing ? '#FF6B00' : melchiorStroke}
            strokeWidth="2"
            strokeOpacity="0.7"
            className={anyComputing ? 'animate-conduit' : ''}
          />
          {/* Spokes into Central Verdict Bus */}
          <line
            x1="500"
            y1="175"
            x2="500"
            y2="215"
            stroke={verdictStroke}
            strokeWidth="2"
            strokeOpacity="0.75"
          />
          <line
            x1="345"
            y1="365"
            x2="410"
            y2="310"
            stroke={melchiorStroke}
            strokeWidth="1.75"
            strokeOpacity="0.6"
          />
          <line
            x1="655"
            y1="365"
            x2="590"
            y2="310"
            stroke={casperStroke}
            strokeWidth="1.75"
            strokeOpacity="0.6"
          />
          {/* Inner Geometric Reference Triangle */}
          <polygon
            points="500,192 648,382 352,382"
            fill="none"
            stroke={verdictStroke}
            strokeWidth="1.2"
            strokeDasharray="5 6"
            strokeOpacity="0.6"
          />
        </svg>

        <div className="relative z-10 flex flex-col items-center gap-5">
          {/* TOP NODE: BALTHASAR-2 */}
          <div className="w-full max-w-[400px]">
            <MagiNodeChassis
              nodeId="BALTHASAR-2"
              state={nodes['BALTHASAR-2']}
              config={configs['BALTHASAR-2']}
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
          </div>

          {/* BOTTOM ROW: MELCHIOR-1 (Left) and CASPER-3 (Right) */}
          <div className="grid w-full grid-cols-1 gap-5 lg:grid-cols-2 lg:gap-14">
            <div className="w-full lg:ml-auto lg:max-w-[410px]">
              <MagiNodeChassis
                nodeId="MELCHIOR-1"
                state={nodes['MELCHIOR-1']}
                config={configs['MELCHIOR-1']}
                clipClass="clip-melchior"
                tick={tick}
              />
            </div>
            <div className="w-full lg:mr-auto lg:max-w-[410px]">
              <MagiNodeChassis
                nodeId="CASPER-3"
                state={nodes['CASPER-3']}
                config={configs['CASPER-3']}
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
