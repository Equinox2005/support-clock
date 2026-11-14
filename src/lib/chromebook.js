// Matches a listing to Google's Auto Update policy list. Google names models
// like "Chromebook 315 (CB315-3H, CB315-3HT)" or "Chromebook 14a-nm0xxx";
// listings write "Acer Chromebook 315 CB315-3H-C2C3". A model code in the
// listing is the strongest signal; failing that, every word of Google's name
// has to appear in the title.
import { lower, tokens } from './text.js';

// Words every listing has, so they don't count towards a name match. They
// still have to appear when Google's name uses them.
const GENERIC = new Set(['chromebook', 'chromebox', 'chromebase']);
const IGNORED = new Set(['-', 'inch']);
const NOT_CODES = /^(x360|x2|2-in-1|\d+(?:e|i)?|g\d+|gen\d*|\d+-inch)$/;

export const isChromebookListing = (title) => /\bchrome\s?(book|box|base)s?\b|\bpixelbook\b|\bpixel slate\b|\bchrome ?os\b/.test(lower(title));

function parseName(name) {
  const lowered = lower(name).replace(/[“”]/g, '"');
  const inParens = [...lowered.matchAll(/\(([^)]*)\)/g)].map((m) => m[1]).join(' ');
  const outside = lowered.replace(/\([^)]*\)/g, ' ');
  const codes = new Set();
  const consider = (token) => {
    const t = token.replace(/(\d)x+$/, '$1');
    if (/^\d{4}$/.test(t)) {
      codes.add(t);
      return true;
    }
    if (t.length < 4 || !/\d/.test(t) || NOT_CODES.test(t)) return false;
    if (/-/.test(t) || /^[a-z]{1,4}\d{2,}[a-z0-9]*$/.test(t)) {
      codes.add(t);
      return true;
    }
    return false;
  };
  for (const t of tokens(inParens)) consider(t);
  const base = [...new Set(tokens(outside).filter((t) => !IGNORED.has(t) && !consider(t)))];
  return { codes: [...codes], base };
}

export function prepareChromebooks(data) {
  // Google's table has a few rows twice. One copy is enough.
  const rows = [...new Map(data.devices.map((d) => [JSON.stringify(d), d])).values()];
  const devices = rows.map((d) => ({ ...d, ...parseName(d.name), brandKey: d.brand.toLowerCase() }));
  const brands = [...new Set(devices.map((d) => d.brandKey))];
  return { devices, brands, source: data.source, fetched: data.fetched };
}

const BRAND_ALIASES = { hp: ['hp', 'hewlett-packard', 'hewlett packard'], asus: ['asus'], google: ['google', 'pixelbook'] };

function findBrand(text, brands) {
  let best = null;
  for (const brand of brands) {
    for (const alias of BRAND_ALIASES[brand] ?? [brand]) {
      const at = text.search(new RegExp(`(^|[^a-z0-9])${alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^a-z0-9]|$)`));
      if (at !== -1 && (!best || at < best.at)) best = { brand, at };
    }
  }
  return best?.brand ?? null;
}

const codeHit = (code, listingTokens, brandKnown) => {
  let best = 0;
  for (const t of listingTokens) {
    if (t === code) best = Math.max(best, code.length);
    else if (/[a-z]/.test(code) && t.startsWith(code) && (code.length >= 5 || /^[a-z]{0,3}(-|$)/.test(t.slice(code.length)))) best = Math.max(best, code.length);
  }
  // A bare number like Dell's "3180" is only trusted next to the brand name.
  return /^\d+$/.test(code) && !brandKnown ? 0 : best;
};

// Returns { brand, matches } with every Google entry the listing could be,
// or null when nothing fits.
export function matchChromebook(title, details, index) {
  const titleText = lower(title);
  const brand = findBrand(titleText, index.brands) ?? findBrand(lower(details), index.brands);
  const pool = brand ? index.devices.filter((d) => d.brandKey === brand) : index.devices;
  const listingTokens = [...tokens(title), ...tokens(details)];

  let best = 0;
  let matches = [];
  for (const device of pool) {
    const score = Math.max(0, ...device.codes.map((c) => codeHit(c, listingTokens, Boolean(brand))));
    if (score > best) [best, matches] = [score, [device]];
    else if (score && score === best) matches.push(device);
  }
  const titleTokens = new Set(tokens(title));
  if (matches.length > 1) {
    const fit = (d) => (d.base.every((t) => titleTokens.has(t)) ? d.base.length : 0);
    const top = Math.max(...matches.map(fit));
    if (top) matches = matches.filter((d) => fit(d) === top);
  }
  if (matches.length) return { brand, matches, by: 'code' };
  if (!brand) return null;

  for (const device of pool) {
    // Some models are listed only as "... Enterprise", a word listings leave
    // out. It may be missing at half a point, so a plain twin still wins.
    const base = device.base.filter((t) => t !== 'enterprise' || titleTokens.has(t));
    const words = base.filter((t) => !GENERIC.has(t));
    if (!words.length || !base.every((t) => titleTokens.has(t))) continue;
    const score = words.length - (base.length < device.base.length ? 0.5 : 0);
    if (score > best) [best, matches] = [score, [device]];
    else if (score === best) matches.push(device);
  }
  return matches.length ? { brand, matches, by: 'name' } : { brand, brandName: pool[0].brand, matches: [], by: null };
}
