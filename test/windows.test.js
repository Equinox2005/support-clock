import assert from 'node:assert/strict';
import { test } from 'node:test';
import { amdListKeys, findCpus, windowsVerdict } from '../src/lib/windows.js';
import { data } from './helpers.js';

const verdict = (text) => {
  const [cpu] = findCpus(text);
  return cpu ? [cpu.name, windowsVerdict(cpu, data.windows)] : null;
};

test('Intel Core i chips are judged by generation', () => {
  assert.deepEqual(verdict('Dell Latitude 7480, Core i5-7300U 2.6GHz, 8GB'), ['Intel Core i5-7300U', 'unsupported']);
  assert.deepEqual(verdict('HP EliteBook 840 G5 Intel Core i5-8350U'), ['Intel Core i5-8350U', 'supported']);
  assert.deepEqual(verdict('Intel® Core™ i7-1165G7 Processor'), ['Intel Core i7-1165G7', 'supported']);
  assert.deepEqual(verdict('i7-14700K'), ['Intel Core i7-14700K', 'supported']);
  assert.deepEqual(verdict('Core i9-13900HX'), ['Intel Core i9-13900HX', 'supported']);
  assert.deepEqual(verdict('Intel i7-920'), ['Intel Core i7-920', 'unsupported']);
  assert.deepEqual(verdict('Core i7 4790 3.6GHz'), ['Intel Core i7-4790', 'unsupported']);
});

test('generation written out instead of a model number', () => {
  assert.deepEqual(verdict('Lenovo ThinkPad T480 i7 8th Gen 16GB RAM'), ['Intel Core i7 (8th gen)', 'supported']);
  assert.deepEqual(verdict('7th Generation Intel Core i5 laptop'), ['Intel Core i5 (7th gen)', 'unsupported']);
});

test('storage sizes are not mistaken for model numbers', () => {
  assert.equal(verdict('Laptop i5 256GB SSD 8GB'), null);
  assert.equal(verdict('i7 16GB RAM 1TB'), null);
  assert.equal(verdict('Microsoft Surface Pro 7 Core i5 128 GB SSD 8 GB RAM'), null);
  assert.equal(verdict('HP 14 Laptop AMD Athlon Silver 128GB SSD 4GB'), null);
  assert.equal(verdict('HP Laptop AMD Ryzen 5 256GB SSD 8GB RAM Windows 10'), null);
  assert.equal(verdict('Dell Latitude i5 256G SSD 8G RAM laptop'), null);
  assert.equal(verdict('Dell OptiPlex Micro Core Ultra 5 225T 16GB 512GB')[1], 'supported');
  assert.deepEqual(verdict('Intel Core i5-8305G 8GB'), ['Intel Core i5-8305G', 'supported']);
  assert.deepEqual(verdict('AMD Athlon 200GE 4GB'), ['AMD Athlon 200GE', 'unsupported']);
});

test('Core X, Core Ultra, Core Series and N-series chips', () => {
  assert.equal(verdict('Core i9-7900X')[1], 'supported');
  assert.equal(verdict('Intel Core Ultra 7 155H')[1], 'supported');
  assert.equal(verdict('Dell Pro 14 Intel Core Ultra 5 225U')[1], 'supported');
  assert.equal(verdict('Core 7 150U')[1], 'supported');
  assert.equal(verdict('Intel Core i3-N305 mini PC')[1], 'supported');
  assert.deepEqual(verdict('Beelink Mini PC Intel N100 16GB'), ['Intel N100', 'supported']);
  assert.equal(verdict('Intel Core m3-7Y30')[1], 'unsupported');
  assert.equal(verdict('Intel Core m3-8100Y')[1], 'supported');
});

