export interface ScamPattern {
  id: string;
  name: string;
  description: string;
  commonSignals: string[];
  whatToDo: string[];
}

export const SCAM_PATTERNS: ScamPattern[] = [
  {
    id: 'advance-fee-job-internship',
    name: 'Advance-Fee Job or Internship Offer',
    description:
      'An unsolicited or fast-tracked employment or internship offer that asks the applicant to pay a registration, verification, training, or onboarding deposit before starting work.',
    commonSignals: [
      'Request for an upfront fee (for example, registration, ID card, laptop deposit, or certificate charges) via mobile wallet or bank transfer',
      'Vague job duties paired with unusually high starting pay or guaranteed remote placement',
      'Communication happening exclusively through personal messaging numbers or free email accounts rather than a verifiable company domain',
      'Urgency to pay within hours so the seat is not given to someone else',
    ],
    whatToDo: [
      'Pause any payment and verify the organization through its official website or published landline rather than numbers in the message',
      'Ask for a written offer on official letterhead and check whether the sender email domain matches the organization',
      'Remember that legitimate employers deduct statutory costs from payroll rather than charging mobile-wallet deposits beforehand',
    ],
  },
  {
    id: 'fake-admission-scholarship',
    name: 'Fake Admission or Scholarship Offer',
    description:
      'A message claiming a seat, grant, or overseas scholarship has been reserved, followed by a request for processing fees, document verification charges, or seat-lock payments.',
    commonSignals: [
      'Notification of selection for a university admission or scholarship you did not formally apply for through an official portal',
      'Request to send admission, attestation, or visa-processing funds to a personal account or mobile wallet',
      'Unofficial lookalike links, misspelled institution names, or pressure to pay before a short deadline',
      'Requests for scanned CNIC, passport, and bank details through chat apps instead of an institutional portal',
    ],
    whatToDo: [
      'Log in directly to the official university, HEC, or scholarship body portal using a known web address',
      'Call the institution admissions or financial aid office using their independently verified contact number',
      'Avoid sharing identity documents or transferring fees until status is confirmed on the official portal',
    ],
  },
  {
    id: 'impersonation-friend-relative',
    name: 'Impersonation of a Friend or Relative Asking for Money',
    description:
      'Someone posing as a known friend, colleague, or family member from a new or unfamiliar number, asking for an urgent money transfer due to a sudden emergency.',
    commonSignals: [
      'Claiming their phone was lost, stolen, or damaged, or that their banking app is temporarily blocked',
      'Asking for an immediate transfer to a third-party mobile wallet or unfamiliar bank account',
      'Reluctance to get on a live voice or video call to confirm who they are',
      'Emotional urgency designed to discourage checking with other family members first',
    ],
    whatToDo: [
      'Call the person directly on their previously saved phone number, even if the message says that number is unreachable',
      'Verify through a shared family member or mutual friend before sending any funds',
      'Ask a question only the real person would know during a live call',
    ],
  },
  {
    id: 'fake-bank-wallet-agent',
    name: 'Fake Bank or Mobile Wallet Agent Asking for Codes',
    description:
      'A caller or message sender claiming to represent a bank, mobile wallet service, or government support program who asks for OTPs, PINs, or account verification steps.',
    commonSignals: [
      'Asking you to read back a one-time password (OTP), MPIN, ATM PIN, or biometric verification code',
      'Warning that your account or SIM will be blocked today unless you confirm details immediately',
      'Calling from a standard mobile number instead of an official helpline short code',
      'Sending a link that asks you to enter wallet credentials or card CVV numbers',
    ],
    whatToDo: [
      'End the call or stop replying without sharing any OTP, PIN, or card details',
      'Contact your bank or mobile wallet provider using the official helpline printed on the back of your card or inside their official app',
      'If a code or PIN was already shared, change your wallet PIN immediately and ask your bank to temporarily secure the account',
    ],
  },
  {
    id: 'investment-double-money',
    name: 'Investment or "Double Your Money" Scheme',
    description:
      'An invitation to join a trading group, task-based earning platform, or private pool promising guaranteed daily returns or rapid multiplication of deposits.',
    commonSignals: [
      'Promises of fixed, risk-free, or unusually high returns within days or weeks',
      'Screenshots of supposed profit payouts or group chats filled with praise for an admin or mentor',
      'Small initial payouts used to build confidence before asking for larger deposits or "VIP tier" upgrades',
      'Withdrawal delays requiring extra "tax", "unlock", or "liquidity" deposits first',
    ],
    whatToDo: [
      'Do not deposit additional funds to unlock existing balances or supposed profits',
      'Check whether any investment entity is registered with the Securities and Exchange Commission of Pakistan (SECP) or State Bank',
      'Preserve screenshots of transactions, wallet numbers, and chat threads before making any further decisions',
    ],
  },
  {
    id: 'fake-invoice-payment-redirection',
    name: 'Fake Invoice or Payment Redirection',
    description:
      'A message altering payment details at the last moment—such as a courier fee, utility disconnection notice, freelance invoice, or vendor account change.',
    commonSignals: [
      'Sudden instruction to pay into a different bank account or mobile wallet than previously agreed',
      'Courier, customs, or utility notice threatening immediate cancellation or disconnection unless a small fee is paid via an unfamiliar link',
      'Subtle differences in sender email address, phone number, or invoice formatting',
      'Pressure to settle immediately without standard confirmation',
    ],
    whatToDo: [
      'Confirm any change in bank or wallet details through a separate, previously trusted phone number or channel',
      'Check parcel tracking or utility billing directly on the official service app or website',
      'Avoid entering card or banking credentials on links received via unsolicited SMS or messaging apps',
    ],
  },
  {
    id: 'sextortion-blackmail-threats',
    name: 'Sextortion or Blackmail Threats',
    description:
      'Threats to share private photos, videos, chats, or fabricated material with family, employers, or social contacts unless money or further material is sent.',
    commonSignals: [
      'Countdown deadlines demanding urgent payment via mobile wallet, bank transfer, or gift cards',
      'Screenshots of your social media followers or contact list used to create panic',
      'Repeated demands even after a victim considers or makes an initial payment',
      'Attempts to isolate the target by warning them not to tell anyone',
    ],
    whatToDo: [
      'Pause and do not send money, as paying rarely stops repeated demands',
      'Preserve all messages, usernames, phone numbers, and screenshots as evidence without deleting the thread',
      'Reach out to a trusted person for support and consider reporting to the FIA Cyber Crime Wing or local cyber support channels',
    ],
  },
  {
    id: 'romance-relationship-financial-pressure',
    name: 'Romance or Relationship-Based Financial Pressure',
    description:
      'An online relationship or marriage proposal that builds emotional closeness quickly and then introduces recurring financial emergencies, travel hurdles, or gift/fee requests.',
    commonSignals: [
      'Rapid expressions of deep attachment combined with repeated excuses to avoid meeting in person or on live video',
      'Sudden financial emergencies involving medical bills, blocked funds, customs parcels, or travel tickets',
      'Requests to keep the relationship and financial help secret from family and close friends',
      'Guilt or emotional withdrawal whenever you hesitate to send money',
    ],
    whatToDo: [
      'Hold off on sending money, gifts, or personal documents regardless of the emotional urgency',
      'Talk openly with a trusted friend or family member to get an outside perspective',
      'Verify details independently before taking on any financial commitment',
    ],
  },
];

export const PATTERN_BY_ID: Record<string, ScamPattern> = Object.fromEntries(
  SCAM_PATTERNS.map((pattern) => [pattern.id, pattern])
);
