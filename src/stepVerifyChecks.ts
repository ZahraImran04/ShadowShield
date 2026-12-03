import { CURATED_PLATFORMS } from './curatedPlatforms';
import { levenshteinDistance, normalizeDomain } from './safePathChecks';
import type {
  CheckStatus,
  LinkCheckItem,
  LinkInspectorResult,
  SenderCheckResult,
} from './types/safePath';

const URL_SHORTENER_DOMAINS = new Set([
  'bit.ly',
  'tinyurl.com',
  't.co',
  'goo.gl',
  'rb.gy',
  'cutt.ly',
  'shorturl.at',
  'is.gd',
  'ow.ly',
  'tiny.cc',
  'buff.ly',
  'rebrand.ly',
  'surl.li',
  'v.gd',
  'short.io',
]);

const FREE_EMAIL_DOMAINS = new Set([
  'gmail.com',
  'googlemail.com',
  'yahoo.com',
  'yahoo.co.uk',
  'yahoo.pk',
  'hotmail.com',
  'outlook.com',
  'live.com',
  'msn.com',
  'icloud.com',
  'aol.com',
  'proton.me',
  'protonmail.com',
  'ymail.com',
  'mail.com',
  'gmx.com',
]);

const ORG_CLAIM_PATTERN =
  /\b(university|hec|njp|fpsc|ppsc|kppsc|nadra|secp|navttc|ignite|digiskills|pseb|peef|govt|government|ministry|commission|department|official|admission|scholarship|recruitment|hr|director|registrar|officer|portal|desk|board|foundation|fund|institute|company|bank|authority|program|programme)\b/i;

function isRawIpHost(host: string): boolean {
  const clean = host.replace(/^\[|\]$/g, '');
  if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(clean)) return true;
  if (clean.includes(':') && /^[0-9a-f:]+$/i.test(clean)) return true;
  return false;
}

function hasPunycodeOrOddChars(host: string): boolean {
  if (!host) return false;
  if (host.includes('xn--')) return true;
  // Non-ASCII characters (potential homoglyphs) or unexpected symbols
  return /[^\x20-\x7E]/.test(host) || /[^a-z0-9.-]/i.test(host);
}

function isHostMatchOrSubdomain(host: string, officialDomain: string): boolean {
  const h = normalizeDomain(host);
  const o = normalizeDomain(officialDomain);
  if (!h || !o) return false;
  return h === o || h.endsWith(`.${o}`);
}

/**
 * Detects extra subdomain tricks such as:
 * - https://hec.gov.pk.fake-site.xyz/apply
 * - https://official-name.com.other-site.xyz
 */
function hasSuspiciousSubdomainTrick(host: string, officialDomain: string): boolean {
  const h = normalizeDomain(host);
  const o = normalizeDomain(officialDomain);
  if (!h) return false;

  if (o && isHostMatchOrSubdomain(h, o)) {
    return false;
  }

  // Official domain embedded earlier in the hostname (e.g. hec.gov.pk.fake-site.xyz)
  if (o && (h.startsWith(`${o}.`) || h.includes(`.${o}.`))) {
    return true;
  }

  // Generic multi-TLD embedded domain trick (e.g. name.com.other-site.xyz or dept.gov.pk.evil.com)
  const embeddedDomainPattern =
    /(?:^|\.)[a-z0-9-]{2,}\.(?:gov\.pk|edu\.pk|org\.pk|com\.pk|gop\.pk|com|org|net|edu|gov)\.[a-z0-9-]+\.[a-z]{2,}$/i;
  if (embeddedDomainPattern.test(h)) {
    return true;
  }

  // Hyphenated impersonation of official domain in a prefix label (e.g. hec-gov-pk.site.xyz)
  if (o) {
    const hyphenatedOfficial = o.replace(/\./g, '-');
    if (h.includes(`${hyphenatedOfficial}.`)) {
      return true;
    }
  }

  return false;
}

