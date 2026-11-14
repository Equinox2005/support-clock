// Turns a listing's title and spec text into findings: what device it is and
// how long it keeps getting updates. Each finding carries the words the badge
// and popup show, so the UI only renders.
import { isChromebookListing, matchChromebook, prepareChromebooks } from './chromebook.js';
import { dayLabel, hasPassed, monthLabel, monthsUntil, span, statusFor } from './dates.js';
import { findGpus, NVIDIA_SOURCE, SUPPORT } from './gpu.js';
import { matchPhone, preparePhones } from './phone.js';
import { looksLikeAccessory, lower } from './text.js';
import { findCpus, mentionsWindowsPc, prepareWindows, WINDOWS_10, windowsVerdict } from './windows.js';

export function prepare({ windows11, chromebooks, phones }) {
  return { windows: prepareWindows(windows11), chromebooks: prepareChromebooks(chromebooks), phones: preparePhones(phones) };
}

const GOOGLE_POLICY = 'https://support.google.com/chrome/a/answer/6220366';
const MAC = /\b(macbook|imac|mac mini|mac pro|mac studio)\b/;
const COMPUTER = /\b(laptop|notebook|desktop|computer|pc|tower|workstation|all-in-one|aio|ultrabook|2-in-1|thinkpad|thinkcentre|latitude|precision|optiplex|inspiron|vostro|xps|elitebook|probook|zbook|elitedesk|prodesk|envy|pavilion|spectre|omen|ideapad|yoga|legion|vivobook|zenbook|rog|tuf|aspire|swift|nitro|predator|surface|galaxy book|mini pc|processor|cpu)\b/;

const EXTRAS = /(\b(with|includes?|and)|&|\+)\s+((?:an?\s+|[\w-]+\s+){0,2})(charger|battery|stand|cooler|power adapter|ac adapter)\b/g;
// "and CPU liquid cooler" or "with laptop stand" names the part the extra is
// for, which is how an accessory is described, not something a computer comes with.
const FOR_A_PART = /\b(cpu|gpu|laptop|notebook)\b/;

const CHROMEBOOK_SOURCE = { label: "Google's Auto Update policy", url: GOOGLE_POLICY };

const fromNow = (date, now) => {
  const months = monthsUntil(date, now);
  return months < 1 ? 'less than a month from now' : `about ${span(months)} from now`;
};

function chromebookFinding(match, now) {
  if (!match.matches.length) {
    return {
      kind: 'chromebook',
      status: 'unknown',
      headline: 'Chromebook model not recognized',
      model: `${match.brandName} Chromebook`,
      body: ["Support Clock couldn't match this listing to a model on Google's list. Look up the exact model there before you buy."],
      source: CHROMEBOOK_SOURCE,
    };
  }
  const dates = [...new Set(match.matches.map((d) => d.until))].sort();
  const first = match.matches[0];
  const brand = first.brand;
  if (dates.length === 1) {
    const until = dates[0];
    const status = statusFor(until, now);
    const body =
      status === 'ended'
        ? [`Google stopped sending ChromeOS and security updates to this model after ${monthLabel(until)}. Chrome on it no longer gets security fixes, and sites slowly stop supporting it.`]
        : [`Google sends ChromeOS and security updates to this model until ${monthLabel(until)}, ${fromNow(until, now)}.`];
    if (match.matches.some((d) => d.optIn)) body.push("That date counts the extended updates Google offers this model. They only arrive if the owner opts in on the device; otherwise updates stop sooner.");
    if (match.matches.length > 1) body.push(`Google lists ${match.matches.length} versions under this name, all with the same date.`);
    return {
      kind: 'chromebook',
      status,
      headline: status === 'ended' ? `Updates ended ${monthLabel(until)}` : `Updates until ${monthLabel(until)}`,
      model: `${brand} ${first.name}`,
      body,
      source: CHROMEBOOK_SOURCE,
    };
  }
  const [from, to] = [dates[0], dates[dates.length - 1]];
  const status = hasPassed(to, now) ? 'ended' : hasPassed(from, now) || monthsUntil(from, now) < 12 ? 'soon' : 'ok';
  const shown = match.matches.slice().sort((a, b) => a.until.localeCompare(b.until)).slice(0, 6);
  return {
    kind: 'chromebook',
    status,
    headline: `Updates ${status === 'ended' ? 'ended' : 'end'} ${monthLabel(from)} to ${monthLabel(to)}`,
    model: `${brand} Chromebook, exact model unclear`,
    body: [
      "Google lists several models that fit this listing, and their dates differ. The model number is on the label under the laptop; ask the seller if it isn't in the listing.",
      ...shown.map((d) => `${d.name}: ${monthLabel(d.until)}`),
      ...(match.matches.length > shown.length ? [`and ${match.matches.length - shown.length} more`] : []),
    ],
    source: CHROMEBOOK_SOURCE,
  };
}

