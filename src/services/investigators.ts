import type {
  AgentRunState,
  CaseCategoryOption,
  InvestigatorAgentId,
  RawFinding,
} from '../types/case';
import { postApiJson } from './apiClient';

export interface InvestigatorAgentMeta {
  agentId: InvestigatorAgentId;
  name: string;
  role: string;
}

export const INVESTIGATOR_AGENTS: InvestigatorAgentMeta[] = [
  {
    agentId: 'document_analyst',
    name: 'Document Analyst',
    role: 'Checks wording, formatting, and missing details',
  },
  {
    agentId: 'pressure_analyst',
    name: 'Pressure Analyst',
    role: 'Spots urgency, secrecy, and emotional pressure',
  },
  {
    agentId: 'payment_analyst',
    name: 'Payment Analyst',
    role: 'Reviews how money or codes are requested',
  },
  {
    agentId: 'pattern_matcher',
    name: 'Pattern Matcher',
    role: 'Matches signals against the 8-pattern library',
  },
];

export const AGENT_NAME_BY_ID: Record<InvestigatorAgentId, string> = {
  document_analyst: 'Document Analyst',
  pressure_analyst: 'Pressure Analyst',
  payment_analyst: 'Payment Analyst',
  pattern_matcher: 'Pattern Matcher',
};

export function createInitialAgentStates(): Record<InvestigatorAgentId, AgentRunState> {
  return {
    document_analyst: {
      agentId: 'document_analyst',
      name: 'Document Analyst',
      role: 'Checks wording, formatting, and missing details',
      status: 'idle',
      findingCount: 0,
      errorMessage: null,
    },
    pressure_analyst: {
      agentId: 'pressure_analyst',
      name: 'Pressure Analyst',
      role: 'Spots urgency, secrecy, and emotional pressure',
      status: 'idle',
      findingCount: 0,
      errorMessage: null,
    },
    payment_analyst: {
      agentId: 'payment_analyst',
      name: 'Payment Analyst',
      role: 'Reviews how money or codes are requested',
      status: 'idle',
      findingCount: 0,
      errorMessage: null,
    },
    pattern_matcher: {
      agentId: 'pattern_matcher',
      name: 'Pattern Matcher',
      role: 'Matches signals against the 8-pattern library',
      status: 'idle',
      findingCount: 0,
      errorMessage: null,
    },
  };
}

export interface InvestigatorRequest {
  caseText: string;
  categoryHint: CaseCategoryOption;
  triageSummary?: string;
}

export interface InvestigatorResponse {
  safetyHalt: boolean;
  findings: RawFinding[];
}

export async function runInvestigatorAgent(
  agentId: InvestigatorAgentId,
  input: InvestigatorRequest,
  signal?: AbortSignal
): Promise<InvestigatorResponse> {
  const payload = await postApiJson<{
    safetyHalt?: boolean;
    findings?: RawFinding[];
  }>(
    '/api/investigate',
    {
      mode: 'agent',
      agentId,
      caseText: input.caseText,
      categoryHint: input.categoryHint,
      triageSummary: input.triageSummary ?? '',
    },
    `${AGENT_NAME_BY_ID[agentId]} could not complete.`,
    signal
  );

  return {
    safetyHalt: Boolean(payload.safetyHalt),
    findings: Array.isArray(payload.findings) ? payload.findings : [],
  };
}
