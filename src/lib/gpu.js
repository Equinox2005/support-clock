// NVIDIA driver support by architecture. NVIDIA ended Game Ready drivers for
// Maxwell, Pascal and Volta after the 580 branch in October 2025 and keeps
// shipping security fixes for them until October 2028. Kepler's security
// fixes ended in September 2024 and Fermi's in January 2019.
import { lower } from './text.js';

export const NVIDIA_SOURCE =
  'https://www.tomshardware.com/pc-components/gpus/nvidia-confirms-end-of-game-ready-driver-support-for-maxwell-and-pascal-gpus-affected-products-will-get-optimized-drivers-through-october-2025';

export const SUPPORT = {
  current: { level: 'current' },
  'security-only': { level: 'security-only', since: '2025-10', until: '2028-10' },
  kepler: { level: 'ended', until: '2024-09' },
  fermi: { level: 'ended', until: '2019-01' },
};

function architecture(prefix, number) {
  const n = Number(number);
  if (prefix === 'rtx') return 'current';
  if (prefix === 'gtx') {
    if (n >= 1600) return 'current';
    if (n >= 1000) return 'security-only';
    if (n >= 900 || n === 745 || n === 750) return 'security-only';
    if (n >= 600) return 'kepler';
    if (n >= 400) return 'fermi';
    return null;
  }
  if (prefix === 'gt') {
    if (n === 1030) return 'security-only';
    if (n >= 600 && n < 800) return 'kepler';
    if (n >= 400 && n < 600) return 'fermi';
    return null;
  }
  if (prefix === 'mx') {
    if (n >= 450) return 'current';
    if (n >= 100) return 'security-only';
  }
  return null;
}

const GPU = /\b(?:(?:nvidia|geforce)\s+)*(?:(gtx|rtx)\s*-?\s*(\d{3,4})|(?<=(?:nvidia|geforce)\s+)(gt|mx)\s*-?\s*(\d{3,4}))(?:\s*(ti|super))?\b/g;
const TITAN = /\b(?:nvidia\s+|geforce\s+)*titan\s+(xp|x|v|black|z)\b/g;

export function findGpus(text) {
  const low = lower(text);
  const found = [];
  for (const m of low.matchAll(GPU)) {
    const prefix = m[1] ?? m[3];
    const number = m[2] ?? m[4];
    const arch = architecture(prefix, number);
    if (!arch) continue;
    const name = `GeForce ${prefix.toUpperCase()} ${number}${m[5] ? ` ${m[5] === 'ti' ? 'Ti' : 'Super'}` : ''}`;
    found.push({ name, arch, at: m.index });
  }
  for (const m of low.matchAll(TITAN)) {
    const arch = m[1] === 'black' || m[1] === 'z' ? 'kepler' : 'security-only';
    found.push({ name: `GeForce GTX Titan ${m[1] === 'xp' ? 'Xp' : m[1].toUpperCase()}`, arch, at: m.index });
  }
  return found.sort((a, b) => a.at - b.at);
}
