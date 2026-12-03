import type { VerifyCategoryId } from '../verifySources';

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

export interface UploadedImage {
  name: string;
  mimeType: string;
  base64: string;
  dataUrl: string;
}

export type CaseStatus =
  | 'intake'
  | 'triaging'
  | 'safety_halt'
  | 'overview'
  | 'investigation'
  | 'report'
  | 'error';

export type SafetyTriggerSource = 'local_guard' | 'ai_triage';

export type InvestigatorAgentId =
  | 'document_analyst'
  | 'pressure_analyst'
  | 'payment_analyst'
  | 'pattern_matcher';

export type AgentStatus = 'idle' | 'working' | 'done' | 'failed';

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

export interface AgentRunState {
  agentId: InvestigatorAgentId;
  name: string;
  role: string;
  status: AgentStatus;
  findingCount: number;
  errorMessage: string | null;
}

export interface Case {
  id: string;
  createdAt: string;
  inputText: string;
  categoryHint: CaseCategoryOption;
  image: UploadedImage | null;
  extractedText: string | null;
  caseText: string;
  isExtractingText: boolean;
  status: CaseStatus;
  safetyTriggerSource: SafetyTriggerSource | null;
  triage: TriageResult | null;
  agentStates: Record<InvestigatorAgentId, AgentRunState>;
  rawFindings: RawFinding[];
  findings: VerifiedFinding[];
  skepticChallenges: SkepticChallenge[];
  skepticUnavailableNotice: string | null;
  scoreBreakdown: ScoreBreakdown | null;
  riskReport: RiskReport | null;
  isGeneratingReport: boolean;
  errorMessage: string | null;
}
