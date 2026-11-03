import assert from 'node:assert/strict';
import { test } from 'node:test';
import { matchPhone } from '../src/lib/phone.js';
import { data } from './helpers.js';

const name = (title) => matchPhone(title, data.phones)?.model?.name ?? null;

test('the longest model name at the first position wins', () => {
  assert.equal(name('Apple iPhone 12 Pro Max, 128GB, Pacific Blue (Renewed)'), 'iPhone 12 Pro Max');
  assert.equal(name('Apple iPhone 12 128GB'), 'iPhone 12');
  assert.equal(name('Samsung Galaxy S21 Ultra 5G 128GB'), 'Galaxy S21 Ultra 5G');
  assert.equal(name('Google Pixel 6a 5G 128GB'), 'Pixel 6a');
  assert.equal(name('Google Pixel 6 Pro 128GB'), 'Pixel 6 Pro');
});

test('spacing variations', () => {
  assert.equal(name('SAMSUNG Galaxy Z Flip 5 256GB'), 'Galaxy Z Flip5');
  assert.equal(name('Samsung Galaxy Note 20 Ultra'), 'Galaxy Note20 Ultra');
});

test('iPhone SE generations', () => {
  assert.equal(name('Apple iPhone SE 2nd Gen 64GB'), 'iPhone SE (2nd generation)');
  assert.equal(name('iPhone SE (2022) 128GB'), 'iPhone SE (3rd generation)');
  const unclear = matchPhone('Apple iPhone SE 64GB Red', data.phones);
  assert.equal(unclear.ambiguous.length, 3);
});

test('no false matches on Pixelbook or plain words', () => {
  assert.equal(name('Google Pixelbook Go'), null);
  assert.equal(name('Pixel art drawing tablet'), null);
});
