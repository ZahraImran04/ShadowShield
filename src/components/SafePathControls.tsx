import { useEffect, useState } from 'react';
import { ArrowLeft, Home, Volume2, VolumeX } from 'lucide-react';
import { SAFE_PATH_COPY, speakTextAloud, stopSpeaking } from '../i18n/safePathCopy';
import type { SafePathLanguage } from '../types/safePath';

interface SafePathControlsProps {
  language: SafePathLanguage;
  onLanguageChange: (lang: SafePathLanguage) => void;
  speechText: string;
  onBack?: () => void;
  backLabel?: string;
  onHome?: () => void;
}

const LANG_OPTIONS: Array<{ id: SafePathLanguage; label: string }> = [
  { id: 'en', label: 'English' },
  { id: 'ur', label: 'اردو' },
  { id: 'roman', label: 'Roman Urdu' },
];

export function SafePathControls({
  language,
  onLanguageChange,
  speechText,
  onBack,
  backLabel,
  onHome,
}: SafePathControlsProps) {
  const copy = SAFE_PATH_COPY[language];
  const [isSpeaking, setIsSpeaking] = useState(false);

  useEffect(() => {
    setIsSpeaking(false);
    stopSpeaking();
    return () => {
      stopSpeaking();
    };
  }, [language, speechText]);

  const handleToggleSpeech = () => {
    if (isSpeaking) {
      stopSpeaking();
      setIsSpeaking(false);
      return;
    }
    setIsSpeaking(true);
    const started = speakTextAloud(speechText, language, () => {
      setIsSpeaking(false);
    });
    if (!started) {
      setIsSpeaking(false);
    }
  };

  return (
    <div
      dir={copy.dir}
      className="ss-card flex flex-wrap items-center justify-between gap-3 p-3 sm:px-4"
    >
      <div className="flex items-center gap-2">
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            className="ss-btn-secondary inline-flex min-h-[48px] items-center gap-2 px-4 text-[14px] whitespace-nowrap"
          >
            <ArrowLeft className="h-5 w-5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span>{backLabel ?? copy.back}</span>
          </button>
        )}
        {onHome && (
          <button
            type="button"
            onClick={onHome}
            className="inline-flex min-h-[48px] items-center gap-2 rounded-[14px] border border-[var(--line)] bg-[var(--paper)] px-4 text-[14px] font-bold text-[var(--ink)] transition-colors hover:border-[var(--ink)] whitespace-nowrap"
          >
            <Home className="h-5 w-5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span>{copy.backHome}</span>
          </button>
        )}
      </div>

      {/* Language Switch */}
      <div
        role="group"
        aria-label="Language"
        className="flex items-center gap-1 rounded-[14px] border border-[var(--line)] bg-[var(--paper)] p-1"
      >
        {LANG_OPTIONS.map((opt) => {
          const active = language === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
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

      {/* Speaker Button */}
      <button
        type="button"
        onClick={handleToggleSpeech}
        aria-pressed={isSpeaking}
        className={`inline-flex min-h-[48px] items-center gap-2 rounded-[14px] border px-4 text-[14px] font-bold transition-colors whitespace-nowrap ${
          isSpeaking
            ? 'border-[var(--ink)] bg-[var(--highlight)] text-[var(--ink)]'
            : 'border-[var(--ink)] bg-[var(--surface)] text-[var(--ink)] hover:bg-[var(--paper)]'
        }`}
      >
        {isSpeaking ? (
          <VolumeX className="h-5 w-5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
        ) : (
          <Volume2 className="h-5 w-5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
        )}
        <span>{isSpeaking ? copy.stopListening : copy.listen}</span>
      </button>
    </div>
  );
}
