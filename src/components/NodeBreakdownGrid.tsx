import React from 'react';
import { ArrowRightLeft, ShieldAlert } from 'lucide-react';
import {
  DeliberationMode,
  NodeConfig,
  NodeId,
  NodeRuntimeState,
} from '../types/magi';

interface NodeBreakdownGridProps {
  nodes: Record<NodeId, NodeRuntimeState>;
  configs: Record<NodeId, NodeConfig>;
  deliberationMode: DeliberationMode;
}

const CARD_ORDER: NodeId[] = ['MELCHIOR-1', 'BALTHASAR-2', 'CASPER-3'];

export const NodeBreakdownGrid: React.FC<NodeBreakdownGridProps> = ({
  nodes,
  configs,
  deliberationMode,
}) => {
  const hasOutput = CARD_ORDER.some(
    (id) => nodes[id].round1 !== null || nodes[id].errorMessage !== null
  );

  if (!hasOutput) return null;

  return (
    <section aria-label="Detailed MAGI Node Breakdown" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#FF6B00]/25 pb-2.5 text-xs">
        <h2 className="font-display font-bold tracking-[0.14em] text-[#FF6B00]">
          NODE ANALYSIS BREAKDOWN
        </h2>
        <span className="text-[#EDE8DF]/55">
          {deliberationMode === 'CROSS_EXAMINATION'
            ? 'Cross-Examination · Round 1 vs. Round 2'
            : 'Direct Vote · Independent Parallel Analysis'}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {CARD_ORDER.map((id) => {
          const state = nodes[id];
          const config = configs[id];
          const finalRound = state.round2 ?? state.round1;
          const isApprove = finalRound?.vote === 'APPROVE';

          const accent =
            state.phase === 'ERROR'
              ? '#FF1E2D'
              : finalRound
                ? isApprove
                  ? '#00E5A0'
                  : '#FF1E2D'
                : '#FF6B00';

          return (
            <article
              key={id}
              className="flex flex-col justify-between border bg-[#0A0B0D] p-5"
              style={{ borderColor: `${accent}55` }}
            >
              <div className="space-y-4">
                {/* Card Header */}
                <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-3.5">
                  <div className="min-w-0">
                    <div className="text-[11px] font-medium tracking-[0.12em] text-[#FF6B00]/85">
                      {config.jpLabel}
                    </div>
                    <h3 className="font-display text-lg font-bold tracking-[0.1em] text-[#EDE8DF]">
                      {id}
                    </h3>
                    <div className="mt-0.5 text-xs text-[#EDE8DF]/55">
                      {config.archetype} ·{' '}
                      {config.provider === 'openai' ? 'ChatGPT' : 'Gemini'} (
                      {config.model})
                    </div>
                  </div>

                  {finalRound ? (
                    <span
                      className="shrink-0 font-display text-sm font-bold tracking-[0.14em] whitespace-nowrap"
                      style={{ color: accent }}
                    >
                      {finalRound.vote === 'APPROVE' ? 'APPROVE' : 'REJECT'}
                    </span>
                  ) : (
                    <span className="shrink-0 text-xs font-semibold tracking-wider text-[#FF6B00] animate-telemetry whitespace-nowrap">
                      {state.phase === 'ERROR' ? 'ERROR' : 'DELIBERATING'}
                    </span>
                  )}
                </div>

                {/* Cross-Examination Round 1 vs Round 2 Comparison */}
                {state.round1 && state.round2 && (
                  <div
                    className={`flex flex-wrap items-center justify-between gap-2 border px-3 py-2 text-xs tabular-nums ${
                      state.flippedVote
                        ? 'border-[#FF6B00]/75 bg-[#FF6B00]/12 text-[#FF6B00]'
                        : 'border-white/15 bg-[#050505] text-[#EDE8DF]/75'
                    }`}
                  >
                    <span className="inline-flex items-center gap-1.5 font-semibold">
                      <ArrowRightLeft className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      R1 {state.round1.vote} ({state.round1.confidence}%) → R2{' '}
                      {state.round2.vote} ({state.round2.confidence}%)
                    </span>
                    <span className="font-bold tracking-wider">
                      {state.flippedVote ? 'FLIPPED VOTE' : 'STOOD FIRM'}
                    </span>
                  </div>
                )}

                {/* Error Diagnostic */}
                {state.errorMessage && (
                  <div className="flex items-start gap-2.5 border border-[#FF1E2D]/50 bg-[#FF1E2D]/10 p-3 text-xs leading-relaxed text-[#FFB4BA]">
                    <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#FF1E2D]" aria-hidden="true" />
                    <span>{state.errorMessage}</span>
                  </div>
                )}

                {/* Confidence Meter, Key Factor, Stance & Reasoning */}
                {finalRound && (
                  <div className="space-y-4">
                    {/* Confidence Meter */}
                    <div>
                      <div className="mb-1.5 flex items-center justify-between text-xs tabular-nums">
                        <span className="text-[#EDE8DF]/60">Confidence</span>
                        <span className="font-bold" style={{ color: accent }}>
                          {finalRound.confidence}%
                        </span>
                      </div>
                      <div className="h-2 w-full bg-[#050505] p-[1px] ring-1 ring-white/10">
                        <div
                          className="h-full transition-all duration-300"
                          style={{
                            width: `${finalRound.confidence}%`,
                            backgroundColor: accent,
                          }}
                        />
                      </div>
                    </div>

                    {/* Decisive Key Factor */}
                    <div className="border border-[#FF6B00]/25 bg-[#050505] px-3.5 py-2.5">
                      <div className="text-[11px] font-semibold tracking-[0.12em] text-[#FF6B00]">
                        Decisive Key Factor
                      </div>
                      <p className="mt-1 text-xs font-semibold leading-relaxed text-[#EDE8DF]">
                        {finalRound.key_factor}
                      </p>
                    </div>

                    {/* Stance Summary & Full Reasoning */}
                    <div className="space-y-2.5 text-xs leading-relaxed sm:text-[13px]">
                      <p className="font-semibold text-[#EDE8DF]">
                        {finalRound.stance_summary}
                      </p>
                      <p className="text-[#EDE8DF]/75">{finalRound.reasoning}</p>
                    </div>

                    {/* Round 1 Transcript Disclosure during Cross-Examination */}
                    {state.round1 && state.round2 && (
                      <details className="border border-white/12 bg-[#050505] p-3 text-xs">
                        <summary className="cursor-pointer font-semibold tracking-wider text-[#FF6B00]/90 hover:text-[#FF6B00]">
                          Compare Round 1 Position ({state.round1.vote} ·{' '}
                          {state.round1.confidence}%)
                        </summary>
                        <div className="mt-2.5 space-y-2 border-t border-white/10 pt-2.5 text-[#EDE8DF]/70">
                          <div>
                            <span className="font-semibold text-[#EDE8DF]/90">
                              Round 1 Key Factor:{' '}
                            </span>
                            {state.round1.key_factor}
                          </div>
                          <p className="leading-relaxed">
                            {state.round1.reasoning}
                          </p>
                        </div>
                      </details>
                    )}
                  </div>
                )}
              </div>

              {/* Footer Telemetry */}
              <div className="mt-5 flex items-center justify-between border-t border-white/10 pt-3 text-[11px] tabular-nums text-[#EDE8DF]/50">
                <span>Temp {config.temperature.toFixed(2)}</span>
                <span>
                  {finalRound ? `${finalRound.latencyMs} ms` : 'Pending'}
                </span>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
};
