import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findGpus } from '../src/lib/gpu.js';

const first = (text) => {
  const [gpu] = findGpus(text);
  return gpu ? [gpu.name, gpu.arch] : null;
};

test('NVIDIA cards by architecture', () => {
  assert.deepEqual(first('MSI GeForce GTX 1060 6GB GDDR5'), ['GeForce GTX 1060', 'security-only']);
  assert.deepEqual(first('ASUS TUF i7-8750H GTX 1050 Ti 16GB'), ['GeForce GTX 1050 Ti', 'security-only']);
  assert.deepEqual(first('EVGA GeForce GTX 780 Ti'), ['GeForce GTX 780 Ti', 'kepler']);
  assert.deepEqual(first('GTX 750 Ti 2GB'), ['GeForce GTX 750 Ti', 'security-only']);
  assert.deepEqual(first('GeForce GTX 1660 Super'), ['GeForce GTX 1660 Super', 'current']);
  assert.deepEqual(first('RTX 3060 12GB'), ['GeForce RTX 3060', 'current']);
  assert.deepEqual(first('NVIDIA GeForce MX150'), ['GeForce MX 150', 'security-only']);
  assert.deepEqual(first('NVIDIA GeForce GT 1030'), ['GeForce GT 1030', 'security-only']);
  assert.deepEqual(first('NVIDIA Titan Xp'), ['GeForce GTX Titan Xp', 'security-only']);
});

test('"GT" and "MX" need NVIDIA or GeForce in front of them', () => {
  assert.equal(first('Mazda MX 500 floor mats'), null);
  assert.equal(first('Ford Mustang GT 500'), null);
});

test('"Titan" needs NVIDIA, GeForce or GTX in front of it', () => {
  assert.deepEqual(first('GTX Titan Black 6GB'), ['GeForce GTX Titan Black', 'kepler']);
  assert.equal(first('OnePlus 11 5G | 16GB RAM+256GB | Dual-SIM | Titan Black | US Factory Unlocked Android Smartphone'), null);
});
