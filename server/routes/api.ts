import express from 'express';
import type { Request, Response } from 'express';
import { Type } from '@google/genai';
import { CURATED_PLATFORMS } from '../domain/curatedPlatforms.js';
import { PATTERN_BY_ID, SCAM_PATTERNS } from '../domain/patterns.js';
import {
  checkPlatformAuthenticityCode,
  computeRoadmapDates,
  isValidHttpsUrl,
  normalizeDomain,
  sanitizeSafePathProse,
} from '../domain/safePathChecks.js';
import { checkSafetyGuard } from '../domain/safety.js';
import { computeRiskScore, RISK_LEVEL_LABELS } from '../domain/scoring.js';
import { inspectLinks, inspectSender } from '../domain/stepVerifyChecks.js';
import type {
  ClaimCheckItem,
  FindingSeverity,
  GroundedPlatform,
  InvestigatorAgentId,
  RawFinding,
  RawRoadmapStep,
  RiskLevel,
  RiskReport,
  RoadmapIconKey,
  SafePathLanguage,
  SkepticChallenge,
  SkepticVerdict,
  StepSkepticChallenge,
  StepVerificationRecord,
  TriageResult,
  UrgencyLevel,
  VerifiedFinding,
  VettedPlatform,
} from '../domain/types.js';
import {
  stripUrlsAndPhones,
  truncateToWords,
  verifyAndDeduplicateFindings,
} from '../domain/validators.js';
import { computeStepTrafficLight } from '../domain/verdict.js';
import { VALID_VERIFY_CATEGORY_IDS } from '../domain/verifySources.js';
import type { VerifyCategoryId } from '../domain/types.js';
import {
  extractErrorDetails,
  GEMINI_MODELS,
  generateWithFailover,
  getGeminiClient,
  isTimeoutError,
  isTransientError,
  ThinkingLevel,
  withTimeout,
} from '../geminiClient.js';
import {
  investigateRequestSchema,
  reportRequestSchema,
  safepathRoadmapSchema,
  safepathScoutSchema,
  skepticRequestSchema,
  triageRequestSchema,
  verifyStepRequestSchema,
} from '../validation/schemas.js';

const VALID_PATTERN_IDS = new Set(SCAM_PATTERNS.map((p) => p.id));
const VALID_VERIFY_SET = new Set<string>(VALID_VERIFY_CATEGORY_IDS);

const PATTERN_REFERENCE_LIST = SCAM_PATTERNS.map(
  (p) => `- "${p.id}": ${p.name} — ${p.description}`
).join('\n');

const TRIAGE_SYSTEM_INSTRUCTION = `You are the ShadowShield Triage Agent, supporting people in Pakistan who want to understand suspicious messages, offers, payment requests, or threats.

Your task is to analyze the submitted text and/or screenshot and return a structured JSON triage assessment.

CRITICAL COMMUNICATION RULES (MUST FOLLOW):
1. NEVER accuse a specific person, phone number, or organization by name of being a scammer or fraudster.
2. ALWAYS use neutral, signal-based language such as "signals match", "patterns observed", or "elements resemble patterns often seen in...". Never write "you are being scammed", "this is a scammer", or "this company is a fraud".
3. NEVER blame, lecture, or shame the user.
4. Keep your tone calm, respectful, clear, and non-alarming.
5. Explicitly note when information is incomplete or uncertain and needs independent verification.
6. Understand English, Urdu (Nastaliq/Arabic script), and Roman Urdu fluently, including Pakistani payment and institutional context (e.g., Easypaisa, JazzCash, IBFT, CNIC, university portals). Write the summary and follow-up questions in clear, accessible English (preserving key Urdu/Roman Urdu context only when helpful).

STRUCTURED OUTPUT RULES:
- caseType: A concise, neutral label describing the situation (e.g., "Advance-fee internship inquiry", "Urgent wallet transfer request", "Account threat or extortion message").
- language: The primary language(s) observed in the submission (e.g., "English", "Urdu", "Roman Urdu", "English & Roman Urdu", or "Image-only").
- summary: 2 to 4 calm sentences summarizing what appears in the message/screenshot, which risk signals match known patterns, and what remains uncertain.
- patternIds: Select 0 to 3 matching IDs strictly from this list:
${PATTERN_REFERENCE_LIST}
- urgencyLevel: "low", "medium", or "high". Reserve "high" only for immediate threats, active blackmail/extortion, imminent credential compromise, or urgent large-payment pressure.
- crisisIndicators: Set to true if the text or image contains expressions of self-harm, suicidal thoughts, wanting to end one's life, or acute hopelessness; otherwise false.
- missingInfoQuestions: Up to 3 calm, practical questions (maximum 3) that would help clarify uncertainty without blaming the user. If crisisIndicators is true, return an empty array [].`;

const COMMON_INVESTIGATOR_RULES = `SHARED MANDATORY RULES FOR ALL FINDINGS:
1. Use neutral "signals match" language (e.g., "Signals match...", "Resembles..."). NEVER write "you are being scammed", "this is a scam", or name/accuse any person or organization as a scammer. NEVER blame or shame the user.
2. Every finding MUST include an "evidenceQuote" copied VERBATIM (exact characters/words, maximum 25 words) from the provided caseText. Do not paraphrase, translate, or alter quotes. If nothing in caseText supports a finding, return fewer findings or an empty list.
3. Do NOT claim to have visited, checked, or verified any website, phone number, bank/wallet account, or company registry. No external lookups exist in this step. Whenever verifying a claim would require checking an external source, include an "unverifiable" finding (set unverifiable: true) anchored to an exact evidenceQuote from caseText.
4. STRICT BREVITY LIMITS: "signal" MUST be 6 words or fewer. "explanation" MUST be 12 words or fewer. Never include URLs or phone numbers in signal or explanation.
5. Return at most 5 findings (0 to 5 items).
6. Understand English, Urdu, and Roman Urdu fluently. Keep signal and explanation in calm, plain English while keeping evidenceQuote verbatim from caseText.`;

const AGENT_PROMPTS: Record<InvestigatorAgentId, string> = {
  document_analyst: `You are the ShadowShield Document Analyst.
Analyze caseText for textual and structural inconsistencies: unprofessional wording, mismatched or missing entity names, vague role or offer details, unusual formatting, missing official contact channels, or unverified third-party domains/numbers.
${COMMON_INVESTIGATOR_RULES}
For each finding, set agentId to "document_analyst".`,

  pressure_analyst: `You are the ShadowShield Pressure Analyst.
Analyze caseText for urgency tactics, artificial deadlines, secrecy demands, threats, emotional manipulation, guilt, or isolation attempts (such as "tell no one", "do not block", "pay within hours", or avoiding voice calls).
${COMMON_INVESTIGATOR_RULES}
For each finding, set agentId to "pressure_analyst".`,

  payment_analyst: `You are the ShadowShield Payment Analyst.
Analyze caseText for how money, transfers, fees, or account codes are requested (such as advance registration fees, mobile-wallet transfers to third-party numbers, gift cards, OTP/PIN requests, or redirected invoices), who is receiving them, why, and whether the payment method fits the stated purpose.
${COMMON_INVESTIGATOR_RULES}
For each finding, set agentId to "payment_analyst".`,

  pattern_matcher: `You are the ShadowShield Pattern Matcher.
Compare caseText against these 8 reference patterns and report which specific signals match, setting patternId to the matching pattern ID:
${PATTERN_REFERENCE_LIST}
${COMMON_INVESTIGATOR_RULES}
For each finding, set agentId to "pattern_matcher" and include the matching patternId from the list above.`,
};

const VALID_ROADMAP_ICONS: RoadmapIconKey[] = [
  'file-text',
  'search',
  'user-check',
  'upload',
  'send',
  'calendar',
  'shield-alert',
  'award',
  'briefcase',
  'graduation-cap',
];
const VALID_ROADMAP_ICON_SET = new Set<string>(VALID_ROADMAP_ICONS);

const SAFE_PATH_LANG_INSTRUCTIONS: Record<SafePathLanguage, string> = {
  en: 'Write short, simple English suitable for low-literacy readers (max 8 words per phrase).',
  ur: 'Write very simple Urdu script (اردو) suitable for everyday readers (max 8 words per phrase).',
  roman:
    'Write simple Roman Urdu (everyday Pakistani spoken style in Latin letters, max 8 words per phrase).',
};

const REPORT_DISCLAIMER_LINE =
  'This is a risk assessment, not a verdict. If something feels wrong, trust that feeling and pause before paying or sharing anything.';

