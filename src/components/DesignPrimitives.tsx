import { useState } from 'react';
import { Info, Shield, X } from 'lucide-react';

export function ShadowShieldLogo({ compact = false }: { compact?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0">
      <svg
        width="30"
        height="30"
        viewBox="0 0 32 32"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        <path
          d="M5 18.5L27 11.5"
          stroke="#FFD84D"
          strokeWidth="7"
          strokeLinecap="round"
        />
        <path
          d="M16 3.5L6 7.5V15.5C6 21.8 10.2 26.8 16 28.5C21.8 26.8 26 21.8 26 15.5V7.5L16 3.5Z"
          stroke="#1C1917"
          strokeWidth="2.1"
          strokeLinejoin="round"
        />
      </svg>
      {!compact && (
        <span
          className="text-[20px] font-extrabold tracking-[-0.03em] text-[var(--ink)]"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          ShadowShield
        </span>
      )}
    </span>
  );
}

export function InfoTooltipButton({
  label,
  content,
  dir = 'ltr',
}: {
  label: string;
  content: string;
  dir?: 'ltr' | 'rtl';
}) {
  const [open, setOpen] = useState(false);

  return (
    <span className="relative inline-flex items-center">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={label}
        aria-expanded={open}
        className="inline-flex min-h-[48px] min-w-[48px] items-center justify-center rounded-xl text-[var(--ink)] transition-colors hover:bg-[#F3EDE3]"
      >
        <Info className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
      </button>

      {open && (
        <>
          <div
            className="fixed inset-0 z-40"
            onClick={() => setOpen(false)}
            aria-hidden="true"
          />
          <div
            role="dialog"
            aria-label={label}
            dir={dir}
            className="fixed inset-x-4 bottom-4 z-50 rounded-[20px] border border-[var(--line)] bg-[var(--surface)] p-4 shadow-xl sm:absolute sm:inset-x-auto sm:bottom-full sm:right-0 sm:mb-2 sm:w-72"
          >
            <div className="flex items-start justify-between gap-2">
              <p className="text-[14px] leading-snug text-[var(--ink)]">{content}</p>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close info"
                className="flex min-h-[36px] min-w-[36px] shrink-0 items-center justify-center rounded-lg text-[var(--muted)] hover:bg-[#F3EDE3] hover:text-[var(--ink)]"
              >
                <X className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              </button>
            </div>
          </div>
        </>
      )}
    </span>
  );
}

export function FooterDisclaimer({
  label = 'Risk signals, not verdicts',
  fullNote = 'ShadowShield shows risk signals, not verdicts. It never replaces professional or official help.',
}: {
  label?: string;
  fullNote?: string;
}) {
  return (
    <footer className="flex items-center justify-center gap-1.5 border-t border-[var(--line)] pt-4 text-[14px] text-[var(--muted)]">
      <Shield className="h-5 w-5 shrink-0 text-[var(--ink)]" strokeWidth={1.75} aria-hidden="true" />
      <span>{label}</span>
      <InfoTooltipButton label="About this disclaimer" content={fullNote} />
    </footer>
  );
}

export function SkeletonCard({ rows = 3 }: { rows?: number }) {
  return (
    <div
      className="ss-card p-6 space-y-4"
      role="status"
      aria-label="Loading content"
    >
      <div className="ss-skeleton h-5 w-40" />
      <div className="space-y-3">
        {Array.from({ length: rows }).map((_, idx) => (
          <div
            key={idx}
            className={`ss-skeleton h-4 ${idx % 2 === 0 ? 'w-full' : 'w-4/5'}`}
          />
        ))}
      </div>
    </div>
  );
}

export function containsUrduScript(text: string): boolean {
  return /[\u0600-\u06FF]/.test(text);
}
