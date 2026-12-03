import type { VerifiedFinding } from './types/case';
import type {
  ClaimCheckItem,
  LinkInspectorResult,
  SafePathGoalId,
  SenderCheckResult,
  StepSkepticChallenge,
  TrafficLightResult,
} from './types/safePath';

function hasAdvancePaymentDemand(
  caseText: string,
  survivingFindings: VerifiedFinding[],
  goal: SafePathGoalId | null
): boolean {
  const lower = caseText.toLowerCase();

  const hasOutcomeContext =
    goal === 'job' ||
    goal === 'internship' ||
    goal === 'admission' ||
    goal === 'scholarship' ||
    /\b(job|offer|internship|admission|scholarship|seat|interview|joining|onboarding|shortlist|appointment|selection)\b/i.test(
      lower
    );

  const findingShowsPayment = survivingFindings.some((f) => {
    if (f.patternId === 'advance-fee-job-internship' || f.patternId === 'fake-admission-scholarship') {
      return true;
    }
    const text = `${f.signal} ${f.explanation} ${f.evidenceQuote}`.toLowerCase();
    return (
      f.agentIds.includes('payment_analyst') &&
      /\b(fee|registration|deposit|charges|transfer|pay|payment|easypaisa|jazzcash|nayapay|sadapay|advance|upfront|rs\.?|pkr|rupees)\b/i.test(
        text
      )
    );
  });

  if (findingShowsPayment && hasOutcomeContext) {
    return true;
  }

  const directFeeDemand =
    /\b(?:pay|send|transfer|deposit|submit)\b[\s\S]{0,60}\b(?:rs\.?|pkr|rupees|fee|registration|deposit|charges|easypaisa|jazzcash|nayapay|sadapay)\b/i.test(
      lower
    ) ||
    /\b(?:rs\.?|pkr)\s*[\d,]{2,}\b[\s\S]{0,60}\b(?:fee|registration|processing|security|deposit|before|job|offer|admission|scholarship|internship|joining|seat)\b/i.test(
      lower
    ) ||
    /\b(?:registration|processing|security|joining|admission|verification)\s+fee\b/i.test(lower);

  return directFeeDemand && hasOutcomeContext;
}

function hasOtpPinCodeRequest(
  caseText: string,
  survivingFindings: VerifiedFinding[]
): boolean {
  const otpPattern =
    /\b(otp|mpin|atm pin|pin code|cvv|verification code|one-time password|security code|passcode|account code)\b/i;

  if (otpPattern.test(caseText)) {
    return true;
  }

  return survivingFindings.some((f) => {
    if (f.patternId === 'fake-bank-wallet-agent') return true;
    return otpPattern.test(`${f.signal} ${f.explanation} ${f.evidenceQuote}`);
  });
}

export interface ComputeTrafficLightInput {
  caseText: string;
  goal: SafePathGoalId | null;
  linkResult: LinkInspectorResult;
  senderResult: SenderCheckResult;
  findings: VerifiedFinding[];
  claims: ClaimCheckItem[];
  skepticChallenges: StepSkepticChallenge[];
}

/**
 * Pure-code deterministic Traffic Light verdict engine (no Gemini).
 * Green never means "safe" — always advises confirming on the official site.
 */
