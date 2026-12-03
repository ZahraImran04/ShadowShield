import type {
  EducationLevelId,
  QuickDeadlinePreset,
  SafePathFieldId,
  SafePathGoalId,
  SafePathLanguage,
  TrafficLightColor,
  TrustTier,
} from '../types/safePath';

export interface SafePathLocaleStrings {
  dir: 'ltr' | 'rtl';
  backHome: string;
  back: string;
  next: string;
  skip: string;
  listen: string;
  stopListening: string;
  stepOf: (step: number, total: number) => string;
  q1Title: string;
  q2Title: string;
  q3Title: string;
  q4Title: string;
  summaryTitle: string;
  findMyPath: string;
  cityLabel: string;
  cityPlaceholder: string;
  educationLabel: string;
  goalLabel: string;
  fieldLabel: string;
  deadlineLabel: string;
  locationLabel: string;
  notSpecified: string;
  loadingTitle: string;
  loadingScout: string;
  loadingAuthenticity: string;
  loadingPlanner: string;
  roadmapTitle: string;
  roadmapTab: string;
  checkedStepsTab: string;
  startLabel: string;
  finishLabel: string;
  doneProgress: (done: number, total: number) => string;
  markAsDone: string;
  completedLabel: string;
  whatYouNeed: string;
  officialPortal: string;
  openOfficialSite: string;
  warningLabel: string;
  platformsTitle: string;
  fallbackNotice: string;
  noPlatformsNotice: string;
  disclaimerLine: string;
  startOver: string;
  retry: string;
  goals: Record<SafePathGoalId, string>;
  fields: Record<SafePathFieldId, string>;
  deadlines: Record<QuickDeadlinePreset, string>;
  education: Record<EducationLevelId, string>;
  tiers: Record<TrustTier, string>;
  verifyStep: {
    checkReceivedBtn: string;
    sheetTitle: string;
    pasteTextBtn: string;
    pasteLinkBtn: string;
    addScreenshotBtn: string;
    textPlaceholder: string;
    linkPlaceholder: string;
    pickScreenshotLabel: string;
    runCheckBtn: string;
    checkingTitle: string;
    checkingSubtext: string;
    stillConfirmLine: string;
    nothingToCompareYet: string;
    verdictWords: Record<TrafficLightColor, string>;
    tileLink: string;
    tileSender: string;
    tileClaims: string;
    noClaimsFound: string;
    seeOfficialPage: string;
    detailSheetTitle: string;
    showDetails: string;
    hideDetails: string;
    actionDoNotPay: string;
    actionOpenOfficial: string;
    actionAskTrusted: string;
    actionPauseCompare: string;
    actionKeepRecords: string;
    counterChecked: string;
    counterMatched: string;
    counterAttention: string;
    stampChecked: string;
    stampAttention: string;
    emptyTimelineTitle: string;
    emptyTimelineHint: string;
    viewResultBtn: string;
    checkAgainBtn: string;
  };
}

