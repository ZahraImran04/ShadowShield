import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ChevronRight,
  Clock,
  Route,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { RISK_LEVEL_LABELS } from '../scoring';
import {
  deleteAllUserData,
  hydrateCaseFromSaved,
  hydrateCheckFromSaved,
  loadUserHistory,
  type SavedCaseItem,
  type SavedCheckItem,
  type SavedRoadmapItem,
  type UserHistoryData,
} from '../services/historyDb';
import type { Case, RiskLevel } from '../types/case';
import type { StepVerificationRecord } from '../types/safePath';
import { FooterDisclaimer, SkeletonCard } from './DesignPrimitives';

interface HistoryScreenProps {
  uiLang: 'en' | 'ur';
  onBackHome: () => void;
  onOpenCase: (hydratedCase: Case) => void;
  onOpenRoadmap: (
    roadmap: SavedRoadmapItem,
    checks: StepVerificationRecord[]
  ) => void;
}

const RISK_DOT_CLASS: Record<RiskLevel, string> = {
  low: 'bg-[var(--low)]',
  moderate: 'bg-[var(--moderate)]',
  high: 'bg-[var(--high)]',
  very_high: 'bg-[var(--veryhigh)]',
};

const RISK_BADGE_CLASS: Record<RiskLevel, string> = {
  low: 'border-[var(--low)] bg-[#E6F5EE] text-[#145338]',
  moderate: 'border-[var(--moderate)] bg-[#FFF7DB] text-[#664400]',
  high: 'border-[var(--high)] bg-[#FFF1E6] text-[#8A3006]',
  very_high: 'border-[var(--veryhigh)] bg-[#FCE8E8] text-[#8C1616]',
};

const GOAL_LABELS: Record<string, { en: string; ur: string }> = {
  job: { en: 'Job', ur: 'نوکری' },
  internship: { en: 'Internship', ur: 'انٹرن شپ' },
  admission: { en: 'Admission', ur: 'داخلہ' },
  scholarship: { en: 'Scholarship', ur: 'وظیفہ' },
  online_earning: { en: 'Online earning', ur: 'آن لائن کمائی' },
  govt_service: { en: 'Government service', ur: 'سرکاری خدمت' },
};

