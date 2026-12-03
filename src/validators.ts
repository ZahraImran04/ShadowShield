import type {
  FindingSeverity,
  InvestigatorAgentId,
  RawFinding,
  VerifiedFinding,
} from './types/case';

const SEVERITY_RANK: Record<FindingSeverity, number> = {
  low: 1,
  medium: 2,
  high: 3,
};

/**
 * Normalizes case, whitespace, and typographic quotes so exact evidence substrings
 * match reliably across pasted English, Urdu, and Roman Urdu text.
 */
export function normalizeForMatching(input: string): string {
  return input
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Strips leading/trailing punctuation from a normalized quote for near-identical comparisons.
 */
function normalizeQuoteCore(quote: string): string {
  return normalizeForMatching(quote).replace(/^[\s"'`.,:;!?()[\]-]+|[\s"'`.,:;!?()[\]-]+$/g, '');
}

/**
 * Verifies in code that evidenceQuote is a genuine substring of caseText.
 */
export function verifyEvidenceQuote(evidenceQuote: string, caseText: string): boolean {
  const normalizedQuote = normalizeQuoteCore(evidenceQuote);
  if (!normalizedQuote || normalizedQuote.length < 3) {
    return false;
  }

  const normalizedCase = normalizeForMatching(caseText);
  if (!normalizedCase) {
    return false;
  }

  return normalizedCase.includes(normalizedQuote);
}

/**
 * Checks whether two quotes are identical or near-identical across agents.
 */
export function areQuotesNearIdentical(quoteA: string, quoteB: string): boolean {
  const a = normalizeQuoteCore(quoteA);
  const b = normalizeQuoteCore(quoteB);

  if (!a || !b) return false;
  if (a === b) return true;

  const shorter = a.length <= b.length ? a : b;
  const longer = a.length > b.length ? a : b;

  if (longer.includes(shorter) && shorter.length / longer.length >= 0.72) {
    return true;
  }

  const tokensA = new Set(a.split(' ').filter(Boolean));
  const tokensB = new Set(b.split(' ').filter(Boolean));
  if (tokensA.size === 0 || tokensB.size === 0) return false;

  let intersection = 0;
  for (const token of tokensA) {
    if (tokensB.has(token)) {
      intersection += 1;
    }
  }
  const union = tokensA.size + tokensB.size - intersection;
  return union > 0 && intersection / union >= 0.85;
}

/**
 * Validates every finding against caseText and deduplicates near-identical evidence quotes
 * across agents, keeping the highest severity and listing every contributing agentId.
 */
export function verifyAndDeduplicateFindings(
  rawFindings: RawFinding[],
  caseText: string
): VerifiedFinding[] {
  const verifiedItems: VerifiedFinding[] = rawFindings.map((finding) => ({
    id: finding.id,
    agentId: finding.agentId,
    agentIds: [finding.agentId],
    signal: truncateToWords(finding.signal, 6),
    severity: finding.severity,
    evidenceQuote: finding.evidenceQuote,
    explanation: truncateToWords(finding.explanation, 12),
    confidence: Math.max(0, Math.min(1, finding.confidence)),
    patternId: finding.patternId,
    unverifiable: Boolean(finding.unverifiable),
    verified: verifyEvidenceQuote(finding.evidenceQuote, caseText),
  }));

  const merged: VerifiedFinding[] = [];

  for (const candidate of verifiedItems) {
    const existing = merged.find(
      (item) =>
        item.verified === candidate.verified &&
        areQuotesNearIdentical(item.evidenceQuote, candidate.evidenceQuote)
    );

    if (!existing) {
      merged.push(candidate);
      continue;
    }

    const updatedAgentIds: InvestigatorAgentId[] = existing.agentIds.includes(
      candidate.agentId
    )
      ? existing.agentIds
      : [...existing.agentIds, candidate.agentId];

    const candidateHigherSeverity =
      SEVERITY_RANK[candidate.severity] > SEVERITY_RANK[existing.severity];
    const sameSeverityHigherConfidence =
      SEVERITY_RANK[candidate.severity] === SEVERITY_RANK[existing.severity] &&
      candidate.confidence > existing.confidence;

    if (candidateHigherSeverity || sameSeverityHigherConfidence) {
      existing.signal = candidate.signal;
      existing.explanation = candidate.explanation;
      existing.severity = candidateHigherSeverity ? candidate.severity : existing.severity;
      existing.evidenceQuote =
        candidate.evidenceQuote.length >= existing.evidenceQuote.length
          ? candidate.evidenceQuote
          : existing.evidenceQuote;
      existing.patternId = candidate.patternId || existing.patternId;
      existing.unverifiable = existing.unverifiable || candidate.unverifiable;
    }

    existing.severity = candidateHigherSeverity ? candidate.severity : existing.severity;
    existing.confidence = Math.max(existing.confidence, candidate.confidence);
    existing.agentIds = updatedAgentIds;
  }

  return merged;
}

/**
 * Helper for future scoring layers: returns only findings verified against caseText.
 */
export function getScoreEligibleFindings(findings: VerifiedFinding[]): VerifiedFinding[] {
  return findings.filter((finding) => finding.verified);
}

/**
 * Strips URLs, domain-like links, and phone/helpline numbers from model-generated output
 * so clickable sources and contacts only come from verified hard-coded constants.
 */
export function stripUrlsAndPhones(input: string): string {
  return input
    .replace(/https?:\/\/[^\s)]+/gi, '')
    .replace(/\bwww\.[^\s)]+/gi, '')
    .replace(
      /\b(?:[a-z0-9-]+\.)+(?:com|pk|org|net|edu|gov|io|co|info|xyz|biz|me)(?:\.[a-z]{2,})?(?:\/[^\s)]*)?/gi,
      ''
    )
    .replace(/(\+?\d[\d\s\-()]{6,}\d)/g, '')
    .replace(/\b03\d{2}[-\s]?\d{7}\b/g, '')
    .replace(/\b0800[-\s]?\d{4,6}\b/g, '')
    .replace(/\b(?:1991|1122|1099|1043)\b/g, '')
    .replace(/\s{2,}/g, ' ')
    .replace(/\s+([.,;:!?])/g, '$1')
    .replace(/^[\s.,;:!?-]+|[\s,;:-]+$/g, '')
    .trim();
}

/**
 * Truncates text cleanly at word boundaries to enforce strict UI glanceability limits.
 */
export function truncateToWords(input: string, maxWords: number): string {
  const cleaned = stripUrlsAndPhones(input);
  if (!cleaned || maxWords <= 0) return '';
  const words = cleaned.split(/\s+/).filter(Boolean);
  if (words.length <= maxWords) {
    return words.join(' ');
  }
  return words.slice(0, maxWords).join(' ').replace(/[,:;—-]+$/, '');
}

