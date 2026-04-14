// AlgoLens Content Script — LeetCode Integration

(function () {
  'use strict';

  let panel = null;
  let injected = false;

  function injectPanel() {
    if (injected) return;

    const target = document.querySelector('[class*="editor-container"]') ||
                   document.querySelector('.monaco-editor') ||
                   document.querySelector('[data-cy="code-area"]') ||
                   document.body;

    panel = document.createElement('div');
    panel.id = 'algolens-panel';
    panel.innerHTML = `
      <div class="al-header">
        <div class="al-logo">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
            <path d="M12 2L2 7l10 5 10-5-10-5z" stroke="#00ffb3" stroke-width="2"/>
            <path d="M2 17l10 5 10-5" stroke="#00ffb3" stroke-width="2"/>
            <path d="M2 12l10 5 10-5" stroke="#7c6fff" stroke-width="2"/>
          </svg>
          AlgoLens
        </div>
        <button class="al-close" id="alClose">×</button>
      </div>
      <div class="al-body">
        <button class="al-analyze-btn" id="alAnalyze">⚡ Analyze This Code</button>
        <div class="al-result hidden" id="alResult">
          <div class="al-row">
            <div class="al-chip time-chip">
              <span class="al-chip-label">TIME</span>
              <span class="al-chip-val" id="alTime">—</span>
            </div>
            <div class="al-chip space-chip">
              <span class="al-chip-label">SPACE</span>
              <span class="al-chip-val" id="alSpace">—</span>
            </div>
          </div>
          <div class="al-explain" id="alExplain"></div>
          <div class="al-opt hidden" id="alOpt"></div>
        </div>
        <div class="al-loading hidden" id="alLoading">Analyzing…</div>
        <div class="al-error hidden" id="alError"></div>
      </div>
    `;

    document.body.appendChild(panel);
    injected = true;

    document.getElementById('alClose').addEventListener('click', () => {
      panel.classList.add('al-hidden');
    });

    document.getElementById('alAnalyze').addEventListener('click', async () => {
      const code = extractLeetCode();
      if (!code) {
        showAlError('Could not extract code from editor.');
        return;
      }

      const { apiKey } = await new Promise(r => chrome.storage.local.get(['apiKey'], r));
      if (!apiKey) {
        showAlError('Add your API key in the AlgoLens extension popup first.');
        return;
      }

      showAlLoading();
      try {
        const data = await analyzeCode(code, apiKey);
        showAlResult(data);
      } catch (e) {
        showAlError(e.message);
      }
    });
  }

  function extractLeetCode() {
    // Try to get code from monaco editor
    try {
      const lines = document.querySelectorAll('.view-line');
      if (lines.length > 0) {
        return Array.from(lines).map(l => l.textContent).join('\n');
      }
    } catch (_) {}

    // Fallback: textarea
    const ta = document.querySelector('textarea.inputarea');
    if (ta) return ta.value;

    return null;
  }

  async function analyzeCode(code, apiKey) {
    const prompt = `Analyze complexity of this code. Return ONLY JSON:
{
  "timeComplexity": "O(...)",
  "spaceComplexity": "O(...)",
  "steps": ["step 1", "step 2"],
  "optimization": null
}
Code:
\`\`\`
${code.slice(0, 2000)}
\`\`\``;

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
        max_tokens: 600,
        messages: [{ role: 'user', content: prompt }]
      })
    });

    if (!r.ok) throw new Error('API error ' + r.status);
    const d = await r.json();
    const text = d.content[0].text.trim().replace(/^```json?\s*/i, '').replace(/```\s*$/, '');
    return JSON.parse(text);
  }

  function showAlLoading() {
    document.getElementById('alResult').classList.add('hidden');
    document.getElementById('alError').classList.add('hidden');
    document.getElementById('alLoading').classList.remove('hidden');
  }

  function showAlResult(data) {
    document.getElementById('alLoading').classList.add('hidden');
    document.getElementById('alError').classList.add('hidden');
    document.getElementById('alResult').classList.remove('hidden');
    document.getElementById('alTime').textContent = data.timeComplexity || '?';
    document.getElementById('alSpace').textContent = data.spaceComplexity || '?';

    const explain = document.getElementById('alExplain');
    if (data.steps) {
      explain.innerHTML = data.steps.map((s, i) => `<div class="al-step"><b>${i+1}.</b> ${s}</div>`).join('');
    }

    const opt = document.getElementById('alOpt');
    if (data.optimization) {
      opt.classList.remove('hidden');
      opt.textContent = '💡 ' + data.optimization.suggestion;
    }
  }

  function showAlError(msg) {
    document.getElementById('alLoading').classList.add('hidden');
    document.getElementById('alResult').classList.add('hidden');
    const el = document.getElementById('alError');
    el.textContent = '⚠ ' + msg;
    el.classList.remove('hidden');
  }

  // Watch for LeetCode problem page
  function checkAndInject() {
    if (window.location.href.includes('/problems/')) {
      setTimeout(injectPanel, 2000);
    }
  }

  checkAndInject();

  // SPA navigation
  let lastHref = location.href;
  new MutationObserver(() => {
    if (location.href !== lastHref) {
      lastHref = location.href;
      injected = false;
      if (panel) { panel.remove(); panel = null; }
      checkAndInject();
    }
  }).observe(document.body, { childList: true, subtree: true });
})();
