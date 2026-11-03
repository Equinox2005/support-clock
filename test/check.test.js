import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checkListing } from '../src/lib/check.js';
import { NOW, data } from './helpers.js';

const check = (title, details = '', options = {}) => checkListing({ title, details }, data, { now: NOW, ...options });
const summary = (findings) => findings.map((f) => `${f.status}: ${f.headline} | ${f.model}`);

test('an old Windows laptop gets the Windows 10 dates', () => {
  const [f] = check('Dell Latitude 7480 14in Laptop, Core i5-7300U 2.6GHz, 8GB Ram, 256GB SSD, Windows 10 Pro (Renewed)');
  assert.equal(f.status, 'ended');
  assert.equal(f.headline, 'No Windows 11 support');
  assert.match(f.body.join(' '), /Oct 14, 2025.*Oct 12, 2027/);
});

test('after Oct 12, 2027 the Windows 10 wording changes', () => {
  const [f] = checkListing({ title: 'Dell Latitude 7480 Core i5-7300U' }, data, { now: Date.UTC(2027, 10, 1) });
  assert.match(f.body.join(' '), /Windows 10 updates ended on Oct 12, 2027/);
});

test('the CPU comes from the spec text when the title lacks one', () => {
  assert.deepEqual(summary(check('Lenovo ThinkPad T470 Laptop 14in', 'Processor: Intel Core i5-6300U 2.4GHz')), [
    'ended: No Windows 11 support | Intel Core i5-6300U',
  ]);
  // Spec text is only trusted when the title is clearly a computer.
  assert.deepEqual(check('Wireless mouse', 'Works with Intel Core i5-6300U laptops'), []);
});

test('laptops get a graphics card line too', () => {
  assert.deepEqual(summary(check('ASUS TUF Gaming Laptop i7-8750H GTX 1050 Ti 16GB')), [
    'ok: Windows 11 supported | Intel Core i7-8750H',
    'soon: Security-only drivers until Oct 2028 | GeForce GTX 1050 Ti',
  ]);
});

test('Chromebooks: one model, ended, opt-in and unclear', () => {
  assert.deepEqual(summary(check('Acer Chromebook 315 CB315-3H-C19A 4GB 32GB')), ['ok: Updates until Jun 2029 | Acer Chromebook 315 (CB315-3H, CB315-3HT)']);
  assert.deepEqual(summary(check('HP Chromebook 11 G5 EE Intel Celeron N3060 4GB 16GB')), ['ended: Updates ended Jun 2022 | HP Chromebook 11 G5 EE']);
  const [optIn] = check('ASUS Chromebook CX1 CX1100CNA-AS42 4GB 32GB');
  assert.equal(optIn.status, 'soon');
  assert.match(optIn.body.join(' '), /opts in/);
  const [unclear] = check('Acer Chromebook 315 15.6 inch 4GB 32GB');
  assert.match(unclear.headline, /^Updates end \w{3} \d{4} to \w{3} \d{4}$/);
  assert.equal(unclear.model, 'Acer Chromebook, exact model unclear');
});

test('Chromebooks never get a Windows 11 line', () => {
  const findings = check('Lenovo Chromebook Flex 3 Intel Celeron N4020 4GB');
  assert.ok(findings.every((f) => f.kind === 'chromebook'));
});

test('phones', () => {
  assert.deepEqual(summary(check('Apple iPhone XR 64GB Black (Renewed)')), ['ended: iOS updates ended Apr 2026 | iPhone XR']);
  assert.deepEqual(summary(check('Google Pixel 6a 128GB Unlocked')), ['soon: Security updates until Jul 2027 | Google Pixel 6a']);
  assert.deepEqual(summary(check('Samsung Galaxy A16 5G 128GB')), ['ok: Security updates until Oct 2030 | Samsung Galaxy A16 5G']);
});

test('accessories are skipped', () => {
  assert.deepEqual(check('OtterBox case for iPhone 12 Pro Max'), []);
  assert.deepEqual(check('Charger for HP Chromebook 14 45W'), []);
  assert.deepEqual(check('Noctua CPU cooler for Intel i7-8700K'), []);
  assert.deepEqual(check('Tempered glass screen protector Pixel 7'), []);
});

test('Macs are left alone', () => {
  assert.deepEqual(check('Apple MacBook Pro 2017 i7-7700HQ 16GB'), []);
});

test('phone chips never trigger the Windows check', () => {
  assert.deepEqual(check('OnePlus 11 Snapdragon 8 Gen 2 256GB'), []);
});

test('lookups skip the listing rules', () => {
  assert.deepEqual(summary(check('i5-7300U', '', { lookup: true })), ['ended: No Windows 11 support | Intel Core i5-7300U']);
  assert.deepEqual(summary(check('case for iPhone 12', '', { lookup: true })), ['ok: Still getting iOS updates | iPhone 12']);
});
