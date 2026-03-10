// GrammarFix - Service Worker
// Handles all Groq API calls to avoid CORS issues from content scripts

const GROQ_API_URL = 'https://api.groq.com/openai/v1/chat/completions';
const GROQ_MODEL = 'llama-3.1-8b-instant';

// Listen for messages from content scripts
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === 'fixGrammar') {
    fixGrammar(message.text, message.apiKey)
      .then(corrected => sendResponse({ success: true, corrected }))
      .catch(err => sendResponse({ success: false, error: err.message }));
    return true; // Keep message channel open for async response
  }
});

// Listen for keyboard shortcut command
chrome.commands.onCommand.addListener(async (command) => {
  if (command === 'fix-grammar') {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab) {
      chrome.tabs.sendMessage(tab.id, { action: 'triggerFix' });
    }
  }
});

async function fixGrammar(text, apiKey) {
  if (!apiKey) {
    throw new Error('NO_API_KEY');
  }

  const response = await fetch(GROQ_API_URL, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      model: GROQ_MODEL,
      messages: [
        {
          role: 'user',
          content: `Fix the grammar of the following text. Return ONLY the corrected text, nothing else, no explanations:\n\n${text}`
        }
      ],
      temperature: 0.1,
      max_tokens: 2048
    })
  });

  if (!response.ok) {
    const errData = await response.json().catch(() => ({}));
    throw new Error(errData.error?.message || `API error: ${response.status}`);
  }

  const data = await response.json();
  const corrected = data.choices?.[0]?.message?.content?.trim();

  if (!corrected) {
    throw new Error('Empty response from API');
  }

  return corrected;
}
