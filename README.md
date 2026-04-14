# 🔍 AlgoLens — AI Algorithm Complexity Visualizer

> "Grammarly for Algorithms" — Analyze time & space complexity with AI-powered explanations and visual graphs.

---

## ✨ Features

- **AI Complexity Analysis** — Detects Time & Space complexity using Claude AI
- **Growth Visualization** — Interactive chart showing Big-O curves
- **Operation Count Table** — See how your algorithm scales with real input sizes
- **Loop Structure Breakdown** — Visual nested loop hierarchy
- **Step-by-step Explanation** — Understand *why* the complexity occurs
- **Optimization Suggestions** — AI suggests how to improve inefficient code
- **LeetCode Integration** — Floating panel auto-appears on LeetCode problem pages

---

## 🚀 Installation (Chrome)

1. **Download** and unzip this extension folder
2. Open Chrome → go to `chrome://extensions`
3. Toggle **Developer Mode** ON (top right)
4. Click **"Load unpacked"**
5. Select the `algolens` folder
6. The AlgoLens icon will appear in your toolbar

---

## 🔑 API Key Setup

AlgoLens uses the **Anthropic Claude API** for AI analysis.

1. Get your free API key at: https://console.anthropic.com
2. Click the AlgoLens icon in Chrome toolbar
3. Click the **⚙ Settings** gear icon
4. Paste your API key (starts with `sk-ant-...`)
5. Click **Save Key**

Your key is stored locally and never shared.

---

## 💡 Usage

### Popup Analyzer
1. Click the AlgoLens icon in your toolbar
2. Paste your code into the editor
3. Click **Analyze Complexity**
4. View time/space complexity, growth chart, and AI explanation

### LeetCode Integration
- Navigate to any LeetCode problem
- A floating AlgoLens panel appears in the bottom-right
- Click **⚡ Analyze This Code** to analyze your solution

---

## 🛠 Tech Stack

- **Chrome Extension** (Manifest V3)
- **Claude AI API** (Sonnet) — complexity analysis
- **Chart.js** — growth visualization
- **Pure JS/CSS** — no build step needed

---

## 📋 Supported Languages

Auto-detects: Python, C++, Java, JavaScript, and more.

---

## 💰 Pricing

| Plan | Cost | Analyses |
|------|------|----------|
| Free (API key required) | ~$0.001/analysis | Unlimited |

---

## 📦 File Structure

```
algolens/
├── manifest.json          # Extension config
├── icons/                 # Extension icons
├── popup/
│   ├── popup.html         # Main UI
│   ├── popup.css          # Styles
│   └── popup.js           # Logic + API calls
├── background/
│   └── background.js      # Service worker
└── content/
    ├── content.js         # LeetCode integration
    └── content.css        # Panel styles
```
