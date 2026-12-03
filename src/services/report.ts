import { PATTERN_BY_ID } from '../patterns';
import { computeRiskScore, RISK_LEVEL_LABELS } from '../scoring';
import { stripUrlsAndPhones, truncateToWords } from '../validators';
import { VALID_VERIFY_CATEGORY_IDS } from '../verifySources';
import type { VerifyCategoryId } from '../verifySources';
import type {
  RiskLevel,
  RiskReport,
  ScoreBreakdown,
  SkepticChallenge,
  VerifiedFinding,
} from '../types/case';
import { ApiRequestError, postApiJson } from './apiClient';

export const REPORT_DISCLAIMER_LINE =
  'This is a risk assessment, not a verdict. If something feels wrong, trust that feeling and pause before paying or sharing anything.';

export interface GenerateRiskReportParams {
  caseText?: string;
  findings: VerifiedFinding[];
  challenges: SkepticChallenge[];
  scoreBreakdown: ScoreBreakdown;
  caseType: string;
  triagePatternIds: string[];
}

export interface RiskReportResponse {
  safetyHalt: boolean;
  scoreBreakdown: ScoreBreakdown;
  report: RiskReport;
}

const VALID_VERIFY_SET = new Set<string>(VALID_VERIFY_CATEGORY_IDS);

function deriveFallbackVerifyCategories(
  patternIds: string[],
  caseType: string
): VerifyCategoryId[] {
  const chosen: VerifyCategoryId[] = [];
  const add = (id: VerifyCategoryId) => {
    if (!chosen.includes(id) && chosen.length < 4) {
      chosen.push(id);
    }
  };

  for (const pid of patternIds) {
    if (pid === 'advance-fee-job-internship' || pid === 'investment-double-money') {
      add('check_company');
      add('check_bank_or_wallet_claim');
      add('check_phone_number');
    } else if (pid === 'fake-admission-scholarship') {
      add('check_university_or_degree');
      add('check_identity_document');
    } else if (pid === 'fake-bank-wallet-agent' || pid === 'fake-invoice-payment-redirection') {
      add('check_bank_or_wallet_claim');
      add('check_phone_number');
    } else if (
      pid === 'impersonation-friend-relative' ||
      pid === 'romance-relationship-financial-pressure'
    ) {
      add('check_phone_number');
      add('check_bank_or_wallet_claim');
    } else if (pid === 'sextortion-blackmail-threats') {
      add('report_cybercrime');
      add('check_phone_number');
    }
  }

  const lowerType = caseType.toLowerCase();
  if (lowerType.includes('job') || lowerType.includes('intern')) add('check_company');
  if (lowerType.includes('admission') || lowerType.includes('scholarship')) {
    add('check_university_or_degree');
  }
  if (
    lowerType.includes('threat') ||
    lowerType.includes('blackmail') ||
    lowerType.includes('extortion')
  ) {
    add('report_cybercrime');
  }

  if (chosen.length === 0) {
    add('check_phone_number');
    add('check_bank_or_wallet_claim');
    add('check_company');
  }

  return chosen.slice(0, 4);
}

function normalizeVerbStep(raw: string): string {
  const trimmed = truncateToWords(raw, 8);
  if (!trimmed) return '';
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
}

function mergePatternNextSteps(aiSteps: string[], matchedWhatToDo: string[]): string[] {
  const seen = new Set<string>();
  const combined: string[] = [];

  for (const step of [...aiSteps, ...matchedWhatToDo]) {
    const clean = normalizeVerbStep(step);
    if (!clean) continue;
    const key = clean.toLowerCase().slice(0, 32);
    if (seen.has(key)) continue;
    seen.add(key);
    combined.push(clean);
    if (combined.length >= 4) break;
  }

  return combined;
}

function buildFallbackReport(
  survivingFindings: VerifiedFinding[],
  riskLevel: RiskLevel,
  matchedWhatToDo: string[],
  patternIds: string[],
  caseType: string
): RiskReport {
  const levelLabel = RISK_LEVEL_LABELS[riskLevel].toLowerCase();
  const verifyCategories = deriveFallbackVerifyCategories(patternIds, caseType);

  const summaryRaw =
    survivingFindings.length > 0
      ? `Signals match ${levelLabel} risk patterns across ${survivingFindings.length} verified findings. Pause payments and verify through official sources first.`
      : 'No verified risk signals remained. Still confirm unfamiliar requests directly through trusted official channels.';

  const steps = mergePatternNextSteps([], matchedWhatToDo);

  return {
    plainSummary: truncateToWords(summaryRaw, 25),
    verifyCategories,
    whatWeCouldNotVerify: [
      'Sender identity and phone number ownership',
      'Company or institution legitimacy outside message text',
      'Bank or mobile wallet account ownership',
    ],
    suggestedNextSteps:
      steps.length >= 3
        ? steps
        : [
            'Pause any payment or fee transfer now',
            'Verify the sender through official saved channels',
            'Keep screenshots of messages and payment details',
            'Ask a trusted person to review this',
          ].slice(0, 4),
    disclaimerLine: REPORT_DISCLAIMER_LINE,
  };
}