// Every UI phrase stays <= 8 words for low-literacy accessibility.
export const SAFE_PATH_COPY: Record<SafePathLanguage, SafePathLocaleStrings> = {
  en: {
    dir: 'ltr',
    backHome: 'Home',
    back: 'Back',
    next: 'Next',
    skip: 'Skip',
    listen: 'Listen',
    stopListening: 'Stop',
    stepOf: (step, total) => `Step ${step} of ${total}`,
    q1Title: 'What do you want?',
    q2Title: 'Which field?',
    q3Title: 'By when?',
    q4Title: 'Where are you?',
    summaryTitle: 'Check your choices',
    findMyPath: 'Find my path',
    cityLabel: 'Your city',
    cityPlaceholder: 'Peshawar',
    educationLabel: 'Education level',
    goalLabel: 'Goal',
    fieldLabel: 'Field',
    deadlineLabel: 'Target date',
    locationLabel: 'City & study',
    notSpecified: 'Skipped',
    loadingTitle: 'Building your plan',
    loadingScout: 'Finding official Pakistan portals',
    loadingAuthenticity: 'Checking web domains and signals',
    loadingPlanner: 'Creating your step-by-step road',
    roadmapTitle: 'Your safe path',
    roadmapTab: 'Roadmap',
    checkedStepsTab: 'Checked steps',
    startLabel: 'Start',
    finishLabel: 'Goal date',
    doneProgress: (done, total) => `${done} of ${total} done`,
    markAsDone: 'Mark as done',
    completedLabel: 'Done',
    whatYouNeed: 'What you need',
    officialPortal: 'Portal to use',
    openOfficialSite: 'Open official site',
    warningLabel: 'Pause if you see this',
    platformsTitle: 'Portals found for you',
    fallbackNotice: 'Live search unavailable. Showing official list.',
    noPlatformsNotice: 'No portals matched yet. Add entries later.',
    disclaimerLine: 'Always confirm on the official site yourself.',
    startOver: 'New path',
    retry: 'Try again',
    goals: {
      job: 'Job',
      internship: 'Internship',
      admission: 'Admission',
      scholarship: 'Scholarship',
      online_earning: 'Online earning',
      govt_service: 'Government service',
    },
    fields: {
      it: 'IT and computers',
      medical: 'Medical',
      engineering: 'Engineering',
      business: 'Business',
      teaching: 'Teaching',
      skilled_work: 'Skilled work',
      other: 'Other',
    },
    deadlines: {
      this_month: 'This month',
      three_months: '3 months',
      six_months: '6 months',
      this_year: 'This year',
    },
    education: {
      matric: 'Matric',
      intermediate: 'Intermediate',
      bachelors: 'Bachelors',
      masters: 'Masters',
    },
    tiers: {
      official_match: 'Official match',
      likely_genuine: 'Likely genuine',
      unconfirmed: 'Unconfirmed',
    },
    verifyStep: {
      checkReceivedBtn: 'Check what I received',
      sheetTitle: 'Check what you got',
      pasteTextBtn: 'Paste text',
      pasteLinkBtn: 'Paste a link',
      addScreenshotBtn: 'Add a screenshot',
      textPlaceholder: 'Paste the message here...',
      linkPlaceholder: 'https://...',
      pickScreenshotLabel: 'Tap to add screenshot',
      runCheckBtn: 'Check signals',
      checkingTitle: 'Checking signals now',
      checkingSubtext: 'Comparing links, sender, and official details',
      stillConfirmLine: 'Still confirm on the official site.',
      nothingToCompareYet: 'Nothing to compare yet',
      verdictWords: {
        red: 'Stop and check',
        amber: 'Check more',
        green: 'Matches what we found',
      },
      tileLink: 'Link',
      tileSender: 'Sender',
      tileClaims: 'Claims',
      noClaimsFound: 'No clear claims to compare',
      seeOfficialPage: 'See official page',
      detailSheetTitle: 'Checked details',
      showDetails: 'Show details',
      hideDetails: 'Hide details',
      actionDoNotPay: 'Do not pay',
      actionOpenOfficial: 'Open official site',
      actionAskTrusted: 'Ask someone you trust',
      actionPauseCompare: 'Pause and compare',
      actionKeepRecords: 'Keep your records',
      counterChecked: 'Checked',
      counterMatched: 'Matched',
      counterAttention: 'Needs attention',
      stampChecked: 'Checked',
      stampAttention: 'Needs attention',
      emptyTimelineTitle: 'No steps checked yet',
      emptyTimelineHint: 'Open a stop and check what you got',
      viewResultBtn: 'View result',
      checkAgainBtn: 'Check another item',
    },
  },
  ur: {
    dir: 'rtl',
    backHome: 'ہوم',
    back: 'واپس',
    next: 'آگے',
    skip: 'چھوڑیں',
    listen: 'سنیں',
    stopListening: 'روکیں',
    stepOf: (step, total) => `مرحلہ ${step} از ${total}`,
    q1Title: 'آپ کیا چاہتے ہیں؟',
    q2Title: 'کون سا شعبہ؟',
    q3Title: 'کب تک؟',
    q4Title: 'آپ کہاں ہیں؟',
    summaryTitle: 'اپنا انتخاب دیکھیں',
    findMyPath: 'میرا راستہ تلاش کریں',
    cityLabel: 'آپ کا شہر',
    cityPlaceholder: 'پشاور',
    educationLabel: 'تعلیم',
    goalLabel: 'مقصد',
    fieldLabel: 'شعبہ',
    deadlineLabel: 'آخری تاریخ',
    locationLabel: 'شہر اور تعلیم',
    notSpecified: 'چھوڑا گیا',
    loadingTitle: 'منصوبہ بن رہا ہے',
    loadingScout: 'سرکاری پورٹل تلاش ہو رہے ہیں',
    loadingAuthenticity: 'ویب سائٹس کی جانچ جاری ہے',
    loadingPlanner: 'آپ کا راستہ تیار ہو رہا ہے',
    roadmapTitle: 'آپ کا محفوظ راستہ',
    roadmapTab: 'راستہ',
    checkedStepsTab: 'جانچے گئے مراحل',
    startLabel: 'آغاز',
    finishLabel: 'آخری تاریخ',
    doneProgress: (done, total) => `${total} میں سے ${done} مکمل`,
    markAsDone: 'مکمل نشان لگائیں',
    completedLabel: 'مکمل',
    whatYouNeed: 'آپ کو کیا چاہیے',
    officialPortal: 'استعمال کرنے والا پورٹل',
    openOfficialSite: 'آفیشل سائٹ کھولیں',
    warningLabel: 'یہ دیکھ کر رک جائیں',
    platformsTitle: 'تلاش کیے گئے پورٹلز',
    fallbackNotice: 'لائیو تلاش دستیاب نہیں۔ سرکاری فہرست دیکھیں۔',
    noPlatformsNotice: 'کوئی پورٹل نہیں ملا۔ بعد میں شامل کریں۔',
    disclaimerLine: 'ہمیشہ خود آفیشل ویب سائٹ پر تصدیق کریں۔',
    startOver: 'نیا راستہ',
    retry: 'دوبارہ کوشش',
    goals: {
      job: 'نوکری',
      internship: 'انٹرن شپ',
      admission: 'داخلہ',
      scholarship: 'وظیفہ',
      online_earning: 'آن لائن کمائی',
      govt_service: 'سرکاری خدمت',
    },
    fields: {
      it: 'آئی ٹی اور کمپیوٹر',
      medical: 'میڈیکل',
      engineering: 'انجینئرنگ',
      business: 'کاروبار',
      teaching: 'تدریس',
      skilled_work: 'ہنر مند کام',
      other: 'دیگر',
    },
    deadlines: {
      this_month: 'اس مہینے',
      three_months: '3 ماہ',
      six_months: '6 ماہ',
      this_year: 'اس سال',
    },
    education: {
      matric: 'میٹرک',
      intermediate: 'انٹرمیڈیٹ',
      bachelors: 'بیچلرز',
      masters: 'ماسٹرز',
    },
    tiers: {
      official_match: 'آفیشل میچ',
      likely_genuine: 'غالب امکان اصلی',
      unconfirmed: 'غیر مصدقہ',
    },
    verifyStep: {
      checkReceivedBtn: 'جو موصول ہوا جانچیں',
      sheetTitle: 'موصول پیغام یا لنک جانچیں',
      pasteTextBtn: 'متن ڈالیں',
      pasteLinkBtn: 'لنک ڈالیں',
      addScreenshotBtn: 'اسکرین شاٹ',
      textPlaceholder: 'پیغام یہاں پیسٹ کریں...',
      linkPlaceholder: 'https://...',
      pickScreenshotLabel: 'اسکرین شاٹ منتخب کریں',
      runCheckBtn: 'اشارے جانچیں',
      checkingTitle: 'اشاروں کی جانچ جاری ہے',
      checkingSubtext: 'لنک، بھیجنے والا اور سرکاری تفصیلات دیکھ رہے ہیں',
      stillConfirmLine: 'پھر بھی آفیشل سائٹ پر تصدیق کریں۔',
      nothingToCompareYet: 'موازنہ کے لیے تفصیل نہیں',
      verdictWords: {
        red: 'رکیں اور جانچیں',
        amber: 'مزید جانچیں',
        green: 'ملی تفصیل سے مطابقت',
      },
      tileLink: 'لنک',
      tileSender: 'بھیجنے والا',
      tileClaims: 'دعوے',
      noClaimsFound: 'موازنہ کے لیے واضح دعوے نہیں',
      seeOfficialPage: 'آفیشل صفحہ دیکھیں',
      detailSheetTitle: 'جانچی گئی تفصیلات',
      showDetails: 'تفصیل دکھائیں',
      hideDetails: 'تفصیل چھپائیں',
      actionDoNotPay: 'رقم ادا نہ کریں',
      actionOpenOfficial: 'آفیشل سائٹ کھولیں',
      actionAskTrusted: 'قابل اعتماد فرد سے پوچھیں',
      actionPauseCompare: 'رکیں اور موازنہ کریں',
      actionKeepRecords: 'ریکارڈ محفوظ رکھیں',
      counterChecked: 'جانچے گئے',
      counterMatched: 'مطابقت پائی',
      counterAttention: 'توجہ درکار',
      stampChecked: 'جانچا گیا',
      stampAttention: 'توجہ درکار',
      emptyTimelineTitle: 'ابھی کوئی مرحلہ نہیں جانچا گیا',
      emptyTimelineHint: 'مرحلہ کھول کر موصول پیغام جانچیں',
      viewResultBtn: 'نتیجہ دیکھیں',
      checkAgainBtn: 'ایک اور چیز جانچیں',
    },
  },
  roman: {
    dir: 'ltr',
    backHome: 'Home',
    back: 'Wapis',
    next: 'Aagay',
    skip: 'Chhorain',
    listen: 'Sunain',
    stopListening: 'Rokain',
    stepOf: (step, total) => `Marhala ${step} / ${total}`,
    q1Title: 'Aap kya chahte hain?',
    q2Title: 'Kaun sa shoba?',
    q3Title: 'Kab tak?',
    q4Title: 'Aap kahan hain?',
    summaryTitle: 'Apna intekhab dekhain',
    findMyPath: 'Mera rasta dhoondain',
    cityLabel: 'Aap ka shehar',
    cityPlaceholder: 'Peshawar',
    educationLabel: 'Taleem',
    goalLabel: 'Maqsad',
    fieldLabel: 'Shoba',
    deadlineLabel: 'Aakhri tareekh',
    locationLabel: 'Shehar aur taleem',
    notSpecified: 'Chhora gaya',
    loadingTitle: 'Plan ban raha hai',
    loadingScout: 'Sarkari portals dhoonde ja rahe hain',
    loadingAuthenticity: 'Websites check ho rahi hain',
    loadingPlanner: 'Aap ka rasta ban raha hai',
    roadmapTitle: 'Aap ka mehfooz rasta',
    roadmapTab: 'Rasta',
    checkedStepsTab: 'Checked marahal',
    startLabel: 'Shuru',
    finishLabel: 'Aakhri tareekh',
    doneProgress: (done, total) => `${done} / ${total} mukammal`,
    markAsDone: 'Mukammal karain',
    completedLabel: 'Mukammal',
    whatYouNeed: 'Aap ko kya chahiye',
    officialPortal: 'Portal istemal karain',
    openOfficialSite: 'Official site kholain',
    warningLabel: 'Yeh dekh kar rukain',
    platformsTitle: 'Portals jo milay',
    fallbackNotice: 'Live search band hai. Sarkari list dekhen.',
    noPlatformsNotice: 'Koi portal nahi mila. Baad mein dalain.',
    disclaimerLine: 'Hamesha khud official site par tasdeeq karain.',
    startOver: 'Naya rasta',
    retry: 'Dobara koshish',
    goals: {
      job: 'Naukri',
      internship: 'Internship',
      admission: 'Dakhla',
      scholarship: 'Wazifa',
      online_earning: 'Online kamai',
      govt_service: 'Sarkari khidmat',
    },
    fields: {
      it: 'IT aur computer',
      medical: 'Medical',
      engineering: 'Engineering',
      business: 'Karobar',
      teaching: 'Parhana',
      skilled_work: 'Hunar ka kaam',
      other: 'Doosra',
    },
    deadlines: {
      this_month: 'Is mahinay',
      three_months: '3 mahinay',
      six_months: '6 mahinay',
      this_year: 'Is saal',
    },
    education: {
      matric: 'Matric',
      intermediate: 'Intermediate',
      bachelors: 'Bachelors',
      masters: 'Masters',
    },
    tiers: {
      official_match: 'Official match',
      likely_genuine: 'Asli imkaan',
      unconfirmed: 'Ghair tasdeeq shuda',
    },
    verifyStep: {
      checkReceivedBtn: 'Jo mila usay check karain',
      sheetTitle: 'Mila hua paigham check karain',
      pasteTextBtn: 'Text dalain',
      pasteLinkBtn: 'Link dalain',
      addScreenshotBtn: 'Screenshot dalain',
      textPlaceholder: 'Paigham yahan paste karain...',
      linkPlaceholder: 'https://...',
      pickScreenshotLabel: 'Screenshot chunnain',
      runCheckBtn: 'Signals check karain',
      checkingTitle: 'Signals check ho rahe hain',
      checkingSubtext: 'Link, bhejne wala aur official maloomat check ho rahi hain',
      stillConfirmLine: 'Phir bhi official site par tasdeeq karain.',
      nothingToCompareYet: 'Compare karne ko kuch nahi',
      verdictWords: {
        red: 'Rukain aur check karain',
        amber: 'Mazeed check karain',
        green: 'Maloomat se match karta hai',
      },
      tileLink: 'Link',
      tileSender: 'Bhejne wala',
      tileClaims: 'Daaway',
      noClaimsFound: 'Compare karne ko wazeh daaway nahi',
      seeOfficialPage: 'Official safha dekhain',
      detailSheetTitle: 'Checked tafseelat',
      showDetails: 'Tafseel dekhain',
      hideDetails: 'Tafseel chhupain',
      actionDoNotPay: 'Paisa na bhejain',
      actionOpenOfficial: 'Official site kholain',
      actionAskTrusted: 'Bharosay walay se poochain',
      actionPauseCompare: 'Rukain aur compare karain',
      actionKeepRecords: 'Record mehfooz rakhain',
      counterChecked: 'Checked',
      counterMatched: 'Match hua',
      counterAttention: 'Tawajjo zaroori',
      stampChecked: 'Checked',
      stampAttention: 'Tawajjo zaroori',
      emptyTimelineTitle: 'Abhi koi marhala check nahi hua',
      emptyTimelineHint: 'Kisi step par jo mila check karain',
      viewResultBtn: 'Nateeja dekhain',
      checkAgainBtn: 'Aur kuch check karain',
    },
  },
};

