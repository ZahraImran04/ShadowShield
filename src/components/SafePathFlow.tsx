import { useRef, useState } from 'react';
import { Route, Search, ShieldCheck } from 'lucide-react';
import { SAFE_PATH_COPY } from '../i18n/safePathCopy';
import { checkSafetyGuard } from '../safety';
import { computePresetDeadlineIso } from '../safePathChecks';
import {
  saveRoadmapToHistory,
  saveStepCheckToHistory,
  updateRoadmapStepsInHistory,
  type SavedRoadmapItem,
} from '../services/historyDb';
import { runSafePathPipeline } from '../services/safePath';
import type {
  SafePathAnswers,
  SafePathLanguage,
  SafePathLoadingPhase,
  SafePathResult,
  SafePathStage,
  StepVerificationRecord,
} from '../types/safePath';
import { FooterDisclaimer, SkeletonCard } from './DesignPrimitives';
import { SafePathControls } from './SafePathControls';
import { SafePathRoadmap } from './SafePathRoadmap';
import { SafePathWizard } from './SafePathWizard';
import { SafetySupportCard } from './SafetySupportCard';

interface SafePathFlowProps {
  onExitHome: () => void;
  initialLanguage?: SafePathLanguage;
  initialSaved?: {
    roadmap: SavedRoadmapItem;
    checks: StepVerificationRecord[];
  } | null;
}

function createInitialAnswers(): SafePathAnswers {
  return {
    goal: null,
    field: null,
    deadlineDate: computePresetDeadlineIso('three_months'),
    deadlinePreset: 'three_months',
    city: 'Peshawar',
    educationLevel: null,
  };
}

function answersFromSavedRoadmap(saved: SavedRoadmapItem): SafePathAnswers {
  return {
    goal: saved.goal,
    field: saved.field,
    deadlineDate: saved.deadline || computePresetDeadlineIso('three_months'),
    deadlinePreset: null,
    city: 'Peshawar',
    educationLevel: null,
  };
}

function doneIdsFromSavedRoadmap(saved: SavedRoadmapItem): Record<string, boolean> {
  const map: Record<string, boolean> = {};
  for (const step of saved.steps) {
    if (step.done) {
      map[step.id] = true;
    }
  }
  return map;
}

