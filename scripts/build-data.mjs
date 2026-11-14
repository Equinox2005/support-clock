// Rebuilds data/*.json from the public sources the extension relies on:
//   - Microsoft's Windows 11 supported processor lists (Intel, AMD, Qualcomm)
//   - Google's ChromeOS Auto Update policy page
//   - endoflife.date for iPhone, Pixel and Samsung Galaxy phones
//
//   npm run data
//
// The GitHub workflow runs this weekly and commits any change.
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const out = fileURLToPath(new URL('../data/', import.meta.url));
const UA = 'Mozilla/5.0 (compatible; support-clock-data/1.0; +https://github.com/Equinox2005/support-clock)';

const MS = 'https://learn.microsoft.com/en-us/windows-hardware/design/minimum/supported/';
const CPU_LISTS = {
  intel: ['windows-11-supported-intel-processors', 'windows-11-24h2-supported-intel-processors', 'windows-11-25h2-supported-intel-processors'],
  amd: ['windows-11-supported-amd-processors', 'windows-11-24h2-supported-amd-processors', 'windows-11-25h2-supported-amd-processors'],
  qualcomm: ['windows-11-supported-qualcomm-processors', 'windows-11-24h2-supported-qualcomm-processors', 'windows-11-25h2-supported-qualcomm-processors'],
};
const CHROMEBOOKS = 'https://support.google.com/chrome/a/answer/6220366?hl=en';
const PHONES = { iphone: 'iphone', pixel: 'pixel', galaxy: 'samsung-mobile' };

async function get(url, { optional = false } = {}) {
  const res = await fetch(url, { headers: { 'user-agent': UA, 'accept-language': 'en-US' } });
  if (res.status === 404 && optional) return null;
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  return res.text();
}

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', reg: '', trade: '', copy: '' };
export function decode(html) {
  return html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (_, e) => {
      if (e[0] === '#') {
        const code = e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
        return code === 174 || code === 8482 ? '' : String.fromCodePoint(code);
      }
      return ENTITIES[e.toLowerCase()] ?? `&${e};`;
    })
    .replace(/[®™]/g, '')
    .replace(/[\u200b-\u200d\u2060\ufeff]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function tableRows(html) {
  const rows = [];
  for (const [row] of html.matchAll(/<tr[\s>][\s\S]*?<\/tr>/g)) {
    const cells = [...row.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((m) => decode(m[1]));
    if (cells.length) rows.push(cells);
  }
  return rows;
}

async function cpuLists() {
  const result = { intelSeries: new Set(), amd: new Map(), qualcomm: new Map() };
  for (const [vendor, pages] of Object.entries(CPU_LISTS)) {
    for (const page of pages) {
      const html = await get(MS + page, { optional: page.includes('25h2') });
      if (!html) continue;
      const rows = tableRows(html);
      if (rows.length < 5) throw new Error(`${page}: expected a processor table, found ${rows.length} rows`);
      for (const [, brand, model] of rows) {
        if (!model) continue;
        if (vendor === 'intel') result.intelSeries.add(model.replace(/\s+\)/g, ')'));
        else if (vendor === 'amd') result.amd.set(`${brand} ${model}`.replace(/\s+Processor$/i, ''), true);
        else result.qualcomm.set(model.replace(/\[\d+\]/g, '').trim(), true);
      }
    }
  }
  return {
    source: MS.replace(/supported\/$/, 'windows-processor-requirements'),
    fetched: new Date().toISOString().slice(0, 10),
    intelSeries: [...result.intelSeries].sort(),
    amd: [...result.amd.keys()].sort(),
    qualcomm: [...result.qualcomm.keys()].sort(),
  };
}

const MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };

async function chromebooks() {
  const html = await get(CHROMEBOOKS);
  const devices = [];
  const sections = html.split(/<a class="zippy"[^>]*>/).slice(1);
  for (const section of sections) {
    const brand = decode(section.slice(0, section.indexOf('</a>')));
    const table = section.match(/<table[\s\S]*?<\/table>/);
    if (!table) continue;
    for (const [name, until] of tableRows(table[0])) {
      const m = until?.match(/^([A-Za-z]{3})\w*\.? (\d{4})(\*?)$/);
      if (!m || !MONTHS[m[1].toLowerCase()]) throw new Error(`Chromebooks: can't read the date "${until}" for ${brand} ${name}`);
      const month = String(MONTHS[m[1].toLowerCase()]).padStart(2, '0');
      devices.push({ brand, name, until: `${m[2]}-${month}`, ...(m[3] && { optIn: true }) });
    }
  }
  if (devices.length < 500) throw new Error(`Chromebooks: only found ${devices.length} models`);
  return { source: CHROMEBOOKS.replace('?hl=en', ''), fetched: new Date().toISOString().slice(0, 10), devices };
}

async function phones() {
  const families = {};
  for (const [family, product] of Object.entries(PHONES)) {
    const { result } = JSON.parse(await get(`https://endoflife.date/api/v1/products/${product}`));
    families[family] = {
      source: `https://endoflife.date/${product}`,
      models: result.releases.map((r) => ({
        name: family === 'iphone' ? `iPhone ${r.label}` : r.label,
        released: r.releaseDate,
        ...(r.eolFrom && { end: r.eolFrom }),
        ...(r.isEol && { ended: true }),
      })),
    };
  }
  return { fetched: new Date().toISOString().slice(0, 10), ...families };
}

// One entry per line keeps the weekly diffs readable.
export function format(value, indent = '') {
  const inner = `${indent}  `;
  if (Array.isArray(value)) return ['[', value.map((v) => inner + JSON.stringify(v)).join(',\n'), `${indent}]`].join('\n');
  if (value && typeof value === 'object') {
    const lines = Object.entries(value).map(([k, v]) => `${inner}${JSON.stringify(k)}: ${format(v, inner)}`);
    return ['{', lines.join(',\n'), `${indent}}`].join('\n');
  }
  return JSON.stringify(value);
}

function write(name, value) {
  writeFileSync(out + name, `${format(value)}\n`);
  console.log(`wrote data/${name}`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [windows11, chromebookData, phoneData] = await Promise.all([cpuLists(), chromebooks(), phones()]);
  write('windows11.json', windows11);
  write('chromebooks.json', chromebookData);
  write('phones.json', phoneData);
  console.log(
    `${windows11.intelSeries.length} Intel series, ${windows11.amd.length} AMD and ${windows11.qualcomm.length} Qualcomm chips, ` +
      `${chromebookData.devices.length} Chromebooks, ` +
      `${Object.values(phoneData).filter((f) => f.models).reduce((n, f) => n + f.models.length, 0)} phones`,
  );
}
