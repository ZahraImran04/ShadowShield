import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  Briefcase,
  Calendar,
  Check,
  CheckCircle2,
  ExternalLink,
  FileText,
  Flag,
  GraduationCap,
  MapPin,
  RotateCcw,
  Search,
  Send,
  Shield,
  ShieldAlert,
  ShieldCheck,
  ShieldQuestion,
  Upload,
  UserCheck,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { SAFE_PATH_COPY, speakTextAloud, stopSpeaking } from '../i18n/safePathCopy';
import { formatShortDate, isValidHttpsUrl } from '../safePathChecks';
import type {
  RoadmapIconKey,
  RoadmapStep,
  SafePathAnswers,
  SafePathLanguage,
  SafePathResult,
  StepVerificationRecord,
  TrustTier,
  VettedPlatform,
} from '../types/safePath';
import { CheckedStepsTab } from './CheckedStepsTab';
import { FooterDisclaimer } from './DesignPrimitives';
import { SafePathControls } from './SafePathControls';
import { renderGoalIcon } from './SafePathWizard';
import { SaveHistoryToggle } from './SaveHistoryToggle';
import { StepVerifyInputSheet } from './StepVerifyInputSheet';
import { StepVerifyResultView } from './StepVerifyResultView';

interface SafePathRoadmapProps {
  language: SafePathLanguage;
  onLanguageChange: (lang: SafePathLanguage) => void;
  answers: SafePathAnswers;
  result: SafePathResult;
  doneIds: Record<string, boolean>;
  onToggleDone: (stepId: string) => void;
  saveToHistory: boolean;
  isSavingHistory: boolean;
  roadmapSaved: boolean;
  saveHistoryError: string | null;
  onToggleSaveHistory: (enabled: boolean) => void;
  verificationRecords: StepVerificationRecord[];
  onAddVerificationRecord: (record: StepVerificationRecord) => void;
  onSafetyHalt: () => void;
  onStartOver: () => void;
  onExitHome: () => void;
}

function renderStepIcon(icon: RoadmapIconKey, cls = 'h-6 w-6') {
  switch (icon) {
    case 'file-text':
      return <FileText className={cls} strokeWidth={1.75} aria-hidden="true" />;
    case 'search':
      return <Search className={cls} strokeWidth={1.75} aria-hidden="true" />;
    case 'user-check':
      return <UserCheck className={cls} strokeWidth={1.75} aria-hidden="true" />;
    case 'upload':
      return <Upload className={cls} strokeWidth={1.75} aria-hidden="true" />;
    case 'send':
      return <Send className={cls} strokeWidth={1.75} aria-hidden="true" />;
    case 'calendar':
      return <Calendar className={cls} strokeWidth={1.75} aria-hidden="true" />;
    case 'shield-alert':
      return <ShieldAlert className={cls} strokeWidth={1.75} aria-hidden="true" />;
    case 'award':
      return <Award className={cls} strokeWidth={1.75} aria-hidden="true" />;
    case 'briefcase':
      return <Briefcase className={cls} strokeWidth={1.75} aria-hidden="true" />;
    case 'graduation-cap':
      return <GraduationCap className={cls} strokeWidth={1.75} aria-hidden="true" />;
  }
}

function renderTrustBadge(tier: TrustTier, label: string) {
  if (tier === 'official_match') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--low)] bg-[#E6F5EE] px-3 py-1 text-[14px] font-bold text-[#145338] whitespace-nowrap">
        <ShieldCheck className="h-4 w-4 shrink-0 text-[#145338]" strokeWidth={1.75} aria-hidden="true" />
        <span>{label}</span>
      </span>
    );
  }
  if (tier === 'likely_genuine') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--ink)]/35 bg-[var(--paper)] px-3 py-1 text-[14px] font-bold text-[var(--ink)] whitespace-nowrap">
        <Shield className="h-4 w-4 shrink-0 text-[var(--ink)]" strokeWidth={1.75} aria-hidden="true" />
        <span>{label}</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--moderate)] bg-[#FFF7DB] px-3 py-1 text-[14px] font-bold text-[#664400] whitespace-nowrap">
      <ShieldQuestion className="h-4 w-4 shrink-0 text-[#664400]" strokeWidth={1.75} aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}

