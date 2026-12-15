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
    <header className="sticky top-0 z-40 border-b border-[#FF6B00]/35 bg-[#050505]/95 backdrop-blur-sm">
      <div className="h-1 w-full hazard-amber" aria-hidden="true" />
      <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-4 px-4 py-2.5 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center border border-[#FF6B00] bg-[#FF6B00]/10 font-display text-xs font-bold tracking-wider text-[#FF6B00]">
            NERV
          </div>
          <h1 className="truncate font-display text-sm font-bold tracking-[0.14em] text-[#FF6B00] sm:text-base">
            MAGI SYSTEM // DIRECTIVE EVALUATION
          </h1>
        </div>

        <nav
          aria-label="Terminal controls"
          className="flex shrink-0 items-center gap-2"
        >
          {isRunning && (
            <span className="hidden pr-2 text-xs font-semibold tracking-wider text-[#FF6B00] animate-telemetry md:inline whitespace-nowrap">
              審議中 DELIBERATING
            </span>
          )}

          <button
            type="button"
            onClick={onToggleMute}
            aria-pressed={muted}
            className={`inline-flex min-h-[40px] items-center gap-2 border px-3 py-2 text-xs font-semibold tracking-wider whitespace-nowrap shrink-0 transition-colors ${
              muted
                ? 'border-white/20 bg-[#0A0B0D] text-[#EDE8DF]/55 hover:border-[#FF6B00]/60 hover:text-[#EDE8DF]'
                : 'border-[#FF6B00]/55 bg-[#FF6B00]/10 text-[#FF6B00] hover:bg-[#FF6B00]/20'
            }`}
            title={muted ? 'Unmute terminal audio' : 'Mute terminal audio'}
          >
            {muted ? (
              <VolumeX className="h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <Volume2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            <span className="hidden sm:inline">{muted ? 'Muted' : 'Audio'}</span>
          </button>

          <button
            type="button"
            onClick={onToggleHistory}
            aria-expanded={historyOpen}
            className={`inline-flex min-h-[40px] items-center gap-2 border px-3 py-2 text-xs font-semibold tracking-wider whitespace-nowrap shrink-0 transition-colors ${
              historyOpen
                ? 'border-[#FF6B00] bg-[#FF6B00] text-black'
                : 'border-[#FF6B00]/45 bg-[#0A0B0D] text-[#EDE8DF] hover:border-[#FF6B00] hover:text-[#FF6B00]'
            }`}
          >
            <History className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="tabular-nums">History ({historyCount})</span>
          </button>

          <button
            type="button"
            onClick={onToggleSettings}
            aria-expanded={settingsOpen}
            className={`inline-flex min-h-[40px] items-center gap-2 border px-3 py-2 text-xs font-semibold tracking-wider whitespace-nowrap shrink-0 transition-colors ${
              settingsOpen
                ? 'border-[#FF6B00] bg-[#FF6B00] text-black'
                : 'border-[#FF6B00]/45 bg-[#0A0B0D] text-[#EDE8DF] hover:border-[#FF6B00] hover:text-[#FF6B00]'
            }`}
          >
            <SlidersHorizontal className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">Node Settings</span>
          </button>
        </nav>
      </div>
    </header>
  );
};
