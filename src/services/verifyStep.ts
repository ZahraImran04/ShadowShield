import { checkSafetyGuard } from '../safety';
import type { UploadedImage } from '../types/case';
import type {
  RoadmapStep,
  SafePathGoalId,
  SafePathLanguage,
  StepVerificationRecord,
  VerifyInputKind,
  VettedPlatform,
} from '../types/safePath';
import { postApiJson } from './apiClient';

export interface RunStepVerificationParams {
  step: RoadmapStep;
  platform: VettedPlatform | null;
  goal: SafePathGoalId | null;
  language: SafePathLanguage;
  inputKind: VerifyInputKind;
  textInput: string;
  image: UploadedImage | null;
}

export interface RunStepVerificationResponse {
  safetyHalt: boolean;
  record: StepVerificationRecord | null;
}

export async function runStepVerification(
  params: RunStepVerificationParams
): Promise<RunStepVerificationResponse> {
  const { step, platform, goal, language, inputKind, textInput, image } = params;

  const trimmedInput = textInput.trim();
  if (inputKind !== 'screenshot' && !trimmedInput) {
    throw new Error('Please provide text or a link to check.');
  }
  if (inputKind === 'screenshot' && !image) {
    throw new Error('Please add a screenshot to check.');
  }

  // Client pre-check for immediate crisis halt UX (server also runs full check)
  if (trimmedInput && checkSafetyGuard(trimmedInput).triggered) {
    return { safetyHalt: true, record: null };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 35_000);

  try {
    const payload = await postApiJson<{
      safetyHalt?: boolean;
      record?: StepVerificationRecord | null;
    }>(
      '/api/verify-step',
      {
        step,
        platform: platform
          ? {
              name: platform.name,
              officialDomain: platform.officialDomain,
              sourceUrl: platform.sourceUrl,
            }
          : null,
        goal,
        language,
        inputKind,
        textInput: trimmedInput,
        image:
          inputKind === 'screenshot' && image
            ? {
                mimeType: image.mimeType,
                data: image.base64,
              }
            : null,
      },
      'Unable to check right now. Please try again.',
      controller.signal
    );

    if (payload.safetyHalt) {
      return { safetyHalt: true, record: null };
    }

    return {
      safetyHalt: false,
      record: payload.record ?? null,
    };
  } finally {
    clearTimeout(timer);
  }
}
