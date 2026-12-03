import { Component, type ReactNode, useState } from 'react';
import { ArrowRight, BookOpen, Briefcase, Clock, Lock, Menu, X } from 'lucide-react';
import { CaseOverviewScreen } from './components/CaseOverviewScreen';
import { FooterDisclaimer, ShadowShieldLogo } from './components/DesignPrimitives';
import { HistoryScreen } from './components/HistoryScreen';
import {
  CheckMessageIllustration,
  HighlightUnderlineSvg,
  SafeWayRoadIllustration,
} from './components/HomeIllustrations';
import { IntakeScreen } from './components/IntakeScreen';
import { InvestigationScreen } from './components/InvestigationScreen';
import { PatternLibraryPanel } from './components/PatternLibraryPanel';
import { RiskReportScreen } from './components/RiskReportScreen';
import { SafePathFlow } from './components/SafePathFlow';
import { SafetySupportCard } from './components/SafetySupportCard';
import { DEMO_EXAMPLES } from './patterns';
import type { SavedRoadmapItem } from './services/historyDb';
import { CaseProvider, useCaseStore } from './store/caseStore';
import type { SafePathLanguage, StepVerificationRecord } from './types/safePath';

type ActiveView = 'home' | 'check' | 'safe_path' | 'library' | 'history';
type HomeUiLang = 'en' | 'ur';

function PhoneCoinIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="h-5 w-5 shrink-0 text-[var(--ink)]"
    >
      <rect x="5" y="2" width="10" height="20" rx="2" />
      <line x1="9" y1="18" x2="11" y2="18" />
      <circle cx="17.5" cy="14.5" r="4" fill="#FFD84D" stroke="#1C1917" />
      <path d="M17.5 12.8v3.4" />
    </svg>
  );
}

const DEMO_CHIP_META: Array<{
  exampleIndex: number;
  labelEn: string;
  labelUr: string;
  icon: 'briefcase' | 'phone-coin' | 'lock';
}> = [
  {
    exampleIndex: 0,
    labelEn: 'Job fee request',
    labelUr: 'نوکری فیس پیغام',
    icon: 'briefcase',
  },
  {
    exampleIndex: 1,
    labelEn: 'Friend wallet ask',
    labelUr: 'دوست رقم مطالبہ',
    icon: 'phone-coin',
  },
  {
    exampleIndex: 2,
    labelEn: 'Private photo threat',
    labelUr: 'نجی تصویر دھمکی',
    icon: 'lock',
  },
];

