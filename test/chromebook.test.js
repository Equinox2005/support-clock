import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isChromebookListing, matchChromebook } from '../src/lib/chromebook.js';
import { data } from './helpers.js';

const match = (title, details = '') => matchChromebook(title, details, data.chromebooks);
const names = (m) => m.matches.map((d) => d.name);

test('recognizes Chromebook listings', () => {
  assert.ok(isChromebookListing('Acer Chromebook 315'));
  assert.ok(isChromebookListing('Google Pixelbook Go'));
  assert.ok(isChromebookListing('ASUS Chromebox 4'));
  assert.ok(!isChromebookListing('Dell Latitude 7490'));
});

test('a model code in the title picks one model', () => {
  const m = match('Acer Chromebook 315, Intel Celeron N4000, 15.6" HD, 4GB, 32GB eMMC, CB315-3H-C19A');
  assert.equal(m.by, 'code');
  assert.deepEqual(names(m), ['Chromebook 315 (CB315-3H, CB315-3HT)']);
  assert.equal(m.matches[0].until, '2029-06');
});

test('HP suffix codes match by prefix', () => {
  assert.deepEqual(names(match('HP Chromebook 14a-na0012dx 14" HD Intel Celeron N4020')), ['Chromebook 14a-na0']);
});

test("Dell's bare model numbers count when the brand is known", () => {
  assert.deepEqual(names(match('Dell Chromebook 11 3180 Intel Celeron N3060 4GB')), ['Chromebook 11 (3180)']);
});

test('without a code, every word of the name has to be in the title', () => {
  assert.deepEqual(names(match('HP Chromebook 11 G5 EE Intel Celeron N3060')), ['Chromebook 11 G5 EE']);
  assert.deepEqual(names(match('Samsung Galaxy Chromebook 2 13.3" QLED')), ['Galaxy Chromebook 2']);
  assert.deepEqual(names(match('Google Pixelbook Go 13.3" Intel Core m3')), ['Pixelbook Go']);
  assert.deepEqual(names(match('Samsung Chromebook 4+ 15.6"')), ['Chromebook 4+']);
});

test('a name shared by several models returns all of them', () => {
  const m = match('Acer Chromebook 315 15.6 inch 4GB 32GB');
  assert.ok(m.matches.length > 2);
  assert.ok(m.matches.every((d) => d.name.startsWith('Chromebook 315')));
  assert.ok(new Set(m.matches.map((d) => d.until)).size > 1);
});

test('an unknown model from a known brand comes back empty', () => {
  const m = match('Acer Chromebook Mystery 9000X');
  assert.equal(m.brand, 'acer');
  assert.deepEqual(m.matches, []);
});
