import { checkSafetyGuard } from '../safety';
import { computeRoadmapDates } from '../safePathChecks';
import type {
  GroundedPlatform,
  RoadmapStep,
  SafePathAnswers,
  SafePathLanguage,
  SafePathLoadingPhase,
  SafePathResult,
  VettedPlatform,
} from '../types/safePath';
import { postApiJson } from './apiClient';

export interface SafePathRunResult {
  safetyHalt: boolean;
  result: SafePathResult | null;
}

export async function runSafePathPipeline(
  answers: SafePathAnswers,
  language: SafePathLanguage,
  onPhaseChange?: (phase: SafePathLoadingPhase) => void
): Promise<SafePathRunResult> {
  const cityText = answers.city.trim();
  if (cityText && checkSafetyGuard(cityText).triggered) {
    return { safetyHalt: true, result: null };
  }

  // 1. Platform Scout: POST /api/safepath/scout
  onPhaseChange?.('scout');
  const scoutJson = await postApiJson<{
    safetyHalt?: boolean;
    platforms?: GroundedPlatform[];
    groundedUris?: string[];
    usedCuratedFallback?: boolean;
  }>(
    '/api/safepath/scout',
    { answers, language },
    'Could not find official portals right now.'
  );

  if (scoutJson.safetyHalt) {
    return { safetyHalt: true, result: null };
  }

  const scoutPlatforms = Array.isArray(scoutJson.platforms) ? scoutJson.platforms : [];
  const groundedUris = Array.isArray(scoutJson.groundedUris) ? scoutJson.groundedUris : [];
  const usedCuratedFallback = Boolean(scoutJson.usedCuratedFallback);

  // 2. Authenticity & Roadmap Planner: POST /api/safepath/roadmap
  onPhaseChange?.('authenticity');
  const roadmapJson = await postApiJson<{
    safetyHalt?: boolean;
    platforms?: VettedPlatform[];
    steps?: RoadmapStep[];
  }>(
    '/api/safepath/roadmap',
    {
      answers,
      language,
      platforms: scoutPlatforms,
      groundedUris,
    },
    'Could not build your step-by-step plan right now.'
  );

  if (roadmapJson.safetyHalt) {
    return { safetyHalt: true, result: null };
  }

  onPhaseChange?.('planner');
  const vettedPlatforms = Array.isArray(roadmapJson.platforms)
    ? roadmapJson.platforms
    : [];
  const serverSteps = Array.isArray(roadmapJson.steps) ? roadmapJson.steps : [];
  const steps =
    serverSteps.length > 0 && serverSteps[0]?.computedDateIso
      ? serverSteps
      : computeRoadmapDates(serverSteps, answers.deadlineDate);

  return {
    safetyHalt: false,
    result: {
      platforms: vettedPlatforms,
      usedCuratedFallback,
      steps,
    },
  };
}
