import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Building2,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  CreditCard,
  ExternalLink,
  FastForward,
  FileText,
  Flag,
  GraduationCap,
  Info,
  Landmark,
  Layers,
  Network,
  PauseCircle,
  Phone,
  RotateCcw,
  ShieldAlert,
  Users,
  X,
} from 'lucide-react';
import { RISK_LEVEL_LABELS } from '../scoring';
import { AGENT_NAME_BY_ID } from '../services/investigators';
import { useCaseStore } from '../store/caseStore';
import { VERIFY_SOURCES } from '../verifySources';
import type { VerifyIconKey } from '../verifySources';
import type {
  Case,
  FindingSeverity,
  InvestigatorAgentId,
  RiskLevel,
  SkepticChallenge,
  SkepticVerdict,
  VerifiedFinding,
} from '../types/case';
import {
  FooterDisclaimer,
  InfoTooltipButton,
  containsUrduScript,
} from './DesignPrimitives';
import { SaveHistoryToggle } from './SaveHistoryToggle';

interface RiskReportScreenProps {
  activeCase: Case;
  onBackToInvestigation: () => void;
  onStartOver: () => void;
}

const RISK_LEVEL_THEME: Record<
  RiskLevel,
  {
    label: string;
    hex: string;
    badgeClass: string;
    targetRatio: number;
  }
> = {
  low: {
    label: RISK_LEVEL_LABELS.low,
    hex: '#2F9E6E',
    badgeClass: 'border-[#2F9E6E] bg-[#E6F5EE] text-[#145338]',
    targetRatio: 0.24,
  },
  moderate: {
    label: RISK_LEVEL_LABELS.moderate,
    hex: '#E5A000',
    badgeClass: 'border-[#E5A000] bg-[#FFF7DB] text-[#664400]',
    targetRatio: 0.5,
  },
  high: {
    label: RISK_LEVEL_LABELS.high,
    hex: '#E8590C',
    badgeClass: 'border-[#E8590C] bg-[#FFF1E6] text-[#8A3006]',
    targetRatio: 0.75,
  },
  very_high: {
    label: RISK_LEVEL_LABELS.very_high,
    hex: '#C92A2A',
    badgeClass: 'border-[#C92A2A] bg-[#FCE8E8] text-[#8C1616]',
    targetRatio: 0.96,
  },
};

const SEVERITY_COLORS: Record<
  FindingSeverity,
  {
    hex: string;
    rgbaHighlight: string;
    dotClass: string;
    label: string;
    Icon: typeof Info;
  }
> = {
  low: {
    hex: '#2F9E6E',
    rgbaHighlight: 'rgba(47, 158, 110, 0.35)',
    dotClass: 'bg-[var(--low)]',
    label: 'Low',
    Icon: Info,
  },
  medium: {
    hex: '#E5A000',
    rgbaHighlight: 'rgba(229, 160, 0, 0.35)',
    dotClass: 'bg-[var(--moderate)]',
    label: 'Medium',
    Icon: AlertTriangle,
  },
  high: {
    hex: '#E8590C',
    rgbaHighlight: 'rgba(232, 89, 12, 0.35)',
    dotClass: 'bg-[var(--high)]',
    label: 'High',
    Icon: ShieldAlert,
  },
};

const VERDICT_STYLES: Record<
  SkepticVerdict,
  { label: string; className: string; hex: string }
> = {
  stands: {
    label: 'Stands',
    className: 'border-[#2F9E6E] bg-[#E6F5EE] text-[#145338]',
    hex: '#2F9E6E',
  },
  weakened: {
    label: 'Weakened',
    className: 'border-[#E5A000] bg-[#FFF7DB] text-[#664400]',
    hex: '#E5A000',
  },
  dismissed: {
    label: 'Dismissed',
    className: 'border-[var(--line)] bg-[var(--paper)] text-[var(--muted)]',
    hex: '#B8B0A6',
  },
};

const ACTION_ICONS = [PauseCircle, ExternalLink, Camera, Users];

function renderAgentNodeIcon(agentId: InvestigatorAgentId | undefined, x: number, y: number) {
  const props = {
    x: x - 9,
    y: y - 9,
    width: 18,
    height: 18,
    stroke: '#1C1917',
    strokeWidth: 1.75,
  };
  switch (agentId) {
    case 'pressure_analyst':
      return <Clock {...props} />;
    case 'payment_analyst':
      return <CreditCard {...props} />;
    case 'pattern_matcher':
      return <Layers {...props} />;
    case 'document_analyst':
    default:
      return <FileText {...props} />;
  }
}

function renderVerifyIcon(icon: VerifyIconKey) {
  const cls = 'h-6 w-6 text-[var(--ink)] shrink-0';
  switch (icon) {
    case 'building':
      return <Building2 className={cls} strokeWidth={1.75} aria-hidden="true" />;
    case 'graduation-cap':
      return <GraduationCap className={cls} strokeWidth={1.75} aria-hidden="true" />;
    case 'phone':
      return <Phone className={cls} strokeWidth={1.75} aria-hidden="true" />;
    case 'landmark':
      return <Landmark className={cls} strokeWidth={1.75} aria-hidden="true" />;
    case 'id-card':
      return <CreditCard className={cls} strokeWidth={1.75} aria-hidden="true" />;
    case 'shield-alert':
      return <ShieldAlert className={cls} strokeWidth={1.75} aria-hidden="true" />;
  }
}

