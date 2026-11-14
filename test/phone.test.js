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

test('Galaxy names that end in 5G also match without it', () => {
  assert.equal(name('Samsung Galaxy S21 Ultra 128GB Phantom Black Unlocked (Renewed)'), 'Galaxy S21 Ultra 5G');
  assert.equal(name('Samsung Galaxy S21 128GB Unlocked'), 'Galaxy S21 5G');
  assert.equal(name('Samsung Galaxy Z Flip 3 128GB Cream'), 'Galaxy Z Flip3 5G');
  assert.equal(name('Samsung Galaxy A14 64GB'), 'Galaxy A14');
  assert.equal(name('Samsung Galaxy Z Fold 2 256GB'), 'Galaxy Z Fold 2');
});

test('short Samsung names do not match workstations, games or SSDs', () => {
  assert.equal(name('HP Z2 Mini G4 Workstation Intel Core i7-8700 32GB 512GB SSD Windows 11 Pro (Renewed)'), null);
  assert.equal(name('ASUS ROG Ally 7" 120Hz AMD Ryzen Z1 Extreme 512GB'), null);
  assert.equal(name('Gears of War 4 - Xbox One'), null);
  assert.equal(name('Samsung V-NAND SSD 860 EVO 500GB'), null);
});