function formatDateShort(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

function MiniProgressRing({ done, total }: { done: number; total: number }) {
  const r = 18;
  const c = 2 * Math.PI * r;
  const ratio = total > 0 ? done / total : 0;
  const offset = c * (1 - ratio);

  return (
    <svg viewBox="0 0 48 48" className="h-12 w-12 shrink-0" aria-hidden="true">
      <circle cx="24" cy="24" r={r} fill="none" stroke="#EFE8DC" strokeWidth="5" />
      <circle
        cx="24"
        cy="24"
        r={r}
        fill="none"
        stroke="#2F9E6E"
        strokeWidth="5"
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={offset}
        transform="rotate(-90 24 24)"
      />
      <text
        x="24"
        y="28"
        textAnchor="middle"
        fill="#1C1917"
        className="font-mono text-[12px] font-bold"
      >
        {done}/{total}
      </text>
    </svg>
  );
}

function EmptyHistoryIllustration() {
  return (
    <svg
      width="120"
      height="96"
      viewBox="0 0 120 96"
      fill="none"
      aria-hidden="true"
      className="mx-auto"
    >
      <rect
        x="18"
        y="20"
        width="84"
        height="58"
        rx="14"
        fill="#FAF7F2"
        stroke="#E8E1D6"
        strokeWidth="2"
      />
      <path d="M18 38H102" stroke="#E8E1D6" strokeWidth="2" />
      <rect x="28" y="48" width="44" height="8" rx="4" fill="#EFE8DC" />
      <rect x="28" y="62" width="32" height="6" rx="3" fill="#EFE8DC" />
      <circle cx="88" cy="58" r="14" fill="#FFD84D" stroke="#1C1917" strokeWidth="2" />
      <path
        d="M88 52V58L92 60"
        stroke="#1C1917"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function HistoryScreen({
  uiLang,
  onBackHome,
  onOpenCase,
  onOpenRoadmap,
}: HistoryScreenProps) {
  const isUr = uiLang === 'ur';
  const [data, setData] = useState<UserHistoryData | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState<boolean>(false);
  const [isDeleting, setIsDeleting] = useState<boolean>(false);
  const [deletedBanner, setDeletedBanner] = useState<boolean>(false);

  const fetchHistory = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await loadUserHistory();
      setData(res);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Unable to load saved history right now.'
      );
      setData({ cases: [], roadmaps: [], checks: [] });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchHistory();
  }, []);

  const handleConfirmDeleteAll = async () => {
    setIsDeleting(true);
    setErrorMsg(null);
    try {
      await deleteAllUserData();
      setData({ cases: [], roadmaps: [], checks: [] });
      setConfirmDeleteOpen(false);
      setDeletedBanner(true);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Could not delete your saved history right now.'
      );
    } finally {
      setIsDeleting(false);
    }
  };

  const hasItems =
    Boolean(data) &&
    ((data?.cases.length ?? 0) > 0 || (data?.roadmaps.length ?? 0) > 0);

  const checksByRoadmap = (roadmapId: string): SavedCheckItem[] =>
    (data?.checks ?? []).filter((c) => c.roadmapId === roadmapId);

  return (
    <div dir={isUr ? 'rtl' : 'ltr'} className="mx-auto max-w-[1040px] space-y-6 ss-fade-up">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-[var(--line)] bg-[var(--surface)] text-[var(--ink)]">
            <Clock className="h-6 w-6" strokeWidth={1.75} aria-hidden="true" />
          </span>
          <div>
            <h1 className="text-[28px] sm:text-[32px] font-extrabold leading-tight text-[var(--ink)]">
              {isUr ? 'محفوظ تاریخچہ' : 'Saved history'}
            </h1>
            <p className="text-[15px] text-[var(--muted)]">
              {isUr
                ? 'صرف آپ کی اجازت سے 30 دن کے لیے محفوظ'
                : 'Saved only when you turn it on. Auto-removed in 30 days.'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {hasItems && !confirmDeleteOpen && (
            <button
              type="button"
              onClick={() => setConfirmDeleteOpen(true)}
              className="inline-flex min-h-[48px] items-center gap-2 rounded-[14px] border border-[var(--veryhigh)] bg-[#FCE8E8] px-4 text-[15px] font-bold text-[#8C1616] transition-colors hover:opacity-90"
            >
              <Trash2 className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
              <span>{isUr ? 'میرا ڈیٹا حذف کریں' : 'Delete my data'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={onBackHome}
            className="ss-btn-secondary inline-flex items-center gap-2 px-5 text-[15px]"
          >
            <ArrowLeft className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
            <span>{isUr ? 'واپس' : 'Back'}</span>
          </button>
        </div>
      </div>

      {/* Inline 2-step Delete Confirmation */}
      {confirmDeleteOpen && (
        <section
          role="alertdialog"
          aria-label={isUr ? 'تمام محفوظ ڈیٹا حذف کریں' : 'Confirm delete saved data'}
          className="ss-card border-[var(--veryhigh)] bg-[#FCE8E8] p-5 flex flex-wrap items-center justify-between gap-4"
        >
          <p className="text-[16px] font-bold text-[#8C1616]">
            {isUr
              ? 'کیا آپ اپنا تمام محفوظ تاریخچہ ہمیشہ کے لیے حذف کرنا چاہتے ہیں؟'
              : 'Remove all saved checks and roadmaps permanently?'}
          </p>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              disabled={isDeleting}
              onClick={() => void handleConfirmDeleteAll()}
              className="inline-flex min-h-[48px] items-center gap-2 rounded-[14px] bg-[var(--veryhigh)] px-5 text-[15px] font-bold text-white disabled:opacity-50"
            >
              <span>
                {isDeleting
                  ? isUr
                    ? 'حذف ہو رہا ہے...'
                    : 'Deleting...'
                  : isUr
                    ? 'ہاں، سب حذف کریں'
                    : 'Confirm delete all'}
              </span>
            </button>
            <button
              type="button"
              disabled={isDeleting}
              onClick={() => setConfirmDeleteOpen(false)}
              className="ss-btn-secondary px-5 text-[15px]"
            >
              {isUr ? 'منسوخ' : 'Cancel'}
            </button>
          </div>
        </section>
      )}

      {deletedBanner && (
        <p
          role="status"
          className="rounded-[16px] border border-[var(--low)] bg-[#E6F5EE] px-4 py-3 text-[15px] font-bold text-[#145338]"
        >
          {isUr ? 'آپ کا محفوظ ڈیٹا حذف کر دیا گیا۔' : 'Your saved history was deleted.'}
        </p>
      )}

      {errorMsg && (
        <p
          role="alert"
          className="rounded-[16px] border border-[var(--moderate)] bg-[#FFF7DB] px-4 py-3 text-[15px] font-medium text-[#664400]"
        >
          {errorMsg}
        </p>
      )}

      {loading ? (
        <SkeletonCard rows={4} />
      ) : !hasItems ? (
        <section className="ss-card p-8 sm:p-10 text-center space-y-4">
          <EmptyHistoryIllustration />
          <div className="space-y-1">
            <h2 className="text-[22px] font-extrabold text-[var(--ink)]">
              {isUr ? 'ابھی کچھ محفوظ نہیں' : 'Nothing saved yet'}
            </h2>
            <p className="text-[16px] text-[var(--muted)]">
              {isUr
                ? 'محفوظ کرنے کا بٹن آن کرنے پر آپ کے نتائج یہاں نظر آئیں گے۔'
                : 'Turn on "Save this to my history" when checking a message or building a path.'}
            </p>
          </div>
        </section>
      ) : (
        <div className="space-y-6">
          {/* Saved Message Checks */}
          {(data?.cases.length ?? 0) > 0 && (
            <section aria-labelledby="saved-cases-heading" className="space-y-3">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-[var(--ink)]" strokeWidth={1.75} aria-hidden="true" />
                <h2 id="saved-cases-heading" className="text-[20px] font-bold text-[var(--ink)]">
                  {isUr ? 'پیغام کی جانچ' : 'Message checks'}
                </h2>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                {data!.cases.map((item: SavedCaseItem) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onOpenCase(hydrateCaseFromSaved(item))}
                    className="ss-card flex items-center justify-between gap-4 p-5 text-start transition-transform duration-200 hover:-translate-y-0.5 hover:border-[var(--ink)]"
                  >
                    <div className="flex items-start gap-3.5 min-w-0">
                      <span
                        className={`mt-1.5 h-3.5 w-3.5 shrink-0 rounded-full ${RISK_DOT_CLASS[item.riskLevel]}`}
                        aria-hidden="true"
                      />
                      <div className="min-w-0 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`rounded-full border px-2.5 py-0.5 text-[14px] font-bold ${RISK_BADGE_CLASS[item.riskLevel]}`}
                          >
                            {RISK_LEVEL_LABELS[item.riskLevel]}
                          </span>
                          <span className="font-mono text-[14px] tabular-nums text-[var(--muted)]">
                            {formatDateShort(item.createdAtIso)}
                          </span>
                        </div>
                        <p className="truncate text-[17px] font-bold text-[var(--ink)]">
                          {item.caseType}
                        </p>
                      </div>
                    </div>

                    <ChevronRight
                      className="h-5 w-5 shrink-0 text-[var(--muted)]"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* Saved Safe Path Roadmaps */}
          {(data?.roadmaps.length ?? 0) > 0 && (
            <section aria-labelledby="saved-roadmaps-heading" className="space-y-3">
              <div className="flex items-center gap-2">
                <Route className="h-5 w-5 text-[var(--ink)]" strokeWidth={1.75} aria-hidden="true" />
                <h2 id="saved-roadmaps-heading" className="text-[20px] font-bold text-[var(--ink)]">
                  {isUr ? 'محفوظ راستے' : 'Safe paths'}
                </h2>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                {data!.roadmaps.map((rm: SavedRoadmapItem) => {
                  const total = rm.steps.length;
                  const done = rm.steps.filter((s) => Boolean(s.done)).length;
                  const linkedChecks = checksByRoadmap(rm.id);
                  const goalLabel = GOAL_LABELS[rm.goal]?.[isUr ? 'ur' : 'en'] || rm.goal;

                  return (
                    <button
                      key={rm.id}
                      type="button"
                      onClick={() =>
                        onOpenRoadmap(rm, linkedChecks.map(hydrateCheckFromSaved))
                      }
                      className="ss-card flex items-center justify-between gap-4 p-5 text-start transition-transform duration-200 hover:-translate-y-0.5 hover:border-[var(--ink)]"
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <MiniProgressRing done={done} total={total} />
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-[14px] tabular-nums text-[var(--muted)]">
                              {formatDateShort(rm.createdAtIso)}
                            </span>
                            {linkedChecks.length > 0 && (
                              <span className="rounded-full border border-[var(--line)] bg-[var(--paper)] px-2 py-0.5 text-[14px] font-bold text-[var(--ink)]">
                                {linkedChecks.length} {isUr ? 'جانچ' : 'checks'}
                              </span>
                            )}
                          </div>
                          <p className="truncate text-[17px] font-bold text-[var(--ink)]">
                            {goalLabel} · {rm.field}
                          </p>
                        </div>
                      </div>

                      <ChevronRight
                        className="h-5 w-5 shrink-0 text-[var(--muted)]"
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                    </button>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      )}

      <FooterDisclaimer />
    </div>
  );
}
