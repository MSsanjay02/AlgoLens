// AlgoLens Popup — Multi-provider AI support

// ── DOM refs ──
const analyzeBtn    = document.getElementById('analyzeBtn');
const codeInput     = document.getElementById('codeInput');
const clearBtn      = document.getElementById('clearBtn');
const loading       = document.getElementById('loading');
const loadingText   = document.getElementById('loadingText');
const results       = document.getElementById('results');
const errorBox      = document.getElementById('errorBox');
const errorMsg      = document.getElementById('errorMsg');
const settingsBtn   = document.getElementById('settingsBtn');
const settingsPanel = document.getElementById('settingsPanel');
const apiKeyInput   = document.getElementById('apiKeyInput');
const saveApiKeyBtn = document.getElementById('saveApiKey');
const eyeBtn        = document.getElementById('eyeBtn');
const nokeyBanner   = document.getElementById('nokeyBanner');
const footerProvider = document.getElementById('footerProvider');

let currentProvider = 'anthropic';

// ── Load saved settings ──
chrome.storage.local.get(['apiKey', 'provider'], (d) => {
  if (d.provider) {
    currentProvider = d.provider;
    setActiveTab(d.provider);
  }
  if (d.apiKey) {
    apiKeyInput.value = d.apiKey;
    nokeyBanner.classList.add('hidden');
  } else {
    nokeyBanner.classList.remove('hidden');
  }
  updateFooter();
});

// ── Provider tabs ──
document.getElementById('providerTabs').addEventListener('click', (e) => {
  const tab = e.target.closest('.ptab');
  if (!tab) return;
  const p = tab.dataset.provider;
  currentProvider = p;
  setActiveTab(p);
  // Load saved key for this provider
  chrome.storage.local.get([`apiKey_${p}`], (d) => {
    apiKeyInput.value = d[`apiKey_${p}`] || '';
  });
});

function setActiveTab(provider) {
  document.querySelectorAll('.ptab').forEach(t => t.classList.toggle('active', t.dataset.provider === provider));
  ['anthropic','openai','gemini'].forEach(p => {
    const el = document.getElementById('info' + p.charAt(0).toUpperCase() + p.slice(1));
    if (el) el.classList.toggle('hidden', p !== provider);
  });
}

// ── Eye toggle ──
eyeBtn.addEventListener('click', () => {
  apiKeyInput.type = apiKeyInput.type === 'password' ? 'text' : 'password';
});

// ── Save settings ──
saveApiKeyBtn.addEventListener('click', () => {
  const key = apiKeyInput.value.trim();
  const data = { provider: currentProvider };
  if (key) data[`apiKey_${currentProvider}`] = key;
  // Also save as active key
  if (key) data.apiKey = key;
  data.provider = currentProvider;
  chrome.storage.local.set(data, () => {
    saveApiKeyBtn.textContent = '✓ Saved!';
    nokeyBanner.classList.toggle('hidden', !!key);
    updateFooter();
    setTimeout(() => { saveApiKeyBtn.textContent = 'Save Settings'; }, 2000);
  });
});

function updateFooter() {
  const labels = { anthropic: 'Claude (Anthropic)', openai: 'GPT-4o-mini (OpenAI)', gemini: 'Gemini Flash (Google)' };
  footerProvider.textContent = labels[currentProvider] || 'AlgoLens v1.1';
}

// ── Settings toggle ──
settingsBtn.addEventListener('click', () => {
  const open = !settingsPanel.classList.contains('hidden');
  settingsPanel.classList.toggle('hidden', open);
  if (!open) {
    chrome.storage.local.get([`apiKey_${currentProvider}`], (d) => {
      apiKeyInput.value = d[`apiKey_${currentProvider}`] || '';
    });
  }
});

// ── Clear ──
clearBtn.addEventListener('click', () => {
  codeInput.value = '';
  hide(results); hide(errorBox); hide(loading);
  detectLang('');
});