interface TextSegment {
  text: string;
  finding?: VerifiedFinding;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function findQuoteRange(
  caseText: string,
  quote: string
): { start: number; end: number } | null {
  const trimmed = quote.trim();
  if (!trimmed) return null;

  const exactIdx = caseText.indexOf(trimmed);
  if (exactIdx !== -1) {
    return { start: exactIdx, end: exactIdx + trimmed.length };
  }

  const lowerIdx = caseText.toLowerCase().indexOf(trimmed.toLowerCase());
  if (lowerIdx !== -1) {
    return { start: lowerIdx, end: lowerIdx + trimmed.length };
  }

  const tokens = trimmed.split(/\s+/).filter(Boolean).map(escapeRegExp);
  if (tokens.length === 0) return null;
  const pattern = new RegExp(tokens.join('\\s+'), 'i');
  const match = pattern.exec(caseText);
  if (match && match.index !== undefined) {
    return { start: match.index, end: match.index + match[0].length };
  }
  return null;
}

function buildAnnotatedSegments(
  caseText: string,
  survivingFindings: VerifiedFinding[]
): TextSegment[] {
  if (!caseText) return [];

  const severityPriority: Record<FindingSeverity, number> = {
    high: 3,
    medium: 2,
    low: 1,
  };

  const candidates = [...survivingFindings]
    .sort((a, b) => severityPriority[b.severity] - severityPriority[a.severity])
    .map((finding) => {
      const range = findQuoteRange(caseText, finding.evidenceQuote);
      return range ? { ...range, finding } : null;
    })
    .filter((item): item is { start: number; end: number; finding: VerifiedFinding } =>
      Boolean(item)
    )
    .sort((a, b) => a.start - b.start);

  const nonOverlapping: Array<{ start: number; end: number; finding: VerifiedFinding }> =
    [];
  for (const cand of candidates) {
    const overlaps = nonOverlapping.some(
      (kept) => cand.start < kept.end && cand.end > kept.start
    );
    if (!overlaps) {
      nonOverlapping.push(cand);
    }
  }

  const segments: TextSegment[] = [];
  let cursor = 0;

  for (const item of nonOverlapping) {
    if (item.start > cursor) {
      segments.push({ text: caseText.slice(cursor, item.start) });
    }
    segments.push({
      text: caseText.slice(item.start, item.end),
      finding: item.finding,
    });
    cursor = item.end;
  }

  if (cursor < caseText.length) {
    segments.push({ text: caseText.slice(cursor) });
  }

  return segments;
}

function RiskGauge({
  level,
  animated,
}: {
  level: RiskLevel;
  animated: boolean;
}) {
  const theme = RISK_LEVEL_THEME[level];
  const radius = 104;
  const cx = 136;
  const cy = 128;
  const circumference = Math.PI * radius;
  const ratio = animated ? theme.targetRatio : 0.05;
  const dashOffset = circumference * (1 - ratio);
  const angleDeg = -180 + ratio * 180;
  const angleRad = (angleDeg * Math.PI) / 180;
  const needleX = cx + (radius - 16) * Math.cos(angleRad);
  const needleY = cy + (radius - 16) * Math.sin(angleRad);

  return (
    <svg
      viewBox="0 0 272 152"
      className="mx-auto h-36 w-64 overflow-visible sm:h-40 sm:w-72"
      role="img"
      aria-label={`Risk meter showing ${theme.label} risk level`}
    >
      <path
        d={`M ${cx - radius} ${cy} A ${radius} ${radius} 0 0 1 ${cx + radius} ${cy}`}
        fill="none"
        stroke="#EFE8DC"
        strokeWidth="16"
        strokeLinecap="round"
      />
      <path
        d={`M ${cx - radius} ${cy} A ${radius} ${radius} 0 0 1 ${cx + radius} ${cy}`}
        fill="none"
        stroke={theme.hex}
        strokeWidth="16"
        strokeLinecap="round"
        strokeDasharray={circumference}
        strokeDashoffset={dashOffset}
        style={{
          transition: 'stroke-dashoffset 650ms cubic-bezier(0.16, 1, 0.3, 1)',
        }}
      />
      <line
        x1={cx}
        y1={cy}
        x2={needleX}
        y2={needleY}
        stroke="#1C1917"
        strokeWidth="3"
        strokeLinecap="round"
        style={{
          transition: 'all 650ms cubic-bezier(0.16, 1, 0.3, 1)',
        }}
      />
      <circle cx={cx} cy={cy} r="6" fill="#1C1917" />
      <text
        x={cx}
        y={cy - 26}
        textAnchor="middle"
        fill="#1C1917"
        className="text-[28px] font-extrabold"
        style={{ fontFamily: 'var(--font-display)' }}
      >
        {animated ? theme.label : 'Checking...'}
      </text>
    </svg>
  );
}

function CrossCheckDonut({
  stands,
  weakened,
  dismissed,
}: {
  stands: number;
  weakened: number;
  dismissed: number;
}) {
  const total = Math.max(1, stands + weakened + dismissed);
  const r = 24;
  const c = 2 * Math.PI * r;

  const standsLen = (stands / total) * c;
  const weakenedLen = (weakened / total) * c;
  const dismissedLen = (dismissed / total) * c;

  return (
    <div className="flex items-center gap-4">
      <svg viewBox="0 0 64 64" className="h-16 w-16 shrink-0 -rotate-90" aria-hidden="true">
        <circle cx="32" cy="32" r={r} fill="none" stroke="#EFE8DC" strokeWidth="9" />
        {stands > 0 && (
          <circle
            cx="32"
            cy="32"
            r={r}
            fill="none"
            stroke="#2F9E6E"
            strokeWidth="9"
            strokeDasharray={`${standsLen} ${c - standsLen}`}
            strokeDashoffset={0}
          />
        )}
        {weakened > 0 && (
          <circle
            cx="32"
            cy="32"
            r={r}
            fill="none"
            stroke="#E5A000"
            strokeWidth="9"
            strokeDasharray={`${weakenedLen} ${c - weakenedLen}`}
            strokeDashoffset={-standsLen}
          />
        )}
        {dismissed > 0 && (
          <circle
            cx="32"
            cy="32"
            r={r}
            fill="none"
            stroke="#B8B0A6"
            strokeWidth="9"
            strokeDasharray={`${dismissedLen} ${c - dismissedLen}`}
            strokeDashoffset={-(standsLen + weakenedLen)}
          />
        )}
      </svg>

      <dl className="flex-1 space-y-1.5 text-[14px]">
        <div className="flex items-center justify-between gap-4">
          <dt className="flex items-center gap-2 text-[var(--ink)]">
            <span className="h-2.5 w-2.5 rounded-full bg-[var(--low)]" />
            <span>Stands</span>
          </dt>
          <dd className="font-mono font-bold tabular-nums text-[var(--ink)]">{stands}</dd>
        </div>
        <div className="flex items-center justify-between gap-4">
          <dt className="flex items-center gap-2 text-[var(--ink)]">
            <span className="h-2.5 w-2.5 rounded-full bg-[var(--moderate)]" />
            <span>Weakened</span>
          </dt>
          <dd className="font-mono font-bold tabular-nums text-[var(--ink)]">{weakened}</dd>
        </div>
        <div className="flex items-center justify-between gap-4">
          <dt className="flex items-center gap-2 text-[var(--muted)]">
            <span className="h-2.5 w-2.5 rounded-full bg-[#B8B0A6]" />
            <span>Dismissed</span>
          </dt>
          <dd className="font-mono font-bold tabular-nums text-[var(--muted)]">{dismissed}</dd>
        </div>
      </dl>
    </div>
  );
}

export function RiskReportScreen({
  activeCase,
  onBackToInvestigation,
  onStartOver,
}: RiskReportScreenProps) {
  const {
    saveToHistory,
    isSavingHistory,
    caseSavedId,
    saveHistoryError,
    setSaveToHistory,
  } = useCaseStore();

  const scoreBreakdown = activeCase.scoreBreakdown;
  const riskReport = activeCase.riskReport;

  const verifiedFindings = useMemo(
    () => activeCase.findings.filter((f) => f.verified),
    [activeCase.findings]
  );

  const challengeById = useMemo(
    () =>
      new Map<string, SkepticChallenge>(
        activeCase.skepticChallenges.map((c) => [c.findingId, c])
      ),
    [activeCase.skepticChallenges]
  );

  const contributionById = useMemo(
    () =>
      new Map(
        (scoreBreakdown?.contributions ?? []).map((c) => [c.findingId, c])
      ),
    [scoreBreakdown]
  );

  const survivingFindings = useMemo(
    () =>
      verifiedFindings.filter((f) => {
        const verdict = challengeById.get(f.id)?.verdict ?? 'stands';
        return verdict !== 'dismissed';
      }),
    [verifiedFindings, challengeById]
  );

  const topThreeSignals = useMemo(() => {
    return [...survivingFindings]
      .sort((a, b) => {
        const wa = contributionById.get(a.id)?.finalWeight ?? 0;
        const wb = contributionById.get(b.id)?.finalWeight ?? 0;
        return wb - wa;
      })
      .slice(0, 3);
  }, [survivingFindings, contributionById]);

  const [revealedCount, setRevealedCount] = useState<number>(0);
  const [gaugeAnimated, setGaugeAnimated] = useState<boolean>(false);
  const [activePopoverFindingId, setActivePopoverFindingId] = useState<string | null>(
    null
  );
  const [showRedFlagNote, setShowRedFlagNote] = useState<boolean>(false);
  const [showEvidenceBoard, setShowEvidenceBoard] = useState<boolean>(false);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(
    verifiedFindings[0]?.id ?? null
  );
  const [doneSteps, setDoneSteps] = useState<Record<number, boolean>>({});
  const [openDetailsCrossExam, setOpenDetailsCrossExam] = useState<boolean>(false);
  const [openDetailsUnverified, setOpenDetailsUnverified] = useState<boolean>(false);

  // Sequence animation capped strictly under 4 seconds total
  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced || verifiedFindings.length === 0) {
      setRevealedCount(verifiedFindings.length);
      setGaugeAnimated(true);
      return;
    }

