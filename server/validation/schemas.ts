import { z } from 'zod';

const MAX_TEXT_BYTES = 20 * 1024; // 20 KB
const MAX_IMAGE_BYTES = 15 * 1024 * 1024; // 15 MB

export const boundedTextSchema = z
  .string()
  .refine(
    (value) => Buffer.byteLength(value, 'utf8') <= MAX_TEXT_BYTES,
    'Text exceeds the 20 KB limit.'
  );

export const uploadedImagePayloadSchema = z.object({
  mimeType: z
    .string()
    .transform((v) => v.trim().toLowerCase())
    .refine(
      (v) =>
        ['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'image/gif'].includes(v),
      'Unsupported image format. Please use PNG, JPG, WEBP, or GIF.'
    ),
  data: z
    .string()
    .min(1, 'Image payload is empty.')
    .refine(
      (v) => Buffer.byteLength(v, 'base64') <= MAX_IMAGE_BYTES,
      'Image exceeds the 15 MB size limit.'
    ),
});

export const triageRequestSchema = z
  .object({
    text: boundedTextSchema.optional().default(''),
    categoryHint: z.string().max(120).optional().default(''),
    image: uploadedImagePayloadSchema.nullable().optional(),
  })
  .refine(
    (val) => val.text.trim().length > 0 || Boolean(val.image),
    'Please provide message text or an image screenshot.'
  );

export const investigateExtractSchema = z.object({
  mode: z.literal('extract_text'),
  image: uploadedImagePayloadSchema,
});

export const investigateAgentSchema = z.object({
  mode: z.literal('agent').optional(),
  agentId: z.enum([
    'document_analyst',
    'pressure_analyst',
    'payment_analyst',
    'pattern_matcher',
  ]),
  caseText: boundedTextSchema.refine((v) => v.trim().length > 0, 'caseText is required.'),
  categoryHint: z.string().max(120).optional().default(''),
  triageSummary: z.string().max(4000).optional().default(''),
});

export const investigateRequestSchema = z.union([
  investigateExtractSchema,
  investigateAgentSchema,
]);

const rawFindingSchema = z.object({
  id: z.string().min(1).max(128),
  agentId: z.enum([
    'document_analyst',
    'pressure_analyst',
    'payment_analyst',
    'pattern_matcher',
  ]),
  agentIds: z
    .array(
      z.enum([
        'document_analyst',
        'pressure_analyst',
        'payment_analyst',
        'pattern_matcher',
      ])
    )
    .max(4)
    .optional(),
  signal: z.string().min(1).max(200),
  severity: z.enum(['low', 'medium', 'high']),
  evidenceQuote: z.string().min(1).max(1000),
  explanation: z.string().max(500),
  confidence: z.number().min(0).max(1),
  patternId: z.string().max(100).optional(),
  unverifiable: z.boolean().optional(),
  verified: z.boolean().optional(),
});

export const skepticRequestSchema = z.object({
  caseText: boundedTextSchema.refine((v) => v.trim().length > 0, 'caseText is required.'),
  verifiedFindings: z.array(rawFindingSchema).max(30),
});

const skepticChallengeSchema = z.object({
  findingId: z.string().min(1).max(128),
  verdict: z.enum(['stands', 'weakened', 'dismissed']),
  innocentExplanation: z.string().max(400),
  reasoning: z.string().max(800).optional().default(''),
});

export const reportRequestSchema = z.object({
  caseText: boundedTextSchema.optional().default(''),
  findings: z.array(rawFindingSchema).max(30).optional(),
  survivingFindings: z
    .array(
      z.object({
        id: z.string().min(1).max(128),
        signal: z.string().max(200),
        severity: z.enum(['low', 'medium', 'high']),
        evidenceQuote: z.string().max(1000),
        explanation: z.string().max(500),
        skepticVerdict: z.enum(['stands', 'weakened', 'dismissed']).optional(),
        patternId: z.string().max(100).optional(),
      })
    )
    .max(30)
    .optional(),
  challenges: z.array(skepticChallengeSchema).max(30).optional().default([]),
  riskLevel: z.enum(['low', 'moderate', 'high', 'very_high']).optional(),
  caseType: z.string().max(120).optional().default('Suspicious communication'),
  triagePatternIds: z.array(z.string().max(100)).max(12).optional().default([]),
  matchedPatterns: z
    .array(
      z.object({
        id: z.string().max(100),
        name: z.string().max(200),
        description: z.string().max(600),
        whatToDo: z.array(z.string().max(300)).max(6),
      })
    )
    .max(12)
    .optional(),
});

const safePathAnswersSchema = z.object({
  goal: z
    .enum(['job', 'internship', 'admission', 'scholarship', 'online_earning', 'govt_service'])
    .nullable()
    .optional(),
  field: z
    .enum(['it', 'medical', 'engineering', 'business', 'teaching', 'skilled_work', 'other'])
    .nullable()
    .optional(),
  deadlineDate: z.string().max(40).optional().default(''),
  deadlinePreset: z
    .enum(['this_month', 'three_months', 'six_months', 'this_year'])
    .nullable()
    .optional(),
  city: boundedTextSchema.optional().default('Peshawar'),
  educationLevel: z
    .enum(['matric', 'intermediate', 'bachelors', 'masters'])
    .nullable()
    .optional(),
});

export const safepathScoutSchema = z.object({
  answers: safePathAnswersSchema,
  language: z.enum(['en', 'ur', 'roman']).optional().default('en'),
});

export const safepathRoadmapSchema = z.object({
  answers: safePathAnswersSchema,
  language: z.enum(['en', 'ur', 'roman']).optional().default('en'),
  platforms: z
    .array(
      z.object({
        name: z.string().max(160),
        officialDomain: z.string().max(160),
        whyItMatches: z.string().max(300),
        deadlineInfo: z.string().max(200).optional(),
        sourceUrl: z.string().max(500),
        groundingTitle: z.string().max(240).optional(),
        fromCuratedFallback: z.boolean().optional(),
      })
    )
    .max(6),
  groundedUris: z.array(z.string().max(500)).max(24).optional().default([]),
});

export const verifyStepRequestSchema = z
  .object({
    step: z.object({
      id: z.string().min(1).max(128),
      title: z.string().min(1).max(200),
      icon: z.enum([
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
      ]),
      whatYouNeed: z.array(z.string().max(200)).max(5).optional().default([]),
      platformIndex: z.number().int().min(0).max(10).optional(),
      daysBeforeDeadline: z.number().optional().default(0),
      computedDateIso: z.string().max(40).optional().default(''),
      displayDateShort: z.string().max(40).optional().default(''),
      warningSign: z.string().max(200).optional().default(''),
    }),
    platform: z
      .object({
        name: z.string().max(160),
        officialDomain: z.string().max(160),
        sourceUrl: z.string().max(500),
      })
      .nullable()
      .optional(),
    goal: z
      .enum(['job', 'internship', 'admission', 'scholarship', 'online_earning', 'govt_service'])
      .nullable()
      .optional(),
    language: z.enum(['en', 'ur', 'roman']).optional().default('en'),
    inputKind: z.enum(['text', 'link', 'screenshot']),
    textInput: boundedTextSchema.optional().default(''),
    image: uploadedImagePayloadSchema.nullable().optional(),
  })
  .refine(
    (val) =>
      (val.inputKind === 'screenshot' && Boolean(val.image)) ||
      (val.inputKind !== 'screenshot' && val.textInput.trim().length > 0),
    'Provide text, a link, or a screenshot to verify.'
  );
