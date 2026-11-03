// Loads the unpacked extension into a throwaway headless Chrome, answers
// requests for store URLs with the stand-in pages in pages.js, and checks the
// panel and the popup. Nothing reaches the real stores.
//
//   npm run e2e
//   npm run e2e -- --screenshots docs    also writes the README screenshots
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { findChrome, launchChrome, sleep, waitFor } from './cdp.js';
import { PAGES } from './pages.js';

const root = fileURLToPath(new URL('../../', import.meta.url));
const args = process.argv.slice(2);
const screenshotDir = args.includes('--screenshots') ? args[args.indexOf('--screenshots') + 1] : null;

const chromePath = findChrome();
if (!chromePath) {
  console.error('Chrome not found. Set CHROME_PATH to a Chrome or Chromium binary.');
  process.exit(1);
}

const workDir = mkdtempSync(join(tmpdir(), 'support-clock-e2e-'));
const results = [];
const check = (name, ok, detail) => {
  results.push(ok);
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? `\n     ${detail}` : ''}`);
};

const chrome = await launchChrome({ chromePath, profileDir: join(workDir, 'profile'), width: 1100, height: 760 });
const problems = [];

try {
  const { id: extensionId } = await chrome.send('Extensions.loadUnpacked', { path: root });
  check('extension loads unpacked', Boolean(extensionId));

  const { targetId } = await chrome.send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await chrome.send('Target.attachToTarget', { targetId, flatten: true });
  const send = (method, params) => chrome.send(method, params, sessionId);
  const evaluate = async (expression) => (await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })).result.value;
  chrome.events.on('Runtime.exceptionThrown', (p, s) => s === sessionId && problems.push(p.exceptionDetails.exception?.description ?? p.exceptionDetails.text));

  chrome.events.on('Fetch.requestPaused', async ({ requestId, request }, s) => {
    if (s !== sessionId) return;
    const { host, pathname } = new URL(request.url);
    const body = PAGES[`${host}${pathname}`];
    await send('Fetch.fulfillRequest', {
      requestId,
      responseCode: body ? 200 : 404,
      responseHeaders: [{ name: 'Content-Type', value: 'text/html; charset=utf-8' }],
      body: Buffer.from(body ?? '').toString('base64'),
    });
  });
  await send('Fetch.enable', { patterns: ['amazon.com', 'ebay.com', 'newegg.com', 'walmart.com'].map((d) => ({ urlPattern: `https://www.${d}/*` })) });
  await send('Runtime.enable');
  await send('Page.enable');

  const open = async (url) => {
    await send('Page.navigate', { url });
    await waitFor(async () => (await evaluate('document.readyState')) === 'complete', { label: url });
  };
  const panel = (expr) => evaluate(`(() => { const root = document.getElementById('support-clock')?.shadowRoot; return root ? ${expr} : null; })()`);
  const headlines = () => panel(`[...root.querySelectorAll('.row')].map((r) => r.className.replace('row ', '') + ': ' + r.querySelector('.headline').textContent + ' | ' + r.querySelector('.model').textContent)`);
  const waitForPanel = (label) => waitFor(async () => (await headlines())?.length, { label: `panel on ${label}`, timeout: 8000 }).catch(() => null);

  // Amazon: a 7th-gen Intel laptop.
  await open('https://www.amazon.com/dp/B0TESTLAT1');
  await waitForPanel('Amazon');
  const amazon = await headlines();
  check('Amazon laptop: no Windows 11 support', amazon?.[0] === 'ended: No Windows 11 support | Intel Core i5-7300U', JSON.stringify(amazon));
  check('panel sits right after the title', await panel(`document.getElementById('support-clock').previousElementSibling?.id === 'productTitle'`));
  await panel(`root.querySelector('.row button').click()`);
  const body = await panel(`root.querySelector('.row .body').hidden ? '' : root.querySelector('.row .body').textContent`);
  check('details open on click and give the Windows 10 dates', /Oct 14, 2025/.test(body) && /Oct 12, 2027/.test(body), body);
  check('details link to the source', (await panel(`root.querySelector('.row .body a').href`))?.startsWith('https://learn.microsoft.com/'));
  if (screenshotDir) {
    const clip = await evaluate(`(() => { const r = document.querySelector('main').getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: Math.min(r.height + 8, 520), scale: 1 }; })()`);
    const { data } = await send('Page.captureScreenshot', { format: 'png', clip });
    writeFileSync(join(root, screenshotDir, 'laptop.png'), Buffer.from(data, 'base64'));
  }

  // eBay: an expired Chromebook, and one with a model code.
  await open('https://www.ebay.com/itm/314159265358');
  await waitForPanel('eBay');
  check('eBay Chromebook: updates ended', (await headlines())?.[0] === 'ended: Updates ended Jun 2022 | HP Chromebook 11 G5 EE', JSON.stringify(await headlines()));
  await open('https://www.ebay.com/itm/271828182845');
  await waitForPanel('eBay');
  check('eBay Chromebook: model code picks the model', (await headlines())?.[0] === 'ok: Updates until Jun 2029 | Acer Chromebook 315 (CB315-3H, CB315-3HT)', JSON.stringify(await headlines()));

  // Newegg: an old graphics card.
  await open('https://www.newegg.com/p/N82E16814137');
  await waitForPanel('Newegg');
  check('Newegg GTX 1060: security-only drivers', (await headlines())?.[0] === 'soon: Security-only drivers until Oct 2028 | GeForce GTX 1060', JSON.stringify(await headlines()));

  // Walmart: the title appears after load.
  await open('https://www.walmart.com/ip/Google-Pixel-6a/552020');
  await waitForPanel('Walmart');
  check('late-rendered title still gets a panel', (await headlines())?.[0] === 'soon: Security updates until Jul 2027 | Google Pixel 6a', JSON.stringify(await headlines()));

  // Accessories and search pages get nothing.
  await open('https://www.amazon.com/dp/B0TESTCASE');
  await sleep(1500);
  check('phone case listing gets no panel', (await headlines()) === null);
  await open('https://www.amazon.com/s?k=laptop');
  await sleep(1200);
  check('search results page gets no panel', (await headlines()) === null);

  // The popup's lookup box.
  await open(`chrome-extension://${extensionId}/src/popup/popup.html`);
  await evaluate(`(() => { const q = document.getElementById('query'); q.value = 'HP Chromebook 11 G5 EE'; q.dispatchEvent(new Event('input')); })()`);
  const lookup = await waitFor(async () => evaluate(`document.querySelector('#results .headline')?.textContent`), { label: 'lookup result' }).catch(() => null);
  check('popup lookup finds a model', lookup === 'Updates ended Jun 2022', lookup);
  const fetched = await evaluate(`document.getElementById('fetched').textContent`);
  check('popup shows the data date', /^Data from /.test(fetched), fetched);
  if (screenshotDir) {
    await evaluate(`(() => { const q = document.getElementById('query'); q.value = 'Pixel 6a'; q.dispatchEvent(new Event('input')); })()`);
    await sleep(500);
    await evaluate(`document.body.style.margin = '0'`);
    const clip = await evaluate(`(() => { const r = document.body.getBoundingClientRect(); return { x: 0, y: 0, width: r.width, height: r.height, scale: 1 }; })()`);
    const { data } = await send('Page.captureScreenshot', { format: 'png', clip });
    writeFileSync(join(root, screenshotDir, 'popup.png'), Buffer.from(data, 'base64'));
  }

  check('no page errors', problems.length === 0, problems.join('\n     '));
} catch (error) {
  check('run finished', false, error.stack);
} finally {
  await chrome.close();
  rmSync(workDir, { recursive: true, force: true });
}

const failed = results.filter((ok) => !ok).length;
console.log(`\n${results.length - failed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
