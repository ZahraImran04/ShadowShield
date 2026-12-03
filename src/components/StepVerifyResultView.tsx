import { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Ban,
  BookmarkCheck,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  FileCheck2,
  HelpCircle,
  Link2,
  Mail,
  PauseCircle,
  Shield,
  Users,
  Volume2,
  VolumeX,
  X,
  XCircle,
} from 'lucide-react';
import { SAFE_PATH_COPY, speakTextAloud, stopSpeaking } from '../i18n/safePathCopy';
import { isValidHttpsUrl } from '../safePathChecks';
import type {
  CheckStatus,
  SafePathLanguage,
  StepVerificationRecord,
  TrafficLightColor,
} from '../types/safePath';
import { FooterDisclaimer } from './DesignPrimitives';

interface StepVerifyResultViewProps {
  language: SafePathLanguage;
  onLanguageChange: (lang: SafePathLanguage) => void;
  record: StepVerificationRecord;
  onBack: () => void;
  onCheckAnother: () => void;
}

type DetailTab = 'link' | 'sender' | 'claims';

const LANG_OPTIONS: Array<{ id: SafePathLanguage; label: string }> = [
  { id: 'en', label: 'EN' },
  { id: 'ur', label: 'اردو' },
  { id: 'roman', label: 'Roman' },
];

const LIGHT_COLORS: Record<
  TrafficLightColor,
  { hex: string; bgTint: string; borderClass: string; textClass: string }
> = {
  red: {
    hex: '#C92A2A',
    bgTint: 'bg-[#FCE8E8]',
    borderClass: 'border-[#C92A2A]',
    textClass: 'text-[#8C1616]',
  },
  amber: {
    hex: '#E5A000',
    bgTint: 'bg-[#FFF7DB]',
    borderClass: 'border-[#E5A000]',
    textClass: 'text-[#664400]',
  },
  green: {
    hex: '#2F9E6E',
    bgTint: 'bg-[#E6F5EE]',
    borderClass: 'border-[#2F9E6E]',
    textClass: 'text-[#145338]',
  },
};

function renderStatusMark(status: CheckStatus) {
  if (status === 'pass') {
    return (
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#E6F5EE] text-[#145338] border border-[var(--low)]">
        <Check className="h-4 w-4" strokeWidth={2.25} aria-hidden="true" />
      </span>
    );
  }
  if (status === 'warn') {
    return (
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#FFF7DB] text-[#664400] border border-[var(--moderate)]">
        <AlertTriangle className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
      </span>
    );
  }
  return (
    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#FCE8E8] text-[#8C1616] border border-[var(--veryhigh)]">
      <X className="h-4 w-4" strokeWidth={2.25} aria-hidden="true" />
    </span>
  );
}

function TrafficLightSvg({ activeLight }: { activeLight: TrafficLightColor }) {
  return (
    <svg
      width="84"
      height="184"
      viewBox="0 0 84 184"
      fill="none"
      role="img"
      aria-label={`Traffic light showing ${activeLight}`}
      className="mx-auto shrink-0"
    >
      {/* Housing */}
      <rect
        x="8"
        y="8"
        width="68"
        height="168"
        rx="34"
        fill="#FAF7F2"
        stroke="#1C1917"
        strokeWidth="2.5"
      />
      {/* Red Lens */}
      <circle
        cx="42"
        cy="42"
        r="20"
        fill={activeLight === 'red' ? '#C92A2A' : '#EFE8DC'}
        stroke={activeLight === 'red' ? '#1C1917' : '#E8E1D6'}
        strokeWidth={activeLight === 'red' ? '2.5' : '1.5'}
      />
      {/* Amber Lens */}
      <circle
        cx="42"
        cy="92"
        r="20"
        fill={activeLight === 'amber' ? '#E5A000' : '#EFE8DC'}
        stroke={activeLight === 'amber' ? '#1C1917' : '#E8E1D6'}
        strokeWidth={activeLight === 'amber' ? '2.5' : '1.5'}
      />
      {/* Green Lens */}
      <circle
        cx="42"
        cy="142"
        r="20"
        fill={activeLight === 'green' ? '#2F9E6E' : '#EFE8DC'}
        stroke={activeLight === 'green' ? '#1C1917' : '#E8E1D6'}
        strokeWidth={activeLight === 'green' ? '2.5' : '1.5'}
      />
    </svg>
  );
}