function isLookalikeToOfficial(host: string, officialDomain: string): boolean {
  const h = normalizeDomain(host);
  const o = normalizeDomain(officialDomain);
  if (!h) return false;

  if (o && !isHostMatchOrSubdomain(h, o)) {
    if (levenshteinDistance(h, o) <= 2) {
      return true;
    }
  }

  const curatedDomains = CURATED_PLATFORMS.map((c) => normalizeDomain(c.officialDomain)).filter(
    Boolean
  );
  for (const curated of curatedDomains) {
    if (isHostMatchOrSubdomain(h, curated)) return false;
    if (levenshteinDistance(h, curated) <= 2) {
      return true;
    }
  }

  return false;
}

/**
 * Extracts URL strings from pasted text without confusing email addresses for URLs.
 */
export function extractUrlsFromText(input: string): string[] {
  const withoutEmails = input.replace(
    /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g,
    ' '
  );

  const found: string[] = [];
  const seen = new Set<string>();

  const explicitUrlRegex = /\b(?:https?:\/\/|www\.)[^\s<>"')\]]+/gi;
  for (const match of withoutEmails.matchAll(explicitUrlRegex)) {
    const raw = match[0].replace(/[.,;:!?]+$/, '');
    if (raw && !seen.has(raw)) {
      seen.add(raw);
      found.push(raw);
    }
  }

  // Also detect bare domain+path links (e.g. "hec.gov.pk.fake-site.xyz/apply")
  const bareUrlRegex =
    /\b(?:[a-z0-9-]+\.)+(?:pk|com|org|net|edu|gov|xyz|info|io|co|me|ly|gl|gd|gy)\/[^\s<>"')\]]*/gi;
  const remaining = withoutEmails.replace(explicitUrlRegex, ' ');
  for (const match of remaining.matchAll(bareUrlRegex)) {
    const raw = match[0].replace(/[.,;:!?]+$/, '');
    if (raw && !seen.has(raw)) {
      seen.add(raw);
      found.push(raw);
    }
  }

  return found;
}

function inspectSingleUrl(rawUrl: string, officialDomain: string): LinkCheckItem {
  const trimmed = rawUrl.trim();
  const hasExplicitScheme = /^https?:\/\//i.test(trimmed);
  const isHttp = /^http:\/\//i.test(trimmed);

  let parsed: URL;
  try {
    parsed = new URL(hasExplicitScheme ? trimmed : `https://${trimmed}`);
  } catch {
    return {
      url: trimmed,
      host: '',
      status: 'warn',
      reason: 'Could not read link address',
    };
  }

  const rawHost = parsed.hostname.toLowerCase();
  const host = normalizeDomain(rawHost);

  if (!host) {
    return {
      url: trimmed,
      host: '',
      status: 'warn',
      reason: 'Link host name is missing',
    };
  }

  if (isRawIpHost(rawHost)) {
    return {
      url: trimmed,
      host,
      status: 'fail',
      reason: 'Uses raw IP instead of domain',
    };
  }

  if (hasPunycodeOrOddChars(rawHost)) {
    return {
      url: trimmed,
      host,
      status: 'fail',
      reason: 'Uses punycode or unusual host characters',
    };
  }

  if (hasSuspiciousSubdomainTrick(host, officialDomain)) {
    return {
      url: trimmed,
      host,
      status: 'fail',
      reason: 'Subdomain trick imitating official website domain',
    };
  }

  if (isLookalikeToOfficial(host, officialDomain)) {
    return {
      url: trimmed,
      host,
      status: 'fail',
      reason: 'Lookalike domain close to official site',
    };
  }

  if (URL_SHORTENER_DOMAINS.has(host)) {
    return {
      url: trimmed,
      host,
      status: 'warn',
      reason: 'Shortened link hides real web destination',
    };
  }

  if (isHttp) {
    return {
      url: trimmed,
      host,
      status: 'warn',
      reason: 'Link uses HTTP without HTTPS encryption',
    };
  }

  if (officialDomain && isHostMatchOrSubdomain(host, officialDomain)) {
    return {
      url: trimmed,
      host,
      status: 'pass',
      reason: 'Matches official roadmap platform domain',
    };
  }

  if (officialDomain) {
    return {
      url: trimmed,
      host,
      status: 'warn',
      reason: 'Domain differs from official roadmap site',
    };
  }

  return {
    url: trimmed,
    host,
    status: 'pass',
    reason: 'Uses HTTPS with standard domain format',
  };
}

/**
 * AGENT 1: LINK INSPECTOR (pure code, no Gemini).
 */
export function inspectLinks(
  inputText: string,
  officialDomain = '',
  expectsLink = false
): LinkInspectorResult {
  const urls = extractUrlsFromText(inputText);

  if (urls.length === 0) {
    if (expectsLink && inputText.trim().length > 0) {
      return {
        status: 'warn',
        reason: 'Could not read valid web link',
        items: [],
      };
    }
    return {
      status: 'pass',
      reason: 'No web links found in text',
      items: [],
    };
  }

  const items = urls.map((u) => inspectSingleUrl(u, officialDomain));

  const firstFail = items.find((item) => item.status === 'fail');
  if (firstFail) {
    return {
      status: 'fail',
      reason: firstFail.reason,
      items,
    };
  }

  const firstWarn = items.find((item) => item.status === 'warn');
  if (firstWarn) {
    return {
      status: 'warn',
      reason: firstWarn.reason,
      items,
    };
  }

  return {
    status: 'pass',
    reason: items[0]?.reason ?? 'Matches official roadmap platform domain',
    items,
  };
}

/**
 * AGENT 2: SENDER CHECK (pure code, no Gemini).
 */
export function inspectSender(
  inputText: string,
  officialDomain = '',
  platformName = ''
): SenderCheckResult {
  const emailRegex = /[a-zA-Z0-9._%+-]+@([a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/g;
  const emailsFound: string[] = [];
  const domainsFound: string[] = [];

  for (const match of inputText.matchAll(emailRegex)) {
    const fullEmail = match[0].toLowerCase();
    const domain = normalizeDomain(match[1] ?? '');
    if (fullEmail && !emailsFound.includes(fullEmail)) {
      emailsFound.push(fullEmail);
    }
    if (domain && !domainsFound.includes(domain)) {
      domainsFound.push(domain);
    }
  }

  const normalizedOfficial = normalizeDomain(officialDomain);
  const claimsOrganisation =
    ORG_CLAIM_PATTERN.test(inputText) ||
    Boolean(
      platformName &&
        platformName
          .toLowerCase()
          .split(/\s+/)
          .some((tok) => tok.length >= 3 && inputText.toLowerCase().includes(tok))
    ) ||
    Boolean(normalizedOfficial && inputText.toLowerCase().includes(normalizedOfficial.split('.')[0]));

  if (emailsFound.length === 0) {
    return {
      status: 'pass',
      reason: 'No sender email address to compare',
      emailsFound: [],
    };
  }

  const statuses: Array<{ status: CheckStatus; reason: string }> = domainsFound.map((domain) => {
    if (normalizedOfficial && isHostMatchOrSubdomain(domain, normalizedOfficial)) {
      return {
        status: 'pass',
        reason: 'Email domain matches official platform site',
      };
    }

    if (FREE_EMAIL_DOMAINS.has(domain)) {
      if (claimsOrganisation || normalizedOfficial) {
        return {
          status: 'fail',
          reason: 'Free email used as official sender',
        };
      }
      return {
        status: 'warn',
        reason: 'Sender uses personal free email account',
      };
    }

    if (normalizedOfficial && levenshteinDistance(domain, normalizedOfficial) <= 2) {
      return {
        status: 'fail',
        reason: 'Lookalike email domain close to official',
      };
    }

    if (normalizedOfficial) {
      return {
        status: 'warn',
        reason: 'Email domain differs from official platform',
      };
    }

    return {
      status: 'pass',
      reason: 'Sender uses custom organisation email domain',
    };
  });

  const fail = statuses.find((s) => s.status === 'fail');
  if (fail) {
    return { status: 'fail', reason: fail.reason, emailsFound };
  }

  const warn = statuses.find((s) => s.status === 'warn');
  if (warn) {
    return { status: 'warn', reason: warn.reason, emailsFound };
  }

  return {
    status: 'pass',
    reason: statuses[0]?.reason ?? 'Email domain matches official platform site',
    emailsFound,
  };
}
