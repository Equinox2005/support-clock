// Opens real store listings in a Chrome window with the extension loaded and
// reports what the panel shows on each. Store pages change without notice,
// so this is how to catch selectors that stopped working.
//
//   npm run live                          every store, in a visible window
//   npm run live -- ebay newegg           some stores
//   npm run live -- https://www.ebay.com/itm/...   a specific listing
//   npm run live -- --headless            no window
//   npm run live -- --shots out           screenshots of each listing
//   npm run live -- --keep-open           leave the window open afterwards
//
// It searches each store and opens the first listing, a normal visit per
// store. If a store shows a bot check, the run marks it and moves on.
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { findChrome, launchChrome, sleep, waitFor } from '../e2e/cdp.js';
import '../../src/content/sites.js';

const SITES = globalThis.SUPPORT_CLOCK_SITES;
const STORES = {
  amazon: 'https://www.amazon.com/s?k=dell+latitude+7480+laptop+renewed',
  ebay: 'https://www.ebay.com/sch/i.html?_nkw=hp+chromebook+11+g5',
  walmart: 'https://www.walmart.com/search?q=google+pixel+6a',
  bestbuy: 'https://www.bestbuy.com/site/searchpage.jsp?st=hp+chromebook',
  newegg: 'https://www.newegg.com/p/pl?d=geforce+gtx+1060',
  backmarket: 'https://www.backmarket.com/en-us/search?q=iphone%20xr',
  swappa: 'https://swappa.com/listings/google-pixel-6a',
};
const BLOCKED = /robot check|robot or human|not a robot|captcha|are you a human|press & hold|access denied|verify(ing)? you are (a )?human|unusual traffic|pardon our interruption|click the button below to continue shopping|just a moment|something went wrong|error page|can.t be reached/i;

const root = fileURLToPath(new URL('../../', import.meta.url));
const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const option = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : null);
const headless = flag('--headless');
const keepOpen = flag('--keep-open');
const shots = option('--shots') ? resolve(option('--shots')) : null;
const positional = args.filter((a, i) => !a.startsWith('--') && args[i - 1] !== '--shots');
const targets = (positional.length ? positional : Object.keys(STORES)).map((a) => (a.startsWith('http') ? { listing: a } : { id: a, search: STORES[a] }));
const pause = (ms) => sleep(headless ? 0 : ms);

const chromePath = findChrome();
if (!chromePath) {
  console.error('Chrome not found. Set CHROME_PATH to a Chrome or Chromium binary.');
  process.exit(1);
}
if (shots) mkdirSync(shots, { recursive: true });

const workDir = mkdtempSync(join(tmpdir(), 'support-clock-live-'));
const chrome = await launchChrome({ chromePath, profileDir: join(workDir, 'profile'), width: 1280, height: 860, headless });
const results = [];

