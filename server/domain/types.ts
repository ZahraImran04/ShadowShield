export type VerifyCategoryId =
  | 'check_company'
  | 'check_university_or_degree'
  | 'check_phone_number'
  | 'check_bank_or_wallet_claim'
  | 'check_identity_document'
  | 'report_cybercrime';

export type CaseCategoryOption =
  | ''
  | 'Job offer'
  | 'Admission or scholarship offer'
  | 'Payment request'
  | 'Message from someone claiming to be someone I know'
  | 'Threat or blackmail'
  | 'Not sure';

export type UrgencyLevel = 'low' | 'medium' | 'high';

export interface TriageResult {
  caseType: string;
  language: string;
  summary: string;
  patternIds: string[];
  urgencyLevel: UrgencyLevel;
  crisisIndicators: boolean;
  missingInfoQuestions: string[];
}

export type InvestigatorAgentId =
  | 'document_analyst'
  | 'pressure_analyst'
  | 'payment_analyst'
  | 'pattern_matcher';

export type FindingSeverity = 'low' | 'medium' | 'high';
export type SkepticVerdict = 'stands' | 'weakened' | 'dismissed';
export type RiskLevel = 'low' | 'moderate' | 'high' | 'very_high';

export interface RawFinding {
  id: string;
  agentId: InvestigatorAgentId;
  signal: string;
  severity: FindingSeverity;
  evidenceQuote: string;
  explanation: string;
  confidence: number;
  patternId?: string;
  unverifiable?: boolean;
}

export interface VerifiedFinding {
  id: string;
  agentId: InvestigatorAgentId;
  agentIds: InvestigatorAgentId[];
  signal: string;
  severity: FindingSeverity;
  evidenceQuote: string;
  explanation: string;
  confidence: number;
  patternId?: string;
  unverifiable?: boolean;
  verified: boolean;
}

export interface SkepticChallenge {
  findingId: string;
  verdict: SkepticVerdict;
  innocentExplanation: string;
  reasoning: string;
}

export interface RedFlagFloorRule {
  id: string;
  label: string;
  matchedFindingId: string;
}

export interface ScoreContribution {
  findingId: string;
  signal: string;
  severity: FindingSeverity;
  severityWeight: number;
  confidence: number;
  verdict: SkepticVerdict;
  verdictMultiplier: number;
  corroborationBonus: number;
  agentIds: InvestigatorAgentId[];
  finalWeight: number;
}

export interface ScoreBreakdown {
  rawScore: number;
  computedLevelFromScore: RiskLevel;
  finalLevel: RiskLevel;
  contributions: ScoreContribution[];
  redFlagFloorsApplied: RedFlagFloorRule[];
}

export interface RiskReport {
  plainSummary: string;
  verifyCategories: VerifyCategoryId[];
  whatWeCouldNotVerify: string[];
  suggestedNextSteps: string[];
  disclaimerLine: string;
}

export type CuratedGoalCategory =
  | 'job'
  | 'internship'
  | 'admission'
  | 'scholarship'
  | 'online_earning'
  | 'govt_service';

export type SafePathLanguage = 'en' | 'ur' | 'roman';
export type SafePathGoalId = CuratedGoalCategory;
export type SafePathFieldId =
  | 'it'
  | 'medical'
  | 'engineering'
  | 'business'
  | 'teaching'
  | 'skilled_work'
  | 'other';
export type QuickDeadlinePreset = 'this_month' | 'three_months' | 'six_months' | 'this_year';
export type EducationLevelId = 'matric' | 'intermediate' | 'bachelors' | 'masters';

export interface SafePathAnswers {
  goal: SafePathGoalId | null;
  field: SafePathFieldId | null;
  deadlineDate: string;
  deadlinePreset: QuickDeadlinePreset | null;
  city: string;
  educationLevel: EducationLevelId | null;
}

export type DomainClass = '.gov.pk' | '.edu.pk' | '.org.pk' | '.com.pk' | 'other';
export type TrustTier = 'official_match' | 'likely_genuine' | 'unconfirmed';

export interface GroundedPlatform {
  name: string;
  category: string;
  whyItMatches: string;
  officialDomain: string;
  sourceUrl: string;
  groundingTitle?: string;
  deadlineInfo?: string;
  fromCuratedFallback?: boolean;
}

export interface VettedPlatform extends GroundedPlatform {
  usesHttps: boolean;
  domainClass: DomainClass;
  matchesCurated: boolean;
  isLookalike: boolean;
  isGrounded: boolean;
  trustTier: TrustTier;
  concern?: string;
}

export type RoadmapIconKey =
  | 'file-text'
  | 'search'
  | 'user-check'
  | 'upload'
  | 'send'
  | 'calendar'
  | 'shield-alert'
  | 'award'
  | 'briefcase'
  | 'graduation-cap';

export interface RawRoadmapStep {
  id: string;
  icon: RoadmapIconKey;
  title: string;
  whatYouNeed: string[];
  platformIndex?: number;
  daysBeforeDeadline: number;
  warningSign: string;
}

export interface RoadmapStep extends RawRoadmapStep {
  computedDateIso: string;
  displayDateShort: string;
}

export type VerifyInputKind = 'text' | 'link' | 'screenshot';
export type CheckStatus = 'pass' | 'warn' | 'fail';

export interface LinkCheckItem {
  url: string;
  host: string;
  status: CheckStatus;
  reason: string;
}

export interface LinkInspectorResult {
  status: CheckStatus;
  reason: string;
  items: LinkCheckItem[];
}

export interface SenderCheckResult {
  status: CheckStatus;
  reason: string;
  emailsFound: string[];
}

export type ClaimCrossCheckStatus = 'matches' | 'differs' | 'cannot_confirm';

export interface ClaimCheckItem {
  id: string;
  claim: string;
  result: ClaimCrossCheckStatus;
  sourceUrl?: string;
}

export type StepSkepticVerdict = 'stands' | 'weakened' | 'dismissed';

export interface StepSkepticChallenge {
  targetId: string;
  targetType: 'claim' | 'link' | 'sender' | 'finding';
  label: string;
  verdict: StepSkepticVerdict;
  innocentExplanation: string;
}

export type TrafficLightColor = 'red' | 'amber' | 'green';

export interface TrafficLightResult {
  light: TrafficLightColor;
  verdictWord: string;
  reasonSummary: string;
  nothingToCompare: boolean;
  contributingChecks: string[];
  safetyNote: string;
}

export interface StepVerificationRecord {
  id: string;
  stepId: string;
  stepTitle: string;
  stepIcon: RoadmapIconKey;
  platformName: string;
  platformDomain: string;
  platformUrl: string;
  checkedAtIso: string;
  inputKind: VerifyInputKind;
  caseText: string;
  extractedText: string | null;
  linkResult: LinkInspectorResult;
  senderResult: SenderCheckResult;
  findings: VerifiedFinding[];
  claims: ClaimCheckItem[];
  claimsSummaryReason: string;
  skepticChallenges: StepSkepticChallenge[];
  trafficLight: TrafficLightResult;
  summarySixWords: string;
  usedClaimFallback?: boolean;
}