function phoneFinding(match, now) {
  if (match.ambiguous) {
    return {
      kind: 'phone',
      status: 'unknown',
      headline: 'Which iPhone SE?',
      model: 'iPhone SE',
      body: [
        'Apple sold three iPhone SE models. The listing doesn\'t say which one this is.',
        ...match.ambiguous.map((m) => `${m.name}: ${m.ended ? `updates ended ${monthLabel(m.end)}` : 'still getting iOS updates'}`),
      ],
      source: { label: 'endoflife.date', url: match.ambiguous[0].source },
    };
  }
  const { model } = match;
  const source = { label: 'endoflife.date', url: model.source };
  if (model.family === 'iphone') {
    if (model.ended) {
      return { kind: 'phone', status: 'ended', headline: `iOS updates ended ${monthLabel(model.end)}`, model: model.name, body: [`Apple stopped iOS updates for this model in ${monthLabel(model.end)}.`], source };
    }
    return { kind: 'phone', status: 'ok', headline: 'Still getting iOS updates', model: model.name, body: ["This model gets current iOS updates. Apple doesn't announce when support will end."], source };
  }
  const maker = model.family === 'pixel' ? 'Google' : 'Samsung';
  if (!model.end) {
    return {
      kind: 'phone',
      status: model.ended ? 'ended' : 'unknown',
      headline: model.ended ? 'Security updates ended' : 'No end date published',
      model: `${model.family === 'pixel' ? 'Google' : 'Samsung'} ${model.name}`,
      body: [model.ended ? `${maker} no longer sends security updates to this model.` : `${maker} hasn't published an end date for this model.`],
      source,
    };
  }
  const status = model.ended ? 'ended' : statusFor(model.end, now);
  return {
    kind: 'phone',
    status,
    headline: status === 'ended' ? `Security updates ended ${monthLabel(model.end)}` : `Security updates until ${monthLabel(model.end)}`,
    model: `${model.family === 'pixel' ? 'Google' : 'Samsung'} ${model.name}`,
    body: [
      status === 'ended'
        ? `${maker}'s security updates for this model ended in ${monthLabel(model.end)}.`
        : `${maker} promises security updates for this model until ${monthLabel(model.end)}, ${fromNow(model.end, now)}.`,
    ],
    source,
  };
}

function windowsFinding(cpu, lists, now) {
  const verdict = windowsVerdict(cpu, lists);
  const source = { label: "Microsoft's processor lists", url: lists.source };
  if (verdict === 'supported') {
    return { kind: 'windows', status: 'ok', headline: 'Windows 11 supported', model: cpu.name, body: ["This processor is on Microsoft's Windows 11 list. The PC also needs TPM 2.0 and Secure Boot turned on, which most machines with this chip have."], source };
  }
  if (verdict === 'unlisted') {
    return { kind: 'windows', status: 'ok', headline: 'Windows 11 likely supported', model: cpu.name, body: ["Microsoft's list doesn't name this exact chip, but it's newer than every processor the list leaves out."], source };
  }
  const esuOver = hasPassed(WINDOWS_10.esuEnd, now);
  return {
    kind: 'windows',
    status: 'ended',
    headline: 'No Windows 11 support',
    model: cpu.name,
    body: [
      "Microsoft doesn't support Windows 11 on this processor, so this PC is stuck on Windows 10.",
      esuOver
        ? `Windows 10 updates ended on ${dayLabel(WINDOWS_10.esuEnd)}.`
        : `Windows 10's free updates ended on ${dayLabel(WINDOWS_10.freeEnd)}. PCs enrolled in Extended Security Updates get fixes until ${dayLabel(WINDOWS_10.esuEnd)}, then nothing.`,
    ],
    source,
  };
}

