import React, { createContext, useContext, useRef, useState } from 'react';
import { checkSafetyGuard } from '../safety';
import { computeRiskScore } from '../scoring';
import { coordinateInvestigation } from '../services/coordinator';
import { triageCase } from '../services/gemini';
import { saveCaseToHistory } from '../services/historyDb';
import { createInitialAgentStates } from '../services/investigators';
import { generateRiskReport } from '../services/report';
import { runSkepticReview } from '../services/skeptic';
import { verifyAndDeduplicateFindings } from '../validators';
import type {
  Case,
  CaseCategoryOption,
  RawFinding,
  UploadedImage,
} from '../types/case';

interface CaseContextValue {
  activeCase: Case;
  saveToHistory: boolean;
  isSavingHistory: boolean;
  caseSavedId: string | null;
  saveHistoryError: string | null;
  setSaveToHistory: (enabled: boolean) => Promise<void>;
  setInputText: (text: string) => void;
  setCategoryHint: (category: CaseCategoryOption) => void;
  setImage: (image: UploadedImage | null) => void;
  applyDemoExample: (text: string, categoryHint: CaseCategoryOption) => void;
  openSavedCase: (savedCase: Case) => void;
  submitCase: () => Promise<void>;
  startInvestigation: () => Promise<void>;
  generateReport: () => Promise<void>;
  goBackToOverview: () => void;
  goBackToInvestigation: () => void;
  resetCase: () => void;
}

function createInitialCase(): Case {
  return {
    id: `case-${Date.now()}`,
    createdAt: new Date().toISOString(),
    inputText: '',
    categoryHint: '',
    image: null,
    extractedText: null,
    caseText: '',
    isExtractingText: false,
    status: 'intake',
    safetyTriggerSource: null,
    triage: null,
    agentStates: createInitialAgentStates(),
    rawFindings: [],
    findings: [],
    skepticChallenges: [],
    skepticUnavailableNotice: null,
    scoreBreakdown: null,
    riskReport: null,
    isGeneratingReport: false,
    errorMessage: null,
  };
}

const CaseContext = createContext<CaseContextValue | null>(null);

