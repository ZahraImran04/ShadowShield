import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  auth,
  db,
  ensureAnonymousAuth,
  handleFirestoreError,
  OperationType,
} from '../firebase';
import { redactSensitiveText, sanitizeFirestoreDocId } from '../privacy';
import type {
  Case,
  RiskLevel,
  ScoreBreakdown,
  SkepticChallenge,
  VerifiedFinding,
} from '../types/case';
import type {
  RoadmapStep,
  SafePathAnswers,
  SafePathFieldId,
  SafePathGoalId,
  SafePathLanguage,
  SafePathResult,
  StepVerificationRecord,
  TrafficLightColor,
  VettedPlatform,
} from '../types/safePath';
import type { VerifyCategoryId } from '../verifySources';

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

function computeExpiresAtTimestamp(): Timestamp {
  return Timestamp.fromMillis(Date.now() + THIRTY_DAYS_MS);
}

function toIsoDate(value: unknown): string {
  if (value && typeof (value as { toDate?: () => Date }).toDate === 'function') {
    return (value as { toDate: () => Date }).toDate().toISOString();
  }
  if (typeof value === 'string') return value;
  return new Date().toISOString();
}

function toMillis(value: unknown): number {
  if (value && typeof (value as { toMillis?: () => number }).toMillis === 'function') {
    return (value as { toMillis: () => number }).toMillis();
  }
  if (typeof value === 'string') {
    const parsed = Date.parse(value);
    return Number.isNaN(parsed) ? 0 : parsed;
  }
  return 0;
}

export interface SavedCaseItem {
  id: string;
  createdAtIso: string;
  expiresAtIso: string;
  caseType: string;
  riskLevel: RiskLevel;
  scoreBreakdown: ScoreBreakdown;
  findings: VerifiedFinding[];
  skepticVerdicts: SkepticChallenge[];
  extractedText: string | null;
  plainSummary: string;
  suggestedNextSteps: string[];
  verifyCategories: VerifyCategoryId[];
}

export interface SavedRoadmapItem {
  id: string;
  createdAtIso: string;
  expiresAtIso: string;
  goal: SafePathGoalId;
  field: SafePathFieldId;
  deadline: string;
  language: SafePathLanguage;
  platforms: VettedPlatform[];
  steps: Array<RoadmapStep & { done?: boolean }>;
  usedCuratedFallback: boolean;
}

export interface SavedCheckItem {
  id: string;
  roadmapId: string;
  stepId: string;
  stepTitle: string;
  stepIcon: StepVerificationRecord['stepIcon'];
  platformName: string;
  createdAtIso: string;
  expiresAtIso: string;
  trafficLight: {
    light: TrafficLightColor;
    verdictWord: string;
    reasonSummary: string;
    nothingToCompare: boolean;
    safetyNote: string;
  };
  checksSummary: {
    linkStatus: 'pass' | 'warn' | 'fail';
    linkReason: string;
    senderStatus: 'pass' | 'warn' | 'fail';
    senderReason: string;
    claimsSummaryReason: string;
    inputKind: 'text' | 'link' | 'screenshot';
    summarySixWords: string;
  };
}

export interface UserHistoryData {
  cases: SavedCaseItem[];
  roadmaps: SavedRoadmapItem[];
  checks: SavedCheckItem[];
}

/**
 * Saves an investigation case ONLY when saving is explicitly enabled.
 * Never saves screenshots/raw images. Redacts PII from extractedText and verified quotes.
 */
