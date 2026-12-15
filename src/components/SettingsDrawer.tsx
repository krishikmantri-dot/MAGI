import React from 'react';
import { RotateCcw, X } from 'lucide-react';
import {
  ALL_NODE_IDS,
  DEFAULT_NODE_CONFIGS,
  GEMINI_MODEL_OPTIONS,
} from '../constants/magiDefaults';
import { NodeConfig, NodeId } from '../types/magi';

interface SettingsDrawerProps {
  open: boolean;
  onClose: () => void;
  configs: Record<NodeId, NodeConfig>;
  onUpdateNodeConfig: (id: NodeId, patch: Partial<NodeConfig>) => void;
  onResetDefaults: () => void;
}

export const SettingsDrawer: React.FC<SettingsDrawerProps> = ({
  open,
  onClose,
  configs,
  onUpdateNodeConfig,
  onResetDefaults,
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/75 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Node Model and Parameter Settings"
    >
      <div className="flex-1" onClick={onClose} aria-hidden="true" />

      <div className="flex h-full w-full max-w-2xl flex-col border-l border-[#FF6B00]/45 bg-[#07080A] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#FF6B00]/35 bg-[#0C0E11] px-5 py-4">
          <div>
            <div className="text-[11px] font-medium tracking-[0.14em] text-[#FF6B00]">
              系統設定 · NODE CALIBRATION
            </div>
            <h2 className="font-display text-sm font-bold tracking-[0.12em] text-[#EDE8DF]">
              Per-Node Models, Temperature &amp; System Prompts
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-10 w-10 items-center justify-center border border-[#FF6B00]/45 text-[#FF6B00] transition-colors hover:bg-[#FF6B00]/15"
            aria-label="Close settings"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          <p className="text-xs leading-relaxed text-[#EDE8DF]/65">
            Assign distinct Gemini models, tune each core&apos;s variance
            temperature, or customize the cognitive instructions for MELCHIOR-1,
            BALTHASAR-2, and CASPER-3. All requests execute in parallel via the
            configured server-side Gemini API.
          </p>

          {ALL_NODE_IDS.map((id) => {
            const cfg = configs[id];
            const isPreset = GEMINI_MODEL_OPTIONS.some(
              (opt) => opt.value === cfg.model
            );

            return (
              <section
                key={id}
                className="space-y-4 border border-[#FF6B00]/30 bg-[#0A0B0D] p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2.5">
                  <div>
                    <div className="text-[11px] font-medium tracking-[0.12em] text-[#FF6B00]">
                      {cfg.jpLabel}
                    </div>
                    <h3 className="font-display text-base font-bold tracking-[0.1em] text-[#EDE8DF]">
                      {id} — {cfg.archetype}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateNodeConfig(id, {
                        model: DEFAULT_NODE_CONFIGS[id].model,
                        temperature: DEFAULT_NODE_CONFIGS[id].temperature,
                        systemInstruction:
                          DEFAULT_NODE_CONFIGS[id].systemInstruction,
                      })
                    }
                    className="min-h-[36px] px-2.5 text-xs font-semibold tracking-wider text-[#FF6B00]/85 transition-colors hover:text-[#FF6B00]"
                  >
                    Reset Node
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {/* Model Selection */}
                  <div>
                    <label
                      htmlFor={`model-${id}`}
                      className="mb-1.5 block text-xs font-semibold text-[#EDE8DF]/75"
                    >
                      Gemini Model
                    </label>
                    <select
                      id={`model-${id}`}
                      value={isPreset ? cfg.model : GEMINI_MODEL_OPTIONS[0].value}
                      onChange={(e) =>
                        onUpdateNodeConfig(id, { model: e.target.value })
                      }
                      className="min-h-[40px] w-full border border-[#FF6B00]/35 bg-[#050505] px-3 py-2 text-xs text-[#EDE8DF] outline-none focus:border-[#FF6B00]"
                    >
                      {GEMINI_MODEL_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Temperature Slider */}
                  <div>
                    <div className="mb-1.5 flex items-center justify-between text-xs tabular-nums">
                      <label
                        htmlFor={`temp-${id}`}
                        className="font-semibold text-[#EDE8DF]/75"
                      >
                        Temperature
                      </label>
                      <span className="font-bold text-[#FF6B00]">
                        {cfg.temperature.toFixed(2)}
                      </span>
                    </div>
                    <input
                      id={`temp-${id}`}
                      type="range"
                      min={0}
                      max={1.5}
                      step={0.05}
                      value={cfg.temperature}
                      onChange={(e) =>
                        onUpdateNodeConfig(id, {
                          temperature: parseFloat(e.target.value),
                        })
                      }
                      className="mt-2 w-full accent-[#FF6B00]"
                    />
                    <div className="mt-1 flex justify-between text-[11px] text-[#EDE8DF]/45">
                      <span>0.00 Deterministic</span>
                      <span>1.50 Lateral</span>
                    </div>
                  </div>
                </div>

                {/* System Instruction */}
                <div>
                  <label
                    htmlFor={`prompt-${id}`}
                    className="mb-1.5 block text-xs font-semibold text-[#EDE8DF]/75"
                  >
                    System Instructions
                  </label>
                  <textarea
                    id={`prompt-${id}`}
                    rows={5}
                    value={cfg.systemInstruction}
                    onChange={(e) =>
                      onUpdateNodeConfig(id, {
                        systemInstruction: e.target.value,
                      })
                    }
                    className="w-full resize-y border border-[#FF6B00]/30 bg-[#050505] p-3 text-xs leading-relaxed text-[#EDE8DF]/90 outline-none focus:border-[#FF6B00]"
                  />
                </div>
              </section>
            );
          })}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#FF6B00]/35 bg-[#0C0E11] px-5 py-3.5">
          <button
            type="button"
            onClick={onResetDefaults}
            className="inline-flex min-h-[40px] items-center gap-2 border border-[#FF6B00]/45 px-4 py-2 text-xs font-semibold tracking-wider text-[#FF6B00] transition-colors hover:bg-[#FF6B00]/15"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Reset All Defaults</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] bg-[#FF6B00] px-5 py-2 text-xs font-bold tracking-wider text-black transition-colors hover:bg-[#ff852e]"
          >
            Save &amp; Close
          </button>
        </div>
      </div>
    </div>
  );
};
