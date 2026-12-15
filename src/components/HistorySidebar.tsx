import React from 'react';
import { Trash2, X } from 'lucide-react';
import { DeliberationRecord } from '../types/magi';

interface HistorySidebarProps {
  open: boolean;
  records: DeliberationRecord[];
  activeRecordId: string | null;
  onSelectRecord: (record: DeliberationRecord) => void;
  onDeleteRecord: (id: string) => void;
  onClearAll: () => void;
  onClose: () => void;
}

export const HistorySidebar: React.FC<HistorySidebarProps> = ({
  open,
  records,
  activeRecordId,
  onSelectRecord,
  onDeleteRecord,
  onClearAll,
  onClose,
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex bg-black/70 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Directive History"
    >
      <aside className="flex h-full w-96 max-w-[92vw] flex-col border-r border-[#FF6B00]/45 bg-[#07080A] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#FF6B00]/30 bg-[#0C0E11] px-4 py-3.5">
          <div>
            <div className="text-[11px] font-medium tracking-[0.14em] text-[#FF6B00]">
              記録保管庫 · DIRECTIVE ARCHIVE
            </div>
            <h2 className="font-display text-sm font-bold tracking-[0.12em] text-[#EDE8DF] tabular-nums">
              Directive History ({records.length})
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-10 w-10 items-center justify-center border border-[#FF6B00]/40 text-[#FF6B00] transition-colors hover:bg-[#FF6B00]/15"
            aria-label="Close directive history"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-2.5 overflow-y-auto p-4">
          {records.length === 0 ? (
            <div className="border border-dashed border-[#FF6B00]/30 p-5 text-center text-xs leading-relaxed text-[#EDE8DF]/55">
              No archived directives yet. Completed MAGI evaluations are saved
              automatically to local browser storage.
            </div>
          ) : (
            records.map((rec) => {
              const isSelected = rec.id === activeRecordId;
              const isApproved = rec.verdict === 'APPROVED';

              return (
                <div
                  key={rec.id}
                  className={`group relative border p-3.5 transition-colors ${
                    isSelected
                      ? 'border-[#FF6B00] bg-[#FF6B00]/10'
                      : 'border-white/15 bg-[#0A0B0D] hover:border-[#FF6B00]/55'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectRecord(rec)}
                    className="w-full pr-7 text-left"
                  >
                    <div className="mb-1.5 flex items-center justify-between gap-2 text-xs font-bold tabular-nums">
                      <span
                        className={
                          isApproved ? 'text-[#00E5A0]' : 'text-[#FF1E2D]'
                        }
                      >
                        {isApproved ? '承認 APPROVED' : '否定 DENIED'} (
                        {rec.approveCount}-{rec.rejectCount})
                      </span>
                      <span className="font-normal text-[#EDE8DF]/45">
                        {new Date(rec.timestamp).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                    <p className="line-clamp-2 text-xs leading-relaxed text-[#EDE8DF]/85">
                      {rec.proposal}
                    </p>
                    <div className="mt-2 flex items-center gap-2 text-[11px] text-[#EDE8DF]/45">
                      <span>
                        {rec.votingMode === 'UNANIMOUS'
                          ? 'Unanimous 3/3'
                          : 'Majority 2/3'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {rec.deliberationMode === 'CROSS_EXAMINATION'
                          ? 'Cross-Exam'
                          : 'Direct Vote'}
                      </span>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => onDeleteRecord(rec.id)}
                    className="absolute right-2.5 top-2.5 inline-flex h-8 w-8 items-center justify-center text-[#EDE8DF]/40 transition-colors hover:text-[#FF1E2D]"
                    aria-label="Delete directive record"
                    title="Delete entry"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              );
            })
          )}
        </div>

        {records.length > 0 && (
          <div className="border-t border-[#FF6B00]/30 p-4">
            <button
              type="button"
              onClick={onClearAll}
              className="min-h-[40px] w-full border border-[#FF1E2D]/50 bg-[#FF1E2D]/10 px-4 py-2 text-xs font-semibold tracking-wider text-[#FF1E2D] transition-colors hover:bg-[#FF1E2D]/20"
            >
              Clear All History
            </button>
          </div>
        )}
      </aside>

      <div
        className="flex-1"
        onClick={onClose}
        aria-hidden="true"
      />
    </div>
  );
};
