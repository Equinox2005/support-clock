const $ = (id) => document.getElementById(id);

function item(finding, expanded) {
  const li = document.createElement('li');
  li.className = finding.status;
  const top = document.createElement('div');
  top.className = 'top';
  top.append(Object.assign(document.createElement('span'), { className: 'dot' }), Object.assign(document.createElement('span'), { className: 'headline', textContent: finding.headline }));
  const model = Object.assign(document.createElement('div'), { className: 'model', textContent: finding.model });
  li.append(top, model);
  if (expanded) {
    const body = document.createElement('div');
    body.className = 'body';
    for (const line of finding.body) body.append(Object.assign(document.createElement('p'), { textContent: line }));
    const source = document.createElement('p');
    source.append('Source: ', Object.assign(document.createElement('a'), { href: finding.source.url, textContent: finding.source.label, target: '_blank', rel: 'noopener noreferrer' }));
    body.append(source);
    li.append(body);
  }
  return li;
}

function show(list, empty, findings, expanded) {
  list.replaceChildren(...findings.map((f) => item(f, expanded)));
  empty.hidden = findings.length > 0;
}

async function init() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  // Tabs the extension doesn't run on have no content script, so the message is rejected there.
  const { findings = [] } = tab ? await chrome.tabs.sendMessage(tab.id, { type: 'page' }).catch(() => ({})) : {};
  show($('page'), $('page-empty'), findings, false);

  const { fetched } = await chrome.runtime.sendMessage({ type: 'about' });
  if (fetched) $('fetched').textContent = `Data from ${new Date(`${fetched}T12:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}`;

  const { onlyWarnings = false } = await chrome.storage.sync.get('onlyWarnings');
  $('only-warnings').checked = onlyWarnings;
  $('only-warnings').addEventListener('change', (e) => chrome.storage.sync.set({ onlyWarnings: e.target.checked }));

  let pending;
  const lookup = async () => {
    const query = $('query').value.trim();
    if (!query) {
      show($('results'), $('results-empty'), [], true);
      $('results-empty').hidden = true;
      return;
    }
    const { findings = [] } = await chrome.runtime.sendMessage({ type: 'lookup', query });
    show($('results'), $('results-empty'), findings, true);
  };
  $('query').addEventListener('input', () => {
    clearTimeout(pending);
    pending = setTimeout(lookup, 200);
  });
  $('lookup').addEventListener('submit', (e) => {
    e.preventDefault();
    lookup();
  });
}

init();
