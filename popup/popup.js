// GrammarFix Popup Script
// Handles API key management

// Get your free key at https://console.groq.com/keys
const DEFAULT_API_KEY = '';

const apiKeyInput = document.getElementById('apiKey');
const saveBtn = document.getElementById('saveBtn');
const statusEl = document.getElementById('status');
const toggleBtn = document.getElementById('toggleVisibility');

// Load saved API key on open
async function loadKey() {
  try {
    const result = await chrome.storage.sync.get('groqApiKey');
    if (result.groqApiKey) {
      apiKeyInput.value = result.groqApiKey;
      showStatus('API key loaded ✓', 'success');
    } else if (DEFAULT_API_KEY) {
      // Pre-fill with default key if configured
      apiKeyInput.value = DEFAULT_API_KEY;
      showStatus('Using default key — save to confirm', 'success');
    } else {
      showStatus('Enter your Groq API key to get started', '');
    }
  } catch (err) {
    showStatus('Error loading key', 'error');
  }
}

// Save API key
async function saveKey() {
  const key = apiKeyInput.value.trim();

  if (!key) {
    showStatus('Please enter an API key', 'error');
    return;
  }

  if (!key.startsWith('gsk_')) {
    showStatus('Key should start with gsk_', 'error');
    return;
  }

  saveBtn.disabled = true;
  saveBtn.textContent = 'Saving…';

  try {
    await chrome.storage.sync.set({ groqApiKey: key });
    showStatus('Saved successfully ✓', 'success');
  } catch (err) {
    showStatus('Failed to save: ' + err.message, 'error');
  } finally {
    saveBtn.disabled = false;
    saveBtn.textContent = 'Save API Key';
  }
}

// Toggle password visibility
toggleBtn.addEventListener('click', () => {
  const isPassword = apiKeyInput.type === 'password';
  apiKeyInput.type = isPassword ? 'text' : 'password';
  toggleBtn.textContent = isPassword ? '🙈' : '👁';
});

// Save on button click
saveBtn.addEventListener('click', saveKey);

// Save on Enter
apiKeyInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') saveKey();
});

function showStatus(msg, type) {
  statusEl.textContent = msg;
  statusEl.className = 'status ' + (type || '');

  if (type === 'success') {
    setTimeout(() => {
      if (statusEl.textContent === msg) {
        statusEl.textContent = '';
        statusEl.className = 'status';
      }
    }, 3000);
  }
}

// Init
loadKey();