export function CaseProvider({ children }: { children: React.ReactNode }) {
  const [activeCase, setActiveCase] = useState<Case>(createInitialCase);
  const [saveToHistory, setSaveToHistoryState] = useState<boolean>(false);
  const [isSavingHistory, setIsSavingHistory] = useState<boolean>(false);
  const [caseSavedId, setCaseSavedId] = useState<string | null>(null);
  const [saveHistoryError, setSaveHistoryError] = useState<string | null>(null);

  const investigationRunIdRef = useRef(0);
  const saveToHistoryRef = useRef<boolean>(false);

  const persistCase = async (targetCase: Case) => {
    if (!targetCase.riskReport || !targetCase.scoreBreakdown) return;
    setIsSavingHistory(true);
    setSaveHistoryError(null);
    try {
      const savedId = await saveCaseToHistory(targetCase, true);
      if (savedId) {
        setCaseSavedId(savedId);
      }
    } catch (err) {
      setSaveHistoryError(
        err instanceof Error
          ? err.message
          : 'Could not save to history right now.'
      );
      setSaveToHistoryState(false);
      saveToHistoryRef.current = false;
    } finally {
      setIsSavingHistory(false);
    }
  };

  const setSaveToHistory = async (enabled: boolean) => {
    setSaveHistoryError(null);
    setSaveToHistoryState(enabled);
    saveToHistoryRef.current = enabled;

    if (enabled && activeCase.status === 'report' && activeCase.riskReport && !caseSavedId) {
      await persistCase(activeCase);
    }
  };

  const setInputText = (inputText: string) => {
    setCaseSavedId(null);
    setActiveCase((prev) => ({
      ...prev,
      inputText,
      extractedText: null,
      caseText: '',
      skepticChallenges: [],
      skepticUnavailableNotice: null,
      scoreBreakdown: null,
      riskReport: null,
      errorMessage: prev.status === 'error' ? null : prev.errorMessage,
      status: prev.status === 'error' ? 'intake' : prev.status,
    }));
  };

  const setCategoryHint = (categoryHint: CaseCategoryOption) => {
    setActiveCase((prev) => ({ ...prev, categoryHint }));
  };

  const setImage = (image: UploadedImage | null) => {
    setCaseSavedId(null);
    setActiveCase((prev) => ({
      ...prev,
      image,
      extractedText: null,
      caseText: '',
      skepticChallenges: [],
      skepticUnavailableNotice: null,
      scoreBreakdown: null,
      riskReport: null,
      errorMessage: prev.status === 'error' ? null : prev.errorMessage,
      status: prev.status === 'error' ? 'intake' : prev.status,
    }));
  };

  const applyDemoExample = (text: string, categoryHint: CaseCategoryOption) => {
    setCaseSavedId(null);
    setActiveCase((prev) => ({
      ...prev,
      inputText: text,
      categoryHint,
      extractedText: null,
      caseText: '',
      skepticChallenges: [],
      skepticUnavailableNotice: null,
      scoreBreakdown: null,
      riskReport: null,
      errorMessage: null,
      status: 'intake',
    }));
  };

  const openSavedCase = (savedCase: Case) => {
    investigationRunIdRef.current += 1;
    setActiveCase(savedCase);
    setCaseSavedId(savedCase.id);
    setSaveToHistoryState(true);
    saveToHistoryRef.current = true;
    setSaveHistoryError(null);
  };

  const submitCase = async () => {
    const trimmedText = activeCase.inputText.trim();
    if (!trimmedText && !activeCase.image) {
      setActiveCase((prev) => ({
        ...prev,
        status: 'error',
        errorMessage: 'Please paste a message or upload a screenshot before checking.',
      }));
      return;
    }

    const safetyCheck = checkSafetyGuard(trimmedText);
    if (safetyCheck.triggered) {
      setActiveCase((prev) => ({
        ...prev,
        status: 'safety_halt',
        safetyTriggerSource: 'local_guard',
        triage: null,
        errorMessage: null,
      }));
      return;
    }

    setActiveCase((prev) => ({
      ...prev,
      status: 'triaging',
      errorMessage: null,
      safetyTriggerSource: null,
    }));

    try {
      const result = await triageCase({
        text: trimmedText,
        categoryHint: activeCase.categoryHint,
        image: activeCase.image,
      });

      if (result.safetyHalt || result.triage?.crisisIndicators) {
        setActiveCase((prev) => ({
          ...prev,
          status: 'safety_halt',
          safetyTriggerSource: 'ai_triage',
          triage: null,
          errorMessage: null,
        }));
        return;
      }

      if (!result.triage) {
        throw new Error('No triage assessment was returned. Please try again.');
      }

      setCaseSavedId(null);
      setActiveCase((prev) => ({
        ...prev,
        status: 'overview',
        triage: result.triage,
        extractedText: null,
        caseText: trimmedText,
        agentStates: createInitialAgentStates(),
        rawFindings: [],
        findings: [],
        skepticChallenges: [],
        skepticUnavailableNotice: null,
        scoreBreakdown: null,
        riskReport: null,
        isGeneratingReport: false,
        errorMessage: null,
      }));
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Unable to review this submission right now. Please try again.';
      setActiveCase((prev) => ({
        ...prev,
        status: 'error',
        errorMessage: message,
      }));
    }
  };

  const startInvestigation = async () => {
    const runId = investigationRunIdRef.current + 1;
    investigationRunIdRef.current = runId;

    const snapshot = activeCase;

    if (snapshot.inputText.trim()) {
      const safetyCheck = checkSafetyGuard(snapshot.inputText);
      if (safetyCheck.triggered) {
        setActiveCase((prev) => ({
          ...prev,
          status: 'safety_halt',
          safetyTriggerSource: 'local_guard',
          errorMessage: null,
        }));
        return;
      }
    }

    setCaseSavedId(null);
    setActiveCase((prev) => ({
      ...prev,
      status: 'investigation',
      isExtractingText: Boolean(prev.image && prev.extractedText === null),
      agentStates: createInitialAgentStates(),
      rawFindings: [],
      findings: [],
      skepticChallenges: [],
      skepticUnavailableNotice: null,
      scoreBreakdown: null,
      riskReport: null,
      isGeneratingReport: false,
      errorMessage: null,
    }));

    let currentCaseText = snapshot.inputText.trim();

    try {
      await coordinateInvestigation({
        inputText: snapshot.inputText,
        categoryHint: snapshot.categoryHint,
        triageSummary: snapshot.triage?.summary,
        image: snapshot.image,
        existingExtractedText: snapshot.extractedText,
        callbacks: {
          onExtractionStart: () => {
            if (investigationRunIdRef.current !== runId) return;
            setActiveCase((prev) => ({ ...prev, isExtractingText: true }));
          },
          onCaseTextReady: (extractedText, caseText) => {
            if (investigationRunIdRef.current !== runId) return;
            currentCaseText = caseText;
            setActiveCase((prev) => ({
              ...prev,
              isExtractingText: false,
              extractedText,
              caseText,
            }));
          },
          onSafetyHalt: () => {
            if (investigationRunIdRef.current !== runId) return;
            setActiveCase((prev) => ({
              ...prev,
              isExtractingText: false,
              status: 'safety_halt',
              safetyTriggerSource: 'local_guard',
            }));
          },
          onAgentStatus: (agentId, status, findingCount, errorMessage) => {
            if (investigationRunIdRef.current !== runId) return;
            setActiveCase((prev) => ({
              ...prev,
              agentStates: {
                ...prev.agentStates,
                [agentId]: {
                  ...prev.agentStates[agentId],
                  status,
                  findingCount:
                    typeof findingCount === 'number'
                      ? findingCount
                      : prev.agentStates[agentId].findingCount,
                  errorMessage: errorMessage ?? null,
                },
              },
            }));
          },
          onAgentFindings: (_agentId, newFindings: RawFinding[]) => {
            if (investigationRunIdRef.current !== runId) return;
            setActiveCase((prev) => {
              const nextRaw = [...prev.rawFindings, ...newFindings];
              const textForValidation = prev.caseText || currentCaseText;
              const verified = verifyAndDeduplicateFindings(nextRaw, textForValidation);
              return {
                ...prev,
                rawFindings: nextRaw,
                findings: verified,
              };
            });
          },
        },
      });
    } catch (error) {
      if (investigationRunIdRef.current !== runId) return;
      const message =
        error instanceof Error
          ? error.message
          : 'Unable to run the investigation right now.';
      setActiveCase((prev) => ({
        ...prev,
        isExtractingText: false,
        errorMessage: message,
      }));
    }
  };

  const generateReport = async () => {
    const runId = investigationRunIdRef.current + 1;
    investigationRunIdRef.current = runId;

    const snapshot = activeCase;
    const caseText = snapshot.caseText || snapshot.inputText.trim();

    if (checkSafetyGuard(caseText).triggered || snapshot.triage?.crisisIndicators) {
      setActiveCase((prev) => ({
        ...prev,
        status: 'safety_halt',
        safetyTriggerSource: 'local_guard',
        isGeneratingReport: false,
      }));
      return;
    }

    if (snapshot.riskReport && snapshot.scoreBreakdown) {
      setActiveCase((prev) => ({ ...prev, status: 'report' }));
      return;
    }

    setActiveCase((prev) => ({
      ...prev,
      isGeneratingReport: true,
      errorMessage: null,
    }));

    try {
      const skepticResult = await runSkepticReview(caseText, snapshot.findings);
      if (investigationRunIdRef.current !== runId) return;

      if (skepticResult.safetyHalt) {
        setActiveCase((prev) => ({
          ...prev,
          status: 'safety_halt',
          safetyTriggerSource: 'local_guard',
          isGeneratingReport: false,
        }));
        return;
      }

      const clientScoreBreakdown = computeRiskScore(
        snapshot.findings,
        skepticResult.challenges,
        caseText
      );

      const reportResult = await generateRiskReport({
        caseText,
        findings: snapshot.findings,
        challenges: skepticResult.challenges,
        scoreBreakdown: clientScoreBreakdown,
        caseType: snapshot.triage?.caseType ?? 'Suspicious communication',
        triagePatternIds: snapshot.triage?.patternIds ?? [],
      });

      if (investigationRunIdRef.current !== runId) return;

      if (reportResult.safetyHalt) {
        setActiveCase((prev) => ({
          ...prev,
          status: 'safety_halt',
          safetyTriggerSource: 'local_guard',
          isGeneratingReport: false,
        }));
        return;
      }

      const completedCase: Case = {
        ...snapshot,
        status: 'report',
        skepticChallenges: skepticResult.challenges,
        skepticUnavailableNotice: skepticResult.unavailableNotice,
        scoreBreakdown: reportResult.scoreBreakdown,
        riskReport: reportResult.report,
        isGeneratingReport: false,
        errorMessage: null,
      };

      setActiveCase(completedCase);

      // Only write to Firestore when saving toggle is explicitly ON
      if (saveToHistoryRef.current) {
        void persistCase(completedCase);
      }
    } catch (error) {
      if (investigationRunIdRef.current !== runId) return;
      const message =
        error instanceof Error
          ? error.message
          : 'Unable to prepare the risk report right now.';
      setActiveCase((prev) => ({
        ...prev,
        isGeneratingReport: false,
        errorMessage: message,
      }));
    }
  };

  const goBackToOverview = () => {
    investigationRunIdRef.current += 1;
    setActiveCase((prev) => ({
      ...prev,
      status: prev.triage ? 'overview' : 'intake',
      isExtractingText: false,
      isGeneratingReport: false,
    }));
  };

  const goBackToInvestigation = () => {
    investigationRunIdRef.current += 1;
    setActiveCase((prev) => ({
      ...prev,
      status: 'investigation',
      isGeneratingReport: false,
    }));
  };

  const resetCase = () => {
    investigationRunIdRef.current += 1;
    setCaseSavedId(null);
    setSaveHistoryError(null);
    setSaveToHistoryState(false);
    saveToHistoryRef.current = false;
    setActiveCase(createInitialCase());
  };

  return (
    <CaseContext.Provider
      value={{
        activeCase,
        saveToHistory,
        isSavingHistory,
        caseSavedId,
        saveHistoryError,
        setSaveToHistory,
        setInputText,
        setCategoryHint,
        setImage,
        applyDemoExample,
        openSavedCase,
        submitCase,
        startInvestigation,
        generateReport,
        goBackToOverview,
        goBackToInvestigation,
        resetCase,
      }}
    >
      {children}
    </CaseContext.Provider>
  );
}

export function useCaseStore(): CaseContextValue {
  const ctx = useContext(CaseContext);
  if (!ctx) {
    throw new Error('useCaseStore must be used within a CaseProvider.');
  }
  return ctx;
}
