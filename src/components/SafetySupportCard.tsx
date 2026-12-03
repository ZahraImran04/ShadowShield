import { HeartHandshake, PhoneCall, RotateCcw } from 'lucide-react';
import { VERIFIED_HELPLINE_PLACEHOLDERS } from '../safety';
import { InfoTooltipButton } from './DesignPrimitives';

interface SafetySupportCardProps {
  onStartOver: () => void;
}

export function SafetySupportCard({ onStartOver }: SafetySupportCardProps) {
  return (
    <section
      aria-labelledby="safety-support-heading"
      className="mx-auto max-w-[1040px] ss-card p-6 sm:p-8 space-y-6 ss-fade-up"
    >
      <div className="flex items-start gap-4">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[var(--highlight)] text-[var(--ink)]">
          <HeartHandshake className="h-6 w-6" strokeWidth={1.75} aria-hidden="true" />
        </span>
        <div className="space-y-1.5">
          <div className="flex items-center gap-1">
            <h1
              id="safety-support-heading"
              className="text-[28px] sm:text-[32px] font-extrabold leading-tight text-[var(--ink)]"
            >
              Human support comes first
            </h1>
            <InfoTooltipButton
              label="Why checks paused"
              content="We paused automated analysis so you can focus on your immediate wellbeing and connect with someone you trust."
            />
          </div>
          <p className="text-[17px] text-[var(--muted)] line-clamp-2">
            We paused checks. Talk to someone you trust now.
          </p>
        </div>
      </div>

      <div className="rounded-[16px] border border-[var(--moderate)] bg-[#FFF7DB] p-5 space-y-4">
        <div className="flex items-center gap-2.5 text-[var(--ink)]">
          <PhoneCall className="h-5 w-5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          <h2 className="text-[18px] font-bold">
            Local Helplines (Placeholder)
          </h2>
        </div>

        <div className="divide-y divide-[var(--line)]">
          {VERIFIED_HELPLINE_PLACEHOLDERS.map((slot) => (
            <div key={slot.slotLabel} className="py-3 first:pt-0 last:pb-0">
              <p className="text-[15px] font-bold text-[var(--ink)]">{slot.slotLabel}</p>
              <dl className="mt-1.5 grid gap-2 text-[14px] text-[var(--muted)] sm:grid-cols-3">
                <div>
                  <dt className="sr-only">Service</dt>
                  <dd className="font-mono">{slot.organizationPlaceholder}</dd>
                </div>
                <div>
                  <dt className="sr-only">Contact</dt>
                  <dd className="font-mono">{slot.contactPlaceholder}</dd>
                </div>
                <div>
                  <dt className="sr-only">Availability</dt>
                  <dd className="font-mono">{slot.availabilityPlaceholder}</dd>
                </div>
              </dl>
            </div>
          ))}
        </div>
      </div>

      <div className="flex justify-end">
        <button
          type="button"
          onClick={onStartOver}
          className="ss-btn-secondary inline-flex items-center gap-2 px-5 text-[15px]"
        >
          <RotateCcw className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
          <span>Return</span>
        </button>
      </div>
    </section>
  );
}