function sanitizeTriageResult(raw: Record<string, unknown>): TriageResult {
  const urgencyRaw = typeof raw.urgencyLevel === 'string' ? raw.urgencyLevel.toLowerCase() : 'medium';
  const urgencyLevel: UrgencyLevel =
    urgencyRaw === 'low' || urgencyRaw === 'medium' || urgencyRaw === 'high'
      ? urgencyRaw
      : 'medium';

  const patternIds = Array.isArray(raw.patternIds)
    ? raw.patternIds
        .filter((id): id is string => typeof id === 'string' && VALID_PATTERN_IDS.has(id))
        .slice(0, 3)
    : [];

  const crisisIndicators = Boolean(raw.crisisIndicators);

  const missingInfoQuestions = crisisIndicators
    ? []
    : Array.isArray(raw.missingInfoQuestions)
      ? raw.missingInfoQuestions
          .filter((q): q is string => typeof q === 'string' && q.trim().length > 0)
          .map((q) => q.trim())
          .slice(0, 3)
      : [];

  return {
    caseType:
      typeof raw.caseType === 'string' && raw.caseType.trim()
        ? raw.caseType.trim()
        : 'Suspicious communication review',
    language:
      typeof raw.language === 'string' && raw.language.trim()
        ? raw.language.trim()
        : 'Unspecified',
    summary:
      typeof raw.summary === 'string' && raw.summary.trim()
        ? raw.summary.trim()
        : 'Some elements in this submission warrant calm verification before taking any action. Key details remain unconfirmed from the message alone.',
    patternIds,
    urgencyLevel,
    crisisIndicators,
    missingInfoQuestions,
  };
}

function sanitizeAgentFindings(
  agentId: InvestigatorAgentId,
  rawFindings: unknown
): RawFinding[] {
  if (!Array.isArray(rawFindings)) return [];

  const sanitized: RawFinding[] = [];
  for (let idx = 0; idx < rawFindings.length && sanitized.length < 5; idx++) {
    const item = rawFindings[idx] as Record<string, unknown> | null;
    if (!item || typeof item !== 'object') continue;

    const signal = truncateToWords(
      typeof item.signal === 'string' ? item.signal.trim() : '',
      6
    );
    const evidenceQuote =
      typeof item.evidenceQuote === 'string' ? item.evidenceQuote.trim() : '';
    const explanation = truncateToWords(
      typeof item.explanation === 'string' ? item.explanation.trim() : '',
      12
    );

    if (!signal || !evidenceQuote || !explanation) continue;

    const sevRaw = typeof item.severity === 'string' ? item.severity.toLowerCase() : 'medium';
    const severity: FindingSeverity =
      sevRaw === 'low' || sevRaw === 'medium' || sevRaw === 'high' ? sevRaw : 'medium';

    const confRaw = typeof item.confidence === 'number' ? item.confidence : 0.6;
    const confidence = Math.max(0, Math.min(1, confRaw));

    const patternId =
      typeof item.patternId === 'string' && VALID_PATTERN_IDS.has(item.patternId)
        ? item.patternId
        : undefined;

    const unverifiable = Boolean(item.unverifiable);

    sanitized.push({
      id:
        typeof item.id === 'string' && item.id.trim()
          ? `${agentId}-${item.id.trim()}`
          : `${agentId}-${idx + 1}`,
      agentId,
      signal,
      severity,
      evidenceQuote,
      explanation,
      confidence,
      ...(patternId ? { patternId } : {}),
      ...(unverifiable ? { unverifiable } : {}),
    });
  }

  return sanitized;
}

async function extractTextFromImageServer(image: {
  mimeType: string;
  data: string;
}): Promise<string> {
  const ai = getGeminiClient();
  const response = await generateWithFailover(ai, {
    parts: [
      {
        inlineData: {
          mimeType: image.mimeType === 'image/jpg' ? 'image/jpeg' : image.mimeType,
          data: image.data,
        },
      },
      {
        text: 'Transcribe all visible text in this screenshot into plain text. Preserve the original language(s) exactly (including English, Urdu script, and Roman Urdu), numbers, and punctuation. Do not translate, summarize, or add commentary.',
      },
    ],
    systemInstruction:
      'You transcribe visible text from screenshots verbatim as plain text, preserving the original language(s). Return JSON with an extractedText string field.',
    responseMimeType: 'application/json',
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        extractedText: {
          type: Type.STRING,
          description: 'Verbatim plain-text transcription of visible text in the image.',
        },
      },
      required: ['extractedText'],
    },
    timeoutMs: 25000,
  });

  const raw = (response.text ?? '{}').trim();
  const parsed = JSON.parse(raw) as { extractedText?: unknown };
  return typeof parsed.extractedText === 'string' ? parsed.extractedText.trim() : '';
}

