// Reads the listing, asks the service worker what it is, and puts a small
// panel under the product title. Stores rebuild their pages after load, so
// the scan reruns when the title or URL changes.
(() => {
  const site = globalThis.SUPPORT_CLOCK_SITES.find((s) => s.host.test(location.hostname));
  if (!site) return;

  const HOST_ID = 'support-clock';
  const MAX_DETAILS = 20000;
  let lastKey = '';
  let found = [];
  let shown = false;

  const text = (el) => (el?.innerText ?? el?.textContent ?? '').replace(/\s+/g, ' ').trim();

  function read() {
    let titleEl = null;
    for (const selector of site.title) {
      titleEl = [...document.querySelectorAll(selector)].find((el) => text(el));
      if (titleEl) break;
    }
    if (!titleEl) return null;
    const details = [];
    for (const selector of site.details) {
      for (const el of document.querySelectorAll(selector)) {
        if (!el.closest(`#${HOST_ID}`)) details.push(text(el));
      }
    }
    return { titleEl, title: text(titleEl), details: details.join(' \n ').slice(0, MAX_DETAILS) };
  }

  const STYLE = `
    :host { all: initial; display: block; margin: 8px 0 10px; }
    .panel { font: 13px/1.45 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; color: #1f2328; background: #fff;
      border: 1px solid #d0d7de; border-radius: 6px; max-width: 620px; overflow: hidden; }
    .label { font-size: 11px; color: #59636e; padding: 6px 10px 0; letter-spacing: .02em; }
    .row + .row { border-top: 1px solid #eaeef2; }
    button { all: unset; box-sizing: border-box; width: 100%; cursor: pointer; display: flex; gap: 8px; align-items: baseline;
      padding: 6px 10px 7px; }
    button:focus-visible { outline: 2px solid #0969da; outline-offset: -2px; }
    .dot { flex: none; width: 8px; height: 8px; border-radius: 50%; transform: translateY(-1px); background: #8c959f; }
    .ok .dot { background: #1a7f37; } .soon .dot { background: #bf8700; } .ended .dot { background: #cf222e; }
    .what { flex: 1; min-width: 0; }
    .headline { font-weight: 600; margin-right: 8px; }
    .model { color: #59636e; display: inline-block; }
    .more { flex: none; color: #59636e; font-size: 12px; }
    .body { padding: 0 10px 9px 26px; color: #424a53; }
    .body p { margin: 0 0 4px; }
    .body a { color: #0969da; }
  `;

  function render(anchor, findings) {
    document.getElementById(HOST_ID)?.remove();
    if (!findings.length) return;
    const host = document.createElement('div');
    host.id = HOST_ID;
    const root = host.attachShadow({ mode: 'open' });
    const style = document.createElement('style');
    style.textContent = STYLE;
    const panel = document.createElement('div');
    panel.className = 'panel';
    panel.setAttribute('role', 'region');
    panel.setAttribute('aria-label', 'Support Clock');
    const label = document.createElement('div');
    label.className = 'label';
    label.textContent = 'Support Clock';
    panel.append(label);

    for (const finding of findings) {
      const row = document.createElement('div');
      row.className = `row ${finding.status}`;
      const button = document.createElement('button');
      button.setAttribute('aria-expanded', 'false');
      const dot = Object.assign(document.createElement('span'), { className: 'dot' });
      const headline = Object.assign(document.createElement('span'), { className: 'headline', textContent: finding.headline });
      const model = Object.assign(document.createElement('span'), { className: 'model', textContent: finding.model });
      const what = Object.assign(document.createElement('span'), { className: 'what' });
      what.append(headline, model);
      const more = Object.assign(document.createElement('span'), { className: 'more', textContent: 'Details' });
      button.append(dot, what, more);
      const body = document.createElement('div');
      body.className = 'body';
      body.hidden = true;
      for (const line of finding.body) body.append(Object.assign(document.createElement('p'), { textContent: line }));
      const source = document.createElement('p');
      const link = Object.assign(document.createElement('a'), { href: finding.source.url, textContent: finding.source.label, target: '_blank', rel: 'noopener noreferrer' });
      source.append('Source: ', link);
      body.append(source);
      button.addEventListener('click', () => {
        body.hidden = !body.hidden;
        button.setAttribute('aria-expanded', String(!body.hidden));
        more.textContent = body.hidden ? 'Details' : 'Hide';
      });
      row.append(button, body);
      panel.append(row);
    }
    root.append(style, panel);
    // Amazon's title span sits inside an h1; the panel goes after the heading, not into it.
    (anchor.closest('h1') ?? anchor).insertAdjacentElement('afterend', host);
  }

  async function scan() {
    if (!site.page.test(location.pathname)) {
      document.getElementById(HOST_ID)?.remove();
      found = [];
      // An empty title clears the toolbar badge. A rejection is the same orphaned-script case as below.
      if (lastKey) chrome.runtime.sendMessage({ type: 'check', title: '' }).catch(() => {});
      lastKey = '';
      return;
    }
    const listing = read();
    if (!listing) return;
    const key = `${location.pathname}\n${listing.title}\n${listing.details.length}`;
    if (key === lastKey && (!shown || document.getElementById(HOST_ID))) return;
    lastKey = key;
    try {
      const { findings = [], hidePanel } = await chrome.runtime.sendMessage({ type: 'check', title: listing.title, details: listing.details });
      found = findings;
      shown = findings.length > 0 && !hidePanel;
      render(listing.titleEl, shown ? findings : []);
    } catch {
      // The extension was reloaded or updated; this page's copy of the script is orphaned.
    }
  }

  let timer;
  const later = () => {
    clearTimeout(timer);
    timer = setTimeout(scan, 400);
  };
  new MutationObserver((records) => {
    if (records.every((r) => r.target.closest?.(`#${HOST_ID}`) || r.target.id === HOST_ID)) return;
    later();
  }).observe(document.documentElement, { childList: true, subtree: true });
  chrome.runtime.onMessage.addListener((message, sender, reply) => {
    if (message.type === 'page') reply({ findings: found });
  });
  chrome.storage.onChanged.addListener(() => {
    lastKey = '';
    scan();
  });
  scan();
})();