// ── Language detection ──
codeInput.addEventListener('input', () => detectLang(codeInput.value));
function detectLang(code) {
  const tag = document.getElementById('langTag');
  if (!code.trim()) { tag.textContent = 'auto-detect'; return; }
  if (/^\s*(def |import |print\(|#)/.test(code))    { tag.textContent = 'Python'; return; }
  if (/#include|cout|int main/.test(code))            { tag.textContent = 'C++'; return; }
  if (/public\s+(static|class)|System\.out/.test(code)) { tag.textContent = 'Java'; return; }
  if (/function |const |let |=>|console\./.test(code))  { tag.textContent = 'JavaScript'; return; }
  if (/func |var |:=/.test(code))                    { tag.textContent = 'Go'; return; }
  if (/fn |let mut|println!/.test(code))             { tag.textContent = 'Rust'; return; }
  tag.textContent = 'code';
}

// ── Analyze ──
analyzeBtn.addEventListener('click', analyze);

async function analyze() {
  const code = codeInput.value.trim();
  if (!code) { showError('Please paste some code first.'); return; }

  const stored = await new Promise(r => chrome.storage.local.get(['provider', `apiKey_anthropic`, `apiKey_openai`, `apiKey_gemini`], r));
  const provider = stored.provider || 'anthropic';
  const apiKey   = stored[`apiKey_${provider}`];

  if (!apiKey) {
    showError('No API key saved for ' + provider + '. Open Settings ⚙ to add one.');
    settingsPanel.classList.remove('hidden');
    return;
  }

  hide(results); hide(errorBox);
  show(loading);
  loadingText.textContent = 'Analyzing with ' + providerLabel(provider) + '…';
  analyzeBtn.disabled = true;

  try {
    const data = await callProvider(provider, apiKey, code);
    renderResults(data);
    hide(loading); show(results);
  } catch (e) {
    hide(loading);
    showError(e.message);
  } finally {
    analyzeBtn.disabled = false;
  }
}

function providerLabel(p) {
  return { anthropic: 'Claude', openai: 'GPT-4o', gemini: 'Gemini' }[p] || p;
}

// ── Provider router ──
async function callProvider(provider, apiKey, code) {
  if (provider === 'anthropic') return callAnthropic(apiKey, code);
  if (provider === 'openai')    return callOpenAI(apiKey, code);
  if (provider === 'gemini')    return callGemini(apiKey, code);
  throw new Error('Unknown provider: ' + provider);
}

const SYSTEM_PROMPT = `You are an expert algorithm complexity analyzer. You MUST respond with ONLY a raw JSON object. Do NOT include any markdown, code fences, backticks, prose, or explanation. Start your response with { and end with }. No text before or after the JSON.`;

const USER_PROMPT = (code) => {
  // Limit code length to avoid blowing token budget
  const trimmed = code.length > 3000 ? code.slice(0, 3000) + '\n// ... (truncated)' : code;
  return `Analyze the time and space complexity of the code below.
Respond with ONLY a JSON object using these exact keys — no extra text, no markdown:
{"timeComplexity":"O(?)","spaceComplexity":"O(?)","timeRating":"bad","spaceRating":"good","complexityClass":"quadratic","steps":["step1","step2"],"loopStructure":[{"depth":1,"label":"loop name","complexity":"O(n)"}],"optimization":{"suggestion":"...","improvedComplexity":"O(n)","code":"// example"}}

Key rules:
timeRating/spaceRating: excellent|good|ok|bad|terrible
complexityClass: constant|logarithmic|linear|linearithmic|quadratic|cubic|exponential|factorial
optimization: null if already optimal
steps: 2-5 short plain-English strings
loopStructure: one entry per loop level, or [] if no loops

Code:
${trimmed}`;
};

function parseAIResponse(text) {
  let s = text.trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/g, '')
    .trim();

  // Extract first complete {...} block — handles prose before/after JSON
  const start = s.indexOf('{');
  const end   = s.lastIndexOf('}');
  if (start !== -1 && end !== -1 && end > start) {
    s = s.slice(start, end + 1);
  }

  // Fix trailing commas: ,} or ,]
  s = s.replace(/,\s*([}\]])/g, '$1');
  // Fix unquoted property names
  s = s.replace(/([{,]\s*)([a-zA-Z_][a-zA-Z0-9_]*)(\s*:)/g, '$1"$2"$3');

  try {
    return JSON.parse(s);
  } catch (e) {
    // If JSON is truncated, try to salvage it by closing open brackets
    try {
      const fixed = closeTruncatedJSON(s);
      return JSON.parse(fixed);
    } catch (_) {}
    throw new Error('Could not parse AI response. Preview: ' + s.slice(0, 200));
  }
}

// Attempt to close a truncated JSON string so it parses
function closeTruncatedJSON(s) {
  // Remove any trailing partial key or value
  let t = s.replace(/,?\s*"[^"]*$/, '').replace(/,?\s*$/, '');
  // Count unclosed braces and brackets
  let braces = 0, brackets = 0;
  let inString = false, escape = false;
  for (const ch of t) {
    if (escape) { escape = false; continue; }
    if (ch === '\\') { escape = true; continue; }
    if (ch === '"') { inString = !inString; continue; }
    if (inString) continue;
    if (ch === '{') braces++;
    else if (ch === '}') braces--;
    else if (ch === '[') brackets++;
    else if (ch === ']') brackets--;
  }
  // Close any open arrays then objects
  while (brackets > 0) { t += ']'; brackets--; }
  while (braces  > 0) { t += '}'; braces--;  }
  return t;
}

// ── Anthropic ──
async function callAnthropic(apiKey, code) {
  const r = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
      'anthropic-dangerous-direct-browser-access': 'true'
    },
    body: JSON.stringify({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 2048,
      system: SYSTEM_PROMPT,
      messages: [{ role: 'user', content: USER_PROMPT(code) }]
    })
  });
  if (!r.ok) {
    const e = await r.json().catch(() => ({}));
    throw new Error('Anthropic error: ' + (e.error?.message || r.status));
  }
  const d = await r.json();
  return parseAIResponse(d.content[0].text);
}

