import { BookmarkCheck, Lock } from 'lucide-react';

interface SaveHistoryToggleProps {
  checked: boolean;
  onChange: (next: boolean) => void;
  label?: string;
  helperText?: string;
  isSaving?: boolean;
  isSaved?: boolean;
  savedLabel?: string;
  errorMessage?: string | null;
  dir?: 'ltr' | 'rtl';
}

export function SaveHistoryToggle({
  checked,
  onChange,
  label = 'Save this to my history',
  helperText = 'Off by default. Images are never saved. Kept 30 days.',
  isSaving = false,
  isSaved = false,
  savedLabel = 'Saved for 30 days',
  errorMessage = null,
  dir = 'ltr',
}: SaveHistoryToggleProps) {
  return (
    <div dir={dir} className="space-y-2">
      <div
        className={`flex flex-wrap items-center justify-between gap-3 rounded-[16px] border px-4 py-3 transition-colors ${
          checked
            ? 'border-[var(--ink)] bg-[#FFF9DB]'
            : 'border-[var(--line)] bg-[var(--paper)]'
        }`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--line)] bg-[var(--surface)] text-[var(--ink)]">
            {isSaved ? (
              <BookmarkCheck className="h-5 w-5 text-[#145338]" strokeWidth={1.75} aria-hidden="true" />
            ) : (
              <Lock className="h-5 w-5 text-[var(--ink)]" strokeWidth={1.75} aria-hidden="true" />
            )}
          </span>
          <div className="min-w-0">
            <p className="text-[15px] font-bold text-[var(--ink)] leading-snug">
              {label}
            </p>
            <p className="text-[14px] text-[var(--muted)] leading-snug">
              {isSaving ? 'Saving...' : isSaved ? savedLabel : helperText}
            </p>
          </div>
        </div>

        <button
          type="button"
          dir="ltr"
          role="switch"
          aria-checked={checked}
          aria-label={label}
          disabled={isSaving}
          onClick={() => onChange(!checked)}
          className={`relative inline-flex min-h-[48px] min-w-[76px] shrink-0 items-center rounded-full border p-1 transition-colors disabled:opacity-50 ${
            checked
              ? 'border-[var(--ink)] bg-[var(--ink)]'
              : 'border-[var(--line)] bg-[var(--surface)]'
          }`}
        >
          <span
            className={`inline-block h-8 w-8 rounded-full transition-transform duration-200 ${
              checked
                ? 'translate-x-[34px] bg-[var(--highlight)]'
                : 'translate-x-0 bg-[var(--muted)]'
            }`}
          />
          <span className="sr-only">{checked ? 'On' : 'Off'}</span>
        </button>
      </div>

      {errorMessage && (
        <p
          role="status"
          className="rounded-[12px] border border-[var(--moderate)] bg-[#FFF7DB] px-3.5 py-2 text-[14px] font-medium text-[#664400]"
        >
          {errorMessage}
        </p>
      )}
    </div>
  );
}
