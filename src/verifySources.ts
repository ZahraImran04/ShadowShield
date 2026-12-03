export type VerifyCategoryId =
  | 'check_company'
  | 'check_university_or_degree'
  | 'check_phone_number'
  | 'check_bank_or_wallet_claim'
  | 'check_identity_document'
  | 'report_cybercrime';

export type VerifyIconKey =
  | 'building'
  | 'graduation-cap'
  | 'phone'
  | 'landmark'
  | 'id-card'
  | 'shield-alert';

export interface VerifySourceEntry {
  id: VerifyCategoryId;
  label: string;
  whatToCheck: string;
  sourceName: string;
  url: string;
  icon: VerifyIconKey;
}

export const VERIFY_SOURCES: Record<VerifyCategoryId, VerifySourceEntry> = {
  check_company: {
    id: 'check_company',
    label: 'Check company registration',
    whatToCheck: 'Confirm registered business status and details',
    sourceName: 'SECP',
    url: 'https://www.secp.gov.pk',
    icon: 'building',
  },
  check_university_or_degree: {
    id: 'check_university_or_degree',
    label: 'Check university or scholarship',
    whatToCheck: 'Confirm recognized universities and scholarship notices',
    sourceName: 'HEC',
    url: 'https://www.hec.gov.pk',
    icon: 'graduation-cap',
  },
  check_phone_number: {
    id: 'check_phone_number',
    label: 'Check phone or telecom guidance',
    whatToCheck: 'Review SIM verification and telecom advisories',
    sourceName: 'PTA',
    url: 'https://www.pta.gov.pk',
    icon: 'phone',
  },
  check_bank_or_wallet_claim: {
    id: 'check_bank_or_wallet_claim',
    label: 'Check bank or wallet claim',
    whatToCheck: 'Confirm licensed banks and banking advisories',
    sourceName: 'State Bank of Pakistan',
    url: 'https://www.sbp.org.pk',
    icon: 'landmark',
  },
  check_identity_document: {
    id: 'check_identity_document',
    label: 'Check identity document rules',
    whatToCheck: 'Verify CNIC handling and protection guidance',
    sourceName: 'NADRA',
    url: 'https://www.nadra.gov.pk',
    icon: 'id-card',
  },
  report_cybercrime: {
    id: 'report_cybercrime',
    label: 'Report cyber threat or extortion',
    whatToCheck: 'Find official cybercrime complaint reporting channels',
    sourceName: 'Official Cybercrime Channel',
    url: 'TODO_URL',
    icon: 'shield-alert',
  },
};

export const VALID_VERIFY_CATEGORY_IDS = Object.keys(
  VERIFY_SOURCES
) as VerifyCategoryId[];
