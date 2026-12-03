export type CuratedGoalCategory =
  | 'job'
  | 'internship'
  | 'admission'
  | 'scholarship'
  | 'online_earning'
  | 'govt_service';

export interface CuratedPlatformEntry {
  name: string;
  category: CuratedGoalCategory;
  officialDomain: string;
  sourceUrl: string;
  whyItMatches: string;
  deadlineInfo?: string;
}

export const CURATED_JOB_PLATFORMS: CuratedPlatformEntry[] = [
  {
    name: 'National Job Portal',
    category: 'job',
    officialDomain: 'njp.gov.pk',
    sourceUrl: 'https://www.njp.gov.pk',
    whyItMatches: 'Official federal government job openings in Pakistan',
  },
  {
    name: 'Federal Public Service Commission',
    category: 'job',
    officialDomain: 'fpsc.gov.pk',
    sourceUrl: 'https://www.fpsc.gov.pk',
    whyItMatches: 'Federal government recruitment and CSS exam notices',
  },
  {
    name: 'Khyber Pakhtunkhwa PSC',
    category: 'job',
    officialDomain: 'kppsc.gov.pk',
    sourceUrl: 'https://www.kppsc.gov.pk',
    whyItMatches: 'Provincial public sector jobs in Khyber Pakhtunkhwa',
  },
  {
    name: 'Punjab Public Service Commission',
    category: 'job',
    officialDomain: 'ppsc.gop.pk',
    sourceUrl: 'https://www.ppsc.gop.pk',
    whyItMatches: 'Provincial government job listings across Punjab',
  },
];

export const CURATED_INTERNSHIP_PLATFORMS: CuratedPlatformEntry[] = [
  {
    name: "Prime Minister's Youth Programme",
    category: 'internship',
    officialDomain: 'pmyp.gov.pk',
    sourceUrl: 'https://pmyp.gov.pk',
    whyItMatches: 'National youth internships and career support portal',
  },
  {
    name: 'PSEB Tech Destination',
    category: 'internship',
    officialDomain: 'techdestination.com',
    sourceUrl: 'https://techdestination.com',
    whyItMatches: 'ICT internship programs for Pakistani tech graduates',
  },
  {
    name: 'National Job Portal',
    category: 'internship',
    officialDomain: 'njp.gov.pk',
    sourceUrl: 'https://www.njp.gov.pk',
    whyItMatches: 'Government department internships and trainee roles',
  },
];

export const CURATED_ADMISSION_PLATFORMS: CuratedPlatformEntry[] = [
  {
    name: 'Higher Education Commission',
    category: 'admission',
    officialDomain: 'hec.gov.pk',
    sourceUrl: 'https://www.hec.gov.pk',
    whyItMatches: 'Recognized Pakistani universities and admission advisories',
  },
  {
    name: 'University of Peshawar',
    category: 'admission',
    officialDomain: 'uop.edu.pk',
    sourceUrl: 'https://www.uop.edu.pk',
    whyItMatches: 'Public university admissions in Peshawar and KP',
  },
  {
    name: 'Virtual University of Pakistan',
    category: 'admission',
    officialDomain: 'vu.edu.pk',
    sourceUrl: 'https://www.vu.edu.pk',
    whyItMatches: 'Nationwide online degree admissions across Pakistan',
  },
  {
    name: 'NUST Admissions',
    category: 'admission',
    officialDomain: 'nust.edu.pk',
    sourceUrl: 'https://nust.edu.pk',
    whyItMatches: 'Engineering and science university admission portal',
  },
];

export const CURATED_SCHOLARSHIP_PLATFORMS: CuratedPlatformEntry[] = [
  {
    name: 'HEC Scholarship Portal',
    category: 'scholarship',
    officialDomain: 'scholarship.hec.gov.pk',
    sourceUrl: 'https://scholarship.hec.gov.pk',
    whyItMatches: 'Official HEC national and foreign scholarship applications',
  },
  {
    name: 'Punjab Educational Endowment Fund',
    category: 'scholarship',
    officialDomain: 'peef.org.pk',
    sourceUrl: 'https://www.peef.org.pk',
    whyItMatches: 'Merit and need-based scholarships for Pakistani students',
  },
  {
    name: "Prime Minister's Youth Programme",
    category: 'scholarship',
    officialDomain: 'pmyp.gov.pk',
    sourceUrl: 'https://pmyp.gov.pk',
    whyItMatches: 'Government youth scholarships and student support',
  },
];

export const CURATED_ONLINE_EARNING_PLATFORMS: CuratedPlatformEntry[] = [
  {
    name: 'DigiSkills Pakistan',
    category: 'online_earning',
    officialDomain: 'digiskills.pk',
    sourceUrl: 'https://digiskills.pk',
    whyItMatches: 'Free government-backed freelancing and digital skills training',
  },
  {
    name: 'Ignite National Technology Fund',
    category: 'online_earning',
    officialDomain: 'ignite.org.pk',
    sourceUrl: 'https://ignite.org.pk',
    whyItMatches: 'Ministry of IT startup and digital skill programs',
  },
  {
    name: 'PSEB Tech Destination',
    category: 'online_earning',
    officialDomain: 'techdestination.com',
    sourceUrl: 'https://techdestination.com',
    whyItMatches: 'Pakistan IT export and freelance ecosystem portal',
  },
];

export const CURATED_GOVT_SERVICE_PLATFORMS: CuratedPlatformEntry[] = [
  {
    name: 'Government of Pakistan Portal',
    category: 'govt_service',
    officialDomain: 'pakistan.gov.pk',
    sourceUrl: 'https://pakistan.gov.pk',
    whyItMatches: 'Central directory of official federal government ministries',
  },
  {
    name: 'NADRA Official Portal',
    category: 'govt_service',
    officialDomain: 'nadra.gov.pk',
    sourceUrl: 'https://www.nadra.gov.pk',
    whyItMatches: 'Official CNIC, family registration, and identity services',
  },
  {
    name: 'SECP Pakistan',
    category: 'govt_service',
    officialDomain: 'secp.gov.pk',
    sourceUrl: 'https://www.secp.gov.pk',
    whyItMatches: 'Official company registration and corporate filings check',
  },
  {
    name: 'NAVTTC Pakistan',
    category: 'govt_service',
    officialDomain: 'navttc.gov.pk',
    sourceUrl: 'https://navttc.gov.pk',
    whyItMatches: 'Official vocational and technical training registration',
  },
];

export const CURATED_PLATFORMS: CuratedPlatformEntry[] = [
  ...CURATED_JOB_PLATFORMS,
  ...CURATED_INTERNSHIP_PLATFORMS,
  ...CURATED_ADMISSION_PLATFORMS,
  ...CURATED_SCHOLARSHIP_PLATFORMS,
  ...CURATED_ONLINE_EARNING_PLATFORMS,
  ...CURATED_GOVT_SERVICE_PLATFORMS,
];
