import { useState } from 'react';
import {
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  Clock,
  CreditCard,
  FileText,
  Layers,
  RotateCcw,
} from 'lucide-react';
import { AGENT_NAME_BY_ID, INVESTIGATOR_AGENTS } from '../services/investigators';
import type {
  AgentStatus,
  Case,
  FindingSeverity,
  InvestigatorAgentId,
} from '../types/case';
import {
  FooterDisclaimer,
  InfoTooltipButton,
  SkeletonCard,
} from './DesignPrimitives';

interface InvestigationScreenProps {
  activeCase: Case;
  onBack: () => void;
  onSeeRiskReport: () => void;
  onStartOver: () => void;
}

const AGENT_ICON: Record<InvestigatorAgentId, typeof FileText> = {
  document_analyst: FileText,
  pressure_analyst: Clock,
  payment_analyst: CreditCard,
  pattern_matcher: Layers,
};

const SEVERITY_DOT_COLOR: Record<FindingSeverity, string> = {
  low: 'bg-[var(--low)]',
  medium: 'bg-[var(--moderate)]',
  high: 'bg-[var(--high)]',
};

function AgentProgressRing({ status }: { status: AgentStatus }) {
  const r = 13;
  const c = 2 * Math.PI * r;
  const stroke =
    status === 'done'
      ? '#2F9E6E'
      : status === 'working'
        ? '#FFD84D'
        : status === 'failed'
          ? '#E8590C'
          : '#E8E1D6';
  const ratio =
    status === 'done' ? 1 : status === 'working' ? 0.62 : status === 'failed' ? 1 : 0.15;
  const offset = c * (1 - ratio);

  return (
    <svg viewBox="0 0 34 34" className="h-8 w-8 shrink-0" aria-hidden="true">
      <circle cx="17" cy="17" r={r} fill="none" stroke="#E8E1D6" strokeWidth="3" />
      <circle
        cx="17"
        cy="17"
        r={r}
        fill="none"
        stroke={stroke}
        strokeWidth="3"
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={offset}
        transform="rotate(-90 17 17)"
        style={{ transition: 'stroke-dashoffset 200ms ease' }}
      />
    </svg>
  );
}