function ProgressRing({ done, total }: { done: number; total: number }) {
  const r = 24;
  const c = 2 * Math.PI * r;
  const ratio = total > 0 ? done / total : 0;
  const offset = c * (1 - ratio);

  return (
    <svg viewBox="0 0 64 64" className="h-16 w-16 shrink-0" aria-hidden="true">
      <circle cx="32" cy="32" r={r} fill="none" stroke="#EFE8DC" strokeWidth="6" />
      <circle
        cx="32"
        cy="32"
        r={r}
        fill="none"
        stroke="#2F9E6E"
        strokeWidth="6"
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={offset}
        transform="rotate(-90 32 32)"
        style={{ transition: 'stroke-dashoffset 250ms ease' }}
      />
      <text
        x="32"
        y="37"
        textAnchor="middle"
        fill="#1C1917"
        className="text-[14px] font-bold font-mono"
      >
        {done}/{total}
      </text>
    </svg>
  );
}

export function SafePathRoadmap({
  language,
  onLanguageChange,
  answers,
  result,
  doneIds,
  onToggleDone,
  saveToHistory,
  isSavingHistory,
  roadmapSaved,
  saveHistoryError,
  onToggleSaveHistory,
  verificationRecords,
  onAddVerificationRecord,
  onSafetyHalt,
  onStartOver,
  onExitHome,
}: SafePathRoadmapProps) {
  const copy = SAFE_PATH_COPY[language];
  const [activeTab, setActiveTab] = useState<'roadmap' | 'checked'>('roadmap');
  const [activeStep, setActiveStep] = useState<RoadmapStep | null>(null);
  const [verifyTargetStep, setVerifyTargetStep] = useState<RoadmapStep | null>(null);
  const [selectedVerifyRecord, setSelectedVerifyRecord] =
    useState<StepVerificationRecord | null>(null);
  const [sheetSpeaking, setSheetSpeaking] = useState(false);

  const steps = result.steps;
  const platforms = result.platforms;

  const latestRecordByStepId = useMemo(() => {
    const map: Record<string, StepVerificationRecord> = {};
    for (const rec of verificationRecords) {
      if (!map[rec.stepId]) {
        map[rec.stepId] = rec;
      }
    }
    return map;
  }, [verificationRecords]);

  const resolvePlatformForStep = (step: RoadmapStep | null): VettedPlatform | null => {
    if (
      step &&
      typeof step.platformIndex === 'number' &&
      platforms[step.platformIndex]
    ) {
      return platforms[step.platformIndex];
    }
    return platforms[0] ?? null;
  };

  const doneCount = useMemo(
    () => steps.filter((s) => Boolean(doneIds[s.id])).length,
    [steps, doneIds]
  );

  // First uncompleted step is "current" (highlight yellow + pin marker)
  const currentStepId = useMemo(() => {
    const firstPending = steps.find((s) => !doneIds[s.id]);
    return firstPending ? firstPending.id : null;
  }, [steps, doneIds]);

  const toggleDone = (stepId: string) => {
    onToggleDone(stepId);
  };

  // Winding road SVG geometry (20% / 80% horizontal offsets prevent label clipping on 375px screens)
  const rowHeight = 188;
  const topPad = 60;
  const svgWidth = 360;
  const svgHeight = Math.max(260, topPad * 2 + Math.max(0, steps.length - 1) * rowHeight);
  const centerX = 180;
  const waveOffset = 106;

  const stopPoints = steps.map((_, idx) => {
    const x = idx % 2 === 0 ? centerX - waveOffset : centerX + waveOffset;
    const y = topPad + idx * rowHeight;
    return { x, y };
  });

  const roadPathD = useMemo(() => {
    if (stopPoints.length === 0) return `M ${centerX} 20 L ${centerX} 200`;
    let d = `M ${centerX} 8 C ${centerX} 24, ${stopPoints[0].x} ${stopPoints[0].y - 24}, ${stopPoints[0].x} ${stopPoints[0].y}`;
    for (let i = 0; i < stopPoints.length - 1; i++) {
      const p1 = stopPoints[i];
      const p2 = stopPoints[i + 1];
      const midY = (p1.y + p2.y) / 2;
      d += ` C ${p1.x} ${midY}, ${p2.x} ${midY}, ${p2.x} ${p2.y}`;
    }
    const last = stopPoints[stopPoints.length - 1];
    d += ` C ${last.x} ${last.y + 24}, ${centerX} ${svgHeight - 24}, ${centerX} ${svgHeight - 8}`;
    return d;
  }, [stopPoints, svgHeight]);

  const screenSpeechText = useMemo(() => {
    const stepSummary = steps
      .map((s) => `${s.displayDateShort}: ${s.title}`)
      .join('. ');
    return `${copy.roadmapTitle}. ${copy.doneProgress(doneCount, steps.length)}. ${stepSummary}. ${copy.disclaimerLine}`;
  }, [copy, doneCount, steps]);

  const activePlatform: VettedPlatform | null =
    activeStep &&
    typeof activeStep.platformIndex === 'number' &&
    platforms[activeStep.platformIndex]
      ? platforms[activeStep.platformIndex]
      : null;

  const handleSpeakSheet = () => {
    if (!activeStep) return;
    if (sheetSpeaking) {
      stopSpeaking();
      setSheetSpeaking(false);
      return;
    }
    const parts = [
      activeStep.title,
      activeStep.displayDateShort,
      `${copy.whatYouNeed}: ${activeStep.whatYouNeed.join(', ')}`,
      activePlatform ? `${copy.officialPortal}: ${activePlatform.name}` : '',
      `${copy.warningLabel}: ${activeStep.warningSign}`,
    ]
      .filter(Boolean)
      .join('. ');
    setSheetSpeaking(true);
    const ok = speakTextAloud(parts, language, () => setSheetSpeaking(false));
    if (!ok) setSheetSpeaking(false);
  };

  if (selectedVerifyRecord) {
    return (
      <>
        <StepVerifyResultView
          language={language}
          onLanguageChange={onLanguageChange}
          record={selectedVerifyRecord}
          onBack={() => setSelectedVerifyRecord(null)}
          onCheckAnother={() => {
            const matchedStep =
              steps.find((s) => s.id === selectedVerifyRecord.stepId) ?? steps[0] ?? null;
            setSelectedVerifyRecord(null);
            if (matchedStep) {
              setVerifyTargetStep(matchedStep);
            }
          }}
        />
        {verifyTargetStep && (
          <StepVerifyInputSheet
            language={language}
            onLanguageChange={onLanguageChange}
            step={verifyTargetStep}
            platform={resolvePlatformForStep(verifyTargetStep)}
            goal={answers.goal}
            onClose={() => setVerifyTargetStep(null)}
            onSafetyHalt={() => {
              setVerifyTargetStep(null);
              onSafetyHalt();
            }}
            onResultReady={(record) => {
              setVerifyTargetStep(null);
              onAddVerificationRecord(record);
              setSelectedVerifyRecord(record);
            }}
          />
        )}
      </>
    );
  }

  return (
    <div dir={copy.dir} className="mx-auto max-w-[1040px] space-y-6 ss-fade-up">
      <SafePathControls
        language={language}
        onLanguageChange={onLanguageChange}
        speechText={screenSpeechText}
        onHome={onExitHome}
      />

      {/* Roadmap vs Checked Steps Tabs */}
      <div
        role="tablist"
        aria-label={copy.roadmapTitle}
        className="ss-card flex items-center gap-2 p-1.5 w-full sm:w-fit"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'roadmap'}
          onClick={() => setActiveTab('roadmap')}
          className={`flex-1 sm:flex-initial min-h-[48px] rounded-[14px] px-5 text-[15px] font-bold transition-colors whitespace-nowrap ${
            activeTab === 'roadmap'
              ? 'bg-[var(--highlight)] text-[var(--ink)]'
              : 'text-[var(--muted)] hover:text-[var(--ink)]'
          }`}
        >
          {copy.roadmapTab}
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'checked'}
          onClick={() => setActiveTab('checked')}
          className={`flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 min-h-[48px] rounded-[14px] px-5 text-[15px] font-bold transition-colors whitespace-nowrap ${
            activeTab === 'checked'
              ? 'bg-[var(--highlight)] text-[var(--ink)]'
              : 'text-[var(--muted)] hover:text-[var(--ink)]'
          }`}
        >
          <span>{copy.checkedStepsTab}</span>
          <span className="rounded-full bg-[var(--ink)] px-2 py-0.5 font-mono text-[14px] font-bold tabular-nums text-[var(--paper)]">
            {verificationRecords.length}
          </span>
        </button>
      </div>

      {activeTab === 'checked' ? (
        <CheckedStepsTab
          language={language}
          records={verificationRecords}
          onSelectRecord={(rec) => setSelectedVerifyRecord(rec)}
        />
      ) : (
        <>
          {/* Top Progress Header */}
          <section className="ss-card flex flex-wrap items-center justify-between gap-4 p-5 sm:p-6">
            <div className="flex items-center gap-4">
              <ProgressRing done={doneCount} total={steps.length} />
              <div>
                <h1 className="text-[28px] font-extrabold leading-tight text-[var(--ink)]">
                  {copy.roadmapTitle}
                </h1>
                <p className="text-[15px] font-bold text-[#145338]">
                  {copy.doneProgress(doneCount, steps.length)}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onStartOver}
              className="ss-btn-secondary inline-flex items-center gap-2 px-5 text-[15px] whitespace-nowrap"
            >
              <RotateCcw className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
              <span>{copy.startOver}</span>
            </button>
          </section>

          <section className="ss-card p-4 sm:p-5">
            <SaveHistoryToggle
              checked={saveToHistory}
              isSaving={isSavingHistory}
              isSaved={roadmapSaved}
              errorMessage={saveHistoryError}
              dir={copy.dir}
              label={
                language === 'ur'
                  ? 'یہ راستہ محفوظ کریں'
                  : language === 'roman'
                    ? 'Yeh rasta history mein save karain'
                    : 'Save this to my history'
              }
              helperText={
                language === 'ur'
                  ? 'بنیادی طور پر بند ہے۔ 30 دن تک محفوظ۔'
                  : language === 'roman'
                    ? 'Aam taur par band. 30 din tak mehfooz.'
                    : 'Off by default. Images are never saved. Kept 30 days.'
              }
              savedLabel={
                language === 'ur'
                  ? '30 دن کے لیے محفوظ'
                  : language === 'roman'
                    ? '30 din ke liye save'
                    : 'Saved for 30 days'
              }
              onChange={onToggleSaveHistory}
            />
          </section>

      {/* Hero: Winding SVG Vertical Roadmap */}
      <section
        aria-label={copy.roadmapTitle}
        className="ss-card p-5 sm:p-8"
      >
        {/* Start Flag */}
        <div className="mx-auto flex max-w-xs items-center justify-center gap-3 rounded-[16px] border border-[var(--ink)] bg-[var(--paper)] px-4 py-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--highlight)] text-[var(--ink)]">
            {renderGoalIcon(answers.goal, 'h-5 w-5')}
          </span>
          <div>
            <span className="block text-[14px] font-medium text-[var(--muted)]">
              {copy.startLabel}
            </span>
            <span className="block text-[16px] font-bold text-[var(--ink)]">
              {answers.goal ? copy.goals[answers.goal] : ''}
            </span>
          </div>
        </div>

        {/* Vertical Winding Road Container */}
        <div className="relative mx-auto my-5 w-full max-w-xl" style={{ height: `${svgHeight}px` }}>
          <svg
            viewBox={`0 0 ${svgWidth} ${svgHeight}`}
            preserveAspectRatio="none"
            className="h-full w-full"
            aria-hidden="true"
          >
            <path
              d={roadPathD}
              fill="none"
              stroke="#E8E1D6"
              strokeWidth="28"
              strokeLinecap="round"
            />
            <path
              d={roadPathD}
              fill="none"
              stroke="#EFE8DC"
              strokeWidth="22"
              strokeLinecap="round"
            />
            <path
              d={roadPathD}
              fill="none"
              stroke="#B8B0A6"
              strokeWidth="2.5"
              strokeDasharray="10 10"
              strokeLinecap="round"
            />
          </svg>

          {/* Milestone Stops Positioned Along the Winding Road */}
          {steps.map((step, index) => {
            const pt = stopPoints[index];
            const isDone = Boolean(doneIds[step.id]);
            const isCurrent = step.id === currentStepId;
            const alignRightCard = index % 2 === 0;
            const latestCheck = latestRecordByStepId[step.id];

            const circleClass = isDone
              ? 'border-[var(--low)] bg-[var(--low)] text-white shadow-sm'
              : isCurrent
                ? 'border-[var(--ink)] bg-[var(--highlight)] text-[var(--ink)] ring-4 ring-[var(--highlight)]/45 shadow-sm'
                : 'border-[var(--line)] bg-[var(--surface)] text-[var(--muted)]';

            const stampBadgeStyle =
              latestCheck?.trafficLight.light === 'green'
                ? 'border-[var(--low)] bg-[#E6F5EE] text-[#145338]'
                : latestCheck?.trafficLight.light === 'amber'
                  ? 'border-[var(--moderate)] bg-[#FFF7DB] text-[#664400]'
                  : 'border-[var(--veryhigh)] bg-[#FCE8E8] text-[#8C1616]';

            return (
              <div
                key={step.id}
                style={{
                  top: `${pt.y}px`,
                  left: `${(pt.x / svgWidth) * 100}%`,
                  transform: 'translate(-50%, -50%)',
                }}
                className="absolute z-10 flex items-center"
              >
                {/* Circular Stop Button */}
                <div className="relative">
                  {isCurrent && (
                    <span
                      aria-hidden="true"
                      className="absolute -top-6 left-1/2 -translate-x-1/2 flex h-7 w-7 items-center justify-center rounded-full bg-[var(--ink)] text-[var(--highlight)] shadow-sm"
                    >
                      <MapPin className="h-4 w-4" strokeWidth={1.75} />
                    </span>
                  )}

                  <button
                    type="button"
                    onClick={() => setActiveStep(step)}
                    aria-label={`${step.displayDateShort}: ${step.title}`}
                    className={`flex h-14 w-14 items-center justify-center rounded-full border-2 transition-transform hover:scale-105 ${circleClass}`}
                  >
                    {isDone ? (
                      <Check className="h-6 w-6" strokeWidth={2.25} aria-hidden="true" />
                    ) : (
                      renderStepIcon(step.icon, 'h-6 w-6')
                    )}
                  </button>
                </div>

                {/* Date Sign + Title + Quick Done / Check Actions */}
                <div
                  className={`absolute top-1/2 -translate-y-1/2 w-48 sm:w-60 ${
                    alignRightCard ? 'left-16' : 'right-16 text-end'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setActiveStep(step)}
                    className="w-full rounded-[16px] border border-[var(--line)] bg-[var(--surface)] p-3 text-start shadow-sm transition-colors hover:border-[var(--ink)]"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <span className="inline-block rounded-lg bg-[var(--paper)] px-2 py-0.5 font-mono text-[14px] font-bold tabular-nums text-[var(--ink)]">
                        {step.displayDateShort}
                      </span>
                      {latestCheck && (
                        <span
                          className={`inline-flex items-center rounded-full border border-dashed px-2 py-0.5 text-[14px] font-bold ${stampBadgeStyle}`}
                        >
                          {latestCheck.trafficLight.light === 'green'
                            ? copy.verifyStep.stampChecked
                            : copy.verifyStep.stampAttention}
                        </span>
                      )}
                    </div>
                    <span className="mt-1 block text-[14px] font-bold leading-snug text-[var(--ink)] line-clamp-2">
                      {step.title}
                    </span>
                  </button>

                  <div
                    className={`mt-1.5 flex flex-wrap items-center gap-1.5 ${
                      alignRightCard ? 'justify-start' : 'justify-end'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => toggleDone(step.id)}
                      className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-2.5 py-1 text-[14px] font-bold transition-colors ${
                        isDone
                          ? 'border-[var(--low)] bg-[#E6F5EE] text-[#145338]'
                          : 'border-[var(--line)] bg-[var(--paper)] text-[var(--ink)] hover:border-[var(--ink)]'
                      }`}
                    >
                      <CheckCircle2 className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                      <span>{isDone ? copy.completedLabel : copy.markAsDone}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        if (latestCheck) {
                          setSelectedVerifyRecord(latestCheck);
                        } else {
                          setVerifyTargetStep(step);
                        }
                      }}
                      className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-[var(--ink)] bg-[#FFF9DB] px-2.5 py-1 text-[14px] font-bold text-[var(--ink)] hover:bg-[var(--highlight)]"
                    >
                      <ShieldCheck className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                      <span>
                        {latestCheck
                          ? copy.verifyStep.viewResultBtn
                          : copy.verifyStep.checkReceivedBtn}
                      </span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Finish Flag */}
        <div className="mx-auto flex max-w-xs items-center justify-center gap-3 rounded-[16px] border border-[var(--low)] bg-[#E6F5EE] px-4 py-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--low)] text-white">
            <Flag className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
          </span>
          <div>
            <span className="block text-[14px] font-bold text-[#145338]">
              {copy.finishLabel}
            </span>
            <span className="block font-mono text-[16px] font-bold tabular-nums text-[var(--ink)]">
              {formatShortDate(answers.deadlineDate)}
            </span>
          </div>
        </div>
      </section>

      {/* Platforms Found Section */}
      <section aria-labelledby="platforms-heading" className="space-y-4">
        <h2 id="platforms-heading" className="text-[28px] font-bold leading-tight text-[var(--ink)]">
          {copy.platformsTitle}
        </h2>

        {result.usedCuratedFallback && (
          <div className="rounded-[16px] border border-[var(--moderate)] bg-[#FFF7DB] px-4 py-3 text-[15px] font-medium text-[#664400]">
            {platforms.length > 0 ? copy.fallbackNotice : copy.noPlatformsNotice}
          </div>
        )}

        {platforms.length > 0 && (
          <div className="grid gap-4 sm:grid-cols-2">
            {platforms.map((platform, idx) => (
              <article
                key={`${platform.sourceUrl}-${idx}`}
                className="ss-card flex flex-col justify-between gap-4 p-6"
              >
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-[20px] font-bold text-[var(--ink)]">
                      {platform.name}
                    </h3>
                    {renderTrustBadge(
                      platform.trustTier,
                      copy.tiers[platform.trustTier]
                    )}
                  </div>

                  <p className="font-mono text-[14px] text-[var(--muted)]">
                    {platform.officialDomain}
                  </p>

                  <p className="text-[16px] text-[var(--ink)] line-clamp-2">
                    {platform.whyItMatches}
                  </p>

                  {platform.concern && (
                    <span className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--moderate)] bg-[#FFF7DB] px-3 py-1.5 text-[14px] font-bold text-[#664400]">
                      <AlertTriangle className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                      <span>{platform.concern}</span>
                    </span>
                  )}
                </div>

                {isValidHttpsUrl(platform.sourceUrl) && (
                  <a
                    href={platform.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="ss-btn-primary inline-flex items-center justify-center gap-2 px-5 text-[16px] whitespace-nowrap"
                  >
                    <span>{copy.openOfficialSite}</span>
                    <ExternalLink className="h-5 w-5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  </a>
                )}
              </article>
            ))}
          </div>
        )}
      </section>

      <FooterDisclaimer
        label={copy.disclaimerLine}
        fullNote={copy.disclaimerLine}
      />
        </>
      )}

      {/* Bottom Sheet Modal for Selected Stop */}
      {activeStep && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#1C1917]/45 backdrop-blur-xs sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={activeStep.title}
          onClick={() => {
            stopSpeaking();
            setSheetSpeaking(false);
            setActiveStep(null);
          }}
        >
          <div
            dir={copy.dir}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-t-[24px] border border-[var(--line)] bg-[var(--surface)] p-6 pb-8 shadow-2xl sm:rounded-[24px] space-y-5 max-h-[88vh] overflow-y-auto"
          >
            <div className="mx-auto h-1.5 w-12 rounded-full bg-[var(--line)] sm:hidden" />

            {/* Sheet Header */}
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-[var(--line)] bg-[var(--paper)] text-[var(--ink)]">
                  {renderStepIcon(activeStep.icon, 'h-6 w-6')}
                </span>
                <div>
                  <span className="font-mono text-[14px] font-bold tabular-nums text-[var(--muted)]">
                    {activeStep.displayDateShort}
                  </span>
                  <h3 className="text-[20px] font-bold text-[var(--ink)]">
                    {activeStep.title}
                  </h3>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleSpeakSheet}
                  aria-label={sheetSpeaking ? copy.stopListening : copy.listen}
                  className={`flex min-h-[48px] min-w-[48px] items-center justify-center rounded-xl border transition-colors ${
                    sheetSpeaking
                      ? 'border-[var(--ink)] bg-[var(--highlight)] text-[var(--ink)]'
                      : 'border-[var(--line)] bg-[var(--paper)] text-[var(--ink)] hover:border-[var(--ink)]'
                  }`}
                >
                  {sheetSpeaking ? (
                    <VolumeX className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
                  ) : (
                    <Volume2 className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    stopSpeaking();
                    setSheetSpeaking(false);
                    setActiveStep(null);
                  }}
                  aria-label="Close"
                  className="flex min-h-[48px] min-w-[48px] items-center justify-center rounded-xl text-[var(--ink)] hover:bg-[var(--paper)]"
                >
                  <X className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* What You Need */}
            <div className="space-y-2.5">
              <h4 className="text-[14px] font-bold text-[var(--muted)]">
                {copy.whatYouNeed}
              </h4>
              <ul className="space-y-2">
                {activeStep.whatYouNeed.map((item) => (
                  <li
                    key={item}
                    className="flex items-center gap-3 rounded-[14px] border border-[var(--line)] bg-[var(--paper)] px-4 py-3 text-[15px] font-medium text-[var(--ink)]"
                  >
                    <CheckCircle2
                      className="h-5 w-5 shrink-0 text-[var(--low)]"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Linked Platform Card */}
            {activePlatform && (
              <div className="rounded-[16px] border border-[var(--line)] bg-[var(--paper)] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[14px] font-medium text-[var(--muted)]">
                    {copy.officialPortal}
                  </span>
                  {renderTrustBadge(
                    activePlatform.trustTier,
                    copy.tiers[activePlatform.trustTier]
                  )}
                </div>

                <div>
                  <p className="text-[17px] font-bold text-[var(--ink)]">
                    {activePlatform.name}
                  </p>
                  <p className="font-mono text-[14px] text-[var(--muted)]">
                    {activePlatform.officialDomain}
                  </p>
                </div>

                {activePlatform.concern && (
                  <span className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--moderate)] bg-[#FFF7DB] px-3 py-1.5 text-[14px] font-bold text-[#664400]">
                    <AlertTriangle className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                    <span>{activePlatform.concern}</span>
                  </span>
                )}

                {isValidHttpsUrl(activePlatform.sourceUrl) && (
                  <a
                    href={activePlatform.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="ss-btn-primary flex w-full items-center justify-center gap-2 px-4 text-[16px]"
                  >
                    <span>{copy.openOfficialSite}</span>
                    <ExternalLink className="h-5 w-5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  </a>
                )}
              </div>
            )}

            {/* Warning Sign Box */}
            <div className="rounded-[16px] border border-[var(--moderate)] bg-[#FFF7DB] p-4">
              <div className="flex items-start gap-3">
                <AlertTriangle
                  className="mt-0.5 h-5 w-5 shrink-0 text-[#664400]"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <div className="space-y-1">
                  <span className="block text-[14px] font-bold text-[#664400]">
                    {copy.warningLabel}
                  </span>
                  <p className="text-[15px] font-bold text-[var(--ink)]">
                    {activeStep.warningSign}
                  </p>
                </div>
              </div>
            </div>

            {/* Step Verification CTA */}
            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => {
                  const stepForCheck = activeStep;
                  stopSpeaking();
                  setSheetSpeaking(false);
                  setActiveStep(null);
                  setVerifyTargetStep(stepForCheck);
                }}
                className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-[14px] border border-[var(--ink)] bg-[var(--highlight)] px-4 text-[16px] font-bold text-[var(--ink)] transition-colors hover:bg-[#F5CC2E]"
              >
                <ShieldCheck className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
                <span>{copy.verifyStep.checkReceivedBtn}</span>
              </button>

              {latestRecordByStepId[activeStep.id] && (
                <button
                  type="button"
                  onClick={() => {
                    const rec = latestRecordByStepId[activeStep.id];
                    stopSpeaking();
                    setSheetSpeaking(false);
                    setActiveStep(null);
                    setSelectedVerifyRecord(rec);
                  }}
                  className="ss-btn-secondary flex min-h-[48px] w-full items-center justify-center gap-2 px-4 text-[15px]"
                >
                  <span>{copy.verifyStep.viewResultBtn}</span>
                </button>
              )}
            </div>

            {/* Mark As Done CTA */}
            <button
              type="button"
              onClick={() => toggleDone(activeStep.id)}
              className={`flex min-h-[52px] w-full items-center justify-center gap-2 rounded-[14px] border text-[16px] font-bold transition-colors ${
                doneIds[activeStep.id]
                  ? 'border-[var(--low)] bg-[var(--low)] text-white'
                  : 'border-[var(--ink)] bg-[var(--surface)] text-[var(--ink)] hover:bg-[var(--paper)]'
              }`}
            >
              <Check className="h-5 w-5" strokeWidth={2.25} aria-hidden="true" />
              <span>
                {doneIds[activeStep.id] ? copy.completedLabel : copy.markAsDone}
              </span>
            </button>
          </div>
        </div>
      )}

      {verifyTargetStep && (
        <StepVerifyInputSheet
          language={language}
          onLanguageChange={onLanguageChange}
          step={verifyTargetStep}
          platform={resolvePlatformForStep(verifyTargetStep)}
          goal={answers.goal}
          onClose={() => setVerifyTargetStep(null)}
          onSafetyHalt={() => {
            setVerifyTargetStep(null);
            onSafetyHalt();
          }}
          onResultReady={(record) => {
            setVerifyTargetStep(null);
            onAddVerificationRecord(record);
            setSelectedVerifyRecord(record);
          }}
        />
      )}
    </div>
  );
}
