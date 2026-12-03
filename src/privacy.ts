/**
 * Redacts personal identifying information before optional history storage:
 * - Email addresses
 * - Pakistani & international phone numbers (+92, 03XX-XXXXXXX, landlines)
 * - CNIC / national ID patterns (12345-1234567-1 or 13-digit numbers)
 * - IBAN and bank/wallet account numbers (10-24 digits, avoiding dates & Rs amounts)
 */
export function redactSensitiveText(input: string): string {
  if (!input) return '';

  return (
    input
      // 1. Email addresses
      .replace(/\b[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}\b/g, '[email redacted]')
      // 2. IBANs (e.g., PK36SCBL0000001123456702)
      .replace(/\b[A-Z]{2}\d{2}[A-Z0-9]{10,28}\b/gi, '[account redacted]')
      // 3. Formatted CNIC (12345-1234567-1)
      .replace(/\b\d{5}-\d{7}-\d\b/g, '[ID redacted]')
      // 4. Pakistani mobile numbers (+92 3XX XXXXXXX, 0092..., 03XX-XXXXXXX, 03XXXXXXXXX)
      .replace(/(?:\+?92|0092)[-\s.]?3\d{2}[-\s.]?\d{7}\b/g, '[phone redacted]')
      .replace(/\b03\d{2}[-\s.]?\d{7}\b/g, '[phone redacted]')
      // 5. Generic international/local phone numbers (+XX... or landline 0XX-XXXXXXX)
      .replace(/(?:\+\d{1,3}[-\s.]?)?\(?\d{2,4}\)?[-\s.]\d{3,4}[-\s.]\d{4}\b/g, '[phone redacted]')
      // 6. Bare 13-digit CNICs
      .replace(/\b\d{13}\b/g, '[ID redacted]')
      // 7. Bank / wallet account numbers (10-24 continuous digits or multi-segment account codes)
      .replace(/\b\d{4}[-\s]\d{4}[-\s]\d{4}(?:[-\s]\d{2,6})?\b/g, '[account redacted]')
      .replace(/\b\d{10,24}\b/g, '[account redacted]')
  );
}

/**
 * Ensures any Firestore document ID matches ^[a-zA-Z0-9_\-]+$ (max 128 chars).
 */
export function sanitizeFirestoreDocId(rawId: string, prefix = 'rec'): string {
  const cleaned = rawId.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 120);
  return cleaned || `${prefix}-${Date.now()}`;
}