/**
 * Requests authoritative score breakdown + Risk Report from POST /api/report.
 */
export async function generateRiskReport({
  caseText = '',
  findings,
  challenges,
  scoreBreakdown,
  caseType,
  triagePatternIds,
}: GenerateRiskReportParams): Promise<RiskReportResponse> {
  const challengeById = new Map<string, SkepticChallenge>(
    challenges.map((c) => [c.findingId, c])
  );

  const survivingFindings = findings.filter((finding) => {
    if (!finding.verified) return false;
    const verdict = challengeById.get(finding.id)?.verdict ?? 'stands';
    return verdict !== 'dismissed';
  });

  const patternIdSet = new Set<string>(triagePatternIds);
  for (const finding of survivingFindings) {
    if (finding.patternId) {
      patternIdSet.add(finding.patternId);
    }
  }

  const patternIds = Array.from(patternIdSet);
  const matchedPatterns = patternIds
    .map((id) => PATTERN_BY_ID[id])
    .filter((p): p is NonNullable<typeof p> => Boolean(p))
    .map((p) => ({
      id: p.id,
      name: p.name,
      description: p.description,
      whatToDo: p.whatToDo,
    }));

  const matchedWhatToDo = matchedPatterns.flatMap((p) => p.whatToDo);

  const survivingPayload = survivingFindings.map((f) => ({
    id: f.id,
    signal: f.signal,
    severity: f.severity,
    evidenceQuote: f.evidenceQuote,
    explanation: f.explanation,
    skepticVerdict: challengeById.get(f.id)?.verdict ?? 'stands',
    patternId: f.patternId,
  }));

  try {
    const payload = await postApiJson<{
      safetyHalt?: boolean;
      scoreBreakdown?: ScoreBreakdown | null;
      report?: Omit<RiskReport, 'disclaimerLine'> | null;
    }>(
      '/api/report',
      {
        caseText,
        findings,
        survivingFindings: survivingPayload,
        challenges,
        riskLevel: scoreBreakdown.finalLevel,
        caseType,
        triagePatternIds,
        matchedPatterns,
      },
      'Report generation failed.'
    );

    const authoritativeScoreBreakdown =
      payload.scoreBreakdown ??
      scoreBreakdown ??
      computeRiskScore(findings, challenges, caseText);

    if (payload.safetyHalt) {
      return {
        safetyHalt: true,
        scoreBreakdown: authoritativeScoreBreakdown,
        report: buildFallbackReport(
          survivingFindings,
          authoritativeScoreBreakdown.finalLevel,
          matchedWhatToDo,
          patternIds,
          caseType
        ),
      };
    }

    if (!payload.report) {
      throw new Error('Report generation failed.');
    }

    const aiReport = payload.report;
    const validCategories = Array.isArray(aiReport.verifyCategories)
      ? Array.from(
          new Set(
            aiReport.verifyCategories.filter(
              (id): id is VerifyCategoryId =>
                typeof id === 'string' && VALID_VERIFY_SET.has(id)
            )
          )
        ).slice(0, 4)
      : [];

    const verifyCategories =
      validCategories.length > 0
        ? validCategories
        : deriveFallbackVerifyCategories(patternIds, caseType);

    const sanitizedUnverified = Array.isArray(aiReport.whatWeCouldNotVerify)
      ? aiReport.whatWeCouldNotVerify
          .map((item) => truncateToWords(stripUrlsAndPhones(item), 10))
          .filter(Boolean)
          .slice(0, 4)
      : [];

    return {
      safetyHalt: false,
      scoreBreakdown: authoritativeScoreBreakdown,
      report: {
        plainSummary: truncateToWords(aiReport.plainSummary || '', 25),
        verifyCategories,
        whatWeCouldNotVerify:
          sanitizedUnverified.length > 0
            ? sanitizedUnverified
            : buildFallbackReport(
                survivingFindings,
                authoritativeScoreBreakdown.finalLevel,
                matchedWhatToDo,
                patternIds,
                caseType
              ).whatWeCouldNotVerify,
        suggestedNextSteps: mergePatternNextSteps(
          Array.isArray(aiReport.suggestedNextSteps) ? aiReport.suggestedNextSteps : [],
          matchedWhatToDo
        ),
        disclaimerLine: REPORT_DISCLAIMER_LINE,
      },
    };
  } catch (err) {
    if (err instanceof ApiRequestError && err.status === 429) {
      throw err;
    }
    return {
      safetyHalt: false,
      scoreBreakdown,
      report: buildFallbackReport(
        survivingFindings,
        scoreBreakdown.finalLevel,
        matchedWhatToDo,
        patternIds,
        caseType
      ),
    };
  }
}