export function computeStepTrafficLight(
  input: ComputeTrafficLightInput
): TrafficLightResult {
  const challengeById = new Map<string, StepSkepticChallenge>(
    input.skepticChallenges.map((c) => [c.targetId, c])
  );

  const verifiedFindings = input.findings.filter((f) => f.verified);
  const survivingFindings = verifiedFindings.filter((f) => {
    const c = challengeById.get(f.id);
    return !c || c.verdict !== 'dismissed';
  });

  const survivingDiffersClaims = input.claims.filter((claim) => {
    if (claim.result !== 'differs') return false;
    const c = challengeById.get(claim.id);
    return !c || c.verdict !== 'dismissed';
  });

  const matchesCount = input.claims.filter((c) => c.result === 'matches').length;
  const cannotConfirmCount = input.claims.filter((c) => c.result === 'cannot_confirm').length;

  const paymentBeforeOutcome = hasAdvancePaymentDemand(
    input.caseText,
    survivingFindings,
    input.goal
  );
  const otpRequested = hasOtpPinCodeRequest(input.caseText, survivingFindings);

  const contributingChecks: string[] = [];

  if (input.linkResult.status === 'fail') {
    contributingChecks.push(`Link: ${input.linkResult.reason}`);
  }
  if (input.senderResult.status === 'fail') {
    contributingChecks.push(`Sender: ${input.senderResult.reason}`);
  }
  if (paymentBeforeOutcome) {
    contributingChecks.push('Payment requested before outcome');
  }
  if (otpRequested) {
    contributingChecks.push('OTP, PIN, or code requested');
  }
  if (survivingDiffersClaims.length >= 2) {
    contributingChecks.push(`${survivingDiffersClaims.length} claims differ from official site`);
  }

  // RED ("Stop and check")
  if (
    input.linkResult.status === 'fail' ||
    input.senderResult.status === 'fail' ||
    paymentBeforeOutcome ||
    otpRequested ||
    survivingDiffersClaims.length >= 2
  ) {
    return {
      light: 'red',
      verdictWord: 'Stop and check',
      reasonSummary: contributingChecks[0] ?? 'High-risk signals found',
      nothingToCompare: false,
      contributingChecks,
      safetyNote: 'Still confirm on the official site.',
    };
  }

  // Gather AMBER triggers
  if (input.linkResult.status === 'warn') {
    contributingChecks.push(`Link: ${input.linkResult.reason}`);
  }
  if (input.senderResult.status === 'warn') {
    contributingChecks.push(`Sender: ${input.senderResult.reason}`);
  }
  if (survivingDiffersClaims.length === 1) {
    contributingChecks.push('1 claim differs from official site');
  }
  if (survivingFindings.some((f) => f.severity !== 'low')) {
    contributingChecks.push(survivingFindings[0].signal);
  }

  const totalClaims = input.claims.length;
  const moreThanHalfUnconfirmed = totalClaims > 0 && cannotConfirmCount > totalClaims / 2;
  if (moreThanHalfUnconfirmed) {
    contributingChecks.push('Most claims could not be confirmed');
  }

  const hasAnyWarnOrFinding =
    input.linkResult.status === 'warn' ||
    input.senderResult.status === 'warn' ||
    survivingDiffersClaims.length > 0 ||
    moreThanHalfUnconfirmed ||
    survivingFindings.length > 0;

  // Never show GREEN if nothing could be compared
  if (totalClaims === 0 || matchesCount === 0) {
    const nothingToCompare = !hasAnyWarnOrFinding;
    if (nothingToCompare) {
      contributingChecks.push('Nothing to compare yet');
    }
    return {
      light: 'amber',
      verdictWord: 'Check more',
      reasonSummary: nothingToCompare
        ? 'Nothing to compare yet'
        : contributingChecks[0] ?? 'Check more details first',
      nothingToCompare,
      contributingChecks,
      safetyNote: 'Still confirm on the official site.',
    };
  }

  if (hasAnyWarnOrFinding) {
    return {
      light: 'amber',
      verdictWord: 'Check more',
      reasonSummary: contributingChecks[0] ?? 'Some details need checking',
      nothingToCompare: false,
      contributingChecks,
      safetyNote: 'Still confirm on the official site.',
    };
  }

  // GREEN ("Matches what we found") — only when no warns, no fails, and >= 1 matching grounded claim
  contributingChecks.push(`${matchesCount} official detail${matchesCount === 1 ? '' : 's'} matched`);
  return {
    light: 'green',
    verdictWord: 'Matches what we found',
    reasonSummary: 'Details match official site',
    nothingToCompare: false,
    contributingChecks,
    safetyNote: 'Still confirm on the official site.',
  };
}
