import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checkListing, prepare } from '../src/lib/check.js';
import { NOW, data, raw } from './helpers.js';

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

test('wording for the last month and for ranges that have ended', () => {
  const [phone] = checkListing({ title: 'Samsung Galaxy A14 5G 64GB' }, data, { now: Date.UTC(2026, 11, 20) });
  assert.match(phone.body.join(' '), /until Jan 2027, less than a month from now\.$/);
  assert.equal(check('Dell Chromebook 13')[0].headline, 'Updates ended Jun 2021 to Jun 2023');
});

test('a Chromebook that Google lists twice is shown once', () => {
  const [unclear] = check('Hp Chromebook x2 12" M3-7Y30 6GB 32GB - Very Good');
  assert.deepEqual(unclear.body.slice(1), ['Chromebook x2 12-f0: Aug 2027', 'Chromebook x2 11-da0: Jun 2031']);
  // Matched by its code it is one model, so there is no line about versions.
  const [exact] = check('HP Chromebook x2 12-f014dx 12.3" Touchscreen 4GB 32GB');
  assert.equal(exact.body.length, 1);
});

test('Chromebooks never get a Windows 11 line', () => {
  const findings = check('Lenovo Chromebook Flex 3 Intel Celeron N4020 4GB');
  assert.ok(findings.every((f) => f.kind === 'chromebook'));
});

test('phones', () => {
  assert.deepEqual(summary(check('Apple iPhone XR 64GB Black (Renewed)')), ['ended: iOS updates ended Apr 2026 | iPhone XR']);
  assert.deepEqual(summary(check('Samsung Galaxy A16 5G 128GB')), ['ok: Security updates until Oct 2030 | Samsung Galaxy A16 5G']);
});

test('a phone with under a year left is "soon"', () => {
  // Its own data, so the test doesn't break the day the feed marks the Pixel 6a as ended.
  const pixel = { source: 'https://endoflife.date/pixel', models: [{ name: 'Pixel 6a', end: '2027-07-01' }] };
  const findings = checkListing({ title: 'Google Pixel 6a 128GB Unlocked' }, prepare({ ...raw, phones: { pixel } }), { now: NOW });
  assert.deepEqual(summary(findings), ['soon: Security updates until Jul 2027 | Google Pixel 6a']);
});

test('an HP Z workstation is not read as a Samsung phone', () => {
  assert.deepEqual(summary(check('HP Z2 Mini G4 Workstation Intel Core i7-8700 32GB 512GB SSD Windows 11 Pro (Renewed)')), ['ok: Windows 11 supported | Intel Core i7-8700']);
});

test('accessories are skipped', () => {
  assert.deepEqual(check('OtterBox case for iPhone 12 Pro Max'), []);
  assert.deepEqual(check('Charger for HP Chromebook 14 45W'), []);
  assert.deepEqual(check('Noctua CPU cooler for Intel i7-8700K'), []);
  assert.deepEqual(check('Tempered glass screen protector Pixel 7'), []);
  assert.deepEqual(check('Spigen Hülle für iPhone 12 Pro Max, Schwarz'), []);
  assert.deepEqual(check('Coque pour iPhone 13'), []);
});

test('"for Business" and the like do not make a computer an accessory', () => {
  assert.deepEqual(summary(check('HP EliteBook 840 G3 Laptop for Business, Intel Core i5-6300U, 8GB RAM, 256GB SSD, Windows 10 Pro (Renewed)')), [
    'ended: No Windows 11 support | Intel Core i5-6300U',
  ]);
  assert.deepEqual(summary(check('HP Z4 G4 Workstation, Windows 10 Pro for Workstations, Intel Xeon W-2125')), ['ok: Windows 11 supported | Intel Xeon W-2125']);
});

test('peripherals that list Chromebook as a platform get nothing', () => {
  assert.deepEqual(check('Logitech H111 Wired Headset, Stereo Headphones with Noise-Cancelling Microphone, 3.5-mm Audio Jack, PC/Mac/Laptop/Tablet/Chromebook - Black'), []);
  assert.deepEqual(summary(check('HP Chromebook 14-inch Laptop 4GB 64GB')), ['unknown: Chromebook model not recognized | HP Chromebook']);
});

test('a processor in the spec text of an accessory gets nothing', () => {
  assert.deepEqual(check('ASUS TUF Gaming B550-PLUS Motherboard', 'Supports AMD Ryzen 5 5600X'), []);
});

test('a computer that comes with a charger or cooler is not an accessory', () => {
  assert.deepEqual(summary(check('Lenovo ThinkPad T480 14in Laptop with Charger (Renewed)', 'Processor: Intel Core i5-8350U')), ['ok: Windows 11 supported | Intel Core i5-8350U']);
  assert.deepEqual(summary(check('Gaming PC Tower with RGB Cooler', 'AMD Ryzen 5 5600X, GeForce GTX 1660')), [
    'ok: Windows 11 supported | AMD Ryzen 5 5600X',
    'ok: Current NVIDIA drivers | GeForce GTX 1660',
  ]);
  assert.deepEqual(summary(check('Gaming PC with AIO Liquid Cooler', 'AMD Ryzen 7 5800X, GeForce RTX 3070')), [
    'ok: Windows 11 supported | AMD Ryzen 7 5800X',
    'ok: Current NVIDIA drivers | GeForce RTX 3070',
  ]);
  assert.deepEqual(summary(check('Custom Gaming Desktop with 240mm Liquid Cooler', 'Intel Core i7-12700K')), ['ok: Windows 11 supported | Intel Core i7-12700K']);
});

test('an extra that names the part it is for is still an accessory', () => {
  assert.deepEqual(check('RGB Fan and CPU Liquid Cooler', 'Compatible with Intel Core i9-12900K'), []);
  assert.deepEqual(check('Thermal Paste and CPU Air Cooler Kit', 'Supports AMD Ryzen 5 5600X'), []);
  assert.deepEqual(check('PC Fan Hub with 6 Fans and Tower CPU Cooler', 'Intel Core i7-12700K'), []);
  assert.deepEqual(check('Laptop Cooling Pad with Adjustable Laptop Stand', 'Works with Intel Core i7-8750H laptops'), []);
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
  assert.deepEqual(summary(check('CB315-3H', '', { lookup: true })), ['ok: Updates until Jun 2029 | Acer Chromebook 315 (CB315-3H, CB315-3HT)']);
  assert.deepEqual(summary(check('Dell Latitude 5400 i5-8365U', '', { lookup: true })), ['ok: Windows 11 supported | Intel Core i5-8365U']);
});