export function SafePathFlow({
  onExitHome,
  initialLanguage = 'en',
  initialSaved = null,
}: SafePathFlowProps) {
  const [language, setLanguage] = useState<SafePathLanguage>(
    initialSaved?.roadmap.language ?? initialLanguage
  );
  const [wizardStep, setWizardStep] = useState<number>(1);
  const [answers, setAnswers] = useState<SafePathAnswers>(() =>
    initialSaved ? answersFromSavedRoadmap(initialSaved.roadmap) : createInitialAnswers()
  );
  const [stage, setStage] = useState<SafePathStage>(initialSaved ? 'roadmap' : 'wizard');
  const [loadingPhase, setLoadingPhase] = useState<SafePathLoadingPhase>('scout');
  const [result, setResult] = useState<SafePathResult | null>(() =>
    initialSaved
      ? {
          platforms: initialSaved.roadmap.platforms,
          steps: initialSaved.roadmap.steps,
          usedCuratedFallback: initialSaved.roadmap.usedCuratedFallback,
        }
      : null
  );
  const [doneIds, setDoneIds] = useState<Record<string, boolean>>(() =>
    initialSaved ? doneIdsFromSavedRoadmap(initialSaved.roadmap) : {}
  );
  const [verificationRecords, setVerificationRecords] = useState<StepVerificationRecord[]>(
    () => initialSaved?.checks ?? []
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [safetyHalt, setSafetyHalt] = useState<boolean>(false);

  const [roadmapId, setRoadmapId] = useState<string>(
    () => initialSaved?.roadmap.id ?? `rm-${Date.now()}`
  );
  const [saveToHistory, setSaveToHistory] = useState<boolean>(Boolean(initialSaved));
  const [isSavingHistory, setIsSavingHistory] = useState<boolean>(false);
  const [roadmapSaved, setRoadmapSaved] = useState<boolean>(Boolean(initialSaved));
  const [saveHistoryError, setSaveHistoryError] = useState<string | null>(null);
  const roadmapSavedRef = useRef<boolean>(Boolean(initialSaved));

  const copy = SAFE_PATH_COPY[language];

  const handleUpdateAnswers = (patch: Partial<SafePathAnswers>) => {
    setAnswers((prev) => ({ ...prev, ...patch }));
  };

  const persistRoadmapIfNeeded = async (
    targetId: string,
    targetAnswers: SafePathAnswers,
    targetResult: SafePathResult,
    targetDoneIds: Record<string, boolean>,
    targetRecords: StepVerificationRecord[]
  ): Promise<boolean> => {
    setIsSavingHistory(true);
    setSaveHistoryError(null);
    try {
      const savedDocId = await saveRoadmapToHistory(
        targetId,
        targetAnswers,
        targetResult,
        language,
        targetDoneIds,
        true
      );
      if (savedDocId) {
        roadmapSavedRef.current = true;
        setRoadmapSaved(true);
        for (const rec of targetRecords) {
          await saveStepCheckToHistory(savedDocId, rec, true);
        }
      }
      return true;
    } catch (err) {
      setSaveHistoryError(
        err instanceof Error ? err.message : 'Could not save to history right now.'
      );
      setSaveToHistory(false);
      return false;
    } finally {
      setIsSavingHistory(false);
    }
  };

  const handleToggleSaveHistory = async (enabled: boolean) => {
    setSaveHistoryError(null);
    setSaveToHistory(enabled);
    if (enabled && result && !roadmapSavedRef.current) {
      await persistRoadmapIfNeeded(
        roadmapId,
        answers,
        result,
        doneIds,
        verificationRecords
      );
    }
  };

  const handleToggleDone = (stepId: string) => {
    setDoneIds((prev) => {
      const next = { ...prev, [stepId]: !prev[stepId] };
      if (saveToHistory && roadmapSavedRef.current && result) {
        void updateRoadmapStepsInHistory(roadmapId, result.steps, next, true).catch(
          (err) => {
            setSaveHistoryError(
              err instanceof Error ? err.message : 'Could not update saved step.'
            );
          }
        );
      }
      return next;
    });
  };

  const handleAddVerificationRecord = (record: StepVerificationRecord) => {
    setVerificationRecords((prev) => [record, ...prev]);

    if (saveToHistory && result) {
      void (async () => {
        try {
          let currentId = roadmapId;
          if (!roadmapSavedRef.current) {
            const saved = await saveRoadmapToHistory(
              currentId,
              answers,
              result,
              language,
              doneIds,
              true
            );
            if (saved) {
              currentId = saved;
              roadmapSavedRef.current = true;
              setRoadmapSaved(true);
            }
          }
          await saveStepCheckToHistory(currentId, record, true);
        } catch (err) {
          setSaveHistoryError(
            err instanceof Error ? err.message : 'Could not save check result.'
          );
        }
      })();
    }
  };

  const handleStartOver = () => {
    setAnswers(createInitialAnswers());
    setWizardStep(1);
    setResult(null);
    setDoneIds({});
    setVerificationRecords([]);
    setErrorMessage(null);
    setSafetyHalt(false);
    setRoadmapId(`rm-${Date.now()}`);
    setSaveToHistory(false);
    setRoadmapSaved(false);
    roadmapSavedRef.current = false;
    setSaveHistoryError(null);
    setStage('wizard');
  };

  const handleSubmitPath = async () => {
    if (answers.city.trim() && checkSafetyGuard(answers.city).triggered) {
      setSafetyHalt(true);
      return;
    }

    setStage('loading');
    setLoadingPhase('scout');
    setErrorMessage(null);

    try {
      const response = await runSafePathPipeline(answers, language, (phase) => {
        setLoadingPhase(phase);
      });

      if (response.safetyHalt) {
        setSafetyHalt(true);
        return;
      }

      if (!response.result) {
        throw new Error('Could not generate your Safe Path right now.');
      }

      const freshId = `rm-${Date.now()}`;
      setRoadmapId(freshId);
      setDoneIds({});
      setRoadmapSaved(false);
      roadmapSavedRef.current = false;
      setResult(response.result);
      setStage('roadmap');
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Something went wrong. Please retry.'
      );
      setStage('error');
    }
  };

  if (safetyHalt) {
    return (
      <SafetySupportCard
        onStartOver={() => {
          handleStartOver();
          onExitHome();
        }}
      />
    );
  }

  if (stage === 'loading') {
    const phases: Array<{
      id: SafePathLoadingPhase;
      label: string;
      Icon: typeof Search;
    }> = [
      { id: 'scout', label: copy.loadingScout, Icon: Search },
      { id: 'authenticity', label: copy.loadingAuthenticity, Icon: ShieldCheck },
      { id: 'planner', label: copy.loadingPlanner, Icon: Route },
    ];
    const currentIndex = phases.findIndex((p) => p.id === loadingPhase);

    return (
      <div dir={copy.dir} className="mx-auto max-w-[1040px] space-y-6 ss-fade-up">
        <SafePathControls
          language={language}
          onLanguageChange={setLanguage}
          speechText={`${copy.loadingTitle}. ${phases[currentIndex]?.label ?? ''}`}
          onHome={onExitHome}
        />

        <section className="ss-card mx-auto max-w-2xl p-6 sm:p-8 space-y-6">
          <h1 className="text-center text-[28px] font-extrabold text-[var(--ink)]">
            {copy.loadingTitle}
          </h1>

          <div className="space-y-3">
            {phases.map(({ id, label, Icon }, idx) => {
              const isActive = idx === currentIndex;
              const isDone = idx < currentIndex;
              return (
                <div
                  key={id}
                  className={`flex items-center gap-3 rounded-[16px] border p-4 ${
                    isActive
                      ? 'border-[var(--ink)] bg-[#FFF9DB] text-[var(--ink)]'
                      : isDone
                        ? 'border-[var(--low)] bg-[#E6F5EE] text-[#145338]'
                        : 'border-[var(--line)] bg-[var(--paper)] text-[var(--muted)]'
                  }`}
                >
                  <Icon className="h-5 w-5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span className="text-[16px] font-bold">{label}</span>
                </div>
              );
            })}
          </div>
        </section>

        <div className="mx-auto max-w-2xl">
          <SkeletonCard rows={2} />
        </div>

        <FooterDisclaimer
          label={copy.disclaimerLine}
          fullNote={copy.disclaimerLine}
        />
      </div>
    );
  }

  if (stage === 'error') {
    return (
      <div dir={copy.dir} className="mx-auto max-w-[1040px] space-y-6 ss-fade-up">
        <SafePathControls
          language={language}
          onLanguageChange={setLanguage}
          speechText={errorMessage || copy.retry}
          onBack={() => setStage('wizard')}
          onHome={onExitHome}
        />

        <section className="ss-card mx-auto max-w-2xl p-6 sm:p-8 text-center space-y-5">
          <p className="text-[17px] font-bold text-[#664400]">
            {errorMessage || copy.retry}
          </p>
          <button
            type="button"
            onClick={() => void handleSubmitPath()}
            className="ss-btn-primary inline-flex items-center justify-center px-7 text-[17px]"
          >
            {copy.retry}
          </button>
        </section>

        <FooterDisclaimer
          label={copy.disclaimerLine}
          fullNote={copy.disclaimerLine}
        />
      </div>
    );
  }

  if (stage === 'roadmap' && result) {
    return (
      <SafePathRoadmap
        language={language}
        onLanguageChange={setLanguage}
        answers={answers}
        result={result}
        doneIds={doneIds}
        onToggleDone={handleToggleDone}
        saveToHistory={saveToHistory}
        isSavingHistory={isSavingHistory}
        roadmapSaved={roadmapSaved}
        saveHistoryError={saveHistoryError}
        onToggleSaveHistory={(next) => void handleToggleSaveHistory(next)}
        verificationRecords={verificationRecords}
        onAddVerificationRecord={handleAddVerificationRecord}
        onSafetyHalt={() => setSafetyHalt(true)}
        onStartOver={handleStartOver}
        onExitHome={onExitHome}
      />
    );
  }

  return (
    <SafePathWizard
      language={language}
      onLanguageChange={setLanguage}
      step={wizardStep}
      onStepChange={setWizardStep}
      answers={answers}
      onUpdateAnswers={handleUpdateAnswers}
      onSubmitPath={() => void handleSubmitPath()}
      onExitHome={onExitHome}
    />
  );
}