export function stopSpeaking(): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

/**
 * Speaks the screen text aloud using browser speechSynthesis, picking an Urdu voice
 * when available in Urdu mode.
 */
export function speakTextAloud(
  text: string,
  lang: SafePathLanguage,
  onDone?: () => void
): boolean {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return false;
  }

  const synth = window.speechSynthesis;
  synth.cancel();

  const utterance = new SpeechSynthesisUtterance(text);
  const voices = synth.getVoices();

  if (lang === 'ur') {
    const urduVoice =
      voices.find((v) => v.lang.toLowerCase().startsWith('ur-pk')) ??
      voices.find((v) => v.lang.toLowerCase().startsWith('ur'));
    if (urduVoice) {
      utterance.voice = urduVoice;
      utterance.lang = urduVoice.lang;
    } else {
      utterance.lang = 'ur-PK';
    }
  } else {
    const enVoice =
      voices.find((v) => v.lang.toLowerCase().startsWith('en-pk')) ??
      voices.find((v) => v.lang.toLowerCase().startsWith('en'));
    if (enVoice) {
      utterance.voice = enVoice;
      utterance.lang = enVoice.lang;
    } else {
      utterance.lang = 'en-US';
    }
  }

  utterance.rate = 0.95;
  utterance.onend = () => onDone?.();
  utterance.onerror = () => onDone?.();

  synth.speak(utterance);
  return true;
}