// ── OpenAI ──
async function callOpenAI(apiKey, code) {
  const r = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': 'Bearer ' + apiKey
    },
    body: JSON.stringify({
      model: 'gpt-4o-mini',
      max_tokens: 2048,
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user',   content: USER_PROMPT(code) }
      ]
    })
  });
  if (!r.ok) {
    const e = await r.json().catch(() => ({}));
    throw new Error('OpenAI error: ' + (e.error?.message || r.status));
  }
  const d = await r.json();
  return parseAIResponse(d.choices[0].message.content);
}

// ── Gemini ──
async function callGemini(apiKey, code) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent`;
  const r = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': apiKey
    },
    body: JSON.stringify({
      contents: [{ parts: [{ text: SYSTEM_PROMPT + '\n\n' + USER_PROMPT(code) }] }],
      generationConfig: { maxOutputTokens: 2048, responseMimeType: 'application/json' }
    })
  });
  if (!r.ok) {
    const e = await r.json().catch(() => ({}));
    throw new Error('Gemini error: ' + (e.error?.message || r.status));
  }
  const d = await r.json();
  const text = d.candidates?.[0]?.content?.parts?.[0]?.text || '';
  return parseAIResponse(text);
}

// ── Render ──
function renderResults(d) {
  document.getElementById('timeVal').textContent  = d.timeComplexity  || '—';
  document.getElementById('spaceVal').textContent = d.spaceComplexity || '—';
  setRating('timeRating',  d.timeRating);
  setRating('spaceRating', d.spaceRating);
  renderChart(d.complexityClass || 'linear', d.timeComplexity);
  renderOpsTable(d.complexityClass || 'linear');
  renderLoopTree(d.loopStructure);
  renderSteps(d.steps);
  renderOpt(d.optimization);
}

const RATING_MAP = {
  excellent: ['Excellent', 'rating-excellent'],
  good:      ['Good',      'rating-good'],
  ok:        ['Average',   'rating-ok'],
  bad:       ['Inefficient','rating-bad'],
  terrible:  ['Very Poor', 'rating-terrible']
};

function setRating(id, rating) {
  const el = document.getElementById(id);
  const [label, cls] = RATING_MAP[rating] || ['Unknown', 'rating-ok'];
  el.textContent = label;
  el.className = 'card-rating ' + cls;
}

function renderChart(complexityClass, label) {
  MiniChart.draw('growthChart', complexityClass, label || complexityClass);
}

// ── Ops table ──
const OPS_FNS = {
  constant:     () => 1,
  logarithmic:  n => Math.log2(n + 1),
  linear:       n => n,
  linearithmic: n => n * Math.log2(n + 1),
  quadratic:    n => n * n,
  cubic:        n => n * n * n,
  exponential:  n => Math.pow(2, n),
  factorial:    n => { let r=1; for(let i=2;i<=n;i++) r*=i; return r; }
};

function renderOpsTable(cls) {
  const fn = OPS_FNS[cls] || OPS_FNS.linear;
  const inputs = [10, 100, 1000, 10000, 100000];
  const tbody = document.getElementById('opsTableBody');
  tbody.innerHTML = '';
  inputs.forEach(n => {
    let ops = fn(n);
    let label, klass;
    if (!isFinite(ops) || ops > 1e12) { ops = Infinity; label = '✗ Infeasible'; klass = 'feasible-no'; }
    else if (ops > 1e8)               { label = '⚠ Slow';      klass = 'feasible-maybe'; }
    else                              { label = '✓ Fast';       klass = 'feasible-yes'; }
    const tr = document.createElement('tr');
    tr.innerHTML = `<td>${fmtN(n)}</td><td>${ops === Infinity ? '∞' : fmtN(Math.round(ops))}</td><td class="${klass}">${label}</td>`;
    tbody.appendChild(tr);
  });
}

function fmtN(n) {
  if (n >= 1e12) return (n/1e12).toFixed(1)+'T';
  if (n >= 1e9)  return (n/1e9).toFixed(1)+'B';
  if (n >= 1e6)  return (n/1e6).toFixed(1)+'M';
  if (n >= 1e3)  return (n/1e3).toFixed(1)+'K';
  return n.toString();
}

function renderLoopTree(structure) {
  const sec  = document.getElementById('loopSection');
  const tree = document.getElementById('loopTree');
  if (!structure || structure.length === 0) { sec.classList.add('hidden'); return; }
  sec.classList.remove('hidden');
  let html = '';
  structure.forEach(item => {
    const indent = '  '.repeat(item.depth - 1);
    const conn   = item.depth > 1 ? '└── ' : '';
    html += `<div class="loop-level">
      <span class="loop-indent">${indent}${conn}</span>
      <span class="loop-tag">Loop ${item.depth}</span>
      <span class="loop-complexity">${esc(item.label)} → ${esc(item.complexity)}</span>
    </div>`;
  });
  const last = structure[structure.length - 1];
  html += `<div class="loop-total">
    <span class="loop-total-label">Combined</span>
    <span class="loop-total-val">${esc(last?.complexity || '?')}</span>
  </div>`;
  tree.innerHTML = html;
}

function renderSteps(steps) {
  const box = document.getElementById('explainBox');
  if (!steps?.length) { box.textContent = 'No explanation available.'; return; }
  box.innerHTML = steps.map((s, i) => `
    <div class="explain-step">
      <div class="step-num">${i+1}</div>
      <div class="step-text">${esc(s)}</div>
    </div>`).join('');
}

function renderOpt(opt) {
  const sec = document.getElementById('optSection');
  const box = document.getElementById('optBox');
  if (!opt) { sec.classList.add('hidden'); return; }
  sec.classList.remove('hidden');
  box.innerHTML = `
    <div class="opt-title">💡 ${esc(opt.suggestion || '')}</div>
    <div class="opt-improved">Optimized to: <strong>${esc(opt.improvedComplexity || '')}</strong></div>
    ${opt.code ? `<div class="opt-code">${esc(opt.code)}</div>` : ''}
  `;
}

// ── Utils ──
function show(el) { el.classList.remove('hidden'); }
function hide(el) { el.classList.add('hidden'); }
function showError(msg) {
  errorMsg.textContent = msg;
  show(errorBox); hide(loading); hide(results);
}
function esc(s) {
  return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}
