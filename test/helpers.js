import { readFileSync } from 'node:fs';
import { prepare } from '../src/lib/check.js';

const load = (name) => JSON.parse(readFileSync(new URL(`../data/${name}.json`, import.meta.url), 'utf8'));

export const raw = { windows11: load('windows11'), chromebooks: load('chromebooks'), phones: load('phones') };
export const data = prepare(raw);

// Every date-dependent test runs as if today were Nov 3, 2026.
export const NOW = Date.UTC(2026, 10, 3, 12);
