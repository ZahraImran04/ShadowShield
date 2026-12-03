import { checkSafetyGuard } from '../safety';
import { extractTextFromImage } from './gemini';
import {
  INVESTIGATOR_AGENTS,
  runInvestigatorAgent,
} from './investigators';
import type {
  AgentStatus,
  CaseCategoryOption,
  InvestigatorAgentId,
  RawFinding,
  UploadedImage,
} from '../types/case';

const AGENT_TIMEOUT_MS = 30_000;
const MAX_ATTEMPTS_PER_AGENT = 2; // Initial attempt + 1 retry on failure

export interface CoordinatorCallbacks {
  onExtractionStart: () => void;
  onCaseTextReady: (extractedText: string | null, caseText: string) => void;
  onSafetyHalt: () => void;
  onAgentStatus: (
    agentId: InvestigatorAgentId,
    status: AgentStatus,
    findingCount?: number,
    errorMessage?: string | null
  ) => void;
  onAgentFindings: (agentId: InvestigatorAgentId, findings: RawFinding[]) => void;
}

export interface CoordinateInvestigationParams {
  inputText: string;
  categoryHint: CaseCategoryOption;
  triageSummary?: string;
  image: UploadedImage | null;
  existingExtractedText: string | null;
  callbacks: CoordinatorCallbacks;
}

function buildCaseText(inputText: string, extractedText: string | null): string {
  const parts = [inputText.trim(), (extractedText ?? '').trim()].filter(Boolean);
  return parts.join('\n\n');
}

async function runSingleAgentWithRetry(
  agentId: InvestigatorAgentId,
  caseText: string,
  categoryHint: CaseCategoryOption,
  triageSummary?: string,
  runAgent: typeof runInvestigatorAgent = runInvestigatorAgent
): Promise<{ safetyHalt: boolean; findings: RawFinding[] }> {
  let lastError: unknown;

  for (let attempt = 0; attempt < MAX_ATTEMPTS_PER_AGENT; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), AGENT_TIMEOUT_MS);

    try {
      const result = await runAgent(
        agentId,
        { caseText, categoryHint, triageSummary },
        controller.signal
      );
      clearTimeout(timer);
      return result;
    } catch (error) {
      clearTimeout(timer);
      lastError = error;
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error('Agent timed out or failed after retry.');
}

/**
 * Coordinates Step 0 (screenshot text extraction), runs the safety guard,
 * and launches all 4 investigator agents in parallel with Promise.allSettled.
 */
export async function coordinateInvestigation({
  inputText,
  categoryHint,
  triageSummary,
  image,
  existingExtractedText,
  callbacks,
}: CoordinateInvestigationParams): Promise<void> {
  let extractedText = existingExtractedText;

  // Step 0: Transcribe screenshot text if an image is present and not yet extracted
  if (image && extractedText === null) {
    callbacks.onExtractionStart();
    try {
      extractedText = await extractTextFromImage(image);
    } catch (error) {
      // If user also provided pasted text, proceed with pasted text; otherwise fail gracefully
      if (!inputText.trim()) {
        throw error;
      }
      extractedText = '';
    }
  }

  const caseText = buildCaseText(inputText, extractedText);
  callbacks.onCaseTextReady(extractedText, caseText);

  if (!caseText) {
    throw new Error('No readable text was available to investigate.');
  }

  // Run safety guard on full caseText (pasted + extracted) before any agent runs
  const safety = checkSafetyGuard(caseText);
  if (safety.triggered) {
    callbacks.onSafetyHalt();
    return;
  }

  // Mark all 4 agents working immediately
  for (const agent of INVESTIGATOR_AGENTS) {
    callbacks.onAgentStatus(agent.agentId, 'working', 0, null);
  }

  let haltedByAgent = false;

  await Promise.allSettled(
    INVESTIGATOR_AGENTS.map(async (agent) => {
      try {
        const result = await runSingleAgentWithRetry(
          agent.agentId,
          caseText,
          categoryHint,
          triageSummary
        );

        if (haltedByAgent) return;

        if (result.safetyHalt) {
          haltedByAgent = true;
          callbacks.onSafetyHalt();
          return;
        }

        callbacks.onAgentFindings(agent.agentId, result.findings);
        callbacks.onAgentStatus(agent.agentId, 'done', result.findings.length, null);
      } catch (error) {
        if (haltedByAgent) return;
        const message =
          error instanceof Error ? error.message : 'Unable to complete review.';
        callbacks.onAgentStatus(agent.agentId, 'failed', 0, message);
      }
    })
  );
}
