import type { CuratedGoalCategory } from '../curatedPlatforms';
import type { VerifiedFinding } from './case';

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
  deadlineDate: string; // YYYY-MM-DD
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
  computedDateIso: string; // YYYY-MM-DD computed in code
  displayDateShort: string; // e.g. "18 Dec"
}

export type SafePathStage = 'wizard' | 'loading' | 'roadmap' | 'error';

export type SafePathLoadingPhase = 'scout' | 'authenticity' | 'planner';

export interface SafePathResult {
  platforms: VettedPlatform[];
  usedCuratedFallback: boolean;
  steps: RoadmapStep[];
}

// ============================================================================
// Step Verification Types
// ============================================================================

export type VerifyInputKind = 'text' | 'link' | 'screenshot';

export type CheckStatus = 'pass' | 'warn' | 'fail';

export interface LinkCheckItem {
  url: string;
  host: string;
  status: CheckStatus;
  reason: string; // max 6 words
}

export interface LinkInspectorResult {
  status: CheckStatus;
  reason: string; // max 6 words
  items: LinkCheckItem[];
}

export interface SenderCheckResult {
  status: CheckStatus;
  reason: string; // max 6 words
  emailsFound: string[];
}

export type ClaimCrossCheckStatus = 'matches' | 'differs' | 'cannot_confirm';

export interface ClaimCheckItem {
  id: string;
  claim: string; // max 8 words
  result: ClaimCrossCheckStatus;
  sourceUrl?: string; // ONLY from grounding metadata
}

export type StepSkepticVerdict = 'stands' | 'weakened' | 'dismissed';

export interface StepSkepticChallenge {
  targetId: string;
  targetType: 'claim' | 'link' | 'sender' | 'finding';
  label: string;
  verdict: StepSkepticVerdict;
  innocentExplanation: string; // max 12 words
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
