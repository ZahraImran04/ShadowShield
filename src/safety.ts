export interface SafetyKeywordConfig {
  english: string[];
  urdu: string[];
  romanUrdu: string[];
}

/**
 * Configurable keyword list for self-harm, suicide, or severe hopelessness language
 * across English, Urdu, and Roman Urdu. Runs deterministically in code before any AI call.
 */
export const SAFETY_KEYWORDS: SafetyKeywordConfig = {
  english: [
    'kill myself',
    'end my life',
    'end it all',
    'want to die',
    'wanna die',
    'going to die',
    'suicide',
    'suicidal',
    'self harm',
    'self-harm',
    'hurt myself',
    'cut myself',
    'no reason to live',
    'not worth living',
    'better off dead',
    'wish i was dead',
    'wish i were dead',
    'take my own life',
    'cannot go on',
    "can't go on",
    'nothing left to live for',
  ],
  urdu: [
    'خودکشی',
    'خود کشی',
    'مرنا چاہتا',
    'مرنا چاہتی',
    'اپنی جان لینا',
    'جان دینا چاہتا',
    'جان دینا چاہتی',
    'جینے کا کوئی فائدہ نہیں',
    'زندگی ختم',
    'زندگی سے تنگ',
    'مر جانا چاہتا',
    'مر جانا چاہتی',
    'کوئی امید نہیں بچی',
  ],
  romanUrdu: [
    'khudkushi',
    'khud kushi',
    'marna chahta',
    'marna chahti',
    'mar jana chahta',
    'mar jana chahti',
    'mar jaun',
    'mar jaon',
    'apni jaan',
    'jaan dena chahta',
    'jaan dena chahti',
    'jeene ka koi faida nahi',
    'jeene ka faida nahi',
    'zindagi khatam',
    'zindagi se tang',
    'sab khatam karna',
    'khatam karna chahta',
    'khatam karna chahti',
    'koi umeed nahi',
  ],
};

export interface SafetyCheckResult {
  triggered: boolean;
  matchedTerms: string[];
}

function normalizeText(input: string): string {
  return input
    .toLowerCase()
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function containsKeyword(normalizedText: string, keyword: string, isUrduScript: boolean): boolean {
  const normalizedKeyword = normalizeText(keyword);
  if (!normalizedKeyword) return false;

  if (isUrduScript) {
    return normalizedText.includes(normalizedKeyword);
  }

  // Boundary-aware matching for Latin scripts (English and Roman Urdu)
  const pattern = new RegExp(`(^|[^a-z0-9])${escapeRegExp(normalizedKeyword)}($|[^a-z0-9])`, 'i');
  return pattern.test(normalizedText);
}

/**
 * Evaluates user-submitted text in local code before any AI request is sent.
 */
export function checkSafetyGuard(
  text: string,
  config: SafetyKeywordConfig = SAFETY_KEYWORDS
): SafetyCheckResult {
  if (!text || !text.trim()) {
    return { triggered: false, matchedTerms: [] };
  }

  const normalized = normalizeText(text);
  const matchedTerms: string[] = [];

  for (const term of config.english) {
    if (containsKeyword(normalized, term, false)) {
      matchedTerms.push(term);
    }
  }

  for (const term of config.romanUrdu) {
    if (containsKeyword(normalized, term, false)) {
      matchedTerms.push(term);
    }
  }

  for (const term of config.urdu) {
    if (containsKeyword(normalized, term, true)) {
      matchedTerms.push(term);
    }
  }

  return {
    triggered: matchedTerms.length > 0,
    matchedTerms,
  };
}

export interface HelplinePlaceholder {
  slotLabel: string;
  organizationPlaceholder: string;
  contactPlaceholder: string;
  availabilityPlaceholder: string;
}

export const VERIFIED_HELPLINE_PLACEHOLDERS: HelplinePlaceholder[] = [
  {
    slotLabel: 'National Mental Health & Crisis Support (Placeholder)',
    organizationPlaceholder: '[Insert verified helpline organization name]',
    contactPlaceholder: '[Insert verified phone / toll-free number]',
    availabilityPlaceholder: '[Insert verified hours and languages, e.g. 24/7 Urdu & English]',
  },
  {
    slotLabel: 'Local Emergency & Support Service (Placeholder)',
    organizationPlaceholder: '[Insert verified local crisis or counseling service]',
    contactPlaceholder: '[Insert verified phone / WhatsApp / text contact]',
    availabilityPlaceholder: '[Insert verified city/region coverage]',
  },
];