export function StepVerifyResultView({
  language,
  onLanguageChange,
  record,
  onBack,
  onCheckAnother,
}: StepVerifyResultViewProps) {
  const copy = SAFE_PATH_COPY[language];
  const v = copy.verifyStep;
  const light = record.trafficLight.light;
  const lightTheme = LIGHT_COLORS[light];

  const [speaking, setSpeaking] = useState(false);
  const [detailTab, setDetailTab] = useState<DetailTab | null>(null);
  const [showDetails, setShowDetails] = useState(false);

  const verdictLabel = v.verdictWords[light];
  const shortReason = record.trafficLight.nothingToCompare
    ? v.nothingToCompareYet
    : record.trafficLight.reasonSummary;

  const claimsTileStatus: CheckStatus = record.claims.some((c) => c.result === 'differs')
    ? 'fail'
    : record.claims.some((c) => c.result === 'matches') &&
        record.claims.filter((c) => c.result === 'cannot_confirm').length <=
          record.claims.length / 2
      ? 'pass'
      : 'warn';

  const speechText = `${verdictLabel}. ${shortReason}. ${v.tileLink}: ${record.linkResult.reason}. ${v.tileSender}: ${record.senderResult.reason}. ${v.tileClaims}: ${record.claimsSummaryReason}. ${v.stillConfirmLine}`;

  const handleToggleSpeak = () => {
    if (speaking) {
      stopSpeaking();
      setSpeaking(false);
      return;
    }
    setSpeaking(true);
    const ok = speakTextAloud(speechText, language, () => setSpeaking(false));
    if (!ok) setSpeaking(false);
  };

  const hasOfficialUrl = isValidHttpsUrl(record.platformUrl);

  return (
    <div dir={copy.dir} className="mx-auto max-w-[1040px] space-y-6 ss-fade-up">
      {/* Top Bar: Back + Language + Listen */}
      <div className="ss-card flex flex-wrap items-center justify-between gap-3 p-3 sm:px-4">
        <button
          type="button"
          onClick={() => {
            stopSpeaking();
            onBack();
          }}
          className="ss-btn-secondary inline-flex min-h-[48px] items-center gap-2 px-4 text-[14px] whitespace-nowrap"
        >
          <ArrowLeft className="h-5 w-5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          <span>{copy.back}</span>
        </button>

        <div
          role="group"
          aria-label="Language"
          className="flex items-center gap-1 rounded-[14px] border border-[var(--line)] bg-[var(--paper)] p-1"
        >
          {LANG_OPTIONS.map((opt) => {
            const active = language === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onLanguageChange(opt.id)}
                aria-pressed={active}
                className={`min-h-[40px] rounded-[10px] px-3 text-[14px] font-bold transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[var(--highlight)] text-[var(--ink)]'
                    : 'text-[var(--muted)] hover:text-[var(--ink)]'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={handleToggleSpeak}
          aria-pressed={speaking}
          className={`inline-flex min-h-[48px] items-center gap-2 rounded-[14px] border px-4 text-[14px] font-bold transition-colors whitespace-nowrap ${
            speaking
              ? 'border-[var(--ink)] bg-[var(--highlight)] text-[var(--ink)]'
              : 'border-[var(--ink)] bg-[var(--surface)] text-[var(--ink)] hover:bg-[var(--paper)]'
          }`}
        >
          {speaking ? (
            <VolumeX className="h-5 w-5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          ) : (
            <Volume2 className="h-5 w-5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          )}
          <span>{speaking ? copy.stopListening : copy.listen}</span>
        </button>
      </div>

      {/* 1. Large Traffic Light Hero */}
      <section className="ss-card p-6 sm:p-8 text-center space-y-4">
        <p className="text-[14px] font-medium text-[var(--muted)]">
          {record.stepTitle} · {record.platformName}
        </p>

        <TrafficLightSvg activeLight={light} />

        <div className="space-y-2">
          <h1 className="text-[32px] sm:text-[40px] font-extrabold leading-tight text-[var(--ink)]">
            {verdictLabel}
          </h1>
          <p className="mx-auto max-w-md text-[17px] font-medium text-[var(--muted)] line-clamp-2">
            {shortReason}
          </p>
        </div>

        <div
          className={`mx-auto inline-flex items-center gap-2 rounded-[14px] border px-4 py-2.5 text-[15px] font-bold ${lightTheme.bgTint} ${lightTheme.borderClass} ${lightTheme.textClass}`}
        >
          <Shield className="h-5 w-5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          <span>{v.stillConfirmLine}</span>
        </div>
      </section>

      {/* 2. Three Big Check Tiles: Link, Sender, Claims */}
      <section aria-label="Check summary" className="grid gap-4 md:grid-cols-3">
        <button
          type="button"
          onClick={() => setDetailTab('link')}
          className="ss-card flex items-start justify-between gap-3 p-5 text-start transition-transform duration-200 hover:-translate-y-0.5 hover:border-[var(--ink)]"
        >
          <div className="space-y-1.5 min-w-0">
            <div className="flex items-center gap-2">
              <Link2 className="h-5 w-5 text-[var(--ink)]" strokeWidth={1.75} aria-hidden="true" />
              <span className="text-[18px] font-bold text-[var(--ink)]">{v.tileLink}</span>
            </div>
            <p className="text-[15px] text-[var(--muted)] line-clamp-2">
              {record.linkResult.reason}
            </p>
          </div>
          {renderStatusMark(record.linkResult.status)}
        </button>

        <button
          type="button"
          onClick={() => setDetailTab('sender')}
          className="ss-card flex items-start justify-between gap-3 p-5 text-start transition-transform duration-200 hover:-translate-y-0.5 hover:border-[var(--ink)]"
        >
          <div className="space-y-1.5 min-w-0">
            <div className="flex items-center gap-2">
              <Mail className="h-5 w-5 text-[var(--ink)]" strokeWidth={1.75} aria-hidden="true" />
              <span className="text-[18px] font-bold text-[var(--ink)]">{v.tileSender}</span>
            </div>
            <p className="text-[15px] text-[var(--muted)] line-clamp-2">
              {record.senderResult.reason}
            </p>
          </div>
          {renderStatusMark(record.senderResult.status)}
        </button>

        <button
          type="button"
          onClick={() => setDetailTab('claims')}
          className="ss-card flex items-start justify-between gap-3 p-5 text-start transition-transform duration-200 hover:-translate-y-0.5 hover:border-[var(--ink)]"
        >
          <div className="space-y-1.5 min-w-0">
            <div className="flex items-center gap-2">
              <FileCheck2 className="h-5 w-5 text-[var(--ink)]" strokeWidth={1.75} aria-hidden="true" />
              <span className="text-[18px] font-bold text-[var(--ink)]">{v.tileClaims}</span>
            </div>
            <p className="text-[15px] text-[var(--muted)] line-clamp-2">
              {record.claimsSummaryReason}
            </p>
          </div>
          {renderStatusMark(claimsTileStatus)}
        </button>
      </section>

      {/* 3. Big Action Cards (max 4 words each) */}
      <section aria-label="Next actions" className="grid gap-4 sm:grid-cols-3">
        {light === 'red' ? (
          <div className="ss-card flex items-center gap-3 p-5 border-[var(--veryhigh)] bg-[#FCE8E8]">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[var(--veryhigh)] text-white">
              <Ban className="h-6 w-6" strokeWidth={1.75} aria-hidden="true" />
            </span>
            <span className="text-[17px] font-bold text-[#8C1616]">{v.actionDoNotPay}</span>
          </div>
        ) : light === 'amber' ? (
          <div className="ss-card flex items-center gap-3 p-5 border-[var(--moderate)] bg-[#FFF7DB]">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[var(--moderate)] text-[#1C1917]">
              <PauseCircle className="h-6 w-6" strokeWidth={1.75} aria-hidden="true" />
            </span>
            <span className="text-[17px] font-bold text-[#664400]">{v.actionPauseCompare}</span>
          </div>
        ) : (
          <div className="ss-card flex items-center gap-3 p-5 border-[var(--low)] bg-[#E6F5EE]">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[var(--low)] text-white">
              <BookmarkCheck className="h-6 w-6" strokeWidth={1.75} aria-hidden="true" />
            </span>
            <span className="text-[17px] font-bold text-[#145338]">{v.actionKeepRecords}</span>
          </div>
        )}

        {hasOfficialUrl ? (
          <a
            href={record.platformUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="ss-card flex items-center gap-3 p-5 transition-transform duration-200 hover:-translate-y-0.5 hover:border-[var(--ink)]"
          >
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[var(--ink)] text-[var(--paper)]">
              <ExternalLink className="h-6 w-6" strokeWidth={1.75} aria-hidden="true" />
            </span>
            <span className="text-[17px] font-bold text-[var(--ink)]">
              {v.actionOpenOfficial}
            </span>
          </a>
        ) : (
          <div className="ss-card flex items-center gap-3 p-5">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[var(--paper)] border border-[var(--line)] text-[var(--ink)]">
              <ExternalLink className="h-6 w-6" strokeWidth={1.75} aria-hidden="true" />
            </span>
            <span className="text-[17px] font-bold text-[var(--ink)]">
              {v.actionOpenOfficial}
            </span>
          </div>
        )}

        <div className="ss-card flex items-center gap-3 p-5">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[var(--highlight)] text-[var(--ink)]">
            <Users className="h-6 w-6" strokeWidth={1.75} aria-hidden="true" />
          </span>
          <span className="text-[17px] font-bold text-[var(--ink)]">{v.actionAskTrusted}</span>
        </div>
      </section>

      {/* 4. Collapsed "Show details" Accordion (Skeptic notes & full findings) */}
      <section className="ss-card">
        <button
          type="button"
          onClick={() => setShowDetails((prev) => !prev)}
          aria-expanded={showDetails}
          className="flex min-h-[56px] w-full items-center justify-between gap-3 px-6 py-3 text-start text-[16px] font-bold text-[var(--ink)]"
        >
          <span>{showDetails ? v.hideDetails : v.showDetails}</span>
          {showDetails ? (
            <ChevronUp className="h-5 w-5 text-[var(--ink)]" strokeWidth={1.75} aria-hidden="true" />
          ) : (
            <ChevronDown className="h-5 w-5 text-[var(--ink)]" strokeWidth={1.75} aria-hidden="true" />
          )}
        </button>

        {showDetails && (
          <div className="space-y-4 border-t border-[var(--line)] px-6 py-5">
            {/* Contributing signals */}
            {record.trafficLight.contributingChecks.length > 0 && (
              <ul className="space-y-1.5 text-[15px] text-[var(--ink)]">
                {record.trafficLight.contributingChecks.map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-[var(--ink)]" />
                    <span className="line-clamp-2">{item}</span>
                  </li>
                ))}
              </ul>
            )}

            {/* Skeptic Notes */}
            {record.skepticChallenges.length > 0 && (
              <div className="space-y-2.5 border-t border-[var(--line)] pt-4">
                {record.skepticChallenges.map((c) => (
                  <div
                    key={c.targetId}
                    className="rounded-[14px] border border-[var(--line)] bg-[var(--paper)] p-3.5 space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[15px] font-bold text-[var(--ink)]">{c.label}</span>
                      <span className="text-[14px] font-bold text-[var(--muted)] capitalize">
                        {c.verdict}
                      </span>
                    </div>
                    <p className="text-[14px] text-[var(--muted)] line-clamp-2">
                      {c.innocentExplanation}
                    </p>
                  </div>
                ))}
              </div>
            )}

            {/* Verified Pressure/Payment Findings */}
            {record.findings.filter((f) => f.verified).length > 0 && (
              <div className="space-y-2.5 border-t border-[var(--line)] pt-4">
                {record.findings
                  .filter((f) => f.verified)
                  .map((f) => (
                    <div
                      key={f.id}
                      className="rounded-[14px] border border-[var(--line)] bg-[var(--paper)] p-3.5 space-y-1.5"
                    >
                      <p className="text-[15px] font-bold text-[var(--ink)]">{f.signal}</p>
                      <p
                        dir="auto"
                        className="inline-block rounded-lg bg-[var(--highlight)]/45 px-2.5 py-0.5 text-[14px] font-medium text-[var(--ink)] line-clamp-2"
                      >
                        &ldquo;{f.evidenceQuote}&rdquo;
                      </p>
                      <p className="text-[14px] text-[var(--muted)] line-clamp-2">
                        {f.explanation}
                      </p>
                    </div>
                  ))}
              </div>
            )}
          </div>
        )}
      </section>

      <div className="flex justify-center">
        <button
          type="button"
          onClick={onCheckAnother}
          className="ss-btn-secondary px-6 text-[15px]"
        >
          {v.checkAgainBtn}
        </button>
      </div>

      <FooterDisclaimer label={v.stillConfirmLine} fullNote={copy.disclaimerLine} />

      {/* Detail Bottom Sheet for Link / Sender / Claims */}
      {detailTab && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#1C1917]/45 backdrop-blur-xs sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={v.detailSheetTitle}
          onClick={() => setDetailTab(null)}
        >
          <div
            dir={copy.dir}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-t-[24px] border border-[var(--line)] bg-[var(--surface)] p-6 pb-8 shadow-2xl sm:rounded-[24px] space-y-5 max-h-[85vh] overflow-y-auto ss-fade-up"
          >
            <div className="mx-auto h-1.5 w-12 rounded-full bg-[var(--line)] sm:hidden" />

            <div className="flex items-center justify-between gap-3">
              <h2 className="text-[22px] font-extrabold text-[var(--ink)]">
                {detailTab === 'link'
                  ? v.tileLink
                  : detailTab === 'sender'
                    ? v.tileSender
                    : v.tileClaims}
              </h2>
              <button
                type="button"
                onClick={() => setDetailTab(null)}
                aria-label="Close"
                className="flex min-h-[48px] min-w-[48px] items-center justify-center rounded-xl text-[var(--ink)] hover:bg-[var(--paper)]"
              >
                <X className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
              </button>
            </div>

            {detailTab === 'link' && (
              <div className="space-y-3">
                {record.linkResult.items.length === 0 ? (
                  <p className="text-[16px] text-[var(--muted)]">{record.linkResult.reason}</p>
                ) : (
                  record.linkResult.items.map((item, idx) => (
                    <div
                      key={`${item.url}-${idx}`}
                      className="flex items-start justify-between gap-3 rounded-[16px] border border-[var(--line)] bg-[var(--paper)] p-4"
                    >
                      <div className="min-w-0 space-y-1">
                        <p className="break-all font-mono text-[14px] text-[var(--muted)]">
                          {item.url}
                        </p>
                        <p className="text-[15px] font-bold text-[var(--ink)]">{item.reason}</p>
                      </div>
                      {renderStatusMark(item.status)}
                    </div>
                  ))
                )}
              </div>
            )}

            {detailTab === 'sender' && (
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3 rounded-[16px] border border-[var(--line)] bg-[var(--paper)] p-4">
                  <div className="space-y-1">
                    {record.senderResult.emailsFound.map((email) => (
                      <p key={email} className="font-mono text-[14px] text-[var(--muted)]">
                        {email}
                      </p>
                    ))}
                    <p className="text-[15px] font-bold text-[var(--ink)]">
                      {record.senderResult.reason}
                    </p>
                  </div>
                  {renderStatusMark(record.senderResult.status)}
                </div>
              </div>
            )}

            {detailTab === 'claims' && (
              <div className="space-y-3">
                {record.claims.length === 0 ? (
                  <p className="text-[16px] text-[var(--muted)]">{v.noClaimsFound}</p>
                ) : (
                  record.claims.map((claim) => {
                    const isMatch = claim.result === 'matches';
                    const isDiffers = claim.result === 'differs';
                    const ClaimIcon = isMatch
                      ? CheckCircle2
                      : isDiffers
                        ? XCircle
                        : HelpCircle;
                    const iconColor = isMatch
                      ? 'text-[var(--low)]'
                      : isDiffers
                        ? 'text-[var(--veryhigh)]'
                        : 'text-[var(--moderate)]';

                    return (
                      <div
                        key={claim.id}
                        className="rounded-[16px] border border-[var(--line)] bg-[var(--paper)] p-4 space-y-2.5"
                      >
                        <div className="flex items-start gap-3">
                          <ClaimIcon
                            className={`mt-0.5 h-5 w-5 shrink-0 ${iconColor}`}
                            strokeWidth={1.75}
                            aria-hidden="true"
                          />
                          <p className="text-[16px] font-bold text-[var(--ink)] line-clamp-2">
                            {claim.claim}
                          </p>
                        </div>

                        {claim.sourceUrl && isValidHttpsUrl(claim.sourceUrl) && (
                          <a
                            href={claim.sourceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--ink)] bg-[var(--surface)] px-3.5 text-[14px] font-bold text-[var(--ink)] hover:bg-[var(--highlight)]"
                          >
                            <span>{v.seeOfficialPage}</span>
                            <ExternalLink className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                          </a>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
