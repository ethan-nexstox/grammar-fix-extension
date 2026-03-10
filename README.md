# GrammarFix 🔤✓

> AI-powered grammar fixer for Chrome and Firefox — powered by Groq's blazing-fast LLMs.

## Features

- **Floating fix button** — select text in any input or textarea, click the purple "Fix ✓" button
- **Keyboard shortcut** — `Alt+G` to fix grammar of selected/focused text instantly
- **Works everywhere** — Gmail, Twitter, LinkedIn, Notion, Google Docs, and any website
- **Loading spinner** — visual feedback while the API processes your text
- **Undo support** — `Ctrl+Z` reverts any fix
- **React/Vue/Angular compatible** — dispatches native input events so frameworks detect the change
- **Lightweight** — vanilla JS, no frameworks, fast load

## Installation (Chrome)

1. Download or clone this repo
2. Open Chrome → go to `chrome://extensions/`
3. Enable **Developer mode** (top right toggle)
4. Click **Load unpacked**
5. Select the `grammar-fix-extension/` folder
6. The GrammarFix icon appears in your toolbar ✓

## Installation (Firefox)

1. Open Firefox → go to `about:debugging#/runtime/this-firefox`
2. Click **Load Temporary Add-on**
3. Select `manifest.json` from the extension folder

## Setup

1. Click the GrammarFix toolbar icon
2. Enter your **Groq API key** (free at [console.groq.com/keys](https://console.groq.com/keys))
3. Click **Save API Key**

A default key is pre-configured — replace with your own for production use.

## How It Works

```
User selects text → Floating button appears
                 ↓
User clicks Fix (or presses Alt+G)
                 ↓
content.js → background.js → Groq API (llama-3.1-8b-instant)
                 ↓
Corrected text replaces selection in-place
```

## Tech Stack

- **Manifest V3** — Chrome + Firefox compatible
- **Vanilla JS** — no frameworks, tiny footprint
- **Groq API** — `llama-3.1-8b-instant` model (fast, free tier available)
- **chrome.storage.sync** — API key stored securely by the browser

## Files

```
grammar-fix-extension/
├── manifest.json      MV3 manifest
├── background.js      Service worker — Groq API calls
├── content.js         Text selection detection, floating button
├── content.css        Button styles
├── popup/
│   ├── popup.html     Settings page
│   ├── popup.js       API key management
│   └── popup.css      Settings styles
├── icons/
│   ├── icon16.png
│   ├── icon48.png
│   └── icon128.png
└── README.md
```

## Privacy

Your API key is stored in `chrome.storage.sync` (encrypted by the browser). Text you select is sent **only** to the Groq API and nowhere else. No analytics, no tracking.

## License

MIT
