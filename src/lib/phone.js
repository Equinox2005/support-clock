// Matches iPhone, Pixel and Galaxy listings to endoflife.date's support data.
import { lower } from './text.js';

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// "Galaxy Z Flip8" also matches "Galaxy Z Flip 8"; "iPhone 12 Pro Max" also
// matches "iPhone 12ProMax".
function patternFor(name) {
  const words = lower(name)
    .replace(/\s*\(5g\)/, ' 5g')
    .split(' ')
    .map((w) => escape(w).replace(/([a-z])(\d)/g, '$1\\s*$2'));
  let body = words.join('\\s*');
  if (/^galaxy/.test(lower(name))) body = body.replace(/^galaxy/, '(?:samsung\\s+)?(?:galaxy|samsung)');
  return new RegExp(`(?<![\\w+])${body}(?![\\w+])`, 'g');
}

const SE = [
  ['iPhone SE (1st generation)', /\biphone\s*se\s*(?:\(?\s*(?:1st|first)\s*gen(?:eration)?\s*\)?|\(?2016\)?)/g],
  ['iPhone SE (2nd generation)', /\biphone\s*se\s*(?:\(?\s*(?:2nd|second)\s*gen(?:eration)?\s*\)?|\(?2020\)?|2\b)/g],
  ['iPhone SE (3rd generation)', /\biphone\s*se\s*(?:\(?\s*(?:3rd|third)\s*gen(?:eration)?\s*\)?|\(?2022\)?|3\b)/g],
];
const ALIASES = { 'iPhone 17 Air': [/\biphone\s*air\b/g] };

export function preparePhones(data) {
  const models = [];
  for (const family of ['iphone', 'pixel', 'galaxy']) {
    const list = data[family]?.models ?? [];
    const names = new Set(list.map((m) => m.name.replace(/\s/g, '')));
    for (const m of list) {
      // The 2016 Pixel is just "Pixel", which would match every Pixel listing.
      if (m.name === 'Pixel') continue;
      // Samsung names without "Galaxy" in front (Z2, W23, Gear S3) and the
      // one-letter "Galaxy V" match HP workstations, games and SSDs.
      if (family === 'galaxy' && (!/^Galaxy .{2,}/.test(m.name) || /Gear/.test(m.name))) continue;
      const se = SE.find(([name]) => name === m.name);
      const patterns = se ? [se[1]] : [patternFor(m.name), ...(ALIASES[m.name] ?? [])];
      // Listings often drop the "5G" ("Galaxy S21 Ultra"), so the short name gets a
      // second pattern unless a plain model already has it. Spaces are ignored in
      // that test because "Galaxy Z Fold 2" and "Galaxy Z Fold2 5G" are separate entries.
      const plain = m.name.replace(/ 5G$/, '');
      if (plain !== m.name && !names.has(plain.replace(/\s/g, ''))) patterns.push(patternFor(plain));
      models.push({ ...m, family, patterns, source: data[family].source });
    }
  }
  return { models, fetched: data.fetched };
}

// The model named earliest in the title; the longest name wins a tie, so
// "Galaxy S21 Ultra" beats "Galaxy S21".
export function matchPhone(title, index) {
  const text = lower(title);
  let best = null;
  for (const model of index.models) {
    for (const re of model.patterns) {
      re.lastIndex = 0;
      const m = re.exec(text);
      if (m && (!best || m.index < best.at || (m.index === best.at && m[0].length > best.length))) best = { model, at: m.index, length: m[0].length };
    }
  }
  if (!best) {
    const se = text.search(/\biphone\s*se\b/);
    if (se !== -1) return { ambiguous: index.models.filter((m) => m.name.startsWith('iPhone SE')), at: se };
    return null;
  }
  return { model: best.model, at: best.at };
}
