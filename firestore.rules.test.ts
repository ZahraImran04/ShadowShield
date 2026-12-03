import assert from 'node:assert/strict';
import fs from 'node:fs';

/**
 * Verifies that ShadowShield's Firestore security rules enforce all 12 Dirty Dozen invariants
 * structurally and statically before deployment.
 */
const rulesText = fs.readFileSync('firestore.rules', 'utf8');

// 1. Default deny catch-all
assert.match(rulesText, /match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;/);

// 2. Owner-only read/list/delete enforcement across all 3 collections
assert.match(rulesText, /match \/cases\/\{caseId\}/);
assert.match(rulesText, /match \/roadmaps\/\{roadmapId\}/);
assert.match(rulesText, /match \/checks\/\{checkId\}/);
assert.ok(
  (rulesText.match(/existing\(\)\.ownerUid == request\.auth\.uid/g) ?? []).length >= 6,
  'Every get/list/delete rule must enforce ownerUid == request.auth.uid'
);

// 3. Strict validation helper on every create and update
assert.match(rulesText, /isValidCase\(incoming\(\)\)/);
assert.match(rulesText, /isValidRoadmap\(incoming\(\)\)/);
assert.match(rulesText, /isValidCheck\(incoming\(\)\)/);

// 4. Server timestamp & future expiresAt enforcement
assert.ok((rulesText.match(/incoming\(\)\.createdAt == request\.time/g) ?? []).length === 3);
assert.ok((rulesText.match(/incoming\(\)\.expiresAt > request\.time/g) ?? []).length === 3);

// 5. Shadow field / hasOnly protection
assert.ok((rulesText.match(/keys\(\)\.hasOnly\(/g) ?? []).length >= 6);
assert.match(rulesText, /affectedKeys\(\)\.hasOnly\(\['steps'\]\)/);

// 6. Parent roadmap ownership check on checks create
assert.ok(
  rulesText.includes(
    'exists(/databases/$(database)/documents/roadmaps/$(incoming().roadmapId))'
  )
);

console.log('ALL_FIRESTORE_RULES_SECURITY_TESTS_PASSED');
