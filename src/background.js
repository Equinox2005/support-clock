import { checkListing, needsAttention, prepare } from './lib/check.js';

let ready;
function data() {
  ready ??= Promise.all(
    ['windows11', 'chromebooks', 'phones'].map((name) => fetch(chrome.runtime.getURL(`data/${name}.json`)).then((r) => r.json())),
  ).then(([windows11, chromebooks, phones]) => ({ ...prepare({ windows11, chromebooks, phones }), fetched: windows11.fetched }));
  return ready;
}

async function settings() {
  const { onlyWarnings = false } = await chrome.storage.sync.get('onlyWarnings');
  return { onlyWarnings };
}

async function showOnToolbar(tabId, findings) {
  const warn = findings.filter(needsAttention).length;
  await chrome.action.setBadgeBackgroundColor({ tabId, color: '#b42318' });
  await chrome.action.setBadgeText({ tabId, text: warn ? '!' : '' });
}

chrome.runtime.onMessage.addListener((message, sender, reply) => {
  (async () => {
    const all = await data();
    if (message.type === 'check') {
      const findings = checkListing(message, all);
      const tabId = sender.tab?.id;
      if (tabId !== undefined) {
        await chrome.storage.session.set({ [`tab:${tabId}`]: { url: sender.tab.url, title: message.title, findings } });
        await showOnToolbar(tabId, findings);
      }
      const { onlyWarnings } = await settings();
      reply({ findings: onlyWarnings && !findings.some(needsAttention) ? [] : findings });
    } else if (message.type === 'lookup') {
      reply({ findings: checkListing({ title: message.query }, all, { lookup: true }) });
    } else if (message.type === 'about') {
      reply({ fetched: all.fetched });
    }
  })().catch((error) => reply({ error: String(error) }));
  return true;
});

chrome.tabs.onRemoved.addListener((tabId) => chrome.storage.session.remove(`tab:${tabId}`));