function HomeScreen({
  uiLang,
  onSelectCheck,
  onSelectSafePath,
  onPickDemo,
}: {
  uiLang: HomeUiLang;
  onSelectCheck: () => void;
  onSelectSafePath: () => void;
  onPickDemo: (exampleIndex: number) => void;
}) {
  const isUr = uiLang === 'ur';

  return (
    <div dir={isUr ? 'rtl' : 'ltr'} className="mx-auto max-w-[1040px] space-y-6 ss-fade-up">
      {/* Left-aligned Hero */}
      <section className="space-y-2 text-start">
        {isUr ? (
          <h1 className="text-[32px] sm:text-[44px] font-extrabold leading-[1.35] text-[var(--ink)]">
            کچھ{' '}
            <span className="relative inline-block z-0">
              مشکوک
              <HighlightUnderlineSvg />
            </span>{' '}
            لگ رہا ہے؟
          </h1>
        ) : (
          <h1 className="text-[32px] sm:text-[44px] font-extrabold leading-[1.1] tracking-[-0.03em] text-[var(--ink)]">
            Something feels{' '}
            <span className="relative inline-block z-0">
              off
              <HighlightUnderlineSvg />
            </span>
            ?
          </h1>
        )}
        <p className="text-[17px] text-[var(--muted)]">
          {isUr ? 'قدم اٹھانے سے پہلے جانچ لیں۔' : 'Check it before you act.'}
        </p>
      </section>

      {/* Two Large Action Cards */}
      <section aria-label="Choose an action" className="grid gap-4 sm:grid-cols-2">
        <button
          type="button"
          onClick={onSelectCheck}
          className="ss-card group flex items-center justify-between gap-4 p-5 sm:p-6 text-start transition-transform duration-200 hover:-translate-y-0.5"
        >
          <div className="flex flex-col gap-3">
            <CheckMessageIllustration />
            <span
              className="text-[20px] font-bold leading-tight text-[var(--ink)]"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              {isUr ? 'پیغام کی جانچ' : 'Check a message'}
            </span>
          </div>
          <span
            aria-hidden="true"
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[14px] bg-[var(--ink)] text-[var(--paper)] transition-transform duration-200 group-hover:translate-x-0.5"
          >
            <ArrowRight className="h-6 w-6" strokeWidth={1.75} />
          </span>
        </button>

        <button
          type="button"
          onClick={onSelectSafePath}
          className="ss-card group flex items-center justify-between gap-4 p-5 sm:p-6 text-start transition-transform duration-200 hover:-translate-y-0.5"
        >
          <div className="flex flex-col gap-3">
            <SafeWayRoadIllustration />
            <span
              className="text-[20px] font-bold leading-tight text-[var(--ink)]"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              {isUr ? 'محفوظ راستہ تلاش' : 'Find a safe way'}
            </span>
          </div>
          <span
            aria-hidden="true"
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[14px] border border-[var(--ink)] bg-[var(--surface)] text-[var(--ink)] transition-colors duration-200 group-hover:bg-[var(--highlight)]"
          >
            <ArrowRight className="h-6 w-6" strokeWidth={1.75} />
          </span>
        </button>
      </section>

      {/* Row of 3 Small Demo Chips */}
      <section aria-label="Demo examples" className="flex flex-wrap items-center gap-2.5">
        <span className="text-[14px] font-medium text-[var(--muted)]">
          {isUr ? 'نمونہ:' : 'Demo'}
        </span>
        {DEMO_CHIP_META.map((item) => (
          <button
            key={item.exampleIndex}
            type="button"
            onClick={() => onPickDemo(item.exampleIndex)}
            className="inline-flex min-h-[48px] items-center gap-2 rounded-full border border-[var(--line)] bg-[var(--surface)] px-4 py-2 text-[14px] font-medium text-[var(--ink)] transition-all duration-200 hover:-translate-y-0.5 hover:border-[var(--ink)]"
          >
            {item.icon === 'briefcase' ? (
              <Briefcase className="h-5 w-5 shrink-0 text-[var(--ink)]" strokeWidth={1.75} aria-hidden="true" />
            ) : item.icon === 'phone-coin' ? (
              <PhoneCoinIcon />
            ) : (
              <Lock className="h-5 w-5 shrink-0 text-[var(--ink)]" strokeWidth={1.75} aria-hidden="true" />
            )}
            <span className="whitespace-nowrap">
              {isUr ? item.labelUr : item.labelEn}
            </span>
          </button>
        ))}
      </section>

      <FooterDisclaimer
        label={isUr ? 'یہ خطرہ کے اشارے ہیں، فیصلہ نہیں' : 'Risk signals, not verdicts'}
        fullNote={
          isUr
            ? 'شیڈو شیلڈ خطرے کے اشارے دکھاتا ہے، حتمی فیصلہ نہیں۔ یہ سرکاری یا پیشہ ورانہ مدد کا متبادل نہیں۔'
            : 'ShadowShield shows risk signals, not verdicts. It never replaces professional or official help.'
        }
      />
    </div>
  );
}

