import { CURATED_PLATFORMS } from './curatedPlatforms.ts';
import type {
  DomainClass,
  GroundedPlatform,
  RawRoadmapStep,
  RoadmapStep,
  TrustTier,
  VettedPlatform,
} from './types/safePath.ts';

const FORBIDDEN_PLATFORM_CLAIM_WORDS: Array<[RegExp, string]> = [
  [/\bsafe\b/gi, 'official'],
  [/\bguaranteed\b/gi, 'listed'],
  [/\bverified\b/gi, 'checked'],
];

/**
 * Normalizes domain string (lowercase, strips protocol/path/www).
 */
export function normalizeDomain(input: string): string {
  const trimmed = input.trim().toLowerCase();
  if (!trimmed) return '';
  try {
    const withProto = trimmed.includes('://') ? trimmed : `https://${trimmed}`;
    const host = new URL(withProto).hostname.toLowerCase();
    return host.replace(/^www\./, '');
  } catch {
    return trimmed
      .replace(/^https?:\/\//, '')
      .replace(/^www\./, '')
      .split('/')[0]
      .split('?')[0]
      .trim();
  }
}

/**
 * Extracts a domain token from grounding chunk title if it contains one.
 */
export function extractDomainFromGroundingTitle(title?: string): string {
  if (!title) return '';
  const match = title.toLowerCase().match(/\b(?:[a-z0-9-]+\.)+[a-z]{2,}\b/);
  return match ? normalizeDomain(match[0]) : '';
}

/**
 * Standard Levenshtein edit distance for lookalike domain detection.
 */
export function levenshteinDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  const dp: number[] = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= n; j++) {
      const temp = dp[j];
      if (a[i - 1] === b[j - 1]) {
        dp[j] = prev;
      } else {
        dp[j] = 1 + Math.min(prev, dp[j], dp[j - 1]);
      }
      prev = temp;
    }
  }
  return dp[n];
}

export function classifyDomain(domain: string): DomainClass {
  const d = normalizeDomain(domain);
  if (d.endsWith('.gov.pk')) return '.gov.pk';
  if (d.endsWith('.edu.pk')) return '.edu.pk';
  if (d.endsWith('.org.pk')) return '.org.pk';
  if (d.endsWith('.com.pk')) return '.com.pk';
  return 'other';
}

export function isValidHttpsUrl(url: string): boolean {
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

/**
 * Cleans platform/step prose so no prohibited claim words ("safe", "guaranteed", "verified")
 * or raw URLs appear in AI-generated text, and enforces strict word limit.
 */
export function sanitizeSafePathProse(text: string, maxWords: number): string {
  let out = text
    .replace(/https?:\/\/[^\s)]+/gi, '')
    .replace(/\bwww\.[^\s)]+/gi, '')
    .trim();

  for (const [pattern, replacement] of FORBIDDEN_PLATFORM_CLAIM_WORDS) {
    out = out.replace(pattern, replacement);
  }

  out = out.replace(/\s{2,}/g, ' ').trim();
  if (!out || maxWords <= 0) return '';
  const words = out.split(/\s+/).filter(Boolean);
  if (words.length <= maxWords) {
    return words.join(' ');
  }
  return words.slice(0, maxWords).join(' ').replace(/[,:;—-]+$/, '');
}

/**
 * Pure-code Authenticity Checker evaluating every grounded/curated platform.
 */
export function checkPlatformAuthenticityCode(
  platform: GroundedPlatform,
  groundedUriSet: Set<string>
): Omit<VettedPlatform, 'concern'> {
  const usesHttps = isValidHttpsUrl(platform.sourceUrl);
  const isGrounded = groundedUriSet.has(platform.sourceUrl);

  let effectiveDomain = normalizeDomain(platform.officialDomain);
  try {
    const urlHost = normalizeDomain(new URL(platform.sourceUrl).hostname);
    if (urlHost && !urlHost.includes('vertexaisearch.cloud.google.com')) {
      effectiveDomain = urlHost;
    } else {
      const titleDomain = extractDomainFromGroundingTitle(platform.groundingTitle);
      if (titleDomain) {
        effectiveDomain = titleDomain;
      }
    }
  } catch {
    // Keep normalized officialDomain
  }

  const domainClass = classifyDomain(effectiveDomain);

  const curatedDomains = CURATED_PLATFORMS.map((c) => normalizeDomain(c.officialDomain)).filter(
    Boolean
  );
  const curatedUrls = new Set(CURATED_PLATFORMS.map((c) => c.sourceUrl.trim()));

  const matchesCurated =
    Boolean(platform.fromCuratedFallback) ||
    curatedUrls.has(platform.sourceUrl.trim()) ||
    curatedDomains.includes(effectiveDomain);

  // Flag if domain is within edit distance 2 of any curated official domain (but not equal)
  const isLookalike = Boolean(
    effectiveDomain &&
      curatedDomains.some((curated) => {
        if (!curated || curated === effectiveDomain) return false;
        return levenshteinDistance(effectiveDomain, curated) <= 2;
      })
  );

  let trustTier: TrustTier = 'unconfirmed';
  if (!usesHttps || isLookalike) {
    trustTier = 'unconfirmed';
  } else if (
    matchesCurated ||
    ((domainClass === '.gov.pk' || domainClass === '.edu.pk') && isGrounded)
  ) {
    trustTier = 'official_match';
  } else if (isGrounded && usesHttps) {
    trustTier = 'likely_genuine';
  }

  return {
    ...platform,
    officialDomain: effectiveDomain || platform.officialDomain,
    whyItMatches: sanitizeSafePathProse(platform.whyItMatches, 8),
    usesHttps,
    domainClass,
    matchesCurated,
    isLookalike,
    isGrounded,
    trustTier,
  };
}

