import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

export const GEMINI_MODELS = ['gemini-4-hydrogen', 'gemini-3.1-flash-lite'] as const;

export function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export function extractErrorDetails(error: unknown): { status?: number; message: string } {
  if (!(error instanceof Error)) {
    return { message: 'Service temporarily unavailable.' };
  }
  const status =
    'status' in error && typeof (error as { status?: unknown }).status === 'number'
      ? (error as { status?: number }).status
      : undefined;

  const rawMsg = error.message || '';
  try {
    const parsed = JSON.parse(rawMsg) as {
      error?: { code?: number; message?: string };
    };
    if (parsed?.error?.message) {
      return {
        status: parsed.error.code ?? status,
        message: parsed.error.message,
      };
    }
  } catch {
    // Plain error message
  }

  return { status, message: rawMsg || 'Service temporarily unavailable.' };
}

export function isTimeoutError(message: string): boolean {
  const lower = message.toLowerCase();
  return (
    lower.includes('timed out') ||
    lower.includes('timeout') ||
    lower.includes('deadline_exceeded')
  );
}

export function isTransientError(status: number | undefined, message: string): boolean {
  if (status === 503 || status === 429 || status === 500 || status === 504) return true;
  if (isTimeoutError(message)) return true;
  const lower = message.toLowerCase();
  return (
    lower.includes('unavailable') ||
    lower.includes('high demand') ||
    lower.includes('resource_exhausted') ||
    lower.includes('temporarily') ||
    lower.includes('econnreset') ||
    lower.includes('fetch failed')
  );
}

export function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`${label} timed out after ${ms}ms`));
    }, ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function generateWithFailover(
  ai: GoogleGenAI,
  params: {
    parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }>;
    systemInstruction: string;
    responseMimeType?: string;
    responseSchema?: Record<string, unknown>;
    timeoutMs?: number;
    maxTotalMs?: number;
  }
) {
  let lastError: unknown;
  const perAttemptMs = params.timeoutMs ?? 25000;
  const maxTotalMs = params.maxTotalMs ?? 52000;
  const startedAt = Date.now();

  const attemptModels: Array<(typeof GEMINI_MODELS)[number]> = [
    GEMINI_MODELS[0],
    GEMINI_MODELS[1],
    GEMINI_MODELS[0],
  ];

  for (let idx = 0; idx < attemptModels.length; idx++) {
    const model = attemptModels[idx];
    const elapsed = Date.now() - startedAt;
    const remaining = maxTotalMs - elapsed;
    if (idx > 0 && remaining < 8000) {
      break;
    }

    const attemptTimeout = Math.min(perAttemptMs, Math.max(8000, remaining));

    try {
      return await withTimeout(
        ai.models.generateContent({
          model,
          contents: { parts: params.parts },
          config: {
            systemInstruction: params.systemInstruction,
            ...(model === 'gemini-4-hydrogen'
              ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
              : {}),
            ...(params.responseMimeType ? { responseMimeType: params.responseMimeType } : {}),
            ...(params.responseSchema ? { responseSchema: params.responseSchema } : {}),
          },
        }),
        attemptTimeout,
        `Model ${model}`
      );
    } catch (error) {
      lastError = error;
      const details = extractErrorDetails(error);
      if (!isTransientError(details.status, details.message)) {
        throw error;
      }

      if (idx < attemptModels.length - 1) {
        const delayMs =
          details.status === 503 || details.status === 429
            ? 700 + idx * 500
            : 200;
        if (Date.now() - startedAt + delayMs < maxTotalMs - 8000) {
          await sleep(delayMs);
        }
      }
    }
  }

  throw lastError;
}

export { ThinkingLevel, Type };