function ShadowShieldShell() {
  const {
    activeCase,
    applyDemoExample,
    openSavedCase,
    startInvestigation,
    generateReport,
    goBackToOverview,
    goBackToInvestigation,
    resetCase,
  } = useCaseStore();

  const [view, setView] = useState<ActiveView>('home');
  const [uiLang, setUiLang] = useState<HomeUiLang>('en');
  const [menuOpen, setMenuOpen] = useState<boolean>(false);
  const [reopenedRoadmap, setReopenedRoadmap] = useState<{
    roadmap: SavedRoadmapItem;
    checks: StepVerificationRecord[];
  } | null>(null);

  const handleStartOver = () => {
    resetCase();
    setReopenedRoadmap(null);
    setView('check');
    setMenuOpen(false);
  };

  const handleGoHome = () => {
    resetCase();
    setReopenedRoadmap(null);
    setView('home');
    setMenuOpen(false);
  };

  const handlePickDemo = (exampleIndex: number) => {
    const example = DEMO_EXAMPLES[exampleIndex];
    if (!example) return;
    setReopenedRoadmap(null);
    applyDemoExample(example.text, example.categoryHint);
    setView('check');
  };

  const hasActiveCaseProgress =
    activeCase.status !== 'intake' ||
    Boolean(activeCase.inputText) ||
    Boolean(activeCase.image);

  const safePathInitialLang: SafePathLanguage = uiLang === 'ur' ? 'ur' : 'en';

  return (
    <div className="min-h-screen text-[var(--ink)]">
      {/* Slim Header */}
      <header className="border-b border-[var(--line)] bg-[var(--paper)]/90 backdrop-blur-xs">
        <div className="mx-auto flex max-w-[1040px] items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <button
            type="button"
            onClick={handleGoHome}
            className="rounded-xl p-1 text-start"
          >
            <ShadowShieldLogo />
          </button>

          <div className="flex items-center gap-2">
            {/* Language Switch (EN, اردو) */}
            <div
              role="group"
              aria-label="Language"
              className="inline-flex items-center rounded-[14px] border border-[var(--line)] bg-[var(--surface)] p-1"
            >
              <button
                type="button"
                onClick={() => setUiLang('en')}
                aria-pressed={uiLang === 'en'}
                className={`min-h-[40px] rounded-[10px] px-3 text-[14px] font-bold transition-colors ${
                  uiLang === 'en'
                    ? 'bg-[var(--highlight)] text-[var(--ink)]'
                    : 'text-[var(--muted)] hover:text-[var(--ink)]'
                }`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => setUiLang('ur')}
                aria-pressed={uiLang === 'ur'}
                className={`min-h-[40px] rounded-[10px] px-3 text-[14px] font-bold transition-colors ${
                  uiLang === 'ur'
                    ? 'bg-[var(--highlight)] text-[var(--ink)]'
                    : 'text-[var(--muted)] hover:text-[var(--ink)]'
                }`}
              >
                اردو
              </button>
            </div>

            {/* History quick button */}
            <button
              type="button"
              onClick={() => {
                setView('history');
                setMenuOpen(false);
              }}
              aria-label={uiLang === 'ur' ? 'محفوظ تاریخچہ' : 'History'}
              aria-current={view === 'history' ? 'page' : undefined}
              className={`inline-flex min-h-[48px] items-center gap-2 rounded-[14px] border px-3.5 text-[14px] font-bold transition-colors ${
                view === 'history'
                  ? 'border-[var(--ink)] bg-[var(--highlight)] text-[var(--ink)]'
                  : 'border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--ink)]'
              }`}
            >
              <Clock className="h-5 w-5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span className="hidden sm:inline">
                {uiLang === 'ur' ? 'تاریخچہ' : 'History'}
              </span>
            </button>

            {/* Menu Button holding Pattern library and History */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setMenuOpen((prev) => !prev)}
                aria-label="Menu"
                aria-expanded={menuOpen}
                className="flex min-h-[48px] min-w-[48px] items-center justify-center rounded-[14px] border border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] transition-colors hover:border-[var(--ink)]"
              >
                {menuOpen ? (
                  <X className="h-6 w-6" strokeWidth={1.75} aria-hidden="true" />
                ) : (
                  <Menu className="h-6 w-6" strokeWidth={1.75} aria-hidden="true" />
                )}
              </button>

              {menuOpen && (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setMenuOpen(false)}
                    aria-hidden="true"
                  />
                  <div
                    role="menu"
                    className="ss-card absolute right-0 top-full z-50 mt-2 w-56 p-2 space-y-1"
                  >
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setView('history');
                        setMenuOpen(false);
                      }}
                      className="flex min-h-[48px] w-full items-center gap-3 rounded-xl px-3.5 text-left text-[15px] font-medium text-[var(--ink)] hover:bg-[#F3EDE3]"
                    >
                      <Clock className="h-5 w-5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                      <span>{uiLang === 'ur' ? 'تاریخچہ' : 'Saved history'}</span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setView('library');
                        setMenuOpen(false);
                      }}
                      className="flex min-h-[48px] w-full items-center gap-3 rounded-xl px-3.5 text-left text-[15px] font-medium text-[var(--ink)] hover:bg-[#F3EDE3]"
                    >
                      <BookOpen className="h-5 w-5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                      <span>Pattern library</span>
                    </button>
                    {view !== 'home' && (
                      <button
                        type="button"
                        role="menuitem"
                        onClick={handleGoHome}
                        className="flex min-h-[48px] w-full items-center gap-3 rounded-xl px-3.5 text-left text-[15px] font-medium text-[var(--muted)] hover:bg-[#F3EDE3] hover:text-[var(--ink)]"
                      >
                        <span>Home</span>
                      </button>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1040px] px-4 py-6 sm:px-6 sm:py-8">
        {view === 'history' ? (
          <HistoryScreen
            uiLang={uiLang}
            onBackHome={() => setView('home')}
            onOpenCase={(hydratedCase) => {
              setReopenedRoadmap(null);
              openSavedCase(hydratedCase);
              setView('check');
            }}
            onOpenRoadmap={(roadmap, checks) => {
              setReopenedRoadmap({ roadmap, checks });
              setView('safe_path');
            }}
          />
        ) : view === 'library' ? (
          <PatternLibraryPanel onBack={() => setView('home')} />
        ) : view === 'safe_path' ? (
          <SafePathFlow
            key={reopenedRoadmap ? reopenedRoadmap.roadmap.id : safePathInitialLang}
            initialLanguage={safePathInitialLang}
            initialSaved={reopenedRoadmap}
            onExitHome={handleGoHome}
          />
        ) : view === 'home' && !hasActiveCaseProgress ? (
          <HomeScreen
            uiLang={uiLang}
            onSelectCheck={() => setView('check')}
            onSelectSafePath={() => {
              setReopenedRoadmap(null);
              setView('safe_path');
            }}
            onPickDemo={handlePickDemo}
          />
        ) : activeCase.status === 'safety_halt' ? (
          <SafetySupportCard onStartOver={handleStartOver} />
        ) : activeCase.status === 'report' ? (
          <RiskReportScreen
            activeCase={activeCase}
            onBackToInvestigation={goBackToInvestigation}
            onStartOver={handleStartOver}
          />
        ) : activeCase.status === 'investigation' ? (
          <InvestigationScreen
            activeCase={activeCase}
            onBack={goBackToOverview}
            onSeeRiskReport={() => void generateReport()}
            onStartOver={handleStartOver}
          />
        ) : activeCase.status === 'overview' ? (
          <CaseOverviewScreen
            activeCase={activeCase}
            onStartInvestigation={() => void startInvestigation()}
            onStartOver={handleStartOver}
          />
        ) : (
          <IntakeScreen onBackHome={handleGoHome} />
        )}
      </main>
    </div>
  );
}

class AppErrorBoundary extends Component<
  { children: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[var(--paper)] px-4 py-12 text-[var(--ink)]">
          <div className="ss-card mx-auto max-w-lg p-6 text-center space-y-4">
            <h1 className="text-[24px] font-extrabold">Something went wrong</h1>
            <p className="text-[16px] text-[var(--muted)]">
              Please reload to continue safely.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="ss-btn-primary px-6 text-[16px]"
            >
              Reload
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  return (
    <AppErrorBoundary>
      <CaseProvider>
        <ShadowShieldShell />
      </CaseProvider>
    </AppErrorBoundary>
  );
}