function gpuFinding(gpu, now) {
  const support = SUPPORT[gpu.arch];
  const source = { label: "Tom's Hardware on NVIDIA's driver plan", url: NVIDIA_SOURCE };
  if (support.level === 'current') {
    return { kind: 'gpu', status: 'ok', headline: 'Current NVIDIA drivers', model: gpu.name, body: ["NVIDIA's regular Game Ready drivers still cover this card."], source };
  }
  if (support.level === 'security-only' && !hasPassed(support.until, now)) {
    return {
      kind: 'gpu',
      status: 'soon',
      headline: `Security-only drivers until ${monthLabel(support.until)}`,
      model: gpu.name,
      body: [`NVIDIA stopped Game Ready drivers for this card in ${monthLabel(support.since)}. It gets security fixes until ${monthLabel(support.until)}, but no fixes or tuning for new games.`],
      source,
    };
  }
  return { kind: 'gpu', status: 'ended', headline: `Driver updates ended ${monthLabel(support.until)}`, model: gpu.name, body: [`NVIDIA's last security driver for this card came out in ${monthLabel(support.until)}.`], source };
}

// `title` is the listing title, `details` the spec text around it.
// `lookup` relaxes the listing-only rules for the popup's search box.
export function checkListing({ title = '', details = '' }, data, { now = Date.now(), lookup = false } = {}) {
  const titleText = lower(title);
  const findings = [];
  const accessory = (at, text = title) => !lookup && looksLikeAccessory(text, at);
  const trustDetails = lookup || COMPUTER.test(titleText);
  // Bare numbers don't count here: "Dell Latitude 5400" is a Windows laptop,
  // and Google also lists a Latitude 5400 Chromebook.
  const lookupCode = lookup && matchChromebook(title.replace(/\b\d{4}\b/g, ' '), '', data.chromebooks)?.by === 'code';

  if (isChromebookListing(title) || lookupCode) {
    if (accessory(titleText.search(/chrome/))) return [];
    const match = matchChromebook(title, details, data.chromebooks);
    // No brand and no model code: a headset or mouse that lists Chromebook as a platform.
    return match ? [chromebookFinding(match, now)] : [];
  }
  if (MAC.test(titleText)) return [];

  const phone = matchPhone(title, data.phones);
  if (phone && !accessory(phone.at)) return [phoneFinding(phone, now)];

  // A hit in the spec text is judged on the whole title, minus what a computer
  // comes with: "Laptop with Charger" is still a laptop.
  const bare = titleText.replace(EXTRAS, (phrase, _joiner, _word, between) => (FOR_A_PART.test(between) ? phrase : ' '));
  const accessoryTitle = () => accessory(bare.length, bare);

  const inTitle = findCpus(title);
  const cpus = inTitle.length ? inTitle : trustDetails ? findCpus(details) : [];
  const cpu = cpus.find((c) => !c.pc || mentionsWindowsPc(`${title} ${details}`) || lookup);
  if (cpu && !(inTitle.length ? accessory(cpu.start) : accessoryTitle())) findings.push(windowsFinding(cpu, data.windows, now));

  const gpusInTitle = findGpus(title);
  const gpus = gpusInTitle.length ? gpusInTitle : trustDetails ? findGpus(details) : [];
  if (gpus[0] && !(gpusInTitle.length ? accessory(gpus[0].at) : accessoryTitle())) findings.push(gpuFinding(gpus[0], now));
  return findings;
}

export const needsAttention = (finding) => finding.status === 'ended' || finding.status === 'soon';
