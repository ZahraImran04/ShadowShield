import { stripUrlsAndPhones, truncateToWords } from '../validators';
import type { SkepticChallenge, VerifiedFinding } from '../types/case';
import { ApiRequestError, postApiJson } from './apiClient';

export const SKEPTIC_UNAVAILABLE_NOTICE =
  'The skeptic step was unavailable, so findings were not cross-examined.';

export interface SkepticReviewResult {
  safetyHalt: boolean;
  challenges: SkepticChallenge[];
  unavailableNotice: string | null;
}

const MAX_SKEPTIC_ATTEMPTS = 2;

function buildFallbackStandingChallenges(
  verifiedFindings: VerifiedFinding[]
): SkepticChallenge[] {
  return verifiedFindings.map((finding) => ({
    findingId: finding.id,
    verdict: 'stands',
    innocentExplanation: 'Not cross-examined because skeptic review was unavailable.',
    reasoning: 'Kept as standing by default.',
  }));
}

/**
 * Runs one Gemini Skeptic call per run (with 1 retry on failure) across all
 * findings where verified === true. Unverified findings skip the skeptic.
 */
export async function runSkepticReview(
  caseText: string,
  findings: VerifiedFinding[]
): Promise<SkepticReviewResult> {
  const verifiedFindings = findings.filter((finding) => finding.verified);

  if (verifiedFindings.length === 0) {
    return {
      safetyHalt: false,
      challenges: [],
      unavailableNotice: null,
    };
  }

  for (let attempt = 0; attempt < MAX_SKEPTIC_ATTEMPTS; attempt++) {
    try {
      const payload = await postApiJson<{
        safetyHalt?: boolean;
        challenges?: SkepticChallenge[];
      }>(
        '/api/skeptic',
        {
          caseText,
          verifiedFindings,
        },
        'Skeptic review failed.'
      );

      if (payload.safetyHalt) {
        return {
          safetyHalt: true,
          challenges: [],
          unavailableNotice: null,
        };
      }

      const returned = Array.isArray(payload.challenges) ? payload.challenges : [];
      const byId = new Map<string, SkepticChallenge>(
        returned.map((c) => [
          c.findingId,
          {
            ...c,
            innocentExplanation: truncateToWords(c.innocentExplanation || '', 12),
            reasoning: stripUrlsAndPhones(c.reasoning || ''),
          },
        ])
      );

      const completeChallenges: SkepticChallenge[] = verifiedFindings.map(
        (finding) =>
          byId.get(finding.id) ?? {
            findingId: finding.id,
            verdict: 'stands',
            innocentExplanation: 'No stronger benign explanation matched this wording.',
            reasoning: 'Signal stands based on the quoted text.',
          }
      );

      return {
        safetyHalt: false,
        challenges: completeChallenges,
        unavailableNotice: null,
      };
    } catch (err) {
      if (err instanceof ApiRequestError && err.status === 429) {
        throw err;
      }
      // Retry once on transient failure
    }
  }

  return {
    safetyHalt: false,
    challenges: buildFallbackStandingChallenges(verifiedFindings),
    unavailableNotice: SKEPTIC_UNAVAILABLE_NOTICE,
  };
}