export async function saveCaseToHistory(
  activeCase: Case,
  saveEnabled: boolean
): Promise<string | null> {
  if (!saveEnabled || !activeCase.scoreBreakdown || !activeCase.riskReport) {
    return null;
  }

  const uid = await ensureAnonymousAuth();
  const docId = sanitizeFirestoreDocId(activeCase.id, 'case');
  const path = `cases/${docId}`;

  const verifiedOnlyFindings: VerifiedFinding[] = activeCase.findings
    .filter((f) => f.verified)
    .slice(0, 20)
    .map((f) => ({
      ...f,
      signal: redactSensitiveText(f.signal),
      evidenceQuote: redactSensitiveText(f.evidenceQuote),
      explanation: redactSensitiveText(f.explanation),
    }));

  const redactedVerdicts: SkepticChallenge[] = activeCase.skepticChallenges
    .slice(0, 20)
    .map((c) => ({
      ...c,
      innocentExplanation: redactSensitiveText(c.innocentExplanation),
      reasoning: redactSensitiveText(c.reasoning),
    }));

  const redactedScoreBreakdown: ScoreBreakdown = {
    rawScore: activeCase.scoreBreakdown.rawScore,
    computedLevelFromScore: activeCase.scoreBreakdown.computedLevelFromScore,
    finalLevel: activeCase.scoreBreakdown.finalLevel,
    contributions: activeCase.scoreBreakdown.contributions.slice(0, 20).map((c) => ({
      ...c,
      signal: redactSensitiveText(c.signal),
    })),
    redFlagFloorsApplied: activeCase.scoreBreakdown.redFlagFloorsApplied.slice(0, 5),
  };

  const payload: Record<string, unknown> = {
    id: docId,
    ownerUid: uid,
    createdAt: serverTimestamp(),
    expiresAt: computeExpiresAtTimestamp(),
    caseType: redactSensitiveText(activeCase.triage?.caseType || 'Message check').slice(0, 120),
    riskLevel: activeCase.scoreBreakdown.finalLevel,
    scoreBreakdown: redactedScoreBreakdown,
    findings: verifiedOnlyFindings,
    skepticVerdicts: redactedVerdicts,
    plainSummary: redactSensitiveText(activeCase.riskReport.plainSummary).slice(0, 400),
    suggestedNextSteps: activeCase.riskReport.suggestedNextSteps
      .slice(0, 4)
      .map((s) => redactSensitiveText(s)),
    verifyCategories: activeCase.riskReport.verifyCategories.slice(0, 4),
  };

  if (activeCase.extractedText && activeCase.extractedText.trim()) {
    payload.extractedText = redactSensitiveText(activeCase.extractedText.trim()).slice(
      0,
      20480
    );
  }

  try {
    await setDoc(doc(db, 'cases', docId), payload);
    return docId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

/**
 * Saves a Safe Path roadmap ONLY when saving is explicitly enabled.
 */
export async function saveRoadmapToHistory(
  roadmapId: string,
  answers: SafePathAnswers,
  result: SafePathResult,
  language: SafePathLanguage,
  doneIds: Record<string, boolean>,
  saveEnabled: boolean
): Promise<string | null> {
  if (!saveEnabled) return null;

  const uid = await ensureAnonymousAuth();
  const docId = sanitizeFirestoreDocId(roadmapId, 'rm');
  const path = `roadmaps/${docId}`;

  const stepsWithState = result.steps.slice(0, 10).map((s) => ({
    ...s,
    title: redactSensitiveText(s.title),
    whatYouNeed: s.whatYouNeed.map((item) => redactSensitiveText(item)),
    warningSign: redactSensitiveText(s.warningSign),
    done: Boolean(doneIds[s.id]),
  }));

  const safePlatforms = result.platforms.slice(0, 6).map((p) => ({
    name: redactSensitiveText(p.name),
    category: p.category,
    whyItMatches: redactSensitiveText(p.whyItMatches),
    officialDomain: p.officialDomain,
    sourceUrl: p.sourceUrl,
    usesHttps: p.usesHttps,
    domainClass: p.domainClass,
    matchesCurated: p.matchesCurated,
    isLookalike: p.isLookalike,
    isGrounded: p.isGrounded,
    trustTier: p.trustTier,
    ...(p.concern ? { concern: redactSensitiveText(p.concern) } : {}),
  }));

  const payload = {
    id: docId,
    ownerUid: uid,
    createdAt: serverTimestamp(),
    expiresAt: computeExpiresAtTimestamp(),
    goal: (answers.goal || 'job').slice(0, 40),
    field: (answers.field || 'other').slice(0, 40),
    deadline: (answers.deadlineDate || new Date().toISOString().slice(0, 10)).slice(0, 40),
    language,
    platforms: safePlatforms,
    steps: stepsWithState,
    usedCuratedFallback: Boolean(result.usedCuratedFallback),
  };

  try {
    await setDoc(doc(db, 'roadmaps', docId), payload);
    return docId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

/**
 * Updates step completion state inside an already-saved roadmap.
 * Strictly mutates ONLY `steps` to comply with Firestore security rules.
 */
export async function updateRoadmapStepsInHistory(
  roadmapId: string,
  steps: RoadmapStep[],
  doneIds: Record<string, boolean>,
  saveEnabled: boolean
): Promise<void> {
  if (!saveEnabled || !roadmapId) return;
  if (!auth.currentUser?.uid) return;

  const docId = sanitizeFirestoreDocId(roadmapId, 'rm');
  const path = `roadmaps/${docId}`;

  const stepsWithState = steps.slice(0, 10).map((s) => ({
    ...s,
    title: redactSensitiveText(s.title),
    whatYouNeed: s.whatYouNeed.map((item) => redactSensitiveText(item)),
    warningSign: redactSensitiveText(s.warningSign),
    done: Boolean(doneIds[s.id]),
  }));

  try {
    await updateDoc(doc(db, 'roadmaps', docId), {
      steps: stepsWithState,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

/**
 * Saves a step verification traffic-light summary linked to a saved roadmap.
 * Never saves raw screenshots or raw text.
 */
export async function saveStepCheckToHistory(
  roadmapId: string,
  record: StepVerificationRecord,
  saveEnabled: boolean
): Promise<string | null> {
  if (!saveEnabled || !roadmapId) return null;

  const uid = await ensureAnonymousAuth();
  const cleanRoadmapId = sanitizeFirestoreDocId(roadmapId, 'rm');
  const docId = sanitizeFirestoreDocId(record.id, 'chk');
  const path = `checks/${docId}`;

  const payload = {
    id: docId,
    ownerUid: uid,
    roadmapId: cleanRoadmapId,
    stepId: sanitizeFirestoreDocId(record.stepId, 'step'),
    stepTitle: redactSensitiveText(record.stepTitle).slice(0, 160),
    stepIcon: record.stepIcon.slice(0, 40),
    platformName: redactSensitiveText(record.platformName).slice(0, 160),
    createdAt: serverTimestamp(),
    expiresAt: computeExpiresAtTimestamp(),
    trafficLight: {
      light: record.trafficLight.light,
      verdictWord: redactSensitiveText(record.trafficLight.verdictWord).slice(0, 80),
      reasonSummary: redactSensitiveText(record.trafficLight.reasonSummary).slice(0, 160),
      nothingToCompare: Boolean(record.trafficLight.nothingToCompare),
      safetyNote: redactSensitiveText(record.trafficLight.safetyNote).slice(0, 160),
    },
    checksSummary: {
      linkStatus: record.linkResult.status,
      linkReason: redactSensitiveText(record.linkResult.reason).slice(0, 160),
      senderStatus: record.senderResult.status,
      senderReason: redactSensitiveText(record.senderResult.reason).slice(0, 160),
      claimsSummaryReason: redactSensitiveText(record.claimsSummaryReason).slice(0, 160),
      inputKind: record.inputKind,
      summarySixWords: redactSensitiveText(record.summarySixWords).slice(0, 120),
    },
  };

  try {
    await setDoc(doc(db, 'checks', docId), payload);
    return docId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function loadUserHistory(): Promise<UserHistoryData> {
  const uid = await ensureAnonymousAuth();
  const nowMs = Date.now();

  let casesSnap;
  try {
    casesSnap = await getDocs(query(collection(db, 'cases'), where('ownerUid', '==', uid)));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'cases');
  }

  let roadmapsSnap;
  try {
    roadmapsSnap = await getDocs(
      query(collection(db, 'roadmaps'), where('ownerUid', '==', uid))
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'roadmaps');
  }

  let checksSnap;
  try {
    checksSnap = await getDocs(query(collection(db, 'checks'), where('ownerUid', '==', uid)));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'checks');
  }

  const cases: SavedCaseItem[] = casesSnap.docs
    .map((d) => {
      const data = d.data();
      return {
        rawCreatedMs: toMillis(data.createdAt),
        rawExpiresMs: toMillis(data.expiresAt),
        item: {
          id: String(data.id || d.id),
          createdAtIso: toIsoDate(data.createdAt),
          expiresAtIso: toIsoDate(data.expiresAt),
          caseType: String(data.caseType || 'Message check'),
          riskLevel: (data.riskLevel as RiskLevel) || 'low',
          scoreBreakdown: data.scoreBreakdown as ScoreBreakdown,
          findings: Array.isArray(data.findings) ? (data.findings as VerifiedFinding[]) : [],
          skepticVerdicts: Array.isArray(data.skepticVerdicts)
            ? (data.skepticVerdicts as SkepticChallenge[])
            : [],
          extractedText: typeof data.extractedText === 'string' ? data.extractedText : null,
          plainSummary:
            typeof data.plainSummary === 'string'
              ? data.plainSummary
              : 'Saved risk assessment summary.',
          suggestedNextSteps: Array.isArray(data.suggestedNextSteps)
            ? (data.suggestedNextSteps as string[])
            : [],
          verifyCategories: Array.isArray(data.verifyCategories)
            ? (data.verifyCategories as VerifyCategoryId[])
            : [],
        },
      };
    })
    .filter((entry) => entry.rawExpiresMs === 0 || entry.rawExpiresMs > nowMs)
    .sort((a, b) => b.rawCreatedMs - a.rawCreatedMs)
    .map((entry) => entry.item);

  const roadmaps: SavedRoadmapItem[] = roadmapsSnap.docs
    .map((d) => {
      const data = d.data();
      return {
        rawCreatedMs: toMillis(data.createdAt),
        rawExpiresMs: toMillis(data.expiresAt),
        item: {
          id: String(data.id || d.id),
          createdAtIso: toIsoDate(data.createdAt),
          expiresAtIso: toIsoDate(data.expiresAt),
          goal: (data.goal as SafePathGoalId) || 'job',
          field: (data.field as SafePathFieldId) || 'other',
          deadline: String(data.deadline || ''),
          language: (data.language as SafePathLanguage) || 'en',
          platforms: Array.isArray(data.platforms) ? (data.platforms as VettedPlatform[]) : [],
          steps: Array.isArray(data.steps)
            ? (data.steps as Array<RoadmapStep & { done?: boolean }>)
            : [],
          usedCuratedFallback: Boolean(data.usedCuratedFallback),
        },
      };
    })
    .filter((entry) => entry.rawExpiresMs === 0 || entry.rawExpiresMs > nowMs)
    .sort((a, b) => b.rawCreatedMs - a.rawCreatedMs)
    .map((entry) => entry.item);

  const checks: SavedCheckItem[] = checksSnap.docs
    .map((d) => {
      const data = d.data();
      return {
        rawCreatedMs: toMillis(data.createdAt),
        rawExpiresMs: toMillis(data.expiresAt),
        item: {
          id: String(data.id || d.id),
          roadmapId: String(data.roadmapId || ''),
          stepId: String(data.stepId || ''),
          stepTitle: String(data.stepTitle || ''),
          stepIcon: (data.stepIcon as StepVerificationRecord['stepIcon']) || 'file-text',
          platformName: String(data.platformName || ''),
          createdAtIso: toIsoDate(data.createdAt),
          expiresAtIso: toIsoDate(data.expiresAt),
          trafficLight: data.trafficLight as SavedCheckItem['trafficLight'],
          checksSummary: data.checksSummary as SavedCheckItem['checksSummary'],
        },
      };
    })
    .filter((entry) => entry.rawExpiresMs === 0 || entry.rawExpiresMs > nowMs)
    .sort((a, b) => b.rawCreatedMs - a.rawCreatedMs)
    .map((entry) => entry.item);

  return { cases, roadmaps, checks };
}

/**
 * Deletes every saved document across cases, roadmaps, and checks owned by current user.
 */
export async function deleteAllUserData(): Promise<number> {
  const uid = auth.currentUser?.uid ?? (await ensureAnonymousAuth());
  let deletedCount = 0;

  const collectionsToClear = ['checks', 'cases', 'roadmaps'] as const;
  for (const colName of collectionsToClear) {
    let snap;
    try {
      snap = await getDocs(query(collection(db, colName), where('ownerUid', '==', uid)));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, colName);
    }

    for (const d of snap.docs) {
      const path = `${colName}/${d.id}`;
      try {
        await deleteDoc(doc(db, colName, d.id));
        deletedCount += 1;
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, path);
      }
    }
  }

  return deletedCount;
}

/**
 * Reconstructs a full Case object from a saved Firestore summary so the user can reopen RiskReportScreen.
 */
export function hydrateCaseFromSaved(saved: SavedCaseItem): Case {
  const quotesFallbackText = saved.findings.map((f) => f.evidenceQuote).join('\n\n');
  const displayCaseText = saved.extractedText || quotesFallbackText;

  return {
    id: saved.id,
    createdAt: saved.createdAtIso,
    inputText: displayCaseText,
    categoryHint: '',
    image: null,
    extractedText: saved.extractedText,
    caseText: displayCaseText,
    isExtractingText: false,
    status: 'report',
    safetyTriggerSource: null,
    triage: {
      caseType: saved.caseType,
      language: 'Saved',
      summary: saved.plainSummary,
      patternIds: [],
      urgencyLevel: saved.riskLevel === 'very_high' || saved.riskLevel === 'high' ? 'high' : 'low',
      crisisIndicators: false,
      missingInfoQuestions: [],
    },
    agentStates: {
      document_analyst: {
        agentId: 'document_analyst',
        name: 'Document Analyst',
        role: 'Checks wording, formatting, and missing details',
        status: 'done',
        findingCount: 0,
        errorMessage: null,
      },
      pressure_analyst: {
        agentId: 'pressure_analyst',
        name: 'Pressure Analyst',
        role: 'Spots urgency, secrecy, and emotional pressure',
        status: 'done',
        findingCount: 0,
        errorMessage: null,
      },
      payment_analyst: {
        agentId: 'payment_analyst',
        name: 'Payment Analyst',
        role: 'Reviews how money or codes are requested',
        status: 'done',
        findingCount: 0,
        errorMessage: null,
      },
      pattern_matcher: {
        agentId: 'pattern_matcher',
        name: 'Pattern Matcher',
        role: 'Matches signals against the 8-pattern library',
        status: 'done',
        findingCount: 0,
        errorMessage: null,
      },
    },
    rawFindings: [],
    findings: saved.findings,
    skepticChallenges: saved.skepticVerdicts,
    skepticUnavailableNotice: null,
    scoreBreakdown: saved.scoreBreakdown,
    riskReport: {
      plainSummary: saved.plainSummary,
      verifyCategories: saved.verifyCategories,
      whatWeCouldNotVerify: [
        'Original sender phone or domain outside saved summary',
        'Live account or portal status',
      ],
      suggestedNextSteps: saved.suggestedNextSteps,
      disclaimerLine:
        'This is a risk assessment, not a verdict. If something feels wrong, trust that feeling and pause before paying or sharing anything.',
    },
    isGeneratingReport: false,
    errorMessage: null,
  };
}

/**
 * Reconstructs StepVerificationRecord entries from saved Firestore checks.
 */
export function hydrateCheckFromSaved(saved: SavedCheckItem): StepVerificationRecord {
  return {
    id: saved.id,
    stepId: saved.stepId,
    stepTitle: saved.stepTitle,
    stepIcon: saved.stepIcon,
    platformName: saved.platformName,
    platformDomain: '',
    platformUrl: '',
    checkedAtIso: saved.createdAtIso,
    inputKind: saved.checksSummary.inputKind,
    caseText: '',
    extractedText: null,
    linkResult: {
      status: saved.checksSummary.linkStatus,
      reason: saved.checksSummary.linkReason,
      items: [],
    },
    senderResult: {
      status: saved.checksSummary.senderStatus,
      reason: saved.checksSummary.senderReason,
      emailsFound: [],
    },
    findings: [],
    claims: [],
    claimsSummaryReason: saved.checksSummary.claimsSummaryReason,
    skepticChallenges: [],
    trafficLight: {
      light: saved.trafficLight.light,
      verdictWord: saved.trafficLight.verdictWord,
      reasonSummary: saved.trafficLight.reasonSummary,
      nothingToCompare: saved.trafficLight.nothingToCompare,
      contributingChecks: [saved.trafficLight.reasonSummary],
      safetyNote: saved.trafficLight.safetyNote,
    },
    summarySixWords: saved.checksSummary.summarySixWords,
  };
}