function parseIsoDateUtc(isoDate: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  if (!match) {
    const now = new Date();
    return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  }
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  return new Date(Date.UTC(year, month, day));
}

function toIsoDateUtc(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

const SHORT_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

export function formatShortDate(isoDate: string): string {
  const d = parseIsoDateUtc(isoDate);
  const day = d.getUTCDate();
  const month = SHORT_MONTHS[d.getUTCMonth()] ?? '';
  return `${day} ${month}`;
}

/**
 * Pure-code date calculation for roadmap steps from deadlineIso and daysBeforeDeadline.
 * Never delegates date math to Gemini.
 */
export function computeRoadmapDates(
  rawSteps: RawRoadmapStep[],
  deadlineIso: string,
  todayIso?: string
): RoadmapStep[] {
  const deadline = parseIsoDateUtc(deadlineIso);
  const now = new Date();
  const today = todayIso
    ? parseIsoDateUtc(todayIso)
    : new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));

  const effectiveDeadline =
    deadline.getTime() < today.getTime() ? today : deadline;
  const totalSpanDays = Math.max(
    1,
    Math.round((effectiveDeadline.getTime() - today.getTime()) / 86400000)
  );

  // Sort highest daysBeforeDeadline first (earliest chronological step first)
  const ordered = [...rawSteps].sort(
    (a, b) => b.daysBeforeDeadline - a.daysBeforeDeadline
  );

  let previousTime = today.getTime();

  return ordered.map((step, index) => {
    const safeOffsetDays = Math.max(0, Math.round(step.daysBeforeDeadline));
    let targetMs = effectiveDeadline.getTime() - safeOffsetDays * 86400000;

    // If model offset goes before today, distribute cleanly inside [today, effectiveDeadline]
    if (targetMs < today.getTime()) {
      const fraction =
        ordered.length <= 1 ? 0 : index / Math.max(1, ordered.length - 1);
      const fallbackDays = Math.round(fraction * Math.max(0, totalSpanDays - 1));
      targetMs = today.getTime() + fallbackDays * 86400000;
    }

    if (targetMs > effectiveDeadline.getTime()) {
      targetMs = effectiveDeadline.getTime();
    }

    // Ensure non-decreasing dates along the road
    if (targetMs < previousTime) {
      targetMs = previousTime;
    }
    previousTime = targetMs;

    const computedDateIso = toIsoDateUtc(new Date(targetMs));
    return {
      ...step,
      title: sanitizeSafePathProse(step.title, 6),
      whatYouNeed: step.whatYouNeed
        .map((item) => sanitizeSafePathProse(item, 8))
        .filter(Boolean)
        .slice(0, 3),
      warningSign: sanitizeSafePathProse(step.warningSign, 8),
      computedDateIso,
      displayDateShort: formatShortDate(computedDateIso),
    };
  });
}

/**
 * Pure-code preset deadline calculator (YYYY-MM-DD).
 */
export function computePresetDeadlineIso(
  preset: 'this_month' | 'three_months' | 'six_months' | 'this_year',
  now: Date = new Date()
): string {
  const base = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  if (preset === 'this_month') {
    const endOfMonth = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth() + 1, 0));
    const diffDays = Math.round((endOfMonth.getTime() - base.getTime()) / 86400000);
    if (diffDays >= 7) {
      return toIsoDateUtc(endOfMonth);
    }
    return toIsoDateUtc(new Date(base.getTime() + 21 * 86400000));
  }
  if (preset === 'three_months') {
    return toIsoDateUtc(new Date(base.getTime() + 90 * 86400000));
  }
  if (preset === 'six_months') {
    return toIsoDateUtc(new Date(base.getTime() + 180 * 86400000));
  }
  // this_year
  const endOfYear = new Date(Date.UTC(base.getUTCFullYear(), 11, 31));
  const diffYearDays = Math.round((endOfYear.getTime() - base.getTime()) / 86400000);
  if (diffYearDays >= 21) {
    return toIsoDateUtc(endOfYear);
  }
  return toIsoDateUtc(new Date(base.getTime() + 365 * 86400000));
}
