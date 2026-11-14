// Finds processors in listing text and checks them against Microsoft's
// Windows 11 lists. Microsoft lists Intel chips by series ("8th Generation
// Core i5 Processors") and most AMD and Qualcomm chips by model, so each
// match is turned into the keys those lists use.
import { clean, lower } from './text.js';

export const WINDOWS_10 = { freeEnd: '2025-10-14', esuEnd: '2027-10-12' };

const ordinal = (n) => {
  const v = n % 100;
  return n + (['th', 'st', 'nd', 'rd'][(v - 20) % 10] || ['th', 'st', 'nd', 'rd'][v] || 'th');
};

const seriesName = (s) => s.toLowerCase().replace(/^intel\s+/, '').replace(/\s+/g, ' ').replace(/\s+\)/g, ')').trim();

// Microsoft named these chips on its original per-model list. The series
// lists that replaced it don't mention their series.
const EXTRA_INTEL_SERIES = ['pentium gold g6000 series', 'pentium silver n5000 series'];

export function amdListKeys(entry) {
  const s = entry.toLowerCase().replace(/\(oem.*$|with radeon.*$|microsoft surface.*$/g, '').trim();
  let m;
  if ((m = s.match(/^ryzen ai max\+? (?:pro )?(\d)00 series/))) return [`ryzen ai max:${m[1]}00`];
  if ((m = s.match(/^ryzen ai (?:pro )?(\d)00 series/))) return [`ryzen ai:${m[1]}00`];
  if ((m = s.match(/^ryzen (?:ai )?z(\d)\b/))) return [`ryzen z:${m[1]}`];
  if ((m = s.match(/^ryzen threadripper (?:pro )?(\d)000 (?:wx-)?series/))) return [`threadripper:${m[1]}000`];
  if ((m = s.match(/^ryzen (?:pro )?(\d+) series/))) return [`ryzen:${m[1]}`];
  if ((m = s.match(/^athlon (\d)000 u series/))) return [`athlon:${m[1]}000`];
  const family = s.startsWith('ryzen threadripper') ? 'threadripper' : s.startsWith('ryzen') ? 'ryzen' : s.startsWith('athlon') ? 'athlon' : s.startsWith('amd') ? 'amd' : null;
  const model = s.match(/\b(\d{3,4}[a-z0-9]{0,4})\b/);
  return family && model ? [`${family}:${model[1]}`] : [];
}

export const qualcommKey = (entry) => entry.toLowerCase().replace(/^(snapdragon|microsoft)\s+/, '').trim();

export function prepareWindows(data) {
  return {
    intel: new Set([...data.intelSeries.map(seriesName), ...EXTRA_INTEL_SERIES]),
    amd: new Set(data.amd.flatMap(amdListKeys)),
    qualcomm: new Set(data.qualcomm.map(qualcommKey)),
    source: data.source,
    fetched: data.fetched,
  };
}

const intelGen = (digits) => (digits.length === 5 ? +digits.slice(0, 2) : digits.length === 4 ? (digits[0] === '1' ? +digits.slice(0, 2) : +digits[0]) : 1);

function coreSeries(n, gen, suffix) {
  if (suffix.startsWith('x') && [7, 9, 10].includes(gen)) return `core ${gen}000x series`;
  if (gen === 14) return `core i${n} processors (14th generation)`;
  return `${ordinal(gen)} generation core i${n} processors`;
}

// Each pattern runs on lowercased text and returns null to skip a match.
const PATTERNS = [
  // Intel
  [/\bcore\s+ultra\s+x?[3579]\s*-?\s*(\d)\d{2}[a-z]{0,2}(?![\w.])/g, (m) => ({ vendor: 'intel', keys: [`core ultra processors (series ${m[1]})`], newer: true })],
  [/\b(?:core\s+)?i3[\s-]?n30[05](?![\w.])/g, () => ({ vendor: 'intel', keys: ['core processor n300 series'], newer: true })],
  [
    /\b(?:core\s+)?i([3579])\s?-?\s?(\d{3,5})([a-z]{0,2}\d?)(?![\w.])/g,
    (m) => {
      const gen = intelGen(m[2]);
      return { vendor: 'intel', name: `Intel Core i${m[1]}-${m[2]}${m[3].toUpperCase()}`, keys: [coreSeries(m[1], gen, m[3])], newer: gen >= 8 };
    },
  ],
  [
    /\b(?:intel\s+)?(?:core\s+)?i([3579])\b[^.,;|]{0,12}?\b(\d{1,2})(?:st|nd|rd|th)\s*gen(?:eration)?\b/g,
    (m) => ({ vendor: 'intel', name: `Intel Core i${m[1]} (${ordinal(+m[2])} gen)`, keys: [coreSeries(m[1], +m[2], '')], newer: +m[2] >= 8 }),
  ],
  [
    /\b(\d{1,2})(?:st|nd|rd|th)\s*gen(?:eration)?\.?\s+(?:intel\s+)?(?:core\s+)?i([3579])\b/g,
    (m) => ({ vendor: 'intel', name: `Intel Core i${m[2]} (${ordinal(+m[1])} gen)`, keys: [coreSeries(m[2], +m[1], '')], newer: +m[1] >= 8 }),
  ],
  [/\b(?:core\s+)?m[357][\s-]?([5-7])y\d{2}(?![\w.])/g, (m) => ({ vendor: 'intel', keys: [`${ordinal(+m[1])} generation core m processors`] })],
  [/\b(?:core\s+)?m3[\s-]?8100y(?![\w.])/g, () => ({ vendor: 'intel', keys: ['8th generation core m processors'] })],
  [/\bcore\s+[357]\s*-?\s*([12])\d{2}[a-z]{0,2}(?![\w.])/g, (m) => ({ vendor: 'intel', keys: [`core processors (series ${m[1]})`], newer: true })],
  [
    /\bintel\b[^.,;|]{0,30}?\bn(9[57]|[12][05]0)(?![\w.])/g,
    (m) => ({ vendor: 'intel', name: `Intel N${m[1]}`, keys: [`n${m[1][0] === '9' ? '90' : `${m[1][0]}00`} series`], newer: true, at: m[0].lastIndexOf('n') }),
  ],
  [
    /\bceleron\s*(?:processor\s+)?(?:(?:dual|quad)[\s-]core\s+)?([njg]?)[\s-]?(\d)(\d{3})([a-z]{0,2})(?![\w.])/g,
    (m) => {
      const [, p, d, rest] = m;
      // Microsoft's "Celeron 3000 Series" means the 2019 Celeron 3867U; the
      // older 3855U and 3865U were never on its list.
      const key = !p && d === '3' && rest !== '867' ? 'celeron 3000 series (before 2019)' : `celeron ${p}${d}000 series`;
      return { vendor: 'intel', keys: [key] };
    },
  ],
  [
    /\bpentium\s*(?:processor\s+)?(gold|silver)?\s*(?:processor\s+)?([njg]?)[\s-]?(\d)(\d{3})([a-z]{0,2})(?![\w.])/g,
    (m) => {
      let [, tier = '', p, d, rest, suffix] = m;
      if (!tier && +d >= 5 && (p === 'g' || (!p && !`${d}${rest}`.startsWith('68')))) tier = 'gold';
      if (!tier && ((p === 'n' && (d === '5' || d === '6')) || (p === 'j' && d === '5'))) tier = 'silver';
      let key;
      if (tier === 'gold') key = p === 'g' ? `pentium gold g${d}000 series` : d === '4' ? `pentium gold 4000${suffix} series` : suffix === 'y' ? `pentium gold ${d}000y series` : `pentium gold ${d}000 series`;
      else if (tier === 'silver') key = `pentium silver ${p}${d}000 series`;
      else key = `${d}${rest}`.startsWith('68') ? 'pentium 6800 series' : `pentium ${p}${d}000 series`;
      return { vendor: 'intel', keys: [key] };
    },
  ],
  [
    /\bxeon\s*(?:processor\s+)?([ewd])-?(\d{4,5})([a-z]{0,2})(?![\w.])/g,
    (m) => {
      const [, l, n] = m;
      let key;
      if (l === 'w' && n.length === 5) key = `xeon w-${n.slice(0, 2)}000m series`;
      else if (n.length === 4) key = `xeon ${l}-${n.slice(0, 2)}00 series`;
      return key ? { vendor: 'intel', keys: [key] } : null;
    },
  ],
  [/\bxeon\s*(?:processor\s+)?e([357])[\s-]?\d{4}[a-z]?(?:\s*v(\d))?/g, (m) => ({ vendor: 'intel', keys: [`xeon e${m[1]} v${m[2] ?? 1}`] })],
  [
    /\bxeon\s+(?:bronze|silver|gold|platinum)\s+\d(\d)\d{2}[a-z]{0,2}(?![\w.])/g,
    (m) => ({ vendor: 'intel', keys: [+m[1] === 1 ? 'xeon scalable processors' : `${ordinal(+m[1])} generation xeon scalable processors`] }),
  ],
  [/\bcore\s*2\s*(?:duo|quad|extreme)\b/g, () => ({ vendor: 'intel', keys: ['core 2'] })],
  [/\batom\s*(?:x[57][\s-])?z\d{4}\b/g, () => ({ vendor: 'intel', keys: ['atom z'] })],

  // AMD
  [/\bryzen\s+(?:ai\s+)?z([12])(?:\s+(?:extreme|go))?\b/g, (m) => ({ vendor: 'amd', keys: [`ryzen z:${m[1]}`], newer: true })],
  [
    /\bryzen\s+ai\s+(max\+?\s+)?(?:pro\s+)?(?:[3579]\s+)?(?:pro\s+)?(?:hx\s+)?(\d)\d{2}(?![\w.])/g,
    (m) => ({ vendor: 'amd', keys: [`ryzen ai${m[1] ? ' max' : ''}:${m[2]}00`], newer: true }),
  ],
  [
    /\bryzen\s+threadripper\s+(?:pro\s+)?(\d)(\d{3})([a-z]{0,2})(?![\w.])/g,
    (m) => ({ vendor: 'amd', keys: [`threadripper:${m[1]}${m[2]}${m[3]}`, `threadripper:${m[1]}000`], newer: +m[1] >= 3 }),
  ],
  [
    /\bryzen\s+(?:pro\s+)?(?:[3579]\s+)?(?:pro\s+)?(\d)(\d{3})([a-z]{0,2}\d?[a-z]?)(?![\w.])/g,
    (m) => ({ vendor: 'amd', keys: [`ryzen:${m[1]}${m[2]}${m[3]}`, `ryzen:${m[1]}000`], newer: +m[1] >= 3 }),
  ],
  [/\bryzen\s+(?:pro\s+)?[3579]\s+(?:pro\s+)?(\d)\d{2}[a-z]{0,2}(?![\w.])/g, (m) => ({ vendor: 'amd', keys: [`ryzen:${m[1]}00`], newer: true })],
  [
    /\bathlon\s+(?:pro\s+)?(?:(?:gold|silver)\s+)?(?:pro\s+)?(\d{3,4})([a-z]{0,2})(?![\w.])/g,
    (m) => ({ vendor: 'amd', keys: [`athlon:${m[1]}${m[2]}`, ...(m[1].length === 4 ? [`athlon:${m[1][0]}000`] : [])] }),
  ],
  [/\bathlon\s+(?:ii\s+|64\s+)?x[234]\b/g, () => ({ vendor: 'amd', keys: ['athlon x'] })],
  [/\bamd\s+(3015c?e|3020e)\b/g, (m) => ({ vendor: 'amd', keys: [`amd:${m[1].replace('ce', 'e')}`] })],
  [/\bamd\s+(?:pro\s+)?a(?:4|6|8|9|10|12)[\s-]\d{4}[a-z]?\b/g, () => ({ vendor: 'amd', keys: ['amd a'] })],
  [/\bamd\s+e[12][\s-]\d{4}\b/g, () => ({ vendor: 'amd', keys: ['amd e'] })],
  [/\b(?:amd\s+)?fx[\s-]?\d{4}\b/g, () => ({ vendor: 'amd', keys: ['amd fx'] })],

  // Qualcomm, for Windows on Arm laptops
  [/\bsnapdragon\s+(x2?)\s+(elite|plus)\b/g, (m) => ({ vendor: 'qualcomm', keys: [`${m[1] === 'x' ? 'x1' : 'x2'}${m[2][0]}`], newer: true, pc: true })],
  [/\b(x[12][ep]?)-\d{2}-\d{3}\b/g, (m) => ({ vendor: 'qualcomm', keys: [m[0], m[1]], newer: true, pc: true })],
  [/\bsnapdragon\s+(7c\+?|8cx|8c)(?:\s+gen\s*(\d))?\b/g, (m) => ({ vendor: 'qualcomm', keys: [`${m[1]}${m[2] ? ` gen ${m[2]}` : ''}`], pc: true })],
  [/\bsnapdragon\s+850\b/g, () => ({ vendor: 'qualcomm', keys: ['850'], pc: true })],
  [/\bmicrosoft\s+sq([123])\b/g, (m) => ({ vendor: 'qualcomm', keys: [`sq${m[1]}`], pc: true })],
];

const VENDOR_NAME = { intel: 'Intel', amd: 'AMD', qualcomm: 'Qualcomm' };

function displayName(original, vendor) {
  const text = original.replace(/\s+/g, ' ').trim();
  const name = text.replace(/\b(intel|amd|qualcomm)\b\s*/i, '');
  const pretty = name
    .replace(/\b(core|ultra|celeron|pentium|gold|silver|xeon|ryzen|threadripper|athlon|snapdragon|elite|plus|extreme|microsoft|processor|atom|duo|quad)\b/gi, (w) => w[0].toUpperCase() + w.slice(1).toLowerCase())
    .replace(/\b(\d{3,5}[a-z]{1,3}\d?[a-z]?)\b/gi, (w) => w.toUpperCase())
    .replace(/\b(pro|ai|hx|sq\d|fx|x\d[ep]?)\b/gi, (w) => w.toUpperCase());
  return `${VENDOR_NAME[vendor]} ${pretty}`;
}

// Every processor mentioned in `text`, in the order they appear.
export function findCpus(text) {
  const original = clean(text);
  // Storage sizes are blanked rather than removed, so `start` and `end` still
  // index into the original text.
  const low = original.toLowerCase().replace(/\b(?:\d+\s?[gtm]b|\d{1,3}g)\b/g, (size) => ' '.repeat(size.length));
  const found = [];
  for (const [re, build] of PATTERNS) {
    for (const m of low.matchAll(re)) {
      const hit = build(m);
      if (!hit) continue;
      const start = m.index + (hit.at ?? 0);
      const end = m.index + m[0].length;
      if (found.some((f) => start < f.end && end > f.start)) continue;
      found.push({ ...hit, start, end, name: hit.name ?? displayName(original.slice(start, end), hit.vendor) });
    }
  }
  return found.sort((a, b) => a.start - b.start).map(({ at, ...cpu }) => cpu);
}

// "supported": on Microsoft's list. "unlisted": not on it, but newer than
// anything Microsoft rules out. "unsupported": not on it.
export function windowsVerdict(cpu, lists) {
  const set = lists[cpu.vendor];
  if (cpu.keys.some((k) => set.has(k))) return 'supported';
  return cpu.newer ? 'unlisted' : 'unsupported';
}

export const mentionsWindowsPc = (text) => /\b(windows|laptop|notebook|surface|copilot\+? pc|2-in-1)\b/.test(lower(text));