    setRevealedCount(0);
    setGaugeAnimated(false);

    const stepDelay = Math.max(
      140,
      Math.min(340, Math.floor(2600 / verifiedFindings.length))
    );

    let current = 0;
    const interval = setInterval(() => {
      current += 1;
      setRevealedCount(current);
      if (current >= verifiedFindings.length) {
        clearInterval(interval);
        setTimeout(() => setGaugeAnimated(true), 180);
      }
    }, stepDelay);

    const hardCapTimer = setTimeout(() => {
      clearInterval(interval);
      setRevealedCount(verifiedFindings.length);
      setGaugeAnimated(true);
    }, 3600);

    return () => {
      clearInterval(interval);
      clearTimeout(hardCapTimer);
    };
  }, [activeCase.id, verifiedFindings.length]);

  useEffect(() => {
    if (!selectedNodeId && verifiedFindings.length > 0) {
      setSelectedNodeId(verifiedFindings[0].id);
    }
  }, [selectedNodeId, verifiedFindings]);

  if (!scoreBreakdown || !riskReport) {
    return null;
  }

  const animationComplete =
    revealedCount >= verifiedFindings.length && gaugeAnimated;

  const handleSkipAnimation = () => {
    setRevealedCount(verifiedFindings.length);
    setGaugeAnimated(true);
  };

  const levelTheme = RISK_LEVEL_THEME[scoreBreakdown.finalLevel];
  const annotatedSegments = buildAnnotatedSegments(
    activeCase.caseText,
    survivingFindings
  );
  const messageHasUrdu = containsUrduScript(activeCase.caseText);

  const activePopoverFinding =
    survivingFindings.find((f) => f.id === activePopoverFindingId) ?? null;

  const selectedBoardFinding =
    verifiedFindings.find((f) => f.id === selectedNodeId) ??
    verifiedFindings[0] ??
    null;

  // Live animated counts for Cross-check card
  const revealedChallenges = verifiedFindings
    .slice(0, revealedCount)
    .map((f) => challengeById.get(f.id)?.verdict ?? 'stands');
  const standsCount = revealedChallenges.filter((v) => v === 'stands').length;
  const weakenedCount = revealedChallenges.filter((v) => v === 'weakened').length;
  const dismissedCount = revealedChallenges.filter((v) => v === 'dismissed').length;

  const maxContribution = Math.max(
    1,
    ...scoreBreakdown.contributions.map((c) => c.finalWeight)
  );

  return (
    <div className="mx-auto max-w-[1040px] space-y-6 ss-fade-up">
      {/* 1. Top Bar & Large Animated Semicircle Gauge */}
      <section
        aria-label="Risk level summary"
        className="ss-card p-6 sm:p-8"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-[14px] font-medium text-[var(--muted)]">
            <span>{activeCase.triage?.caseType ?? 'Message check'}</span>
            <span
              className={`inline-flex items-center rounded-full border px-3 py-0.5 text-[14px] font-bold ${levelTheme.badgeClass}`}
            >
              {levelTheme.label}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {!animationComplete && (
              <button
                type="button"
                onClick={handleSkipAnimation}
                className="ss-btn-secondary inline-flex items-center gap-2 px-4 text-[14px] whitespace-nowrap"
              >
                <FastForward className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                <span>Skip</span>
              </button>
            )}
            <button
              type="button"
              onClick={onStartOver}
              className="ss-btn-secondary inline-flex items-center gap-2 px-4 text-[14px] whitespace-nowrap"
            >
              <RotateCcw className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              <span>Start over</span>
            </button>
          </div>
        </div>

        <div className="mt-4 flex flex-col items-center text-center">
          <RiskGauge level={scoreBreakdown.finalLevel} animated={gaugeAnimated} />

          <p className="mt-3 max-w-xl text-[18px] font-medium leading-snug text-[var(--ink)] line-clamp-2">
            {riskReport.plainSummary}
          </p>

          <div className="mt-1 flex items-center justify-center">
            <span className="text-[14px] text-[var(--muted)] line-clamp-1">
              {riskReport.disclaimerLine}
            </span>
            <InfoTooltipButton
              label="About this risk reading"
              content={riskReport.disclaimerLine}
            />
          </div>
        </div>

        {activeCase.skepticUnavailableNotice && (
          <p
            role="status"
            className="mt-4 rounded-[14px] border border-[var(--moderate)] bg-[#FFF7DB] px-4 py-2.5 text-center text-[14px] font-medium text-[#664400] line-clamp-2"
          >
            {activeCase.skepticUnavailableNotice}
          </p>
        )}
      </section>

      {/* 2. Hero: Annotated Message with Highlighter-Pen Evidence Quotes */}
      <section
        aria-labelledby="annotated-hero-heading"
        className="ss-card relative p-6 sm:p-8 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1">
            <h2
              id="annotated-hero-heading"
              className="text-[20px] font-bold text-[var(--ink)]"
            >
              Annotated message
            </h2>
            <InfoTooltipButton
              label="How highlights work"
              content="Tap any highlighted phrase to inspect the signal and cross-check status."
            />
          </div>

          <div className="flex items-center gap-4 text-[14px] text-[var(--muted)]">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-full bg-[var(--low)]" aria-hidden="true" />
              <span>Low</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-full bg-[var(--moderate)]" aria-hidden="true" />
              <span>Medium</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-full bg-[var(--high)]" aria-hidden="true" />
              <span>High</span>
            </span>
          </div>
        </div>

        <div
          dir={messageHasUrdu ? 'rtl' : 'auto'}
          className={`rounded-[16px] border border-[var(--line)] bg-[var(--paper)] p-5 text-[17px] leading-[1.75] text-[var(--ink)] whitespace-pre-wrap ${
            messageHasUrdu ? 'font-urdu' : ''
          }`}
        >
          {annotatedSegments.length === 0 ? (
            <span className="text-[15px] text-[var(--muted)]">
              No readable text found in screenshot.
            </span>
          ) : (
            annotatedSegments.map((seg, idx) =>
              seg.finding ? (
                <button
                  key={`${seg.finding.id}-${idx}`}
                  type="button"
                  onClick={() =>
                    setActivePopoverFindingId((prev) =>
                      prev === seg.finding!.id ? null : seg.finding!.id
                    )
                  }
                  style={{
                    backgroundColor: SEVERITY_COLORS[seg.finding.severity].rgbaHighlight,
                    borderBottom: `2px solid ${SEVERITY_COLORS[seg.finding.severity].hex}`,
                  }}
                  className="inline rounded-sm px-1 py-0.5 text-start font-medium text-[var(--ink)] transition-opacity hover:opacity-85"
                >
                  {seg.text}
                </button>
              ) : (
                <span key={idx}>{seg.text}</span>
              )
            )
          )}
        </div>

        {/* Tap Popover */}
        {activePopoverFinding && (
          <div
            role="dialog"
            aria-label="Signal detail"
            className="rounded-[16px] border border-[var(--ink)] bg-[var(--surface)] p-4 shadow-lg space-y-2"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`h-3 w-3 rounded-full ${
                      SEVERITY_COLORS[activePopoverFinding.severity].dotClass
                    }`}
                    aria-hidden="true"
                  />
                  <h3 className="text-[16px] font-bold text-[var(--ink)]">
                    {activePopoverFinding.signal}
                  </h3>
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-[14px] font-bold ${
                      VERDICT_STYLES[
                        challengeById.get(activePopoverFinding.id)?.verdict ?? 'stands'
                      ].className
                    }`}
                  >
                    {
                      VERDICT_STYLES[
                        challengeById.get(activePopoverFinding.id)?.verdict ?? 'stands'
                      ].label
                    }
                  </span>
                </div>
                <p className="text-[15px] leading-snug text-[var(--muted)] line-clamp-2">
                  {activePopoverFinding.explanation}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setActivePopoverFindingId(null)}
                aria-label="Close signal popover"
                className="flex min-h-[48px] min-w-[48px] shrink-0 items-center justify-center rounded-xl text-[var(--ink)] hover:bg-[var(--paper)]"
              >
                <X className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
              </button>
            </div>
          </div>
        )}
      </section>

      {/* 3. Row of 3 Compact Glanceable Cards */}
      <section aria-label="Signal overview cards" className="grid gap-4 md:grid-cols-3">
        {/* Card A: Top signals */}
        <div className="ss-card p-5 space-y-3">
          <h2 className="text-[20px] font-bold text-[var(--ink)]">Top signals</h2>
          {topThreeSignals.length === 0 ? (
            <p className="text-[15px] text-[var(--muted)] line-clamp-2">
              No surviving risk signals matched.
            </p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {topThreeSignals.map((item) => {
                const sev = SEVERITY_COLORS[item.severity];
                const SevIcon = sev.Icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActivePopoverFindingId(item.id)}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-[14px] border border-[var(--line)] bg-[var(--paper)] px-3 py-1.5 text-start text-[14px] font-medium text-[var(--ink)] transition-colors hover:border-[var(--ink)]"
                  >
                    <SevIcon className="h-4 w-4 shrink-0 text-[var(--ink)]" strokeWidth={1.75} aria-hidden="true" />
                    <span className="max-w-[190px] truncate">{item.signal}</span>
                    <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${sev.dotClass}`} />
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Card B: Cross-check donut */}
        <div className="ss-card p-5 space-y-3">
          <h2 className="text-[20px] font-bold text-[var(--ink)]">Cross-check</h2>
          <CrossCheckDonut
            stands={standsCount}
            weakened={weakenedCount}
            dismissed={dismissedCount}
          />
        </div>

        {/* Card C: Score contributions + Red-flag icon */}
        <div className="ss-card p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[20px] font-bold text-[var(--ink)]">
              Score weights
            </h2>

            {scoreBreakdown.redFlagFloorsApplied.length > 0 && (
              <button
                type="button"
                onClick={() => setShowRedFlagNote((prev) => !prev)}
                aria-label="Explain red-flag floor rule"
                className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-full border border-[var(--high)] bg-[#FFF1E6] px-3 text-[14px] font-bold text-[#8A3006] hover:opacity-90"
              >
                <Flag className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                <span>Floor</span>
              </button>
            )}
          </div>

          {showRedFlagNote && scoreBreakdown.redFlagFloorsApplied.length > 0 && (
            <div className="space-y-1 rounded-[12px] border border-[var(--high)] bg-[#FFF1E6] px-3 py-2 text-[14px] text-[#8A3006]">
              {scoreBreakdown.redFlagFloorsApplied.map((rule) => (
                <p key={rule.id} className="line-clamp-2">
                  {rule.label} sets minimum level to High.
                </p>
              ))}
            </div>
          )}

          {scoreBreakdown.contributions.length === 0 ? (
            <p className="text-[15px] text-[var(--muted)]">No scored findings.</p>
          ) : (
            <div className="space-y-2.5">
              {scoreBreakdown.contributions.map((item) => {
                const widthPct = Math.max(
                  6,
                  Math.round((item.finalWeight / maxContribution) * 100)
                );
                const barColor =
                  item.verdict === 'dismissed'
                    ? 'bg-[#B8B0A6]'
                    : item.severity === 'high'
                      ? 'bg-[var(--high)]'
                      : item.severity === 'medium'
                        ? 'bg-[var(--moderate)]'
                        : 'bg-[var(--low)]';

                return (
                  <div key={item.findingId} className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-[14px]">
                      <span className="truncate text-[var(--ink)]">{item.signal}</span>
                      <span className="font-mono font-bold tabular-nums text-[var(--ink)] shrink-0">
                        {item.finalWeight.toFixed(1)}
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-[#EFE8DC]">
                      <div
                        className={`h-full rounded-full ${barColor}`}
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* 4. Compact Evidence Board Toggle (Collapsed by Default) */}
      <section className="ss-card p-5">
        <button
          type="button"
          onClick={() => setShowEvidenceBoard((prev) => !prev)}
          aria-expanded={showEvidenceBoard}
          className="flex min-h-[48px] w-full items-center justify-between gap-3 text-start text-[18px] font-bold text-[var(--ink)]"
        >
          <span className="inline-flex items-center gap-2.5">
            <Network className="h-5 w-5 text-[var(--ink)]" strokeWidth={1.75} aria-hidden="true" />
            <span>{showEvidenceBoard ? 'Hide evidence board' : 'Show evidence board'}</span>
          </span>
          {showEvidenceBoard ? (
            <ChevronUp className="h-5 w-5 text-[var(--ink)]" strokeWidth={1.75} aria-hidden="true" />
          ) : (
            <ChevronDown className="h-5 w-5 text-[var(--ink)]" strokeWidth={1.75} aria-hidden="true" />
          )}
        </button>

        {showEvidenceBoard && (
          <div className="mt-4 grid gap-4 border-t border-[var(--line)] pt-4 lg:grid-cols-[1.2fr_1fr] lg:items-start">
            <div className="rounded-[16px] border border-[var(--line)] bg-[var(--paper)] p-3">
              <svg
                viewBox="0 0 560 320"
                className="w-full h-auto max-h-72"
                role="img"
                aria-label="Evidence board"
              >
                {verifiedFindings.map((finding, index) => {
                  const count = Math.max(1, verifiedFindings.length);
                  const angle = (index / count) * Math.PI * 2 - Math.PI / 2;
                  const rx = count <= 4 ? 145 : 175;
                  const ry = count <= 4 ? 95 : 112;
                  const nx = 280 + rx * Math.cos(angle);
                  const ny = 160 + ry * Math.sin(angle);
                  const verdict = challengeById.get(finding.id)?.verdict ?? 'stands';
                  const isDismissed = verdict === 'dismissed';

                  return (
                    <line
                      key={`line-${finding.id}`}
                      x1={280}
                      y1={160}
                      x2={nx}
                      y2={ny}
                      stroke={isDismissed ? '#B8B0A6' : SEVERITY_COLORS[finding.severity].hex}
                      strokeOpacity={isDismissed ? 0.5 : 0.65}
                      strokeWidth={2}
                      strokeDasharray={isDismissed ? '4 4' : undefined}
                    />
                  );
                })}

                <g>
                  <circle
                    cx={280}
                    cy={160}
                    r={40}
                    fill="#FFFFFF"
                    stroke={levelTheme.hex}
                    strokeWidth={3}
                  />
                  <text
                    x={280}
                    y={165}
                    textAnchor="middle"
                    fill="#1C1917"
                    className="text-[14px] font-bold"
                    style={{ fontFamily: 'var(--font-display)' }}
                  >
                    {levelTheme.label}
                  </text>
                </g>

                {verifiedFindings.map((finding, index) => {
                  const count = Math.max(1, verifiedFindings.length);
                  const angle = (index / count) * Math.PI * 2 - Math.PI / 2;
                  const rx = count <= 4 ? 145 : 175;
                  const ry = count <= 4 ? 95 : 112;
                  const nx = 280 + rx * Math.cos(angle);
                  const ny = 160 + ry * Math.sin(angle);

                  const verdict = challengeById.get(finding.id)?.verdict ?? 'stands';
                  const isDismissed = verdict === 'dismissed';
                  const isSelected = selectedBoardFinding?.id === finding.id;
                  const color = SEVERITY_COLORS[finding.severity].hex;

                  return (
                    <g
                      key={`node-${finding.id}`}
                      onClick={() => setSelectedNodeId(finding.id)}
                      className="cursor-pointer"
                      opacity={isDismissed ? 0.5 : 1}
                    >
                      <circle
                        cx={nx}
                        cy={ny}
                        r={22}
                        fill={isSelected ? '#FFD84D' : '#FFFFFF'}
                        stroke={isDismissed ? '#B8B0A6' : color}
                        strokeWidth={isSelected ? 3 : 2}
                        strokeDasharray={isDismissed ? '4 4' : undefined}
                      />
                      {renderAgentNodeIcon(finding.agentIds[0], nx, ny)}
                    </g>
                  );
                })}
              </svg>
            </div>

            {selectedBoardFinding && (
              <div className="rounded-[16px] border border-[var(--line)] bg-[var(--paper)] p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-[17px] font-bold text-[var(--ink)]">
                    {selectedBoardFinding.signal}
                  </h3>
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-[14px] font-bold shrink-0 ${
                      VERDICT_STYLES[
                        challengeById.get(selectedBoardFinding.id)?.verdict ?? 'stands'
                      ].className
                    }`}
                  >
                    {
                      VERDICT_STYLES[
                        challengeById.get(selectedBoardFinding.id)?.verdict ?? 'stands'
                      ].label
                    }
                  </span>
                </div>
                <p
                  dir="auto"
                  className="rounded-xl bg-[var(--highlight)]/45 px-3 py-2 text-[15px] font-medium text-[var(--ink)] line-clamp-2"
                >
                  &ldquo;{selectedBoardFinding.evidenceQuote}&rdquo;
                </p>
                <p className="text-[15px] text-[var(--muted)] line-clamp-2">
                  {selectedBoardFinding.explanation}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {selectedBoardFinding.agentIds.map((id) => (
                    <span
                      key={id}
                      className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2.5 py-1 text-[14px] text-[var(--ink)]"
                    >
                      {AGENT_NAME_BY_ID[id]}
                    </span>
                  ))}
                </div>
                {challengeById.get(selectedBoardFinding.id) && (
                  <p className="text-[14px] text-[var(--muted)] line-clamp-2">
                    Skeptic: {challengeById.get(selectedBoardFinding.id)!.innocentExplanation}
                  </p>
                )}
              </div>
            )}
          </div>
        )}
      </section>

      {/* 5. Verify It Yourself (Hard-coded official Pakistan links) */}
      <section aria-labelledby="verify-sources-heading" className="space-y-4">
        <div className="flex items-center gap-1">
          <h2
            id="verify-sources-heading"
            className="text-[28px] font-bold leading-tight text-[var(--ink)]"
          >
            Verify it yourself
          </h2>
          <InfoTooltipButton
            label="About verification links"
            content="ShadowShield does not check these for you. Open the official source and confirm yourself."
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          {riskReport.verifyCategories.map((catId) => {
            const source = VERIFY_SOURCES[catId];
            if (!source) return null;
            const isTodo = source.url === 'TODO_URL';

            return (
              <div
                key={source.id}
                className="ss-card flex flex-col justify-between gap-4 p-6"
              >
                <div className="flex items-start gap-3.5">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[var(--line)] bg-[var(--paper)]">
                    {renderVerifyIcon(source.icon)}
                  </div>
                  <div className="space-y-1">
                    <h3 className="text-[20px] font-bold text-[var(--ink)]">
                      {source.label}
                    </h3>
                    <p className="text-[15px] text-[var(--muted)] line-clamp-2">
                      {source.whatToCheck}
                    </p>
                    <p className="text-[14px] font-bold text-[var(--ink)]">
                      {source.sourceName}
                    </p>
                  </div>
                </div>

                {isTodo ? (
                  <p className="text-[14px] font-bold text-[#664400]">
                    Link coming soon
                  </p>
                ) : (
                  <a
                    href={source.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="ss-btn-secondary inline-flex items-center justify-center gap-2 px-5 text-[15px] whitespace-nowrap"
                  >
                    <span>Open official site</span>
                    <ExternalLink className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                  </a>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* 6. What to Do Now (3-4 Big Tappable Step Cards with Icons) */}
      <section aria-labelledby="what-to-do-heading" className="space-y-4">
        <h2
          id="what-to-do-heading"
          className="text-[28px] font-bold leading-tight text-[var(--ink)]"
        >
          What to do now
        </h2>

        <div className="grid gap-4 sm:grid-cols-2">
          {riskReport.suggestedNextSteps.slice(0, 4).map((step, index) => {
            const StepIcon = ACTION_ICONS[index % ACTION_ICONS.length];
            const isDone = Boolean(doneSteps[index]);

            return (
              <button
                key={`${index}-${step}`}
                type="button"
                onClick={() =>
                  setDoneSteps((prev) => ({ ...prev, [index]: !prev[index] }))
                }
                className={`ss-card flex min-h-[72px] items-center justify-between gap-3 p-5 text-start transition-colors ${
                  isDone ? 'border-[var(--low)] bg-[#E6F5EE]' : 'hover:border-[var(--ink)]'
                }`}
              >
                <div className="flex items-center gap-3.5">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--line)] bg-[var(--paper)] text-[var(--ink)]">
                    <StepIcon className="h-6 w-6" strokeWidth={1.75} aria-hidden="true" />
                  </div>
                  <span
                    className={`text-[16px] font-bold leading-snug line-clamp-2 ${
                      isDone ? 'text-[var(--muted)] line-through' : 'text-[var(--ink)]'
                    }`}
                  >
                    {step}
                  </span>
                </div>

                <span
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border ${
                    isDone
                      ? 'border-[var(--low)] bg-[var(--low)] text-white'
                      : 'border-[var(--ink)] bg-[var(--surface)] text-transparent'
                  }`}
                  aria-hidden="true"
                >
                  <Check className="h-4 w-4" strokeWidth={2.25} />
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* 7. Collapsed "Details" Accordions (Collapsed by Default) */}
      <div className="space-y-3">
        <section className="ss-card">
          <button
            type="button"
            onClick={() => setOpenDetailsCrossExam((prev) => !prev)}
            aria-expanded={openDetailsCrossExam}
            className="flex min-h-[56px] w-full items-center justify-between gap-3 px-6 py-3 text-start text-[16px] font-bold text-[var(--ink)]"
          >
            <span>Cross-examination ({verifiedFindings.length})</span>
            {openDetailsCrossExam ? (
              <ChevronUp className="h-5 w-5 text-[var(--ink)]" strokeWidth={1.75} aria-hidden="true" />
            ) : (
              <ChevronDown className="h-5 w-5 text-[var(--ink)]" strokeWidth={1.75} aria-hidden="true" />
            )}
          </button>

          {openDetailsCrossExam && (
            <div className="divide-y divide-[var(--line)] border-t border-[var(--line)] px-6 pb-4">
              {verifiedFindings.map((finding) => {
                const challenge = challengeById.get(finding.id);
                const verdict: SkepticVerdict = challenge?.verdict ?? 'stands';
                const isDismissed = verdict === 'dismissed';

                return (
                  <div
                    key={finding.id}
                    className={`py-4 space-y-1.5 ${
                      isDismissed ? 'opacity-60' : 'opacity-100'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <span
                        className={`text-[16px] font-bold text-[var(--ink)] ${
                          isDismissed ? 'line-through text-[var(--muted)]' : ''
                        }`}
                      >
                        {finding.signal}
                      </span>
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[14px] font-bold shrink-0 ${
                          VERDICT_STYLES[verdict].className
                        }`}
                      >
                        {VERDICT_STYLES[verdict].label}
                      </span>
                    </div>
                    {challenge && (
                      <p className="text-[15px] text-[var(--muted)] line-clamp-2">
                        {challenge.innocentExplanation}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="ss-card">
          <button
            type="button"
            onClick={() => setOpenDetailsUnverified((prev) => !prev)}
            aria-expanded={openDetailsUnverified}
            className="flex min-h-[56px] w-full items-center justify-between gap-3 px-6 py-3 text-start text-[16px] font-bold text-[var(--ink)]"
          >
            <span>
              What we could not verify ({riskReport.whatWeCouldNotVerify.length})
            </span>
            {openDetailsUnverified ? (
              <ChevronUp className="h-5 w-5 text-[var(--ink)]" strokeWidth={1.75} aria-hidden="true" />
            ) : (
              <ChevronDown className="h-5 w-5 text-[var(--ink)]" strokeWidth={1.75} aria-hidden="true" />
            )}
          </button>

          {openDetailsUnverified && (
            <ul className="space-y-2.5 border-t border-[var(--line)] px-6 py-4 text-[15px] text-[var(--ink)]">
              {riskReport.whatWeCouldNotVerify.map((item) => (
                <li key={item} className="flex items-start gap-2.5">
                  <CheckCircle2
                    className="mt-1 h-4 w-4 shrink-0 text-[var(--moderate)]"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                  <span className="line-clamp-2">{item}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Save to history opt-in card */}
      <section className="ss-card p-5">
        <SaveHistoryToggle
          checked={saveToHistory}
          isSaving={isSavingHistory}
          isSaved={Boolean(caseSavedId)}
          errorMessage={saveHistoryError}
          onChange={(next) => void setSaveToHistory(next)}
        />
      </section>

      {/* Bottom Action Bar */}
      <section className="ss-card flex flex-wrap items-center justify-between gap-3 p-5">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onBackToInvestigation}
            className="ss-btn-secondary inline-flex items-center gap-2 px-5 text-[15px] whitespace-nowrap"
          >
            <ArrowLeft className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
            <span>Back</span>
          </button>

          <button
            type="button"
            onClick={onStartOver}
            className="ss-btn-secondary inline-flex items-center gap-2 px-5 text-[15px] whitespace-nowrap"
          >
            <RotateCcw className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
            <span>Start over</span>
          </button>
        </div>

        <button
          type="button"
          disabled
          aria-disabled="true"
          className="inline-flex min-h-[52px] cursor-not-allowed items-center gap-2 rounded-[14px] border border-[var(--line)] bg-[var(--paper)] px-5 text-[15px] font-medium text-[var(--muted)] whitespace-nowrap"
        >
          <span>Get support · Coming next</span>
        </button>
      </section>

      <FooterDisclaimer />
    </div>
  );
}