export function InvestigationScreen({
  activeCase,
  onBack,
  onSeeRiskReport,
  onStartOver,
}: InvestigationScreenProps) {
  const [expandedFindingIds, setExpandedFindingIds] = useState<Record<string, boolean>>({});

  const agentList = INVESTIGATOR_AGENTS.map((meta) => activeCase.agentStates[meta.agentId]);
  const isAnyWorking =
    activeCase.isExtractingText ||
    agentList.some((agent) => agent.status === 'working');
  const allFinished =
    !activeCase.isExtractingText &&
    agentList.every((agent) => agent.status === 'done' || agent.status === 'failed');

  const toggleFinding = (id: string) => {
    setExpandedFindingIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="mx-auto max-w-[1040px] space-y-6 ss-fade-up">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-1">
            <h1 className="text-[28px] sm:text-[36px] font-extrabold leading-tight text-[var(--ink)]">
              Checking your message
            </h1>
            <InfoTooltipButton
              label="About checks"
              content="Four checks examine text, pressure, payments, and patterns in parallel."
            />
          </div>
          <p className="text-[17px] text-[var(--muted)]">
            Four checks run in parallel.
          </p>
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

      {/* Screenshot Extraction Skeleton or Compact Preview */}
      {activeCase.image && (
        activeCase.isExtractingText ? (
          <SkeletonCard rows={2} />
        ) : (
          <section className="ss-card p-5 space-y-2">
            <div className="flex items-center justify-between gap-3">
              <span className="text-[14px] font-bold text-[var(--ink)]">
                Screenshot text ({activeCase.image.name})
              </span>
              <span className="font-mono text-[14px] tabular-nums text-[var(--muted)]">
                {(activeCase.extractedText ?? '').length} chars
              </span>
            </div>
            <p dir="auto" className="text-[15px] text-[var(--muted)] line-clamp-2">
              {activeCase.extractedText || 'No readable text found in screenshot.'}
            </p>
          </section>
        )
      )}

      {activeCase.errorMessage && (
        <div
          role="alert"
          className="rounded-[16px] border border-[var(--high)] bg-[#FFF1E6] px-4 py-3 text-[15px] font-medium text-[var(--ink)]"
        >
          {activeCase.errorMessage}
        </div>
      )}

      {/* 4 Small Rounded Agent Tiles (icon, name, thin progress ring) */}
      <section
        aria-label="Checking agents"
        className="grid grid-cols-2 gap-4 lg:grid-cols-4"
      >
        {agentList.map((agent) => {
          const AgentIcon = AGENT_ICON[agent.agentId];
          return (
            <div
              key={agent.agentId}
              className="ss-card flex items-center justify-between gap-3 p-4"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[var(--paper)] border border-[var(--line)]">
                  <AgentIcon className="h-6 w-6 text-[var(--ink)]" strokeWidth={1.75} aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <h2 className="truncate text-[15px] font-bold text-[var(--ink)]">
                    {agent.name}
                  </h2>
                  <span className="font-mono text-[14px] tabular-nums text-[var(--muted)]">
                    {agent.findingCount} {agent.findingCount === 1 ? 'signal' : 'signals'}
                  </span>
                </div>
              </div>
              <AgentProgressRing status={agent.status} />
            </div>
          );
        })}
      </section>

      {/* Findings as Compact Rows (severity dot, 6-word signal, chevron to expand) */}
      <section aria-labelledby="findings-heading" className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h2 id="findings-heading" className="text-[20px] font-bold text-[var(--ink)]">
            Observed signals
          </h2>
          <span className="font-mono text-[14px] tabular-nums text-[var(--muted)]">
            {activeCase.findings.length}
          </span>
        </div>

        {activeCase.findings.length === 0 ? (
          isAnyWorking ? (
            <SkeletonCard rows={3} />
          ) : (
            <div className="ss-card p-6 text-[16px] text-[var(--muted)]">
              No specific signals matched.
            </div>
          )
        ) : (
          <div className="ss-card divide-y divide-[var(--line)]">
            {activeCase.findings.map((finding) => {
              const isOpen = Boolean(expandedFindingIds[finding.id]);
              return (
                <div
                  key={finding.id}
                  className={finding.verified ? 'opacity-100' : 'opacity-55'}
                >
                  <button
                    type="button"
                    onClick={() => toggleFinding(finding.id)}
                    aria-expanded={isOpen}
                    className="flex min-h-[56px] w-full items-center justify-between gap-3 px-5 py-3 text-start transition-colors hover:bg-[var(--paper)]"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`h-3 w-3 shrink-0 rounded-full ${SEVERITY_DOT_COLOR[finding.severity]}`}
                        aria-hidden="true"
                      />
                      <span className="truncate text-[16px] font-bold text-[var(--ink)]">
                        {finding.signal}
                      </span>
                    </div>

                    {isOpen ? (
                      <ChevronUp className="h-5 w-5 shrink-0 text-[var(--ink)]" strokeWidth={1.75} aria-hidden="true" />
                    ) : (
                      <ChevronDown className="h-5 w-5 shrink-0 text-[var(--ink)]" strokeWidth={1.75} aria-hidden="true" />
                    )}
                  </button>

                  {isOpen && (
                    <div className="border-t border-[var(--line)] bg-[var(--paper)] px-5 py-4 space-y-2.5">
                      <blockquote
                        dir="auto"
                        className="inline-block rounded-lg bg-[var(--highlight)]/45 px-2.5 py-1 text-[15px] font-medium text-[var(--ink)]"
                      >
                        &ldquo;{finding.evidenceQuote}&rdquo;
                      </blockquote>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[14px] text-[var(--muted)]">
                        <span>{finding.explanation}</span>
                        <span className="font-mono tabular-nums">
                          {finding.agentIds.map((id) => AGENT_NAME_BY_ID[id]).join(' · ')} ·{' '}
                          {Math.round(finding.confidence * 100)}%
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {activeCase.isGeneratingReport ? (
        <SkeletonCard rows={2} />
      ) : (
        <section className="ss-card flex flex-wrap items-center justify-between gap-4 p-5">
          <button
            type="button"
            onClick={onBack}
            className="ss-btn-secondary inline-flex items-center gap-2 px-5 text-[15px]"
          >
            <ArrowLeft className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
            <span>Back</span>
          </button>

          <button
            type="button"
            disabled={!allFinished || activeCase.isGeneratingReport}
            onClick={onSeeRiskReport}
            className="ss-btn-primary w-full sm:w-auto px-7 text-[17px] disabled:cursor-not-allowed disabled:opacity-45"
          >
            See risk report
          </button>
        </section>
      )}

      <FooterDisclaimer />
    </div>
  );
}
