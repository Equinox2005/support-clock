import assert from 'node:assert/strict';
import { test } from 'node:test';
import { endOf, monthLabel, monthsUntil, span, statusFor } from '../src/lib/dates.js';
import { NOW } from './helpers.js';

test('month dates last until the end of the month', () => {
  assert.equal(new Date(endOf('2026-11')).toISOString(), '2026-11-30T23:59:59.000Z');
  assert.equal(statusFor('2026-11', NOW), 'soon');
  assert.equal(statusFor('2026-10', NOW), 'ended');
});

test('months and spans', () => {
  assert.equal(monthsUntil('2029-06', NOW), 31);
  assert.equal(span(31), '2 years 7 months');
  assert.equal(span(12), '1 year');
  assert.equal(span(1), '1 month');
  assert.equal(span(0), 'less than a month');
  assert.equal(monthLabel('2027-10-12'), 'Oct 2027');
});

test('status thresholds', () => {
  assert.equal(statusFor('2027-10', NOW), 'soon');
  assert.equal(statusFor('2027-12', NOW), 'ok');
});
