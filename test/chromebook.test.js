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

test('four-character codes match the full SKU', () => {
  assert.deepEqual(names(match('ASUS Chromebook C423NA-DH02 14.0" HD Celeron N3350 4GB 32GB')), ['Chromebook C423']);
  assert.deepEqual(names(match('ASUS Chromebook Flip C434TA-DSM4T 14" Core m3 4GB 64GB')), ['Chromebook Flip C434']);
  assert.deepEqual(names(match('Acer Chromebook 11 C740-C4PE 11.6" Celeron 3205U 4GB 16GB SSD')), ['Chromebook 11 (C740)']);
  assert.deepEqual(names(match('ASUS Chromebook CM14 Laptop, 14", MediaTek Kompanio 520, CM1402CM2A-DS44')), ['Chromebook CM14 (CM1402C)']);
});

test("Dell's bare model numbers count when the brand is known", () => {
  assert.deepEqual(names(match('Dell Chromebook 11 3180 Intel Celeron N3060 4GB')), ['Chromebook 11 (3180)']);
});

test('Dell numbers written outside parentheses are codes too', () => {
  assert.deepEqual(names(match('Dell Chromebook 3120 11.6" HD Laptop, Intel N100, 4GB RAM, 64GB eMMC')), ['Chromebook 3120']);
  assert.deepEqual(names(match('Dell Chromebook 11 3120 Celeron N2840 4GB 16GB')), ['Chromebook 11 (3120)']);
  assert.deepEqual(names(match('Dell Chromebook 11 3100 11.6" Celeron N4020 4GB 32GB')), ['Chromebook 3100']);
});

test('without a code, every word of the name has to be in the title', () => {
  assert.deepEqual(names(match('HP Chromebook 11 G5 EE Intel Celeron N3060')), ['Chromebook 11 G5 EE']);
  assert.deepEqual(names(match('Samsung Galaxy Chromebook 2 13.3" QLED')), ['Galaxy Chromebook 2']);
  assert.deepEqual(names(match('Google Pixelbook Go 13.3" Intel Core m3')), ['Pixelbook Go']);
  assert.deepEqual(names(match('Samsung Chromebook 4+ 15.6"')), ['Chromebook 4+']);
});

test('models Google lists only as "Enterprise" match titles without the word', () => {
  assert.deepEqual(names(match('Lenovo ThinkPad C13 Yoga Chromebook 13.3" Ryzen 5 3500C 8GB 128GB')), ['ThinkPad C13 Yoga Chromebook Enterprise']);
  assert.deepEqual(names(match('Dell Latitude 5400 Chromebook 14" i5-8365U 8GB 128GB')), ['Latitude 5400 Chromebook Enterprise']);
  assert.deepEqual(names(match('Google Pixelbook Go Enterprise i5')), ['Pixelbook Go Enterprise']);
});

test('a name shared by several models returns all of them', () => {
  const m = match('Acer Chromebook 315 15.6 inch 4GB 32GB');
  assert.ok(m.matches.length > 2);
  assert.ok(m.matches.every((d) => d.name.startsWith('Chromebook 315')));
  assert.ok(new Set(m.matches.map((d) => d.until)).size > 1);
});

test('a row Google has twice is one candidate', () => {
  assert.deepEqual(names(match('Hp Chromebook x2 12" M3-7Y30 6GB 32GB - Very Good')), ['Chromebook x2 12-f0', 'Chromebook x2 11-da0']);
});

test('an unknown model from a known brand comes back empty', () => {
  const m = match('Acer Chromebook Mystery 9000X');
  assert.equal(m.brand, 'acer');
  assert.deepEqual(m.matches, []);
});
