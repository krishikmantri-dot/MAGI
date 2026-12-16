import React, { useState } from 'react';
import { RotateCcw, X } from 'lucide-react';
import {
  AI_PROVIDER_OPTIONS,
  ALL_NODE_IDS,
  DEFAULT_NODE_CONFIGS,
  PROVIDER_MODEL_OPTIONS,
} from '../constants/magiDefaults';
import { AiProvider, NodeConfig, NodeId } from '../types/magi';

interface SettingsDrawerProps {
  open: boolean;
  onClose: () => void;
  configs: Record<NodeId, NodeConfig>;
  onUpdateNodeConfig: (id: NodeId, patch: Partial<NodeConfig>) => void;
  onResetDefaults: () => void;
  providerAvailability: { gemini: boolean; openai: boolean } | null;
}

export const SettingsDrawer: React.FC<SettingsDrawerProps> = ({
  open,
  onClose,
  configs,
  onUpdateNodeConfig,
  onResetDefaults,
  providerAvailability,
}) => {
  const [customModelNodes, setCustomModelNodes] = useState<
    Record<NodeId, boolean>
  >({
    'MELCHIOR-1': false,
    'BALTHASAR-2': false,
    'CASPER-3': false,
  });

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/75 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Node Provider, Model, and Parameter Settings"
    >
      <div className="flex-1" onClick={onClose} aria-hidden="true" />

      <div className="flex h-full w-full max-w-2xl flex-col border-l border-[#FF6B00]/45 bg-[#07080A] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#FF6B00]/35 bg-[#0C0E11] px-5 py-4">
          <div>
            <div className="text-[11px] font-medium tracking-[0.14em] text-[#FF6B00]">
              NODE CALIBRATION
            </div>
            <h2 className="font-display text-sm font-bold tracking-[0.12em] text-[#EDE8DF]">
              Per-Core AI Provider, Model, Temperature &amp; Prompts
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
          <div className="space-y-2.5 border border-[#FF6B00]/30 bg-[#0C0E11] p-3.5 text-xs leading-relaxed text-[#EDE8DF]/75">
            <p>
              Assign each MAGI core independently to{' '}
              <strong className="text-[#EDE8DF]">Google Gemini</strong> or{' '}
              <strong className="text-[#EDE8DF]">OpenAI (ChatGPT)</strong>. API
              keys are stored securely on the server via environment variables /
              Secrets (<code className="text-[#EDE8DF]">GEMINI_API_KEY</code>{' '}
              and <code className="text-[#EDE8DF]">OPENAI_API_KEY</code>).
            </p>
            {providerAvailability && (
              <div className="flex flex-wrap items-center gap-4 border-t border-white/10 pt-2 text-[11px] font-semibold">
                <span
                  className={
                    providerAvailability.gemini
                      ? 'text-[#00E5A0]'
                      : 'text-[#FF1E2D]'
                  }
                >
                  GEMINI_API_KEY:{' '}
                  {providerAvailability.gemini ? 'Configured' : 'Not Configured'}
                </span>
                <span aria-hidden="true" className="text-[#EDE8DF]/30">
                  ·
                </span>
                <span
                  className={
                    providerAvailability.openai
                      ? 'text-[#00E5A0]'
                      : 'text-[#FF6B00]'
                  }
                >
                  OPENAI_API_KEY:{' '}
                  {providerAvailability.openai ? 'Configured' : 'Not Configured'}
                </span>
              </div>
            )}
          </div>

          {ALL_NODE_IDS.map((id) => {
            const cfg = configs[id];
            const provider = cfg.provider || 'gemini';
            const modelOptions = PROVIDER_MODEL_OPTIONS[provider];
            const isPreset = modelOptions.some((opt) => opt.value === cfg.model);
            const showCustom = customModelNodes[id] || !isPreset;
            const providerMeta = AI_PROVIDER_OPTIONS.find(
              (p) => p.value === provider
            )!;

            const handleProviderSelect = (nextProvider: AiProvider) => {
              const firstModel = PROVIDER_MODEL_OPTIONS[nextProvider][0].value;
              setCustomModelNodes((prev) => ({ ...prev, [id]: false }));
              onUpdateNodeConfig(id, {
                provider: nextProvider,
                model: firstModel,
              });
            };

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
                    onClick={() => {
                      setCustomModelNodes((prev) => ({ ...prev, [id]: false }));
                      onUpdateNodeConfig(id, {
                        provider: DEFAULT_NODE_CONFIGS[id].provider,
                        model: DEFAULT_NODE_CONFIGS[id].model,
                        temperature: DEFAULT_NODE_CONFIGS[id].temperature,
                        systemInstruction:
                          DEFAULT_NODE_CONFIGS[id].systemInstruction,
                      });
                    }}
                    className="min-h-[36px] px-2.5 text-xs font-semibold tracking-wider text-[#FF6B00]/85 transition-colors hover:text-[#FF6B00]"
                  >
                    Reset Node
                  </button>
                </div>

                {/* Per-Core API Provider Selector */}
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-[#EDE8DF]/80">
                      AI API Provider
                    </span>
                    <span className="text-[11px] text-[#EDE8DF]/50">
                      Server secret: <code>{providerMeta.secretName}</code>
                    </span>
                  </div>
                  <div
                    role="group"
                    aria-label={`${id} API provider`}
                    className="grid grid-cols-2 border border-[#FF6B00]/35 bg-[#050505]"
                  >
                    {AI_PROVIDER_OPTIONS.map((opt) => {
                      const active = provider === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => handleProviderSelect(opt.value)}
                          aria-pressed={active}
                          className={`min-h-[40px] px-2.5 py-2 font-display text-xs font-bold tracking-wider whitespace-nowrap transition-colors ${
                            active
                              ? 'bg-[#FF6B00] text-black'
                              : 'text-[#EDE8DF]/70 hover:bg-[#FF6B00]/12 hover:text-[#FF6B00]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {/* Model Selection */}
                  <div>
                    <label
                      htmlFor={`model-${id}`}
                      className="mb-1.5 block text-xs font-semibold text-[#EDE8DF]/75"
                    >
                      Model
                    </label>
                    <select
                      id={`model-${id}`}
                      value={showCustom ? '__custom__' : cfg.model}
                      onChange={(e) => {
                        if (e.target.value === '__custom__') {
                          setCustomModelNodes((prev) => ({
                            ...prev,
                            [id]: true,
                          }));
                        } else {
                          setCustomModelNodes((prev) => ({
                            ...prev,
                            [id]: false,
                          }));
                          onUpdateNodeConfig(id, { model: e.target.value });
                        }
                      }}
                      className="min-h-[40px] w-full border border-[#FF6B00]/35 bg-[#050505] px-3 py-2 text-xs text-[#EDE8DF] outline-none focus:border-[#FF6B00]"
                    >
                      {modelOptions.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                      <option value="__custom__">Custom Model ID...</option>
                    </select>

                    {showCustom && (
                      <input
                        type="text"
                        value={cfg.model}
                        onChange={(e) =>
                          onUpdateNodeConfig(id, { model: e.target.value })
                        }
                        placeholder="Enter exact model ID..."
                        className="mt-2 min-h-[38px] w-full border border-[#FF6B00]/35 bg-[#050505] px-3 py-1.5 text-xs text-[#EDE8DF] outline-none focus:border-[#FF6B00]"
                      />
                    )}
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
            onClick={() => {
              setCustomModelNodes({
                'MELCHIOR-1': false,
                'BALTHASAR-2': false,
                'CASPER-3': false,
              });
              onResetDefaults();
            }}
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
