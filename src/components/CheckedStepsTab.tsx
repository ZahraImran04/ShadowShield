import {
  Award,
  Briefcase,
  Calendar,
  ChevronRight,
  FileText,
  GraduationCap,
  Search,
  Send,
  ShieldAlert,
  Upload,
  UserCheck,
} from 'lucide-react';
import { SAFE_PATH_COPY } from '../i18n/safePathCopy';
import type {
  RoadmapIconKey,
  SafePathLanguage,
  StepVerificationRecord,
  TrafficLightColor,
} from '../types/safePath';

interface CheckedStepsTabProps {
  language: SafePathLanguage;
  records: StepVerificationRecord[];
  onSelectRecord: (record: StepVerificationRecord) => void;
}

function renderTimelineIcon(icon: RoadmapIconKey) {
  const cls = 'h-6 w-6 text-[var(--ink)]';
  switch (icon) {
    case 'file-text':
      return <FileText className={cls} strokeWidth={1.75} aria-hidden="true" />;
    case 'search':
      return <Search className={cls} strokeWidth={1.75} aria-hidden="true" />;
    case 'user-check':
      return <UserCheck className={cls} strokeWidth={1.75} aria-hidden="true" />;
    case 'upload':
      return <Upload className={cls} strokeWidth={1.75} aria-hidden="true" />;
    case 'send':
      return <Send className={cls} strokeWidth={1.75} aria-hidden="true" />;
    case 'calendar':
      return <Calendar className={cls} strokeWidth={1.75} aria-hidden="true" />;
    case 'shield-alert':
      return <ShieldAlert className={cls} strokeWidth={1.75} aria-hidden="true" />;
    case 'award':
      return <Award className={cls} strokeWidth={1.75} aria-hidden="true" />;
    case 'briefcase':
      return <Briefcase className={cls} strokeWidth={1.75} aria-hidden="true" />;
    case 'graduation-cap':
      return <GraduationCap className={cls} strokeWidth={1.75} aria-hidden="true" />;
  }
}

function formatDateTimeShort(iso: string): { date: string; time: string } {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) {
    return { date: '', time: '' };
  }
  const date = d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  const time = d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  return { date, time };
}

function RoundStamp({
  light,
  dateLabel,
  label,
}: {
  light: TrafficLightColor;
  dateLabel: string;
  label: string;
}) {
  const colors =
    light === 'green'
      ? { stroke: '#2F9E6E', fill: '#E6F5EE', text: '#145338' }
      : light === 'amber'
        ? { stroke: '#E5A000', fill: '#FFF7DB', text: '#664400' }
        : { stroke: '#C92A2A', fill: '#FCE8E8', text: '#8C1616' };

  return (
    <div
      className="flex h-20 w-20 shrink-0 flex-col items-center justify-center rounded-full border-2 border-dashed p-1.5 text-center"
      style={{
        borderColor: colors.stroke,
        backgroundColor: colors.fill,
        color: colors.text,
      }}
    >
      <span className="text-[14px] font-extrabold leading-tight line-clamp-2">
        {label}
      </span>
      {dateLabel && (
        <span className="mt-0.5 font-mono text-[14px] font-bold tabular-nums leading-none">
          {dateLabel}
        </span>
      )}
    </div>
  );
}

export function CheckedStepsTab({
  language,
  records,
  onSelectRecord,
}: CheckedStepsTabProps) {
  const copy = SAFE_PATH_COPY[language];
  const v = copy.verifyStep;

  const checkedCount = records.length;
  const matchedCount = records.filter((r) => r.trafficLight.light === 'green').length;
  const attentionCount = records.filter((r) => r.trafficLight.light !== 'green').length;

  return (
    <div dir={copy.dir} className="space-y-6 ss-fade-up">
      {/* 3-Counter Progress Summary */}
      <section aria-label="Checked summary" className="grid grid-cols-3 gap-3 sm:gap-4">
        <div className="ss-card p-4 sm:p-5 text-center space-y-1">
          <span className="block font-mono text-[28px] font-extrabold tabular-nums text-[var(--ink)]">
            {checkedCount}
          </span>
          <span className="block text-[14px] font-bold text-[var(--muted)]">
            {v.counterChecked}
          </span>
        </div>

        <div className="ss-card p-4 sm:p-5 text-center space-y-1">
          <span className="block font-mono text-[28px] font-extrabold tabular-nums text-[#145338]">
            {matchedCount}
          </span>
          <span className="block text-[14px] font-bold text-[var(--muted)]">
            {v.counterMatched}
          </span>
        </div>

        <div className="ss-card p-4 sm:p-5 text-center space-y-1">
          <span className="block font-mono text-[28px] font-extrabold tabular-nums text-[#8A3006]">
            {attentionCount}
          </span>
          <span className="block text-[14px] font-bold text-[var(--muted)]">
            {v.counterAttention}
          </span>
        </div>
      </section>

      {/* Vertical Timeline */}
      {records.length === 0 ? (
        <section className="ss-card p-8 text-center space-y-2">
          <h2 className="text-[20px] font-bold text-[var(--ink)]">{v.emptyTimelineTitle}</h2>
          <p className="text-[15px] text-[var(--muted)] line-clamp-2">{v.emptyTimelineHint}</p>
        </section>
      ) : (
        <section aria-label="Checked steps timeline" className="space-y-4">
          {records.map((rec) => {
            const { date, time } = formatDateTimeShort(rec.checkedAtIso);
            const dotColor =
              rec.trafficLight.light === 'green'
                ? 'bg-[var(--low)]'
                : rec.trafficLight.light === 'amber'
                  ? 'bg-[var(--moderate)]'
                  : 'bg-[var(--veryhigh)]';
            const stampLabel =
              rec.trafficLight.light === 'green' ? v.stampChecked : v.stampAttention;

            return (
              <button
                key={rec.id}
                type="button"
                onClick={() => onSelectRecord(rec)}
                className="ss-card flex w-full items-center justify-between gap-4 p-5 text-start transition-transform duration-200 hover:-translate-y-0.5 hover:border-[var(--ink)]"
              >
                <div className="flex items-start gap-3.5 min-w-0">
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-[var(--line)] bg-[var(--paper)]">
                    {renderTimelineIcon(rec.stepIcon)}
                  </span>

                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 text-[14px] text-[var(--muted)]">
                      <span className={`h-3 w-3 shrink-0 rounded-full ${dotColor}`} aria-hidden="true" />
                      <span className="font-mono tabular-nums">
                        {date} · {time}
                      </span>
                    </div>

                    <h3 className="truncate text-[17px] font-bold text-[var(--ink)]">
                      {rec.stepTitle}
                    </h3>

                    <p className="text-[15px] font-medium text-[var(--muted)] line-clamp-2">
                      {rec.summarySixWords}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <RoundStamp
                    light={rec.trafficLight.light}
                    dateLabel={date}
                    label={stampLabel}
                  />
                  <ChevronRight
                    className="h-5 w-5 text-[var(--muted)]"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                </div>
              </button>
            );
          })}
        </section>
      )}
    </div>
  );
}
