import { useRef, useState } from 'react';
import { Camera, FileText, Link2, Upload, Volume2, VolumeX, X } from 'lucide-react';
import { SAFE_PATH_COPY, speakTextAloud, stopSpeaking } from '../i18n/safePathCopy';
import type { UploadedImage } from '../types/case';
import type {
  RoadmapStep,
  SafePathGoalId,
  SafePathLanguage,
  StepVerificationRecord,
  VerifyInputKind,
  VettedPlatform,
} from '../types/safePath';
import { runStepVerification } from '../services/verifyStep';
import { SkeletonCard } from './DesignPrimitives';

interface StepVerifyInputSheetProps {
  language: SafePathLanguage;
  onLanguageChange: (lang: SafePathLanguage) => void;
  step: RoadmapStep;
  platform: VettedPlatform | null;
  goal: SafePathGoalId | null;
  onClose: () => void;
  onSafetyHalt: () => void;
  onResultReady: (record: StepVerificationRecord) => void;
}

const LANG_OPTIONS: Array<{ id: SafePathLanguage; label: string }> = [
  { id: 'en', label: 'EN' },
  { id: 'ur', label: 'اردو' },
  { id: 'roman', label: 'Roman' },
];

export function StepVerifyInputSheet({
  language,
  onLanguageChange,
  step,
  platform,
  goal,
  onClose,
  onSafetyHalt,
  onResultReady,
}: StepVerifyInputSheetProps) {
  const copy = SAFE_PATH_COPY[language];
  const v = copy.verifyStep;

  const [inputKind, setInputKind] = useState<VerifyInputKind>('text');
  const [textInput, setTextInput] = useState('');
  const [linkInput, setLinkInput] = useState('');
  const [image, setImage] = useState<UploadedImage | null>(null);
  const [isChecking, setIsChecking] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [speaking, setSpeaking] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const speechText = `${v.sheetTitle}. ${v.pasteTextBtn}, ${v.pasteLinkBtn}, ${v.addScreenshotBtn}.`;

  const handleToggleSpeak = () => {
    if (speaking) {
      stopSpeaking();
      setSpeaking(false);
      return;
    }
    setSpeaking(true);
    const ok = speakTextAloud(speechText, language, () => setSpeaking(false));
    if (!ok) setSpeaking(false);
  };

  const handlePickImage = (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setErrorMsg('Please select a PNG, JPG, or WEBP image.');
      return;
    }
    if (file.size > 6 * 1024 * 1024) {
      setErrorMsg('Image is too large. Please keep it under 6 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : '';
      if (!base64) return;
      setImage({
        name: file.name,
        mimeType: file.type,
        base64,
        dataUrl,
      });
      setErrorMsg(null);
    };
    reader.readAsDataURL(file);
  };

  const canSubmit =
    (inputKind === 'text' && textInput.trim().length > 0) ||
    (inputKind === 'link' && linkInput.trim().length > 0) ||
    (inputKind === 'screenshot' && image !== null);

  const handleSubmit = async () => {
    if (!canSubmit || isChecking) return;
    setErrorMsg(null);
    setIsChecking(true);

    try {
      const submittedText =
        inputKind === 'link' ? linkInput.trim() : inputKind === 'text' ? textInput.trim() : '';

      const outcome = await runStepVerification({
        step,
        platform,
        goal,
        language,
        inputKind,
        textInput: submittedText,
        image: inputKind === 'screenshot' ? image : null,
      });

      if (outcome.safetyHalt) {
        onSafetyHalt();
        return;
      }

      if (!outcome.record) {
        throw new Error('Could not complete check. Please try again.');
      }

      onResultReady(outcome.record);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to check right now. Please try again.'
      );
    } finally {
      setIsChecking(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#1C1917]/45 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={v.sheetTitle}
      onClick={() => {
        if (isChecking) return;
        stopSpeaking();
        onClose();
      }}
    >
      <div
        dir={copy.dir}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-t-[24px] border border-[var(--line)] bg-[var(--surface)] p-6 pb-8 shadow-2xl sm:rounded-[24px] space-y-5 max-h-[90vh] overflow-y-auto ss-fade-up"
      >
        <div className="mx-auto h-1.5 w-12 rounded-full bg-[var(--line)] sm:hidden" />

        {/* Header Row: Title + Language + Speaker + Close */}
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-0.5 min-w-0">
            <p className="truncate text-[14px] font-medium text-[var(--muted)]">
              {platform?.name || step.title}
            </p>
            <h2 className="text-[24px] font-extrabold leading-tight text-[var(--ink)]">
              {v.sheetTitle}
            </h2>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleToggleSpeak}
              aria-label={speaking ? copy.stopListening : copy.listen}
              className={`flex min-h-[48px] min-w-[48px] items-center justify-center rounded-xl border transition-colors ${
                speaking
                  ? 'border-[var(--ink)] bg-[var(--highlight)] text-[var(--ink)]'
                  : 'border-[var(--line)] bg-[var(--paper)] text-[var(--ink)] hover:border-[var(--ink)]'
              }`}
            >
              {speaking ? (
                <VolumeX className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
              ) : (
                <Volume2 className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
              )}
            </button>
            <button
              type="button"
              disabled={isChecking}
              onClick={() => {
                stopSpeaking();
                onClose();
              }}
              aria-label="Close"
              className="flex min-h-[48px] min-w-[48px] items-center justify-center rounded-xl text-[var(--ink)] hover:bg-[var(--paper)] disabled:opacity-45"
            >
              <X className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Language Quick Switch */}
        <div
          role="group"
          aria-label="Language"
          className="inline-flex items-center gap-1 rounded-[14px] border border-[var(--line)] bg-[var(--paper)] p-1"
        >
          {LANG_OPTIONS.map((opt) => {
            const active = language === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                disabled={isChecking}
                onClick={() => onLanguageChange(opt.id)}
                aria-pressed={active}
                className={`min-h-[40px] rounded-[10px] px-3 text-[14px] font-bold transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[var(--highlight)] text-[var(--ink)]'
                    : 'text-[var(--muted)] hover:text-[var(--ink)]'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        {isChecking ? (
          <div className="space-y-4 py-2">
            <div className="space-y-1 text-center">
              <p className="text-[20px] font-bold text-[var(--ink)]">{v.checkingTitle}</p>
              <p className="text-[15px] text-[var(--muted)] line-clamp-2">{v.checkingSubtext}</p>
            </div>
            <SkeletonCard rows={3} />
          </div>
        ) : (
          <>
            {/* Three Big Icon Buttons */}
            <div className="grid grid-cols-3 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setInputKind('text');
                  setErrorMsg(null);
                }}
                aria-pressed={inputKind === 'text'}
                className={`flex min-h-[84px] flex-col items-center justify-center gap-2 rounded-[16px] border p-3 text-center transition-colors ${
                  inputKind === 'text'
                    ? 'border-[var(--ink)] bg-[#FFF9DB] ring-2 ring-[var(--highlight)]'
                    : 'border-[var(--line)] bg-[var(--paper)] hover:border-[var(--ink)]'
                }`}
              >
                <FileText className="h-6 w-6 text-[var(--ink)]" strokeWidth={1.75} aria-hidden="true" />
                <span className="text-[14px] font-bold leading-tight text-[var(--ink)]">
                  {v.pasteTextBtn}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setInputKind('link');
                  setErrorMsg(null);
                }}
                aria-pressed={inputKind === 'link'}
                className={`flex min-h-[84px] flex-col items-center justify-center gap-2 rounded-[16px] border p-3 text-center transition-colors ${
                  inputKind === 'link'
                    ? 'border-[var(--ink)] bg-[#FFF9DB] ring-2 ring-[var(--highlight)]'
                    : 'border-[var(--line)] bg-[var(--paper)] hover:border-[var(--ink)]'
                }`}
              >
                <Link2 className="h-6 w-6 text-[var(--ink)]" strokeWidth={1.75} aria-hidden="true" />
                <span className="text-[14px] font-bold leading-tight text-[var(--ink)]">
                  {v.pasteLinkBtn}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setInputKind('screenshot');
                  setErrorMsg(null);
                }}
                aria-pressed={inputKind === 'screenshot'}
                className={`flex min-h-[84px] flex-col items-center justify-center gap-2 rounded-[16px] border p-3 text-center transition-colors ${
                  inputKind === 'screenshot'
                    ? 'border-[var(--ink)] bg-[#FFF9DB] ring-2 ring-[var(--highlight)]'
                    : 'border-[var(--line)] bg-[var(--paper)] hover:border-[var(--ink)]'
                }`}
              >
                <Camera className="h-6 w-6 text-[var(--ink)]" strokeWidth={1.75} aria-hidden="true" />
                <span className="text-[14px] font-bold leading-tight text-[var(--ink)]">
                  {v.addScreenshotBtn}
                </span>
              </button>
            </div>

            {/* One Input Field at a Time */}
            {inputKind === 'text' && (
              <div>
                <textarea
                  dir="auto"
                  rows={5}
                  maxLength={12000}
                  value={textInput}
                  onChange={(e) => setTextInput(e.target.value)}
                  placeholder={v.textPlaceholder}
                  aria-label={v.pasteTextBtn}
                  className="w-full rounded-[16px] border border-dashed border-[var(--ink)]/40 bg-[var(--paper)] p-4 text-[17px] leading-[1.5] text-[var(--ink)] placeholder:text-[var(--muted)] focus:border-solid focus:border-[var(--ink)] focus:outline-none"
                />
              </div>
            )}

            {inputKind === 'link' && (
              <div>
                <input
                  type="url"
                  dir="ltr"
                  value={linkInput}
                  onChange={(e) => setLinkInput(e.target.value)}
                  placeholder={v.linkPlaceholder}
                  aria-label={v.pasteLinkBtn}
                  className="min-h-[56px] w-full rounded-[14px] border border-[var(--line)] bg-[var(--paper)] px-4 py-3 font-mono text-[16px] text-[var(--ink)] placeholder:text-[var(--muted)] focus:border-[var(--ink)] focus:outline-none"
                />
              </div>
            )}

            {inputKind === 'screenshot' && (
              <div className="space-y-3">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  className="sr-only"
                  onChange={(e) => handlePickImage(e.target.files?.[0])}
                />

                {image ? (
                  <div className="flex items-center justify-between gap-3 rounded-[16px] border border-[var(--line)] bg-[var(--paper)] p-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={image.dataUrl}
                        alt={image.name}
                        className="h-14 w-14 rounded-xl object-cover border border-[var(--line)]"
                      />
                      <span className="truncate text-[15px] font-bold text-[var(--ink)]">
                        {image.name}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setImage(null)}
                      aria-label="Remove screenshot"
                      className="flex min-h-[48px] min-w-[48px] shrink-0 items-center justify-center rounded-xl text-[var(--ink)] hover:bg-[var(--surface)]"
                    >
                      <X className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="flex min-h-[120px] w-full flex-col items-center justify-center gap-2 rounded-[16px] border border-dashed border-[var(--ink)]/40 bg-[var(--paper)] p-5 text-center transition-colors hover:border-[var(--ink)]"
                  >
                    <Upload className="h-6 w-6 text-[var(--ink)]" strokeWidth={1.75} aria-hidden="true" />
                    <span className="text-[16px] font-bold text-[var(--ink)]">
                      {v.pickScreenshotLabel}
                    </span>
                  </button>
                )}
              </div>
            )}

            {errorMsg && (
              <p
                role="alert"
                className="rounded-[14px] border border-[var(--high)] bg-[#FFF1E6] px-4 py-2.5 text-[14px] font-bold text-[#8A3006] line-clamp-2"
              >
                {errorMsg}
              </p>
            )}

            <button
              type="button"
              disabled={!canSubmit}
              onClick={() => void handleSubmit()}
              className="ss-btn-primary w-full px-6 text-[17px] disabled:cursor-not-allowed disabled:opacity-45"
            >
              {v.runCheckBtn}
            </button>
          </>
        )}
      </div>
    </div>
  );
}
