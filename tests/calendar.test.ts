import { test } from 'node:test';
import assert from 'node:assert/strict';
import { upsertSubscription } from '../src/lib/app-state';
import { billingDays, dueDay, forecast, leadingDays, monthOf, rowsIn } from '../src/lib/calendar';
import { completions, logoSource, serviceNamed, withPopular } from '../src/lib/logos';
import type { AppData, Subscription } from '../src/lib/types';

const sub: Subscription = { id: 'a', name: 'Netflix', logoKey: 'netflix', amountCents: 1000, currency: 'EUR', billingCycle: 'monthly', startDate: '2026-01-31', nextDueDate: '2026-02-28', status: 'active', categoryId: 'fun', paymentMethodId: 'card', notes: '', rewards: '' };
const data = (...subscriptions: Subscription[]): AppData => ({ subscriptions, categories: [{ id: 'fun', name: 'Unterhaltung', color: '#000' }], paymentMethods: [], paymentHistory: [], settings: { appearance: 'light', defaultCurrency: 'EUR' } });

test('the 31st moves to the end of a short month and back', () => {
  const plan = { startDate: '2026-01-31', months: 1 };
  assert.deepEqual(['2025-12', '2026-01', '2026-02', '2026-03', '2026-04', '2028-02'].map(month => dueDay(plan, monthOf(`${month}-01`))), [null, 31, 28, 31, 30, 29]);
  assert.deepEqual([0, 1, 2, 3].map(step => dueDay({ ...plan, months: 3 }, monthOf('2026-01-01') + step)), [31, null, null, 30]);
});
test('weeks start on Monday and a month takes four to six rows', () => {
  assert.equal(leadingDays(monthOf('2026-12-01')), 1);
  assert.deepEqual(['2027-02-01', '2026-12-01', '2026-08-01'].map(date => rowsIn(monthOf(date))), [4, 5, 6]);
});
test('payments of one day are added up in the display currency', () => {
  const plans = forecast(data(sub, { ...sub, id: 'b', amountCents: 2000, currency: 'USD' }), { EUR: 1, USD: 2 }).plans;
  const [day, ...rest] = billingDays(plans, monthOf('2026-02-01'));
  assert.equal(rest.length, 0);
  assert.deepEqual([day.date, day.total, day.plans.length], ['2026-02-28', 2000, 2]);
});
test('a year counts whole payments; paused and invalid subscriptions do not count', () => {
  const quarterly = { ...sub, id: 'q', billingCycle: 'quarterly' as const, amountCents: 1000 };
  const result = forecast(data(sub, quarterly, { ...sub, id: 'p', status: 'paused' }, { ...sub, id: 'x', startDate: 'kaputt' }), { EUR: 1 });
  assert.deepEqual([result.annual, result.plans.length, result.invalidDates, result.converted], [16000, 2, 1, false]);
});

test('an end date in the past books no payments after it', () => {
  const stored = data({ ...sub, historyThrough: '2026-03-01' });
  const next = { ...stored.subscriptions[0], status: 'archived' as const, archivedAt: '2026-05-01' };
  const saved = upsertSubscription(stored, next, stored.subscriptions[0], new Date(2026, 7, 10, 12));
  assert.deepEqual(saved.paymentHistory.map(entry => entry.date), ['2026-03-31', '2026-04-30']);
  assert.equal(saved.subscriptions[0].archivedAt, '2026-05-01');
});
test('payments due before a price change keep the old amount', () => {
  const stored = data({ ...sub, historyThrough: '2026-03-01' });
  const saved = upsertSubscription(stored, { ...stored.subscriptions[0], amountCents: 1500 }, stored.subscriptions[0], new Date(2026, 3, 10, 12));
  assert.deepEqual(saved.paymentHistory.map(entry => entry.amountCents), [1000]);
  assert.equal(saved.subscriptions[0].amountCents, 1500);
});
test('saving the same new subscription twice adds it once', () => {
  const now = new Date(2026, 3, 10, 12);
  const once = upsertSubscription(data(), sub, undefined, now);
  assert.equal(upsertSubscription(once, sub, undefined, now), once);
  assert.throws(() => upsertSubscription(once, { ...sub, name: 'Anders' }, undefined, now));
});

test('names are completed and find their logo', () => {
  const list = withPopular([['nubank', 'Nubank'], ['youtubemusic', 'YouTube Music']]);
  assert.deepEqual(completions('netf', list).map(item => item.label), ['Netflix']);
  assert.equal(completions('n', list).length, 0);
  assert.equal(completions('prime', list)[0].label, 'Amazon Prime');
  assert.equal(serviceNamed('ChatGPT Plus', list)?.key, 'chatgpt');
  assert.equal(serviceNamed('YouTube Music', list)?.key, 'youtubemusic');
  assert.equal(serviceNamed('Fitnessstudio', list), undefined);
});
test('a preselected logo gives way to the one that matches the name', () => {
  assert.match(logoSource('chatgpt', 'Netflix')!, /logos\/netflix\.svg$/);
  assert.match(logoSource('spotify', 'Netflix')!, /logos\/spotify\.svg$/);
  assert.match(logoSource('youtube', 'YouTube')!, /icons\/youtube\.svg$/);
  assert.equal(logoSource('custom', 'Fitnessstudio'), undefined);
});
