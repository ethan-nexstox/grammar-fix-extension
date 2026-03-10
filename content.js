// GrammarFix - Content Script
// Detects text selection in editable fields, shows floating fix button

(function () {
  'use strict';

  let fixButton = null;
  let activeElement = null;
  let selectionStart = 0;
  let selectionEnd = 0;
  let hideTimer = null;

  // ── Create floating fix button ──────────────────────────────────────────────
  function createFixButton() {
    const btn = document.createElement('div');
    btn.id = 'grammarfix-btn';
    btn.innerHTML = `
      <span class="grammarfix-icon">✓</span>
      <span class="grammarfix-label">Fix</span>
    `;
    btn.setAttribute('role', 'button');
    btn.setAttribute('aria-label', 'Fix grammar');
    document.body.appendChild(btn);

    btn.addEventListener('mousedown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      triggerGrammarFix();
    });

    return btn;
  }

  function getFixButton() {
    if (!fixButton) fixButton = createFixButton();
    return fixButton;
  }

  // ── Position button near cursor/selection ───────────────────────────────────
  function showButton(x, y) {
    const btn = getFixButton();
    const margin = 8;
    const btnW = 72;
    const btnH = 32;

    let left = x - btnW / 2;
    let top = y - btnH - margin;

    // Keep within viewport
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    left = Math.max(margin, Math.min(left, vw - btnW - margin));
    top = Math.max(margin, Math.min(top, vh - btnH - margin));

    btn.style.left = `${left + window.scrollX}px`;
    btn.style.top = `${top + window.scrollY}px`;
    btn.classList.remove('grammarfix-hidden', 'grammarfix-loading');
    btn.classList.add('grammarfix-visible');
  }

  function hideButton() {
    if (fixButton) {
      fixButton.classList.remove('grammarfix-visible');
      fixButton.classList.add('grammarfix-hidden');
    }
  }

  function scheduleHide(ms = 300) {
    clearTimeout(hideTimer);
    hideTimer = setTimeout(hideButton, ms);
  }

  function cancelHide() {
    clearTimeout(hideTimer);
  }

  // ── Detect if element is editable ──────────────────────────────────────────
  function isEditable(el) {
    if (!el) return false;
    const tag = el.tagName;
    if (tag === 'INPUT') {
      const type = (el.type || '').toLowerCase();
      const editableTypes = ['text', 'search', 'email', 'url', 'tel', 'password', ''];
      return editableTypes.includes(type) && !el.readOnly && !el.disabled;
    }
    if (tag === 'TEXTAREA') return !el.readOnly && !el.disabled;
    if (el.isContentEditable) return true;
    return false;
  }

  // ── Get selected text info from element ────────────────────────────────────
  function getSelection(el) {
    if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') {
      const start = el.selectionStart;
      const end = el.selectionEnd;
      if (start !== end) {
        return { text: el.value.slice(start, end), start, end, isInput: true };
      }
    } else if (el.isContentEditable) {
      const sel = window.getSelection();
      if (sel && sel.rangeCount > 0 && !sel.isCollapsed) {
        return { text: sel.toString(), isContentEditable: true };
      }
    }
    return null;
  }

  // ── Mouse-up: check for text selection in editable field ───────────────────
  document.addEventListener('mouseup', (e) => {
    // Small delay to allow selection to settle
    setTimeout(() => {
      const el = document.activeElement;
      if (!isEditable(el)) return;

      const sel = getSelection(el);
      if (!sel || sel.text.trim().length < 2) {
        scheduleHide();
        return;
      }

      activeElement = el;
      selectionStart = sel.start;
      selectionEnd = sel.end;

      // Position button above the mouse cursor
      showButton(e.clientX, e.clientY);
    }, 50);
  });

  // ── Hide button when clicking elsewhere ────────────────────────────────────
  document.addEventListener('mousedown', (e) => {
    if (fixButton && e.target !== fixButton && !fixButton.contains(e.target)) {
      scheduleHide();
    }
  });

  // ── Keep button visible when hovering over it ──────────────────────────────
  document.addEventListener('mouseover', (e) => {
    if (fixButton && (e.target === fixButton || fixButton.contains(e.target))) {
      cancelHide();
    }
  });

  // ── Alt+G shortcut: fix text in focused field ──────────────────────────────
  document.addEventListener('keydown', (e) => {
    if (e.altKey && e.key === 'g') {
      e.preventDefault();
      triggerGrammarFix();
    }
  });

  // ── Listen for trigger from background (keyboard shortcut via commands API) ─
  chrome.runtime.onMessage.addListener((message) => {
    if (message.action === 'triggerFix') {
      triggerGrammarFix();
    }
  });

  // ── Main fix function ──────────────────────────────────────────────────────
  async function triggerGrammarFix() {
    const el = activeElement || document.activeElement;
    if (!el || !isEditable(el)) return;

    const sel = getSelection(el);
    if (!sel || sel.text.trim().length < 2) {
      // If nothing selected, try to fix full content
      const fullText = el.isContentEditable ? el.innerText : el.value;
      if (!fullText || fullText.trim().length < 2) return;
      await fixText(el, fullText, null, null, false);
      return;
    }

    await fixText(el, sel.text, sel.start, sel.end, sel.isInput);
  }

  async function fixText(el, text, start, end, isInput) {
    // Show loading state
    const btn = getFixButton();
    btn.classList.add('grammarfix-loading');
    cancelHide();

    // Get API key from storage
    let apiKey;
    try {
      const result = await chrome.storage.sync.get('groqApiKey');
      apiKey = result.groqApiKey;
    } catch (err) {
      showError('Storage error');
      return;
    }

    if (!apiKey) {
      showError('No API key — open GrammarFix settings');
      return;
    }

    // Send to background for API call
    let response;
    try {
      response = await chrome.runtime.sendMessage({
        action: 'fixGrammar',
        text,
        apiKey
      });
    } catch (err) {
      showError('Extension error');
      return;
    }

    if (!response.success) {
      if (response.error === 'NO_API_KEY') {
        showError('Set API key in settings');
      } else {
        showError(response.error || 'API error');
      }
      return;
    }

    const corrected = response.corrected;

    // Apply fix with undo support
    el.focus();

    if (isInput && start !== null && end !== null) {
      // For input/textarea: use execCommand for undo support, or manual
      const before = el.value.slice(0, start);
      const after = el.value.slice(end);

      // Set selection range then use execCommand insertText for native undo
      el.setSelectionRange(start, end);

      const inserted = document.execCommand('insertText', false, corrected);
      if (!inserted) {
        // Fallback: set value directly (loses undo)
        el.value = before + corrected + after;
        el.setSelectionRange(start, start + corrected.length);
      }

      // Dispatch events for React/Vue/Angular
      dispatchInputEvents(el);

    } else if (el.isContentEditable) {
      // For contenteditable: use execCommand
      const winSel = window.getSelection();
      if (winSel && winSel.rangeCount > 0) {
        winSel.deleteFromDocument();
        document.execCommand('insertText', false, corrected);
      } else {
        el.innerText = corrected;
        dispatchInputEvents(el);
      }
    }

    // Show success state then hide
    btn.classList.remove('grammarfix-loading');
    btn.classList.add('grammarfix-success');
    setTimeout(() => {
      btn.classList.remove('grammarfix-success');
      hideButton();
    }, 1200);
  }

  function dispatchInputEvents(el) {
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }

  function showError(msg) {
    const btn = getFixButton();
    btn.classList.remove('grammarfix-loading');
    btn.classList.add('grammarfix-error');
    btn.querySelector('.grammarfix-label').textContent = msg;
    setTimeout(() => {
      btn.classList.remove('grammarfix-error');
      btn.querySelector('.grammarfix-label').textContent = 'Fix';
      hideButton();
    }, 3000);
  }
})();
