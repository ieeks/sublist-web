import { test } from 'node:test';
import assert from 'node:assert/strict';
import { assertDocumentFits, estimatedDocumentBytes } from '../src/lib/document-size';
import { parseLegacyData } from '../src/lib/legacy-data';
import type { AppData } from '../src/lib/types';
const empty: AppData = { subscriptions: [], categories: [], paymentMethods: [], paymentHistory: [], settings: { appearance: 'light', defaultCurrency: 'EUR' } };

test('invalid legacy JSON or values return no migration data', () => {
  assert.equal(parseLegacyData('broken'), null);
  assert.equal(parseLegacyData('{"subscriptions":[]}'), null);
  assert.equal(parseLegacyData(JSON.stringify({ ...empty, subscriptions: [{ amountCents: null }] })), null);
  assert.deepEqual(parseLegacyData(JSON.stringify(empty)), empty);
});
test('document size guard reports a recoverable error without removing data', () => {
  const large = { ...empty, paymentHistory: Array.from({ length: 10000 }, (_, i) => ({ id: String(i), subscriptionId: 'old', date: '2026-01-01', amountCents: 100, currency: 'EUR', note: 'Estimated payment' })) };
  assert.ok(estimatedDocumentBytes(large) > 950000);
  assert.throws(() => assertDocumentFits(large), /exportieren/);
  assert.equal(large.paymentHistory.length, 10000);
  assert.doesNotThrow(() => assertDocumentFits({ ...large, paymentHistory: large.paymentHistory.slice(1) }, large));
  assert.doesNotThrow(() => assertDocumentFits({ ...large, paymentHistory: large.paymentHistory.filter(e => e.subscriptionId !== 'old') }));
});