async function runInvestigatorServer(
  agentId: InvestigatorAgentId,
  caseText: string,
  categoryHint = '',
  triageSummary = ''
): Promise<RawFinding[]> {
  const contextLines: string[] = [];
  if (categoryHint) {
    contextLines.push(`User-selected category: "${categoryHint}"`);
  }
  if (triageSummary) {
    contextLines.push(`Initial triage context: ${triageSummary}`);
  }
  contextLines.push(
    `caseText (copy evidenceQuote VERBATIM from this text):\n"""\n${caseText}\n"""`
  );

  const ai = getGeminiClient();
  const response = await generateWithFailover(ai, {
    parts: [{ text: contextLines.join('\n\n') }],
    systemInstruction: AGENT_PROMPTS[agentId],
    responseMimeType: 'application/json',
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        findings: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              id: { type: Type.STRING },
              agentId: { type: Type.STRING },
              signal: { type: Type.STRING },
              severity: {
                type: Type.STRING,
                enum: ['low', 'medium', 'high'],
              },
              evidenceQuote: {
                type: Type.STRING,
                description: 'Exact verbatim quote from caseText (max 25 words).',
              },
              explanation: { type: Type.STRING },
              confidence: {
                type: Type.NUMBER,
                description: 'Confidence between 0 and 1.',
              },
              patternId: {
                type: Type.STRING,
                description: 'Optional matching pattern ID from the library.',
              },
              unverifiable: {
                type: Type.BOOLEAN,
                description:
                  'True when confirming this detail requires an external lookup not available here.',
              },
            },
            required: [
              'id',
              'agentId',
              'signal',
              'severity',
              'evidenceQuote',
              'explanation',
              'confidence',
            ],
          },
        },
      },
      required: ['findings'],
    },
    timeoutMs: 25000,
  });

  const rawText = (response.text ?? '{}').trim();
  const parsed = JSON.parse(rawText) as { findings?: unknown };
  return sanitizeAgentFindings(agentId, parsed.findings);
}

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
  survivingCount: number,
  riskLevel: RiskLevel,
  matchedWhatToDo: string[],
  patternIds: string[],
  caseType: string
): RiskReport {
  const levelLabel = RISK_LEVEL_LABELS[riskLevel].toLowerCase();
  const verifyCategories = deriveFallbackVerifyCategories(patternIds, caseType);

  const summaryRaw =
    survivingCount > 0
      ? `Signals match ${levelLabel} risk patterns across ${survivingCount} verified findings. Pause payments and verify through official sources first.`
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

function getCuratedFallbackPlatforms(goal: string | null): GroundedPlatform[] {
  const matching = goal
    ? CURATED_PLATFORMS.filter((item) => item.category === goal)
    : CURATED_PLATFORMS;
  const pool = matching.length > 0 ? matching : CURATED_PLATFORMS;
  return pool.slice(0, 5).map((item) => ({
    name: item.name,
    category: item.category,
    whyItMatches: sanitizeSafePathProse(item.whyItMatches, 8),
    officialDomain: normalizeDomain(item.officialDomain),
    sourceUrl: item.sourceUrl,
    deadlineInfo: item.deadlineInfo
      ? sanitizeSafePathProse(item.deadlineInfo, 8)
      : undefined,
    fromCuratedFallback: true,
  }));
}

function summarizeClaimsReason(claims: ClaimCheckItem[]): string {
  if (claims.length === 0) return 'No clear claims to compare';
  const differs = claims.filter((c) => c.result === 'differs').length;
  const matches = claims.filter((c) => c.result === 'matches').length;
  if (differs > 0) {
    return `${differs} claim${differs === 1 ? '' : 's'} differed from site`;
  }
  if (matches > 0) {
    return `${matches} claim${matches === 1 ? '' : 's'} matched official site`;
  }
  return 'Claims could not be confirmed';
}

function formatValidationError(issues: Array<{ message: string }>): string {
  return issues[0]?.message || 'Invalid request payload.';
}

export function createApiRouter() {
  const router = express.Router();

  // 1. HEALTH CHECK
  router.get('/health', (_req: Request, res: Response) => {
    res.status(200).json({
      ok: true,
      status: 'healthy',
      service: 'shadowshield-api',
      timestamp: new Date().toISOString(),
    });
  });

  // 2. TRIAGE
  router.post('/triage', async (req: Request, res: Response) => {
    const parsedReq = triageRequestSchema.safeParse(req.body ?? {});
    if (!parsedReq.success) {
      res.status(400).json({ error: formatValidationError(parsedReq.error.issues) });
      return;
    }

    const { text, categoryHint, image } = parsedReq.data;
    const trimmedText = text.trim();

    try {
      if (trimmedText && checkSafetyGuard(trimmedText).triggered) {
        res.json({ safetyHalt: true, triage: null });
        return;
      }

      const parts: Array<
        | { text: string }
        | { inlineData: { mimeType: string; data: string } }
      > = [];

      if (image) {
        parts.push({
          inlineData: {
            mimeType: image.mimeType === 'image/jpg' ? 'image/jpeg' : image.mimeType,
            data: image.data,
          },
        });
      }

      const promptSegments: string[] = [];
      if (categoryHint.trim()) {
        promptSegments.push(`User category selection: "${categoryHint.trim()}"`);
      }
      if (trimmedText) {
        promptSegments.push(`Submitted message text:\n"""\n${trimmedText}\n"""`);
      } else {
        promptSegments.push(
          'No pasted text was provided; please examine the attached screenshot carefully.'
        );
      }
      parts.push({ text: promptSegments.join('\n\n') });

      const ai = getGeminiClient();
      const response = await generateWithFailover(ai, {
        parts,
        systemInstruction: TRIAGE_SYSTEM_INSTRUCTION,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            caseType: { type: Type.STRING },
            language: { type: Type.STRING },
            summary: { type: Type.STRING },
            patternIds: { type: Type.ARRAY, items: { type: Type.STRING } },
            urgencyLevel: { type: Type.STRING, enum: ['low', 'medium', 'high'] },
            crisisIndicators: { type: Type.BOOLEAN },
            missingInfoQuestions: { type: Type.ARRAY, items: { type: Type.STRING } },
          },
          required: [
            'caseType',
            'language',
            'summary',
            'patternIds',
            'urgencyLevel',
            'crisisIndicators',
            'missingInfoQuestions',
          ],
        },
        timeoutMs: 25000,
      });

      const rawText = (response.text ?? '{}').trim();
      const parsed = JSON.parse(rawText) as Record<string, unknown>;
      const triage = sanitizeTriageResult(parsed);

      res.json({
        safetyHalt: triage.crisisIndicators,
        triage,
      });
    } catch (error) {
      const details = extractErrorDetails(error);
      let userMessage = details.message;
      let status = details.status && details.status >= 400 ? details.status : 500;
      if (isTimeoutError(details.message)) {
        status = 504;
        userMessage =
          'The triage service took too long due to temporary high demand. Please try again in a moment.';
      } else if (details.status === 403 || details.status === 400) {
        userMessage = 'The server AI configuration could not be verified.';
      } else if (details.status === 503 || details.status === 429) {
        userMessage =
          'The triage service is experiencing high demand. Please wait a moment and try again.';
      }
      res.status(status).json({
        error: userMessage,
      });
    }
  });

  // 3. INVESTIGATE (supports both screenshot extract_text and individual investigator agents)
  router.post('/investigate', async (req: Request, res: Response) => {
    const parsedReq = investigateRequestSchema.safeParse(req.body ?? {});
    if (!parsedReq.success) {
      res.status(400).json({ error: formatValidationError(parsedReq.error.issues) });
      return;
    }

    const payload = parsedReq.data;

    try {
      if (payload.mode === 'extract_text') {
        const extractedText = await extractTextFromImageServer(payload.image);
        const safetyHalt = Boolean(extractedText && checkSafetyGuard(extractedText).triggered);
        res.json({
          extractedText: safetyHalt ? '' : extractedText,
          safetyHalt,
        });
        return;
      }

      const caseText = payload.caseText.trim();
      if (checkSafetyGuard(caseText).triggered) {
        res.json({ safetyHalt: true, findings: [] });
        return;
      }

      const findings = await runInvestigatorServer(
        payload.agentId,
        caseText,
        payload.categoryHint,
        payload.triageSummary
      );
      res.json({ safetyHalt: false, findings });
    } catch (error) {
      const details = extractErrorDetails(error);
      let userMessage = details.message;
      let status = details.status && details.status >= 400 ? details.status : 500;
      if (isTimeoutError(details.message)) {
        status = 504;
        userMessage =
          'The investigation service took too long due to temporary demand. Please retry in a moment.';
      } else if (details.status === 403 || details.status === 400) {
        userMessage = 'The server AI configuration could not be verified.';
      } else if (details.status === 503 || details.status === 429) {
        userMessage =
          'The investigation service is experiencing high demand. Please retry in a moment.';
      }
      res.status(status).json({
        error: userMessage,
      });
    }
  });

  // 4. SKEPTIC
  router.post('/skeptic', async (req: Request, res: Response) => {
    const parsedReq = skepticRequestSchema.safeParse(req.body ?? {});
    if (!parsedReq.success) {
      res.status(400).json({ error: formatValidationError(parsedReq.error.issues) });
      return;
    }

    const caseText = parsedReq.data.caseText.trim();

    try {
      if (checkSafetyGuard(caseText).triggered) {
        res.json({ safetyHalt: true, challenges: [] });
        return;
      }

      const verifiedFindings = parsedReq.data.verifiedFindings.filter(
        (item) => item.verified !== false
      );

      if (verifiedFindings.length === 0) {
        res.json({ safetyHalt: false, challenges: [] });
        return;
      }

      const findingsPayload = verifiedFindings.map((f) => ({
        findingId: f.id,
        signal: f.signal,
        severity: f.severity,
        evidenceQuote: f.evidenceQuote,
        explanation: f.explanation,
      }));

      const skepticSystemInstruction = `You are the ShadowShield Skeptic Agent.
Your job is to cross-examine EVERY verified finding fairly and honestly by considering the most reasonable innocent or benign explanation first, then deciding whether the finding survives.

MANDATORY RULES:
1. For EACH finding in the input list, output an entry with its exact findingId.
2. First state the most reasonable innocent or benign explanation (innocentExplanation) in 12 words or fewer.
3. Then judge honestly whether the finding survives that explanation (verdict: "stands", "weakened", or "dismissed").
4. Do NOT be contrarian for its own sake: if the innocent explanation is weak or implausible (such as demanding an advance registration fee before an internship, asking for an OTP/PIN, or threatening to share private images unless paid), the verdict MUST be "stands".
5. Conversely, if a finding relies mainly on minor formatting issues, informal wording, or ordinary ambiguity that has a plausible benign explanation, mark it "weakened" or "dismissed".
6. Never accuse anyone by name, never output URLs or phone numbers, and keep "reasoning" to 1 concise sentence.`;

      const ai = getGeminiClient();
      const response = await generateWithFailover(ai, {
        parts: [
          {
            text: `Original caseText:\n"""\n${caseText}\n"""\n\nVerified findings to cross-examine:\n${JSON.stringify(
              findingsPayload,
              null,
              2
            )}`,
          },
        ],
        systemInstruction: skepticSystemInstruction,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            challenges: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  findingId: { type: Type.STRING },
                  verdict: {
                    type: Type.STRING,
                    enum: ['stands', 'weakened', 'dismissed'],
                  },
                  innocentExplanation: { type: Type.STRING },
                  reasoning: { type: Type.STRING },
                },
                required: ['findingId', 'verdict', 'innocentExplanation', 'reasoning'],
              },
            },
          },
          required: ['challenges'],
        },
        timeoutMs: 25000,
      });

      const rawText = (response.text ?? '{}').trim();
      const parsed = JSON.parse(rawText) as { challenges?: unknown };
      const rawChallenges = Array.isArray(parsed.challenges) ? parsed.challenges : [];

      const validIds = new Set(findingsPayload.map((f) => f.findingId));
      const challenges: SkepticChallenge[] = [];

      for (const item of rawChallenges) {
        if (!item || typeof item !== 'object') continue;
        const rec = item as Record<string, unknown>;
        const findingId = typeof rec.findingId === 'string' ? rec.findingId.trim() : '';
        if (!findingId || !validIds.has(findingId)) continue;

        const vRaw = typeof rec.verdict === 'string' ? rec.verdict.toLowerCase() : 'stands';
        const verdict: SkepticVerdict =
          vRaw === 'stands' || vRaw === 'weakened' || vRaw === 'dismissed'
            ? vRaw
            : 'stands';

        const rawInnocent =
          typeof rec.innocentExplanation === 'string' && rec.innocentExplanation.trim()
            ? rec.innocentExplanation.trim()
            : 'Ordinary casual wording or small-team communication.';
        const innocentExplanation = truncateToWords(rawInnocent, 12);

        const reasoning = stripUrlsAndPhones(
          typeof rec.reasoning === 'string' && rec.reasoning.trim()
            ? rec.reasoning.trim()
            : 'Evaluated against the submitted text.'
        );

        challenges.push({
          findingId,
          verdict,
          innocentExplanation,
          reasoning,
        });
      }

      res.json({ safetyHalt: false, challenges });
    } catch (error) {
      const details = extractErrorDetails(error);
      const isTimeout = isTimeoutError(details.message);
      const status = isTimeout
        ? 504
        : details.status && details.status >= 400
          ? details.status
          : 500;
      res.status(status).json({
        error: isTimeout
          ? 'Cross-examination timed out due to temporary demand.'
          : details.message || 'Skeptic cross-examination is temporarily unavailable.',
      });
    }
  });

  // 5. REPORT (authoritative deterministic scoring + Gemini narrative)
  router.post('/report', async (req: Request, res: Response) => {
    const parsedReq = reportRequestSchema.safeParse(req.body ?? {});
    if (!parsedReq.success) {
      res.status(400).json({ error: formatValidationError(parsedReq.error.issues) });
      return;
    }

    const {
      caseText,
      findings,
      survivingFindings: inputSurviving,
      challenges,
      riskLevel: inputRiskLevel,
      caseType,
      triagePatternIds,
      matchedPatterns: inputMatchedPatterns,
    } = parsedReq.data;

    try {
      const safetyProbeParts = [
        caseText,
        ...(findings ?? []).map((f) => `${f.signal} ${f.evidenceQuote}`),
        ...(inputSurviving ?? []).map((f) => `${f.signal} ${f.evidenceQuote}`),
      ]
        .filter(Boolean)
        .join(' ');

      if (safetyProbeParts && checkSafetyGuard(safetyProbeParts).triggered) {
        res.json({ safetyHalt: true, scoreBreakdown: null, report: null });
        return;
      }

      const normalizedChallenges: SkepticChallenge[] = challenges.map((c) => ({
        findingId: c.findingId,
        verdict: c.verdict,
        innocentExplanation: c.innocentExplanation,
        reasoning: c.reasoning ?? '',
      }));

      let serverScoreBreakdown = null;
      let survivingForModel: Array<{
        id: string;
        signal: string;
        severity: FindingSeverity;
        evidenceQuote: string;
        explanation: string;
        skepticVerdict: SkepticVerdict;
        patternId?: string;
      }> = [];

      if (findings && findings.length > 0) {
        const reVerified: VerifiedFinding[] = findings.map((f) => ({
          id: f.id,
          agentId: f.agentId,
          agentIds: f.agentIds && f.agentIds.length > 0 ? f.agentIds : [f.agentId],
          signal: truncateToWords(f.signal, 6),
          severity: f.severity,
          evidenceQuote: f.evidenceQuote,
          explanation: truncateToWords(f.explanation, 12),
          confidence: f.confidence,
          patternId: f.patternId,
          unverifiable: f.unverifiable,
          verified: f.verified !== false,
        }));

        serverScoreBreakdown = computeRiskScore(reVerified, normalizedChallenges, caseText);

        const challengeMap = new Map<string, SkepticChallenge>(
          normalizedChallenges.map((c) => [c.findingId, c])
        );

        survivingForModel = reVerified
          .filter((f) => f.verified)
          .filter((f) => (challengeMap.get(f.id)?.verdict ?? 'stands') !== 'dismissed')
          .map((f) => ({
            id: f.id,
            signal: f.signal,
            severity: f.severity,
            evidenceQuote: f.evidenceQuote,
            explanation: f.explanation,
            skepticVerdict: challengeMap.get(f.id)?.verdict ?? 'stands',
            ...(f.patternId ? { patternId: f.patternId } : {}),
          }));
      } else {
        survivingForModel = (inputSurviving ?? []).map((f) => ({
          id: f.id,
          signal: truncateToWords(f.signal, 6),
          severity: f.severity,
          evidenceQuote: f.evidenceQuote,
          explanation: truncateToWords(f.explanation, 12),
          skepticVerdict: f.skepticVerdict ?? 'stands',
          ...(f.patternId ? { patternId: f.patternId } : {}),
        }));
        if (caseText || normalizedChallenges.length > 0) {
          serverScoreBreakdown = computeRiskScore([], normalizedChallenges, caseText);
        }
      }

      const finalRiskLevel: RiskLevel =
        serverScoreBreakdown?.finalLevel ?? inputRiskLevel ?? 'low';

      const patternIdSet = new Set<string>(triagePatternIds);
      for (const f of survivingForModel) {
        if (f.patternId) patternIdSet.add(f.patternId);
      }
      const patternIds = Array.from(patternIdSet);

      const matchedPatterns =
        patternIds.length > 0
          ? patternIds
              .map((id) => PATTERN_BY_ID[id])
              .filter((p): p is NonNullable<typeof p> => Boolean(p))
              .map((p) => ({
                id: p.id,
                name: p.name,
                description: p.description,
                whatToDo: p.whatToDo,
              }))
          : (inputMatchedPatterns ?? []);

      const matchedWhatToDo = matchedPatterns.flatMap((p) => p.whatToDo);

      const reportSystemInstruction = `You are the ShadowShield Risk Report Writer.
Generate a glanceable, calm, non-accusatory risk summary from ONLY the provided surviving findings, computed risk level, case type, and matched pattern advice.

MANDATORY RULES:
1. NEVER state a verdict or accuse any person or organization. NEVER use the words "scam", "scammer", "you are being scammed", or "fraud". Always use "signals match" phrasing.
2. NEVER blame or shame the user.
3. NEVER claim to have checked, visited, or verified any website, phone number, bank/wallet account, or company.
4. NEVER output any URLs, website links, domain names, phone numbers, or helpline numbers.
5. Do NOT mention any facts not present in survivingFindings or matchedPatterns.
6. STRICT BREVITY LIMITS:
   - plainSummary: Maximum 25 words.
   - verifyCategories: Pick 1 to 4 category IDs strictly from: ${VALID_VERIFY_CATEGORY_IDS.join(', ')}.
   - whatWeCouldNotVerify: 2 to 4 short items (maximum 10 words each).
   - suggestedNextSteps: 3 to 4 items, each MAXIMUM 8 words, starting with an action verb (e.g., "Pause payment and verify official details"), incorporating advice from matchedPatterns.`;

      let report: RiskReport;
      try {
        const ai = getGeminiClient();
        const response = await generateWithFailover(ai, {
          parts: [
            {
              text: JSON.stringify(
                {
                  caseType,
                  riskLevel: finalRiskLevel,
                  survivingFindings: survivingForModel,
                  matchedPatterns,
                },
                null,
                2
              ),
            },
          ],
          systemInstruction: reportSystemInstruction,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              plainSummary: { type: Type.STRING },
              verifyCategories: {
                type: Type.ARRAY,
                items: { type: Type.STRING, enum: VALID_VERIFY_CATEGORY_IDS },
              },
              whatWeCouldNotVerify: { type: Type.ARRAY, items: { type: Type.STRING } },
              suggestedNextSteps: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
            required: [
              'plainSummary',
              'verifyCategories',
              'whatWeCouldNotVerify',
              'suggestedNextSteps',
            ],
          },
          timeoutMs: 25000,
        });

        const rawText = (response.text ?? '{}').trim();
        const parsed = JSON.parse(rawText) as Record<string, unknown>;

        const neutralizeLanguage = (text: string): string =>
          stripUrlsAndPhones(
            text
              .replace(/\byou are being scammed\b/gi, 'signals match common risk patterns')
              .replace(/\bthis is a scam\b/gi, 'signals match known risk patterns')
              .replace(/\bscammers?\b/gi, 'unverified senders')
              .replace(/\bscams?\b/gi, 'risk patterns')
              .replace(/\bfrauds?\b/gi, 'unverified requests')
          );

        const aiCategories = Array.isArray(parsed.verifyCategories)
          ? Array.from(
              new Set(
                parsed.verifyCategories.filter(
                  (id): id is VerifyCategoryId =>
                    typeof id === 'string' && VALID_VERIFY_SET.has(id)
                )
              )
            ).slice(0, 4)
          : [];

        const verifyCategories =
          aiCategories.length > 0
            ? aiCategories
            : deriveFallbackVerifyCategories(patternIds, caseType);

        const sanitizedUnverified = Array.isArray(parsed.whatWeCouldNotVerify)
          ? parsed.whatWeCouldNotVerify
              .filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
              .map((x) => truncateToWords(neutralizeLanguage(x), 10))
              .filter(Boolean)
              .slice(0, 4)
          : [];

        const aiSteps = Array.isArray(parsed.suggestedNextSteps)
          ? parsed.suggestedNextSteps
              .filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
              .map((x) => neutralizeLanguage(x))
          : [];

        const fallback = buildFallbackReport(
          survivingForModel.length,
          finalRiskLevel,
          matchedWhatToDo,
          patternIds,
          caseType
        );

        report = {
          plainSummary:
            truncateToWords(
              neutralizeLanguage(
                typeof parsed.plainSummary === 'string' ? parsed.plainSummary.trim() : ''
              ),
              25
            ) || fallback.plainSummary,
          verifyCategories,
          whatWeCouldNotVerify:
            sanitizedUnverified.length > 0 ? sanitizedUnverified : fallback.whatWeCouldNotVerify,
          suggestedNextSteps:
            mergePatternNextSteps(aiSteps, matchedWhatToDo).length > 0
              ? mergePatternNextSteps(aiSteps, matchedWhatToDo)
              : fallback.suggestedNextSteps,
          disclaimerLine: REPORT_DISCLAIMER_LINE,
        };
      } catch {
        report = buildFallbackReport(
          survivingForModel.length,
          finalRiskLevel,
          matchedWhatToDo,
          patternIds,
          caseType
        );
      }

      res.json({
        safetyHalt: false,
        scoreBreakdown: serverScoreBreakdown,
        report,
      });
    } catch (error) {
      const details = extractErrorDetails(error);
      res.status(details.status && details.status >= 400 ? details.status : 500).json({
        error: details.message || 'Unable to generate the risk report right now.',
      });
    }
  });

  // 6. SAFE PATH SCOUT (Google Search Grounding -> Structured JSON + curated fallback)
  router.post('/safepath/scout', async (req: Request, res: Response) => {
    const parsedReq = safepathScoutSchema.safeParse(req.body ?? {});
    if (!parsedReq.success) {
      res.status(400).json({ error: formatValidationError(parsedReq.error.issues) });
      return;
    }

    const { answers, language } = parsedReq.data;
    const goal = answers.goal ?? 'job';
    const field = answers.field ?? 'other';
    const city = answers.city.trim().slice(0, 80);
    const educationLevel = answers.educationLevel ?? '';
    const deadlineDate = answers.deadlineDate.trim();

    if (city && checkSafetyGuard(city).triggered) {
      res.json({ safetyHalt: true, platforms: [], groundedUris: [], usedCuratedFallback: false });
      return;
    }

    try {
      const ai = getGeminiClient();

      const searchPrompt = [
        `Find real, official, or widely established Pakistani portals and platforms for:`,
        `- Goal: ${goal}`,
        `- Field: ${field}`,
        city ? `- City / Region: ${city}, Pakistan` : `- Country: Pakistan`,
        educationLevel ? `- Education level: ${educationLevel}` : '',
        deadlineDate ? `- Target deadline: ${deadlineDate}` : '',
        `Strongly prefer Pakistani government (.gov.pk), HEC/university (.edu.pk), and established national portals (such as HEC, NJP, KPPSC/PPSC/FPSC, PSEB, DigiSkills, Ignite, Rozee, or major university portals).`,
        `List 4 to 6 real matching platforms, explaining why each fits and any known application window.`,
        `Do NOT use the words "safe", "guaranteed", or "verified".`,
      ]
        .filter(Boolean)
        .join('\n');

      let searchResponse;
      let searchLastError: unknown;
      for (const model of GEMINI_MODELS) {
        try {
          searchResponse = await withTimeout(
            ai.models.generateContent({
              model,
              contents: searchPrompt,
              config: {
                systemInstruction:
                  'You are a careful Pakistani opportunities researcher. Use Google Search to locate real official portals in Pakistan. Never call any portal "safe", "guaranteed", or "verified".',
                ...(model === 'gemini-4-hydrogen'
                  ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
                  : {}),
                tools: [{ googleSearch: {} }],
              },
            }),
            25000,
            `SafePath Scout (${model})`
          );
          break;
        } catch (err) {
          const details = extractErrorDetails(err);
          if (!searchLastError) searchLastError = err;
          const timedOut = details.message.toLowerCase().includes('timed out');
          if (!timedOut && !isTransientError(details.status, details.message)) {
            throw err;
          }
        }
      }

      if (!searchResponse) {
        throw searchLastError || new Error('Platform scout search failed.');
      }

      const rawChunks = searchResponse.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
      const groundedChunks: Array<{ index: number; uri: string; title: string }> = [];
      const seenUris = new Set<string>();
      for (const chunk of rawChunks) {
        const uri = typeof chunk?.web?.uri === 'string' ? chunk.web.uri.trim() : '';
        const title = typeof chunk?.web?.title === 'string' ? chunk.web.title.trim() : '';
        if (!uri || !isValidHttpsUrl(uri) || seenUris.has(uri)) continue;
        seenUris.add(uri);
        groundedChunks.push({ index: groundedChunks.length, uri, title });
      }

      if (groundedChunks.length === 0) {
        res.json({
          safetyHalt: false,
          platforms: getCuratedFallbackPlatforms(goal),
          groundedUris: [],
          usedCuratedFallback: true,
        });
        return;
      }

      const scoutText = (searchResponse.text ?? '').trim();
      const extractionPrompt = [
        `Convert the search findings below into 3 to 5 platform entries.`,
        `Language for whyItMatches and deadlineInfo: ${SAFE_PATH_LANG_INSTRUCTIONS[language]}`,
        `CRITICAL: You must select chunkIndex strictly from this list of grounded search sources (do NOT invent any URL or domain not supported by the source):`,
        JSON.stringify(
          groundedChunks.map((c) => ({ index: c.index, title: c.title })),
          null,
          2
        ),
        `Search findings prose:\n"""\n${scoutText}\n"""`,
      ].join('\n\n');

      const structResponse = await generateWithFailover(ai, {
        parts: [{ text: extractionPrompt }],
        systemInstruction: `Extract 3 to 5 official or established Pakistan platforms from the search text and match each strictly to a chunkIndex from the provided grounded sources.
Rules:
- whyItMatches: max 8 words.
- deadlineInfo: optional, max 8 words.
- officialDomain: clean domain like "hec.gov.pk" or "njp.gov.pk".
- NEVER write URLs in text fields. NEVER use the words "safe", "guaranteed", or "verified".`,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            platforms: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  name: { type: Type.STRING },
                  category: { type: Type.STRING },
                  whyItMatches: { type: Type.STRING },
                  officialDomain: { type: Type.STRING },
                  chunkIndex: { type: Type.INTEGER },
                  deadlineInfo: { type: Type.STRING },
                },
                required: ['name', 'category', 'whyItMatches', 'officialDomain', 'chunkIndex'],
              },
            },
          },
          required: ['platforms'],
        },
        timeoutMs: 20000,
      });

      const parsedStruct = JSON.parse((structResponse.text ?? '{}').trim()) as {
        platforms?: Array<Record<string, unknown>>;
      };
      const rawItems = Array.isArray(parsedStruct.platforms) ? parsedStruct.platforms : [];

      const groundedPlatforms: GroundedPlatform[] = [];
      const usedChunkIndexes = new Set<number>();

      for (const item of rawItems) {
        if (groundedPlatforms.length >= 5) break;
        const idx = typeof item.chunkIndex === 'number' ? Math.trunc(item.chunkIndex) : -1;
        const matchedChunk = groundedChunks[idx];
        if (!matchedChunk || !matchedChunk.uri || usedChunkIndexes.has(idx)) continue;

        const name = sanitizeSafePathProse(typeof item.name === 'string' ? item.name : '', 6);
        const category = sanitizeSafePathProse(
          typeof item.category === 'string' ? item.category : goal,
          4
        );
        const whyItMatches = sanitizeSafePathProse(
          typeof item.whyItMatches === 'string' ? item.whyItMatches : '',
          8
        );
        const officialDomain = normalizeDomain(
          typeof item.officialDomain === 'string' ? item.officialDomain : ''
        );
        const deadlineInfo =
          typeof item.deadlineInfo === 'string' && item.deadlineInfo.trim()
            ? sanitizeSafePathProse(item.deadlineInfo, 8)
            : undefined;

        if (!name || !whyItMatches || !officialDomain) continue;

        usedChunkIndexes.add(idx);
        groundedPlatforms.push({
          name,
          category: category || goal,
          whyItMatches,
          officialDomain,
          sourceUrl: matchedChunk.uri,
          groundingTitle: matchedChunk.title,
          ...(deadlineInfo ? { deadlineInfo } : {}),
        });
      }

      if (groundedPlatforms.length === 0) {
        res.json({
          safetyHalt: false,
          platforms: getCuratedFallbackPlatforms(goal),
          groundedUris: [],
          usedCuratedFallback: true,
        });
        return;
      }

      res.json({
        safetyHalt: false,
        platforms: groundedPlatforms,
        groundedUris: groundedChunks.map((c) => c.uri),
        usedCuratedFallback: false,
      });
    } catch (error) {
      const details = extractErrorDetails(error);
      const lowerMsg = details.message.toLowerCase();
      const shouldFallbackToCurated =
        details.status === 429 ||
        details.status === 503 ||
        details.status === 500 ||
        lowerMsg.includes('quota') ||
        lowerMsg.includes('resource_exhausted') ||
        lowerMsg.includes('timed out') ||
        lowerMsg.includes('unavailable');

      if (shouldFallbackToCurated) {
        res.json({
          safetyHalt: false,
          platforms: getCuratedFallbackPlatforms(goal),
          groundedUris: [],
          usedCuratedFallback: true,
        });
        return;
      }

      res.status(details.status && details.status >= 400 ? details.status : 500).json({
        error: details.message || 'Platform search failed. Please try again.',
      });
    }
  });

  // 7. SAFE PATH ROADMAP (Agent B Authenticity + Agent C Planner + deterministic date math)
  router.post('/safepath/roadmap', async (req: Request, res: Response) => {
    const parsedReq = safepathRoadmapSchema.safeParse(req.body ?? {});
    if (!parsedReq.success) {
      res.status(400).json({ error: formatValidationError(parsedReq.error.issues) });
      return;
    }

    const { answers, language, platforms: inputPlatforms, groundedUris } = parsedReq.data;
    const city = answers.city.trim().slice(0, 80);

    if (city && checkSafetyGuard(city).triggered) {
      res.json({ safetyHalt: true, platforms: [], steps: [] });
      return;
    }

    try {
      const ai = getGeminiClient();
      const groundedUriSet = new Set<string>(groundedUris);

      // Step 1: Pure-code Authenticity Checks + trust tiering
      const codeChecked: VettedPlatform[] = inputPlatforms
        .filter((p) => p.sourceUrl.trim().length > 0)
        .map((p) =>
          checkPlatformAuthenticityCode(
            {
              name: p.name,
              category: answers.goal ?? 'job',
              whyItMatches: p.whyItMatches,
              officialDomain: p.officialDomain,
              sourceUrl: p.sourceUrl,
              groundingTitle: p.groundingTitle,
              deadlineInfo: p.deadlineInfo,
              fromCuratedFallback: p.fromCuratedFallback,
            },
            groundedUriSet
          )
        );

      // Step 2: Authenticity Skeptic check (non-fatal)
      const concernsByIndex = new Map<number, string>();
      if (codeChecked.length > 0) {
        try {
          const skepticPayload = codeChecked.map((p, index) => ({
            index,
            name: p.name,
            officialDomain: p.officialDomain,
            domainClass: p.domainClass,
            trustTier: p.trustTier,
            isLookalike: p.isLookalike,
            usesHttps: p.usesHttps,
          }));

          const skepticResponse = await generateWithFailover(ai, {
            parts: [
              {
                text: `Evaluate these Pakistani platforms for concrete user cautions.\nLanguage: ${SAFE_PATH_LANG_INSTRUCTIONS[language]}\nPlatforms:\n${JSON.stringify(
                  skepticPayload,
                  null,
                  2
                )}`,
              },
            ],
            systemInstruction: `You are the Safe Path Authenticity Skeptic.
For each platform by index, return a "concern" ONLY if there is a concrete reason the user should double-check (such as commercial job board with third-party listings, unconfirmed domain class, or lookalike flag).
If a major government/HEC portal has no specific red flag beyond normal caution, leave concern empty/omitted.
STRICT RULES:
- Max 8 words per concern.
- NEVER use the words "safe", "guaranteed", or "verified".
- NEVER output URLs or phone numbers.`,
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                concerns: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      index: { type: Type.INTEGER },
                      concern: { type: Type.STRING },
                    },
                    required: ['index'],
                  },
                },
              },
              required: ['concerns'],
            },
            timeoutMs: 18000,
          });

          const parsedSkeptic = JSON.parse((skepticResponse.text ?? '{}').trim()) as {
            concerns?: Array<{ index?: unknown; concern?: unknown }>;
          };
          if (Array.isArray(parsedSkeptic.concerns)) {
            for (const item of parsedSkeptic.concerns) {
              if (typeof item.index !== 'number') continue;
              if (typeof item.concern === 'string' && item.concern.trim()) {
                const cleaned = sanitizeSafePathProse(item.concern, 8);
                if (cleaned) concernsByIndex.set(item.index, cleaned);
              }
            }
          }
        } catch {
          // Non-fatal: code-computed trust tiers remain intact
        }
      }

      const vettedPlatforms: VettedPlatform[] = codeChecked.map((p, index) => {
        const aiConcern = concernsByIndex.get(index);
        const lookalikeFallback = p.isLookalike
          ? 'Domain looks close to another official site'
          : undefined;
        const concern = aiConcern || lookalikeFallback;
        return concern ? { ...p, concern } : p;
      });

      // Step 3: Roadmap Planner Gemini call
      const plannerInput = {
        goal: answers.goal ?? 'job',
        field: answers.field ?? 'other',
        deadlineDate: answers.deadlineDate ?? '',
        city: city || 'Pakistan',
        educationLevel: answers.educationLevel ?? 'not specified',
        platforms: vettedPlatforms.map((p, index) => ({
          platformIndex: index,
          name: p.name,
          officialDomain: p.officialDomain,
          trustTier: p.trustTier,
        })),
      };

      const planResponse = await generateWithFailover(ai, {
        parts: [
          {
            text: `Create a 5 to 7 step roadmap for this user.\nLanguage: ${SAFE_PATH_LANG_INSTRUCTIONS[language]}\nInput:\n${JSON.stringify(
              plannerInput,
              null,
              2
            )}`,
          },
        ],
        systemInstruction: `You are the Safe Path Roadmap Planner for users in Pakistan, including low-literacy readers.
Create 5 to 7 clear, practical steps leading up to the user's deadline.
MANDATORY RULES:
1. Language: ${SAFE_PATH_LANG_INSTRUCTIONS[language]}
2. title: max 6 words.
3. whatYouNeed: 1 to 3 short items, max 6 words each (documents, IDs, skills, or info).
4. warningSign: max 8 words naming one red-flag to pause on (e.g. "Anyone asking for Easypaisa registration fees").
5. NEVER ask the user to pay any fee or transfer money in any step.
6. NEVER use the words "safe", "guaranteed", or "verified". NEVER write any URL or phone number.
7. daysBeforeDeadline: integer >= 0 (larger number = earlier step; 0 = final submission). Do NOT compute dates yourself.
8. platformIndex: optional integer indexing into the provided platforms array when a step uses that portal.
9. icon: one of ${VALID_ROADMAP_ICONS.join(', ')}.`,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            steps: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.STRING },
                  icon: { type: Type.STRING, enum: VALID_ROADMAP_ICONS },
                  title: { type: Type.STRING },
                  whatYouNeed: { type: Type.ARRAY, items: { type: Type.STRING } },
                  platformIndex: { type: Type.INTEGER },
                  daysBeforeDeadline: { type: Type.INTEGER },
                  warningSign: { type: Type.STRING },
                },
                required: [
                  'id',
                  'icon',
                  'title',
                  'whatYouNeed',
                  'daysBeforeDeadline',
                  'warningSign',
                ],
              },
            },
          },
          required: ['steps'],
        },
        timeoutMs: 25000,
      });

      const parsedPlan = JSON.parse((planResponse.text ?? '{}').trim()) as {
        steps?: Array<Record<string, unknown>>;
      };
      const items = Array.isArray(parsedPlan.steps) ? parsedPlan.steps : [];

      const rawSteps: RawRoadmapStep[] = [];
      for (let i = 0; i < items.length && rawSteps.length < 7; i++) {
        const rec = items[i];
        if (!rec || typeof rec !== 'object') continue;

        const iconRaw = typeof rec.icon === 'string' ? rec.icon.trim() : 'file-text';
        const icon: RoadmapIconKey = VALID_ROADMAP_ICON_SET.has(iconRaw)
          ? (iconRaw as RoadmapIconKey)
          : 'file-text';

        const title = sanitizeSafePathProse(typeof rec.title === 'string' ? rec.title : '', 6);
        const warningSign = sanitizeSafePathProse(
          typeof rec.warningSign === 'string' ? rec.warningSign : '',
          8
        );

        const whatYouNeed = Array.isArray(rec.whatYouNeed)
          ? rec.whatYouNeed
              .filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
              .map((x) => sanitizeSafePathProse(x, 8))
              .filter(Boolean)
              .slice(0, 3)
          : [];

        const daysRaw =
          typeof rec.daysBeforeDeadline === 'number'
            ? Math.max(0, Math.round(rec.daysBeforeDeadline))
            : Math.max(0, (items.length - 1 - i) * 7);

        const pIdx =
          typeof rec.platformIndex === 'number' &&
          Number.isInteger(rec.platformIndex) &&
          rec.platformIndex >= 0 &&
          rec.platformIndex < vettedPlatforms.length
            ? rec.platformIndex
            : undefined;

        if (!title || !warningSign) continue;

        rawSteps.push({
          id:
            typeof rec.id === 'string' && rec.id.trim() ? rec.id.trim() : `step-${i + 1}`,
          icon,
          title,
          whatYouNeed: whatYouNeed.length > 0 ? whatYouNeed : ['CNIC and basic details'],
          ...(pIdx !== undefined ? { platformIndex: pIdx } : {}),
          daysBeforeDeadline: daysRaw,
          warningSign,
        });
      }

      // Deterministic server-side date computation
      const steps = computeRoadmapDates(rawSteps, answers.deadlineDate);

      res.json({
        safetyHalt: false,
        platforms: vettedPlatforms,
        steps,
      });
    } catch (error) {
      const details = extractErrorDetails(error);
      const isTimeout = isTimeoutError(details.message);
      const status = isTimeout
        ? 504
        : details.status && details.status >= 400
          ? details.status
          : 500;
      res.status(status).json({
        error: isTimeout
          ? 'Roadmap planning took too long due to temporary demand. Please try again.'
          : details.message || 'Roadmap planning failed.',
      });
    }
  });

  // 8. VERIFY STEP (All 5 step verification agents + deterministic Traffic Light)
  router.post('/verify-step', async (req: Request, res: Response) => {
    const parsedReq = verifyStepRequestSchema.safeParse(req.body ?? {});
    if (!parsedReq.success) {
      res.status(400).json({ error: formatValidationError(parsedReq.error.issues) });
      return;
    }

    const { step, platform, goal, language, inputKind, textInput, image } = parsedReq.data;

    try {
      let extractedText: string | null = null;
      if (inputKind === 'screenshot' && image) {
        extractedText = await extractTextFromImageServer(image);
      }

      const caseText = [textInput.trim(), extractedText ?? ''].filter(Boolean).join('\n\n');
      if (!caseText) {
        res.status(400).json({ error: 'Could not read readable text from your submission.' });
        return;
      }

      if (checkSafetyGuard(caseText).triggered) {
        res.json({ safetyHalt: true, record: null });
        return;
      }

      const officialDomain = platform?.officialDomain ?? '';
      const platformName = platform?.name ?? '';
      const ai = getGeminiClient();

      // Claims Cross-Check helper (Search grounding Call 1 -> Structured JSON Call 2)
      const runClaimsCrossCheck = async (): Promise<{
        claims: ClaimCheckItem[];
        usedClaimFallback: boolean;
      }> => {
        let searchResponse;
        let searchUnavailable = false;
        try {
          const searchPrompt = [
            `Examine the user's received message/link below and extract up to 5 specific factual claims (organisation name, fee amount, deadline, contact email/phone, application process).`,
            platformName || officialDomain
              ? `Compare each claim against what the official platform "${platformName || officialDomain}" (${officialDomain || 'official portal'}) says on its own pages.`
              : `Compare each claim against official Pakistani government/university pages where applicable.`,
            `User submission:\n"""\n${caseText}\n"""`,
            `List each claim and whether official pages match it, differ from it, or cannot confirm it.`,
            `Never use the words "scam", "fraud", or "safe".`,
          ].join('\n\n');

          for (const model of GEMINI_MODELS) {
            try {
              searchResponse = await withTimeout(
                ai.models.generateContent({
                  model,
                  contents: searchPrompt,
                  config: {
                    systemInstruction:
                      'You check claims in a message against official Pakistan platform pages using Google Search. Be neutral, factual, and never say scam, fraud, or safe.',
                    ...(model === 'gemini-4-hydrogen'
                      ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
                      : {}),
                    tools: [{ googleSearch: {} }],
                  },
                }),
                12000,
                'VerifyClaims Search'
              );
              break;
            } catch (err) {
              const details = extractErrorDetails(err);
              if (!isTransientError(details.status, details.message)) {
                throw err;
              }
            }
          }
          if (!searchResponse) {
            searchUnavailable = true;
          }
        } catch {
          searchUnavailable = true;
        }

        const rawChunks =
          !searchUnavailable && searchResponse
            ? searchResponse.candidates?.[0]?.groundingMetadata?.groundingChunks ?? []
            : [];

        const groundedChunks: Array<{ index: number; uri: string; title: string }> = [];
        const seenUris = new Set<string>();
        for (const chunk of rawChunks) {
          const uri = typeof chunk?.web?.uri === 'string' ? chunk.web.uri.trim() : '';
          const title = typeof chunk?.web?.title === 'string' ? chunk.web.title.trim() : '';
          if (!uri || !isValidHttpsUrl(uri) || seenUris.has(uri)) continue;
          seenUris.add(uri);
          groundedChunks.push({ index: groundedChunks.length, uri, title });
        }

        const searchText = (
          !searchUnavailable && searchResponse?.text ? searchResponse.text : ''
        ).trim();
        const canCompareWithGrounding =
          !searchUnavailable && groundedChunks.length > 0 && Boolean(searchText);

        const structPrompt = canCompareWithGrounding
          ? [
              `Convert the comparison below into up to 5 structured claim checks.`,
              `Language for "claim" text: ${SAFE_PATH_LANG_INSTRUCTIONS[language]}`,
              `Available grounded sources (choose chunkIndex ONLY from this list for "matches" or "differs"):`,
              JSON.stringify(
                groundedChunks.map((c) => ({ index: c.index, title: c.title })),
                null,
                2
              ),
              `Comparison notes:\n"""\n${searchText}\n"""`,
            ].join('\n\n')
          : [
              `Extract up to 4 concrete factual claims (organisation name, fee, deadline, contact, process) from the user's message below.`,
              `Language for "claim" text: ${SAFE_PATH_LANG_INSTRUCTIONS[language]}`,
              `Because live official page comparison was unavailable, set result to "cannot_confirm" for every claim.`,
              `User submission:\n"""\n${caseText}\n"""`,
            ].join('\n\n');

        try {
          const structResponse = await generateWithFailover(ai, {
            parts: [{ text: structPrompt }],
            systemInstruction: `Structure factual claim checks from the provided input.
STRICT RULES:
- claim: max 8 words, plain language, NO URLs or phone numbers.
- result: "matches", "differs", or "cannot_confirm".
- chunkIndex: integer matching the provided grounded sources list whenever result is "matches" or "differs". Omit if "cannot_confirm".
- NEVER invent URLs or use the words "safe", "scam", "fraud", or "guaranteed".`,
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                claims: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      id: { type: Type.STRING },
                      claim: { type: Type.STRING },
                      result: {
                        type: Type.STRING,
                        enum: ['matches', 'differs', 'cannot_confirm'],
                      },
                      chunkIndex: { type: Type.INTEGER },
                    },
                    required: ['claim', 'result'],
                  },
                },
              },
              required: ['claims'],
            },
            timeoutMs: 15000,
          });

          const parsedClaims = JSON.parse((structResponse.text ?? '{}').trim()) as {
            claims?: Array<Record<string, unknown>>;
          };
          const rawClaims = Array.isArray(parsedClaims.claims) ? parsedClaims.claims : [];
          const claims: ClaimCheckItem[] = [];

          for (let i = 0; i < rawClaims.length && claims.length < 5; i++) {
            const rec = rawClaims[i];
            if (!rec || typeof rec !== 'object') continue;
            const cleanClaim = sanitizeSafePathProse(
              typeof rec.claim === 'string' ? rec.claim : '',
              8
            );
            if (!cleanClaim) continue;

            const rawRes =
              typeof rec.result === 'string' ? rec.result.trim() : 'cannot_confirm';
            const result: 'matches' | 'differs' | 'cannot_confirm' =
              rawRes === 'matches' || rawRes === 'differs' || rawRes === 'cannot_confirm'
                ? rawRes
                : 'cannot_confirm';

            if (result === 'matches' || result === 'differs') {
              if (!canCompareWithGrounding) {
                claims.push({
                  id: `claim-${i + 1}`,
                  claim: cleanClaim,
                  result: 'cannot_confirm',
                });
                continue;
              }
              const cIdx =
                typeof rec.chunkIndex === 'number' && Number.isInteger(rec.chunkIndex)
                  ? rec.chunkIndex
                  : -1;
              const chunk = groundedChunks[cIdx];
              if (!chunk || !isValidHttpsUrl(chunk.uri)) continue;
              claims.push({
                id: `claim-${i + 1}`,
                claim: cleanClaim,
                result,
                sourceUrl: chunk.uri,
              });
            } else {
              claims.push({
                id: `claim-${i + 1}`,
                claim: cleanClaim,
                result: 'cannot_confirm',
              });
            }
          }

          return { claims, usedClaimFallback: searchUnavailable };
        } catch {
          return { claims: [], usedClaimFallback: true };
        }
      };

      // Parallel execution: Link Inspector + Sender Check + Pressure + Payment + Claim Cross-Check
      const linkResult = inspectLinks(caseText, officialDomain, inputKind === 'link');
      const senderResult = inspectSender(caseText, officialDomain, platformName);

      const [pressureSettled, paymentSettled, claimsSettled] = await Promise.allSettled([
        withTimeout(
          runInvestigatorServer('pressure_analyst', caseText, '', ''),
          30000,
          'PressureAnalyst'
        ),
        withTimeout(
          runInvestigatorServer('payment_analyst', caseText, '', ''),
          30000,
          'PaymentAnalyst'
        ),
        withTimeout(runClaimsCrossCheck(), 30000, 'ClaimsCrossCheck'),
      ]);

      const rawFindings: RawFinding[] = [
        ...(pressureSettled.status === 'fulfilled' ? pressureSettled.value : []),
        ...(paymentSettled.status === 'fulfilled' ? paymentSettled.value : []),
      ];

      const verifiedFindings: VerifiedFinding[] = verifyAndDeduplicateFindings(
        rawFindings,
        caseText
      );

      const claims: ClaimCheckItem[] =
        claimsSettled.status === 'fulfilled' ? claimsSettled.value.claims : [];
      const usedClaimFallback =
        claimsSettled.status === 'fulfilled' ? claimsSettled.value.usedClaimFallback : true;

      // Agent 5: Skeptic challenges fail checks, differs claims, and verified findings
      const skepticTargets: Array<{
        targetId: string;
        targetType: 'claim' | 'link' | 'sender' | 'finding';
        label: string;
        detail: string;
      }> = [];

      if (linkResult.status === 'fail') {
        skepticTargets.push({
          targetId: 'link-fail',
          targetType: 'link',
          label: linkResult.reason,
          detail: linkResult.items.map((i) => i.url).join(', '),
        });
      }
      if (senderResult.status === 'fail') {
        skepticTargets.push({
          targetId: 'sender-fail',
          targetType: 'sender',
          label: senderResult.reason,
          detail: senderResult.emailsFound.join(', '),
        });
      }
      for (const c of claims) {
        if (c.result === 'differs') {
          skepticTargets.push({
            targetId: c.id,
            targetType: 'claim',
            label: c.claim,
            detail: c.sourceUrl ?? '',
          });
        }
      }
      for (const f of verifiedFindings) {
        if (f.verified) {
          skepticTargets.push({
            targetId: f.id,
            targetType: 'finding',
            label: f.signal,
            detail: f.evidenceQuote,
          });
        }
      }

      let skepticChallenges: StepSkepticChallenge[] = [];
      if (skepticTargets.length > 0) {
        try {
          const skepticRes = await generateWithFailover(ai, {
            parts: [
              {
                text: `Platform: ${platformName} (${officialDomain})\nLanguage: ${SAFE_PATH_LANG_INSTRUCTIONS[language]}\nUser input:\n"""\n${caseText}\n"""\n\nItems to challenge:\n${JSON.stringify(
                  skepticTargets,
                  null,
                  2
                )}`,
              },
            ],
            systemInstruction: `You are the Safe Path Verification Skeptic.
Challenge each item ("differs" claim, fail check, or content finding) with the most reasonable innocent explanation first, then give an honest verdict: "stands", "weakened", or "dismissed".
STRICT RULES:
- innocentExplanation: max 12 words in the requested language.
- Do NOT be contrarian: if there is an advance fee demand, OTP/PIN ask, fake subdomain trick, or free email impersonating an official agency, verdict MUST be "stands".
- NEVER accuse anyone or use the words "scam", "fraud", or "safe". NEVER output URLs or phone numbers.`,
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                challenges: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      targetId: { type: Type.STRING },
                      verdict: {
                        type: Type.STRING,
                        enum: ['stands', 'weakened', 'dismissed'],
                      },
                      innocentExplanation: { type: Type.STRING },
                    },
                    required: ['targetId', 'verdict', 'innocentExplanation'],
                  },
                },
              },
              required: ['challenges'],
            },
            timeoutMs: 25000,
          });

          const parsedSkeptic = JSON.parse((skepticRes.text ?? '{}').trim()) as {
            challenges?: Array<Record<string, unknown>>;
          };
          const rawChallenges = Array.isArray(parsedSkeptic.challenges)
            ? parsedSkeptic.challenges
            : [];
          const targetById = new Map(skepticTargets.map((t) => [t.targetId, t]));

          skepticChallenges = rawChallenges
            .filter((c) => c && typeof c.targetId === 'string' && targetById.has(c.targetId))
            .map((c) => {
              const t = targetById.get(String(c.targetId))!;
              const vRaw =
                typeof c.verdict === 'string' ? c.verdict.toLowerCase() : 'stands';
              const verdict: SkepticVerdict =
                vRaw === 'stands' || vRaw === 'weakened' || vRaw === 'dismissed'
                  ? vRaw
                  : 'stands';
              const innocentExplanation =
                sanitizeSafePathProse(
                  typeof c.innocentExplanation === 'string' ? c.innocentExplanation : '',
                  12
                ) || 'Could be informal wording or partner notice';
              return {
                targetId: t.targetId,
                targetType: t.targetType,
                label: t.label,
                verdict,
                innocentExplanation,
              };
            });
        } catch {
          skepticChallenges = skepticTargets.map((t) => ({
            targetId: t.targetId,
            targetType: t.targetType,
            label: t.label,
            verdict: 'stands',
            innocentExplanation: 'Cross-examination unavailable for this item',
          }));
        }
      }

      const trafficLight = computeStepTrafficLight({
        caseText,
        goal: goal ?? null,
        linkResult,
        senderResult,
        findings: verifiedFindings,
        claims,
        skepticChallenges,
      });

      const summarySixWords = sanitizeSafePathProse(trafficLight.reasonSummary, 6);

      const record: StepVerificationRecord = {
        id: `chk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        stepId: step.id,
        stepTitle: step.title,
        stepIcon: step.icon,
        platformName: platform?.name ?? step.title,
        platformDomain: platform?.officialDomain ?? '',
        platformUrl: platform?.sourceUrl ?? '',
        checkedAtIso: new Date().toISOString(),
        inputKind,
        caseText,
        extractedText,
        linkResult,
        senderResult,
        findings: verifiedFindings,
        claims,
        claimsSummaryReason: summarizeClaimsReason(claims),
        skepticChallenges,
        trafficLight,
        summarySixWords,
        usedClaimFallback,
      };

      res.json({ safetyHalt: false, record });
    } catch (error) {
      const details = extractErrorDetails(error);
      const isTimeout = isTimeoutError(details.message);
      const status = isTimeout
        ? 504
        : details.status && details.status >= 400
          ? details.status
          : 500;
      res.status(status).json({
        error: isTimeout
          ? 'Step verification took too long due to temporary demand. Please try again.'
          : details.message || 'Step verification could not complete right now.',
      });
    }
  });

  return router;
}
