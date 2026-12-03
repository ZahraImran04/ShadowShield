import type {
  FindingSeverity,
  RedFlagFloorRule,
  RiskLevel,
  ScoreBreakdown,
  ScoreContribution,
  SkepticChallenge,
  SkepticVerdict,
  VerifiedFinding,
} from './types/case';

/**
 * Single tunable scoring configuration object.
 * Changing thresholds or weights here adjusts computed risk levels with no other code changes.
 */
export const RISK_SCORING_CONFIG = {
  severityWeights: {
    low: 1,
    medium: 3,
    high: 5,
  } as Record<FindingSeverity, number>,
  verdictMultipliers: {
    stands: 1,
    weakened: 0.5,
    dismissed: 0,
  } as Record<SkepticVerdict, number>,
  corroborationBonusMultiplier: 1.25,
  corroborationMinAgents: 2,
  levelThresholds: {
    veryHighMinScore: 30,
    highMinScore: 18,
    moderateMinScore: 6,
  },
};

const RISK_LEVEL_RANK: Record<RiskLevel, number> = {
  low: 1,
  moderate: 2,
  high: 3,
  very_high: 4,
};

export const RISK_LEVEL_LABELS: Record<RiskLevel, string> = {
  low: 'Low',
  moderate: 'Moderate',
  high: 'High',
  very_high: 'Very high',
};

export function mapScoreToRiskLevel(
  rawScore: number,
  config = RISK_SCORING_CONFIG
): RiskLevel {
  if (rawScore >= config.levelThresholds.veryHighMinScore) {
    return 'very_high';
  }
  if (rawScore >= config.levelThresholds.highMinScore) {
    return 'high';
  }
  if (rawScore >= config.levelThresholds.moderateMinScore) {
    return 'moderate';
  }
  return 'low';
}

function roundToTwo(value: number): number {
  return Math.round(value * 100) / 100;
}

function evaluateRedFlagFloors(
  survivingFindings: VerifiedFinding[],
  caseText: string
): RedFlagFloorRule[] {
  const rules: RedFlagFloorRule[] = [];
  const lowerCaseText = caseText.toLowerCase();

  const hasJobOrAdmissionContext =
    /\b(job|internship|shortlisted|hiring|salary|stipend|admission|scholarship|university|onboarding|joining|seat|candidate)\b/i.test(
      lowerCaseText
    );

  // Rule 1: Payment demanded before a promised job or admission
  const advanceJobAdmissionMatch = survivingFindings.find((finding) => {
    if (
      finding.patternId === 'advance-fee-job-internship' ||
      finding.patternId === 'fake-admission-scholarship'
    ) {
      return true;
    }
    const combined = `${finding.signal} ${finding.explanation} ${finding.evidenceQuote}`.toLowerCase();
    const mentionsFeeOrPayment =
      /\b(fee|registration|deposit|charges|transfer|pay|payment|easypaisa|jazzcash|advance|upfront)\b/i.test(
        combined
      );
    const mentionsJobOrAdmission =
      /\b(job|internship|admission|scholarship|onboarding|joining|seat|offer|university|stipend)\b/i.test(
        combined
      );
    return mentionsFeeOrPayment && (mentionsJobOrAdmission || hasJobOrAdmissionContext);
  });

  if (advanceJobAdmissionMatch) {
    rules.push({
      id: 'advance_payment_job_admission',
      label: 'A payment demanded before a promised job or admission',
      matchedFindingId: advanceJobAdmissionMatch.id,
    });
  }

  // Rule 2: Request for OTP, PIN, or account codes
  const otpPinMatch = survivingFindings.find((finding) => {
    if (finding.patternId === 'fake-bank-wallet-agent') {
      return true;
    }
    const combined = `${finding.signal} ${finding.explanation} ${finding.evidenceQuote}`.toLowerCase();
    return /\b(otp|mpin|atm pin|pin code|cvv|verification code|one-time password|account code|passcode|security code)\b/i.test(
      combined
    );
  });

  if (otpPinMatch) {
    rules.push({
      id: 'otp_pin_account_codes',
      label: 'A request for OTP, PIN, or account codes',
      matchedFindingId: otpPinMatch.id,
    });
  }

  // Rule 3: A threat combined with a payment demand
  const threatFinding = survivingFindings.find((finding) => {
    if (finding.patternId === 'sextortion-blackmail-threats') {
      return true;
    }
    const combined = `${finding.signal} ${finding.explanation} ${finding.evidenceQuote}`.toLowerCase();
    return /\b(threat|blackmail|extortion|private photos|private images|leak|expose|share.*contacts|relatives|send everything)\b/i.test(
      combined
    );
  });

  const paymentDemandFinding = survivingFindings.find((finding) => {
    const combined = `${finding.signal} ${finding.explanation} ${finding.evidenceQuote}`.toLowerCase();
    return /\b(pay|payment|send|transfer|money|account|rs\.?|pkr|wallet|fee|within\s+\d+\s+hours?)\b/i.test(
      combined
    );
  });

  if (threatFinding && (paymentDemandFinding || /\b(rs\.?|pkr|money|send|pay|account)\b/i.test(lowerCaseText))) {
    rules.push({
      id: 'threat_combined_with_payment',
      label: 'A threat combined with a payment demand',
      matchedFindingId: threatFinding.id,
    });
  }

  return rules;
}

