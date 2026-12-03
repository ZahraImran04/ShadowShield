import { useState } from 'react';
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Info,
  RotateCcw,
  ShieldAlert,
} from 'lucide-react';
import { PATTERN_BY_ID } from '../patterns';
import type { Case, UrgencyLevel } from '../types/case';
import { FooterDisclaimer, InfoTooltipButton } from './DesignPrimitives';

interface CaseOverviewScreenProps {
  activeCase: Case;
  onStartInvestigation: () => void;
  onStartOver: () => void;
}

function getUrgencyPresentation(level: UrgencyLevel) {
  if (level === 'high') {
    return {
      label: 'High urgency',
      badgeClass: 'border-[var(--veryhigh)] bg-[#FCE8E8] text-[#9B1C1C]',
      Icon: ShieldAlert,
    };
  }
  if (level === 'medium') {
    return {
      label: 'Moderate caution',
      badgeClass: 'border-[var(--moderate)] bg-[#FFF7DB] text-[#7A5200]',
      Icon: AlertTriangle,
    };
  }
  return {
    label: 'Lower urgency',
    badgeClass: 'border-[var(--low)] bg-[#E6F5EE] text-[#1D6B4A]',
    Icon: Info,
  };
}

export function CaseOverviewScreen({
  activeCase,
  onStartInvestigation,
  onStartOver,
}: CaseOverviewScreenProps) {
  const [openPatternId, setOpenPatternId] = useState<string | null>(null);
  const triage = activeCase.triage;
  if (!triage) {
    return null;
  }

  const urgency = getUrgencyPresentation(triage.urgencyLevel);
  const UrgencyIcon = urgency.Icon;

  const matchedPatterns = triage.patternIds
    .map((id) => PATTERN_BY_ID[id])
    .filter((pattern): pattern is NonNullable<typeof pattern> => Boolean(pattern));

  return (
    <div className="mx-auto max-w-[1040px] space-y-6 ss-fade-up">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-[14px] text-[var(--muted)]">
            <span>{triage.caseType}</span>
            <span aria-hidden="true">·</span>
            <span>{triage.language}</span>
          </div>
          <h1 className="text-[28px] sm:text-[36px] font-extrabold leading-tight text-[var(--ink)]">
            Initial signal review
          </h1>
        </div>

        <button
          type="button"
          onClick={onStartOver}
          className="ss-btn-secondary inline-flex items-center gap-2 px-5 text-[15px]"
        >
          <RotateCcw className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
          <span>Start over</span>
        </button>
      </div>

      {/* Summary Card */}
      <section aria-labelledby="triage-summary-heading" className="ss-card p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1">
            <h2 id="triage-summary-heading" className="text-[20px] font-bold text-[var(--ink)]">
              What we noticed
            </h2>
            <InfoTooltipButton label="Full summary" content={triage.summary} />
          </div>

          <span
            className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-[14px] font-bold ${urgency.badgeClass}`}
          >
            <UrgencyIcon className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span>{urgency.label}</span>
          </span>
        </div>

        <p className="text-[17px] leading-normal text-[var(--ink)] line-clamp-2">
          {triage.summary}
        </p>
      </section>

      {/* Matched Patterns */}
      {matchedPatterns.length > 0 && (
        <section aria-labelledby="matched-patterns-heading" className="space-y-3">
          <div className="flex items-center gap-1">
            <h2
              id="matched-patterns-heading"
              className="text-[20px] font-bold text-[var(--ink)]"
            >
              Matching patterns
            </h2>
            <InfoTooltipButton
              label="About patterns"
              content="Illustrative reference patterns, not an official verdict."
            />
          </div>

          <div className="ss-card divide-y divide-[var(--line)]">
            {matchedPatterns.map((pattern) => {
              const isOpen = openPatternId === pattern.id;
              return (
                <div key={pattern.id} className="p-5">
                  <button
                    type="button"
                    onClick={() => setOpenPatternId(isOpen ? null : pattern.id)}
                    aria-expanded={isOpen}
                    className="flex min-h-[48px] w-full items-center justify-between gap-4 text-start"
                  >
                    <div className="space-y-1">
                      <h3 className="text-[17px] font-bold text-[var(--ink)]">
                        {pattern.name}
                      </h3>
                      <p className="text-[14px] text-[var(--muted)] line-clamp-2">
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
                    <div className="mt-4 grid gap-4 border-t border-[var(--line)] pt-4 md:grid-cols-2">
                      <div>
                        <h4 className="text-[14px] font-bold text-[var(--ink)]">
                          Common signals
                        </h4>
                        <ul className="mt-2 space-y-1.5 text-[14px] text-[var(--muted)]">
                          {pattern.commonSignals.slice(0, 3).map((signal) => (
                            <li key={signal} className="line-clamp-2">
                              · {signal}
                            </li>
                          ))}
                        </ul>
                      </div>
                      <div>
                        <h4 className="text-[14px] font-bold text-[var(--ink)]">
                          Calm next steps
                        </h4>
                        <ul className="mt-2 space-y-1.5 text-[14px] text-[var(--muted)]">
                          {pattern.whatToDo.slice(0, 3).map((step) => (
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
        </section>
      )}

      {/* Follow-up Questions */}
      {triage.missingInfoQuestions.length > 0 && (
        <section className="ss-card p-6 space-y-3">
          <h2 className="text-[20px] font-bold text-[var(--ink)]">
            Details to check next
          </h2>
          <ol className="divide-y divide-[var(--line)]">
            {triage.missingInfoQuestions.slice(0, 3).map((question, index) => (
              <li key={question} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
                <span className="font-mono text-[14px] font-bold tabular-nums text-[var(--muted)]">
                  0{index + 1}
                </span>
                <span className="text-[15px] text-[var(--ink)] line-clamp-2">
                  {question}
                </span>
              </li>
            ))}
          </ol>
        </section>
      )}

      {/* Next Stage Bar */}
      <section className="ss-card flex flex-wrap items-center justify-between gap-4 p-6">
        <div>
          <h2 className="text-[20px] font-bold text-[var(--ink)]">
            Ready for deep checks?
          </h2>
          <p className="text-[15px] text-[var(--muted)]">
            Four agents verify quotes in parallel.
          </p>
        </div>

        <button
          type="button"
          onClick={onStartInvestigation}
          className="ss-btn-primary w-full sm:w-auto px-7 text-[17px]"
        >
          Start investigation
        </button>
      </section>

      <FooterDisclaimer />
    </div>
  );
}
