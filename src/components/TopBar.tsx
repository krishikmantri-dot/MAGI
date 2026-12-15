import React from 'react';
import { History, SlidersHorizontal, Volume2, VolumeX } from 'lucide-react';

interface TopBarProps {
  muted: boolean;
  onToggleMute: () => void;
  historyCount: number;
  historyOpen: boolean;
  onToggleHistory: () => void;
  settingsOpen: boolean;
  onToggleSettings: () => void;
  isRunning: boolean;
}

export const TopBar: React.FC<TopBarProps> = ({
  muted,
  onToggleMute,
  historyCount,
  historyOpen,
  onToggleHistory,
  settingsOpen,
  onToggleSettings,
  isRunning,
}) => {
  return (
    <header className="sticky top-0 z-40 border-b border-[#FF6B00]/45 bg-[#050505]/95 backdrop-blur-sm">
      <div className="h-1.5 w-full hazard-amber" aria-hidden="true" />
      <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-4 px-4 py-2.5 sm:px-6">
        <div className="flex min-w-0 items-center gap-3.5">
          <div className="relative flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden border border-[#FF1E2D]/55 bg-black p-1 shadow-[0_0_16px_rgba(255,30,45,0.22)]">
            <img
              src="/assets/aistudio/nerv_b53af99f.png"
              alt="NERV Emblem"
              referrerPolicy="no-referrer"
              className="h-full w-full object-contain mix-blend-screen"
            />
          </div>
          <div className="min-w-0">
            <h1 className="truncate font-display text-sm font-bold tracking-[0.16em] text-[#FF6B00] sm:text-base">
              MAGI SYSTEM // DIRECTIVE EVALUATION
            </h1>
            <div className="hidden truncate text-[10px] tracking-[0.18em] text-[#EDE8DF]/55 sm:block">
              NERV CENTRAL COMMAND · SUPERCOMPUTER TERMINAL
            </div>
          </div>
        </div>

        <nav
          aria-label="Terminal controls"
          className="flex shrink-0 items-center gap-2.5"
        >
          {isRunning && (
            <span className="hidden pr-1 text-xs font-bold tracking-[0.14em] text-[#FF6B00] animate-telemetry md:inline whitespace-nowrap">
              DELIBERATING
            </span>
          )}

          <button
            type="button"
            onClick={onToggleMute}
            aria-pressed={muted}
            className={`group relative inline-flex min-h-[40px] items-center gap-2 border px-3.5 py-2 font-display text-xs font-bold uppercase tracking-[0.14em] whitespace-nowrap shrink-0 transition-all duration-150 ${
              muted
                ? 'border-white/25 bg-[#090A0D] text-[#EDE8DF]/55 hover:border-[#FF1E2D]/70 hover:text-[#EDE8DF]'
                : 'border-[#FF6B00]/75 bg-[#FF6B00]/14 text-[#FF6B00] shadow-[inset_0_0_12px_rgba(255,107,0,0.16)] hover:border-[#FF6B00] hover:bg-[#FF6B00]/24'
            }`}
            title={muted ? 'Unmute terminal audio' : 'Mute terminal audio'}
          >
            {muted ? (
              <VolumeX className="h-4 w-4 shrink-0 text-[#EDE8DF]/50 group-hover:text-[#FF1E2D]" aria-hidden="true" />
            ) : (
              <Volume2 className="h-4 w-4 shrink-0 text-[#FF6B00]" aria-hidden="true" />
            )}
            <span className="hidden sm:inline">{muted ? 'Muted' : 'Audio'}</span>
          </button>

          <button
            type="button"
            onClick={onToggleHistory}
            aria-expanded={historyOpen}
            className={`group relative inline-flex min-h-[40px] items-center gap-2 border px-3.5 py-2 font-display text-xs font-bold uppercase tracking-[0.14em] whitespace-nowrap shrink-0 transition-all duration-150 ${
              historyOpen
                ? 'border-[#FF6B00] bg-[#FF6B00] text-black shadow-[0_0_18px_rgba(255,107,0,0.35)]'
                : 'border-[#FF6B00]/55 bg-[#0A0C0F] text-[#EDE8DF] shadow-[inset_0_0_10px_rgba(255,107,0,0.08)] hover:border-[#FF6B00] hover:bg-[#FF6B00]/14 hover:text-[#FF6B00]'
            }`}
          >
            <History
              className={`h-4 w-4 shrink-0 ${
                historyOpen ? 'text-black' : 'text-[#FF6B00]'
              }`}
              aria-hidden="true"
            />
            <span className="tabular-nums">History ({historyCount})</span>
          </button>

          <button
            type="button"
            onClick={onToggleSettings}
            aria-expanded={settingsOpen}
            className={`group relative inline-flex min-h-[40px] items-center gap-2 border px-3.5 py-2 font-display text-xs font-bold uppercase tracking-[0.14em] whitespace-nowrap shrink-0 transition-all duration-150 ${
              settingsOpen
                ? 'border-[#FF1E2D] bg-[#FF1E2D] text-white shadow-[0_0_18px_rgba(255,30,45,0.4)]'
                : 'border-[#FF1E2D]/60 bg-[#0A0C0F] text-[#EDE8DF] shadow-[inset_0_0_10px_rgba(255,30,45,0.1)] hover:border-[#FF1E2D] hover:bg-[#FF1E2D]/16 hover:text-[#FF8A93]'
            }`}
          >
            <SlidersHorizontal
              className={`h-4 w-4 shrink-0 ${
                settingsOpen ? 'text-white' : 'text-[#FF1E2D]'
              }`}
              aria-hidden="true"
            />
            <span className="hidden sm:inline">Node Settings</span>
          </button>
        </nav>
      </div>
    </header>
  );
};
