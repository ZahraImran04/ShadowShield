import type { CaseCategoryOption, TriageResult, UploadedImage } from '../types/case';
import { postApiJson } from './apiClient';

export interface TriageInput {
  text: string;
  categoryHint: CaseCategoryOption;
  image: UploadedImage | null;
}

export interface TriageServiceResponse {
  safetyHalt: boolean;
  triage: TriageResult | null;
}

/**
 * Sends case intake data to POST /api/triage for structured Gemini analysis.
 */
export async function triageCase(input: TriageInput): Promise<TriageServiceResponse> {
  const payload = await postApiJson<{
    safetyHalt?: boolean;
    triage?: TriageResult | null;
  }>(
    '/api/triage',
    {
      text: input.text,
      categoryHint: input.categoryHint,
      image: input.image
        ? {
            mimeType: input.image.mimeType,
            data: input.image.base64,
          }
        : null,
    },
    'Could not complete the review. Please try again in a moment.'
  );

  return {
    safetyHalt: Boolean(payload.safetyHalt),
    triage: payload.triage ?? null,
  };
}

/**
 * Step 0: Extracts plain text from an uploaded screenshot via POST /api/investigate.
 */
export async function extractTextFromImage(image: UploadedImage): Promise<string> {
  const payload = await postApiJson<{
    extractedText?: string;
    safetyHalt?: boolean;
  }>(
    '/api/investigate',
    {
      mode: 'extract_text',
      image: {
        mimeType: image.mimeType,
        data: image.base64,
      },
    },
    'Unable to read text from the uploaded screenshot.'
  );

  if (payload.safetyHalt) {
    return '';
  }

  return (payload.extractedText ?? '').trim();
}
