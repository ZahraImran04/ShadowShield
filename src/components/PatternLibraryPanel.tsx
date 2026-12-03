import { useState } from 'react';
import { ArrowLeft, ChevronDown, ChevronUp } from 'lucide-react';
import { SCAM_PATTERNS } from '../patterns';
import { FooterDisclaimer, InfoTooltipButton } from './DesignPrimitives';

interface PatternLibraryPanelProps {
  onBack: () => void;
}

export function PatternLibraryPanel({ onBack }: PatternLibraryPanelProps) {
  const [openId, setOpenId] = useState<string | null>(null);

  return (
    <div className="mx-auto max-w-[1040px] space-y-6 ss-fade-up">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-1">
            <h1 className="text-[28px] sm:text-[36px] font-extrabold text-[var(--ink)]">
              Pattern library
            </h1>
            <InfoTooltipButton
              label="About pattern library"
              content="Illustrative patterns used to recognize risk signals, not an official database."
            />
          </div>
          <p className="text-[17px] text-[var(--muted)]">
            Eight common signal patterns to check.
          </p>
        </div>

        <button
          type="button"
          onClick={onBack}
          className="ss-btn-secondary inline-flex items-center gap-2 px-5 text-[15px]"
        >
          <ArrowLeft className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
          <span>Back</span>
        </button>
      </div>

      <div className="ss-card divide-y divide-[var(--line)]">
        {SCAM_PATTERNS.map((pattern, index) => {
          const isOpen = openId === pattern.id;
          return (
            <div key={pattern.id} className="p-5 sm:p-6">
              <button
                type="button"
                onClick={() => setOpenId(isOpen ? null : pattern.id)}
                aria-expanded={isOpen}
                className="flex min-h-[48px] w-full items-center justify-between gap-4 text-start"
              >
                <div className="space-y-1">
                  <div className="flex items-baseline gap-2.5">
                    <span className="font-mono text-[14px] font-bold tabular-nums text-[var(--muted)]">
                      0{index + 1}
                    </span>
                    <h2 className="text-[20px] font-bold text-[var(--ink)]">
                      {pattern.name}
                    </h2>
                  </div>
                  <p className="text-[15px] text-[var(--muted)] line-clamp-2">
                    {pattern.description}
                  </p>
                </div>

                {isOpen ? (
                  <ChevronUp className="h-6 w-6 shrink-0 text-[var(--ink)]" strokeWidth={1.75} aria-hidden="true" />
                ) : (
                  <ChevronDown className="h-6 w-6 shrink-0 text-[var(--ink)]" strokeWidth={1.75} aria-hidden="true" />
                )}
              </button>

              {isOpen && (
                <div className="mt-4 grid gap-5 border-t border-[var(--line)] pt-4 md:grid-cols-2">
                  <div>
                    <h3 className="text-[14px] font-bold text-[var(--ink)]">
                      Common signals
                    </h3>
                    <ul className="mt-2 space-y-2 text-[14px] text-[var(--muted)]">
                      {pattern.commonSignals.map((signal) => (
                        <li key={signal} className="line-clamp-2">
                          · {signal}
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div>
                    <h3 className="text-[14px] font-bold text-[var(--ink)]">
                      What to do
                    </h3>
                    <ul className="mt-2 space-y-2 text-[14px] text-[var(--muted)]">
                      {pattern.whatToDo.map((step) => (
                        <li key={step} className="line-clamp-2">
                          · {step}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      <FooterDisclaimer />
    </div>
  );
}
