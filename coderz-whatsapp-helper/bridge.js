(() => {
  if (!globalThis.CoderzWhatsAppConfig.allowedCrmOrigins.includes(location.origin) || window.top !== window) return;
  const pdfRequests = new Map();
  function showError(anchor, message) {
    const old = document.querySelector('[data-coderz-whatsapp-helper-error]');
    if (old) old.remove();
    const alert = document.createElement('p');
    alert.setAttribute('data-coderz-whatsapp-helper-error', '');
    alert.setAttribute('role', 'alert'); alert.className = 'ui-error';
    alert.textContent = message;
    anchor.parentElement?.insertAdjacentElement('afterend', alert);
  }
  async function copyMessage(text, anchor) {
    try {
      await navigator.clipboard.writeText(text);
      return;
    } catch {
      // Fallback for browsers where the modern clipboard API is unavailable.
      const field = document.createElement('textarea');
      field.value = text; field.setAttribute('readonly', '');
      field.style.cssText = 'position:fixed;left:-9999px;top:0';
      (anchor.parentElement || document.body).appendChild(field);
      const previous = document.activeElement;
      field.focus(); field.select();
      let copied = false;
      try { copied = document.execCommand('copy'); }
      finally { field.remove(); if (previous instanceof HTMLElement) previous.focus({ preventScroll: true }); }
      if (!copied) throw new Error('Copy failed');
    }
  }
  function showCopied(anchor, reused, direct) {
    const old = document.querySelector('[data-coderz-whatsapp-helper-status]');
    if (old) old.remove();
    const status = document.createElement('p');
    status.setAttribute('data-coderz-whatsapp-helper-status', '');
    status.setAttribute('role', 'status'); status.className = 'ui-form-help';
    status.textContent = direct ? 'Student chat opened with the prepared message. Review the recipient and press Send in WhatsApp.' : reused ? 'Message copied. WhatsApp was focused without reloading. Select the student chat and paste (Ctrl+V).' : 'Message copied. WhatsApp opened in a new tab. Review the prepared message before sending.';
    anchor.parentElement?.insertAdjacentElement('afterend', status);
  }
  document.addEventListener('click', (event) => {
    if (!event.isTrusted || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const anchor = event.target instanceof Element ? event.target.closest('a[data-coderz-whatsapp], a[data-coderz-whatsapp-pdf]') : null;
    if (!anchor) return;
    let url;
    try { url = new URL(anchor.href); } catch { return; }
    if (url.origin !== 'https://web.whatsapp.com' || url.pathname !== '/send') return;
    if (anchor.hasAttribute('data-coderz-whatsapp-pdf')) {
      event.preventDefault();
      if (pdfRequests.has(anchor)) return;
      const text = url.searchParams.get('text');
      if (!text || text.length > 6000) return;
      const jobId = crypto.randomUUID();
      const copied = copyMessage(text, anchor).then(() => true, () => false);
      const timer = setTimeout(() => { pdfRequests.delete(anchor); delete anchor.dataset.coderzWhatsappJob; }, 100000);
      pdfRequests.set(anchor, { jobId, url: url.href, copied, timer });
      anchor.dataset.coderzWhatsappJob = jobId;
      return; // Let the authenticated CRM handler load its own PDF.
    }
    event.preventDefault(); event.stopImmediatePropagation();
    if (anchor.dataset.coderzWhatsappBusy === 'true') return;
    anchor.dataset.coderzWhatsappBusy = 'true'; anchor.setAttribute('aria-busy', 'true');
    const finish = (response) => {
      delete anchor.dataset.coderzWhatsappBusy; anchor.removeAttribute('aria-busy');
      if (!response?.ok) showError(anchor, response?.error || 'WhatsApp helper is unavailable. Reload the extension and refresh the CRM, then try again.');
      else { document.querySelector('[data-coderz-whatsapp-helper-error]')?.remove(); showCopied(anchor, response.reused, anchor.dataset.coderzWhatsappDirect === 'true'); }
    };
    const text = url.searchParams.get('text');
    if (!text || text.length > 6000) { finish({ ok: false, error: 'The prepared message is invalid.' }); return; }
    // Copy while the CRM tab is focused, before the background worker switches tabs.
    copyMessage(text, anchor).then(() => {
      try {
        chrome.runtime.sendMessage({ type: 'CODERZ_WHATSAPP_OPEN', url: url.href, direct: anchor.dataset.coderzWhatsappDirect === 'true' }, (response) => {
          const error = chrome.runtime.lastError;
          finish(error ? null : response);
        });
      } catch { finish(null); }
    }, () => finish({ ok: false, error: 'Unable to copy the message. Keep the CRM tab active and try again. WhatsApp was not switched.' }));
  }, true);
  document.addEventListener('coderz-whatsapp-pdf-cancel', (event) => {
    const request = pdfRequests.get(event.target);
    if (!request || event.detail?.jobId !== request.jobId) return;
    clearTimeout(request.timer); pdfRequests.delete(event.target); delete event.target.dataset.coderzWhatsappJob;
  });
  document.addEventListener('coderz-whatsapp-pdf-ready', async (event) => {
    const anchor = event.target;
    const request = pdfRequests.get(anchor);
    const payload = event.detail;
    if (!request || request.sending || payload?.jobId !== request.jobId || !document.contains(anchor)) return;
    request.sending = true;
    const finish = (response) => {
      clearTimeout(request.timer); pdfRequests.delete(anchor); delete anchor.dataset.coderzWhatsappJob;
      anchor.dispatchEvent(new CustomEvent('coderz-whatsapp-pdf-result', { detail: { jobId: request.jobId, ...response } }));
    };
    if (!await request.copied) { finish({ ok: false, error: 'Unable to copy the draft message. Keep the CRM active and try again.' }); return; }
    try {
      chrome.runtime.sendMessage({ type: 'CODERZ_WHATSAPP_PREPARE_PDF', url: request.url, filename: payload.filename, base64: payload.base64 }, (response) => {
        const error = chrome.runtime.lastError;
        finish(error ? { ok: false, error: 'The helper disconnected. Refresh the CRM and review WhatsApp before trying again.' } : response || { ok: false, error: 'The helper did not confirm the PDF draft.' });
      });
    } catch { finish({ ok: false, error: 'Reload the helper extension and refresh the CRM, then try again.' }); }
  });
  const markReady = () => { if (document.documentElement) { document.documentElement.dataset.coderzWhatsappHelper = 'ready'; document.documentElement.dataset.coderzWhatsappPdf = 'ready'; } };
  markReady();
  document.addEventListener('DOMContentLoaded', markReady, { once: true });
})();