try {
  await chrome.send('Extensions.loadUnpacked', { path: root });
  const { targetInfos } = await chrome.send('Target.getTargets');
  const first = targetInfos.find((t) => t.type === 'page');
  const { sessionId } = await chrome.send('Target.attachToTarget', { targetId: first.targetId, flatten: true });
  const send = (method, params) => chrome.send(method, params, sessionId);
  const evaluate = async (expression) => (await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })).result.value;
  await send('Page.enable');

  const open = async (url) => {
    await send('Page.navigate', { url });
    await waitFor(async () => (await evaluate('document.readyState').catch(() => null)) === 'complete', { label: url, timeout: 30_000 }).catch(() => {});
    await sleep(2500);
  };
  // Keeps what matched, so a real bot wall can be told apart from a phrase
  // that happens to be on a normal listing.
  const isBlocked = async (result) => {
    const seen = await evaluate(`(() => {
      const match = (document.title + ' ' + (document.body?.innerText ?? '').slice(0, 4000)).match(${BLOCKED});
      return match && { pageTitle: document.title.slice(0, 160), matched: match[0] };
    })()`);
    if (!seen) return false;
    result.blocked = seen;
    if (shots) writeFileSync(join(shots, `${result.id}-blocked.png`), Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).data, 'base64'));
    return true;
  };
  const panel = () =>
    evaluate(`(() => {
      const r = document.getElementById('support-clock')?.shadowRoot;
      return r ? [...r.querySelectorAll('.row')].map((x) => ({ status: x.className.replace('row ', ''), headline: x.querySelector('.headline').textContent, model: x.querySelector('.model').textContent })) : null;
    })()`);

  for (const target of targets) {
    const result = { id: target.id, search: target.search, listing: target.listing };
    results.push(result);
    let onListing = false;
    try {
      if (!target.listing) {
        await open(target.search);
        if (await isBlocked(result)) {
          result.outcome = 'blocked on search page';
          continue;
        }
        const site = SITES.find((s) => s.host.test(new URL(target.search).hostname));
        // Swappa's start page is already a product page, and its menu links
        // to other products, so check the panel here instead.
        onListing = site.page.test(new URL(target.search).pathname);
        result.listing = onListing ? target.search : await evaluate(`(() => {
          const host = new RegExp(${JSON.stringify(site.host.source)});
          const page = new RegExp(${JSON.stringify(site.page.source)});
          for (const a of document.querySelectorAll('a[href]')) {
            try {
              const u = new URL(a.href);
              if (host.test(u.hostname) && page.test(u.pathname) && !/\\/itm\\/123456\\b/.test(u.pathname)) return u.origin + u.pathname;
            } catch {}
          }
          return null;
        })()`);
        if (!result.listing) {
          result.outcome = 'no listing link found on the search page';
          result.read = await evaluate(`({ title: null, details: [], h1: (document.querySelector('h1')?.innerText ?? '').slice(0, 160), pageTitle: document.title.slice(0, 160), links: document.querySelectorAll('a[href]').length })`);
          continue;
        }
      }
      const site = SITES.find((s) => s.host.test(new URL(result.listing).hostname));
      result.store = site?.name ?? new URL(result.listing).hostname;
      result.id ??= result.store.toLowerCase().replace(/\s+/g, '');
      if (target.listing) await open(result.listing);
      else if (!onListing) {
        // Follow the link from the search page, as a click would.
        await evaluate(`location.href = ${JSON.stringify(result.listing)}`);
        await sleep(1000);
        await waitFor(async () => (await evaluate('document.readyState').catch(() => null)) === 'complete', { label: 'listing', timeout: 30_000 }).catch(() => {});
        await sleep(2500);
      }
      if (await isBlocked(result)) {
        result.outcome = 'blocked on listing page';
        continue;
      }
      result.panel = await waitFor(panel, { label: 'panel', timeout: 12_000 }).catch(() => null);
      result.read = await evaluate(`(() => {
        const text = (el) => (el?.innerText ?? '').replace(/\\s+/g, ' ').trim();
        const title = ${JSON.stringify(site.title)}.map((s) => [s, text([...document.querySelectorAll(s)].find((el) => text(el)))]).find(([, t]) => t) ?? null;
        const details = ${JSON.stringify(site.details)}.map((s) => [s, [...document.querySelectorAll(s)].reduce((n, el) => n + text(el).length, 0)]);
        return { title, details, h1: text(document.querySelector('h1')).slice(0, 160), pageTitle: document.title.slice(0, 160) };
      })()`);
      result.outcome = result.panel ? 'panel shown' : 'no panel';
      if (result.panel) {
        await evaluate(`document.getElementById('support-clock').scrollIntoView({ block: 'center' })`);
        await pause(1500);
        if (shots) writeFileSync(join(shots, `${result.id}.png`), Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).data, 'base64'));
        await evaluate(`document.getElementById('support-clock').shadowRoot.querySelector('.row button').click()`);
        await pause(2500);
        if (shots) {
          writeFileSync(join(shots, `${result.id}-details.png`), Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).data, 'base64'));
          const clip = await evaluate(`(() => {
            const host = document.getElementById('support-clock');
            const rects = [host.getBoundingClientRect(), host.previousElementSibling?.getBoundingClientRect()].filter(Boolean);
            const x = Math.max(0, Math.min(...rects.map((r) => r.left)) - 16), y = Math.max(0, Math.min(...rects.map((r) => r.top)) - 16);
            const right = Math.max(...rects.map((r) => r.right)) + 16, bottom = Math.max(...rects.map((r) => r.bottom)) + 16;
            return { x: x + scrollX, y: y + scrollY, width: Math.min(right, innerWidth) - x, height: bottom - y, scale: 1 };
          })()`);
          writeFileSync(join(shots, `${result.id}-panel.png`), Buffer.from((await send('Page.captureScreenshot', { format: 'png', clip })).data, 'base64'));
        }
      }
    } catch (error) {
      result.outcome = `error: ${error.message}`;
    }
  }

  if (keepOpen) {
    for (const r of results.filter((x) => x.panel)) await chrome.send('Target.createTarget', { url: r.listing });
  }
} finally {
  for (const r of results) {
    console.log(`\n${(r.store ?? r.id).padEnd(12)} ${r.outcome}`);
    if (r.listing) console.log(`  ${r.listing}`);
    if (r.blocked) console.log(`  page title: "${r.blocked.pageTitle}" matched: "${r.blocked.matched}"`);
    if (r.read?.title) console.log(`  title (${r.read.title[0]}): ${r.read.title[1].slice(0, 110)}`);
    else if (r.read) console.log(`  no title selector matched. h1: "${r.read.h1}" page title: "${r.read.pageTitle}"${r.read.links !== undefined ? ` links: ${r.read.links}` : ''}`);
    if (r.read) console.log(`  details: ${r.read.details.map(([s, n]) => `${s}=${n}`).join(', ')}`);
    for (const p of r.panel ?? []) console.log(`  [${p.status}] ${p.headline} | ${p.model}`);
  }
  if (shots) writeFileSync(join(shots, 'results.json'), JSON.stringify(results, null, 2));
  if (keepOpen) {
    console.log('\nThe window stays open. Close it when you are done.');
    await chrome.exited;
  } else {
    await chrome.close();
  }
  rmSync(workDir, { recursive: true, force: true });
}