/**
 * Computes the deterministic risk score and final level purely in code from
 * verified findings, skeptic verdicts, and red-flag floor rules.
 */
export function computeRiskScore(
  findings: VerifiedFinding[],
  challenges: SkepticChallenge[],
  caseText: string,
  config = RISK_SCORING_CONFIG
): ScoreBreakdown {
  const challengeByFindingId = new Map<string, SkepticChallenge>(
    challenges.map((c) => [c.findingId, c])
  );

  // Exclude unverified findings from scoring
  const verifiedFindings = findings.filter((f) => f.verified);

  const contributions: ScoreContribution[] = verifiedFindings.map((finding) => {
    const challenge = challengeByFindingId.get(finding.id);
    const verdict: SkepticVerdict = challenge?.verdict ?? 'stands';
    const severityWeight = config.severityWeights[finding.severity];
    const verdictMultiplier = config.verdictMultipliers[verdict];
    const corroborationBonus =
      finding.agentIds.length >= config.corroborationMinAgents
        ? config.corroborationBonusMultiplier
        : 1;

    const finalWeight = roundToTwo(
      severityWeight * finding.confidence * verdictMultiplier * corroborationBonus
    );

    return {
      findingId: finding.id,
      signal: finding.signal,
      severity: finding.severity,
      severityWeight,
      confidence: roundToTwo(finding.confidence),
      verdict,
      verdictMultiplier,
      corroborationBonus,
      agentIds: finding.agentIds,
      finalWeight,
    };
  });

  const rawScore = roundToTwo(
    contributions.reduce((sum, item) => sum + item.finalWeight, 0)
  );

  const computedLevelFromScore = mapScoreToRiskLevel(rawScore, config);

  const survivingFindings = verifiedFindings.filter((finding) => {
    const verdict = challengeByFindingId.get(finding.id)?.verdict ?? 'stands';
    return verdict !== 'dismissed';
  });

  const redFlagFloorsApplied = evaluateRedFlagFloors(survivingFindings, caseText);

  let finalLevel = computedLevelFromScore;
  if (
    redFlagFloorsApplied.length > 0 &&
    RISK_LEVEL_RANK[finalLevel] < RISK_LEVEL_RANK.high
  ) {
    finalLevel = 'high';
  }

  return {
    rawScore,
    computedLevelFromScore,
    finalLevel,
    contributions,
    redFlagFloorsApplied,
  };
}