test('Celeron and Pentium series', () => {
  assert.equal(verdict('Acer Aspire 1 Intel Celeron N4020 4GB')[1], 'supported');
  assert.equal(verdict('HP Stream 14 Intel Celeron N3060')[1], 'unsupported');
  assert.equal(verdict('Dell Inspiron Celeron 3865U')[1], 'unsupported');
  assert.equal(verdict('Intel Celeron 3867U')[1], 'supported');
  assert.equal(verdict('Intel Pentium Silver N5000')[1], 'supported');
  assert.equal(verdict('Pentium Gold G6400')[1], 'supported');
  assert.equal(verdict('Pentium G4560')[1], 'unsupported');
  assert.equal(verdict('Pentium N4200')[1], 'unsupported');
  assert.equal(verdict('HP 14 Laptop Intel Pentium 6405U 4GB 128GB')[1], 'supported');
  assert.equal(verdict('Intel Pentium 8505 Mini PC')[1], 'supported');
  assert.equal(verdict('Pentium 6805')[1], 'supported');
  assert.equal(verdict('Pentium 4415U')[1], 'unsupported');
});

test('Xeon workstation chips', () => {
  assert.equal(verdict('Xeon E3-1505M v5')[1], 'unsupported');
  assert.equal(verdict('Xeon W-2125')[1], 'supported');
  assert.equal(verdict('Xeon E-2176M')[1], 'supported');
  assert.equal(verdict('Xeon W-10855M')[1], 'supported');
  assert.equal(verdict('Xeon Gold 6230')[1], 'supported');
});

test('AMD chips use the model list, with series entries for newer ones', () => {
  assert.deepEqual(verdict('Lenovo IdeaPad 3 AMD Ryzen 5 3500U 8GB'), ['AMD Ryzen 5 3500U', 'supported']);
  assert.deepEqual(verdict('ASUS VivoBook AMD Ryzen 5 2500U'), ['AMD Ryzen 5 2500U', 'unsupported']);
  assert.equal(verdict('Ryzen 7 2700X')[1], 'supported');
  assert.equal(verdict('Ryzen 7 1700X')[1], 'unsupported');
  assert.equal(verdict('AMD Ryzen 7 5800X3D')[1], 'supported');
  assert.equal(verdict('ASUS ROG Ally Ryzen Z1 Extreme')[1], 'supported');
  assert.equal(verdict('ASUS Zenbook S16 AMD Ryzen AI 9 HX 370')[1], 'supported');
  assert.equal(verdict('AMD Athlon Silver 3050U')[1], 'supported');
  assert.equal(verdict('AMD Athlon 200GE')[1], 'unsupported');
  assert.equal(verdict('AMD A9-9425')[1], 'unsupported');
  assert.equal(verdict('AMD FX-8350')[1], 'unsupported');
});

test('chips newer than the list are "unlisted", not unsupported', () => {
  assert.equal(verdict('AMD Ryzen AI 9 HX 470')[1], 'unlisted');
  assert.equal(verdict('Intel Core Ultra 9 485H')[1], 'unlisted');
});

test('Qualcomm laptop chips', () => {
  assert.equal(verdict('Surface Laptop 7 Snapdragon X Elite X1E-80-100')[1], 'supported');
  assert.equal(verdict('Surface Pro X Microsoft SQ1 8GB')[1], 'supported');
  assert.equal(verdict('Lenovo Snapdragon 8cx Gen 3 laptop')[1], 'supported');
});

test('AMD list entries become lookup keys', () => {
  assert.deepEqual(amdListKeys('Ryzen 5 PRO 4650U'), ['ryzen:4650u']);
  assert.deepEqual(amdListKeys('Ryzen 3 3200G with Radeon Vega 8 Graphics'), ['ryzen:3200g']);
  assert.deepEqual(amdListKeys('Ryzen 9000 Series'), ['ryzen:9000']);
  assert.deepEqual(amdListKeys('Ryzen AI Max 300 Series'), ['ryzen ai max:300']);
  assert.deepEqual(amdListKeys('Ryzen Threadripper PRO 5000 WX-Series'), ['threadripper:5000']);
});
