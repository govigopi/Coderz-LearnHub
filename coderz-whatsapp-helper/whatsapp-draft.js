(() => {
  if (location.origin !== 'https://web.whatsapp.com' || window.top !== window) return;
  const launch = new URL(location.href);
  const documentNonce = crypto.randomUUID();
  let token = '';
  const phone = launch.searchParams.get('phone');
  const message = launch.searchParams.get('text');
  let running = false;
  const normalize = (value) => String(value || '').replace(/[\u200B-\u200D\uFEFF]/g, '').replace(/\s+/g, ' ').trim();
  const visible = (element) => element && element.getClientRects().length && getComputedStyle(element).visibility !== 'hidden';
  async function wait(find, label, timeout = 20000) {
    const until = Date.now() + timeout;
    while (Date.now() < until) { const value = find(); if (value) return value; await new Promise((resolve) => setTimeout(resolve, 200)); }
    throw new Error(label);
  }
  function editorText(element) { return element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement ? element.value : element.innerText; }
  async function setText(element, text, label) {
    if (!element.isConnected) throw new Error(`${label} is no longer open.`);
    // WhatsApp may already move the prepared message into the document caption.
    // Preserve a matching caption; rewriting it can fail in the controlled editor.
    if (normalize(editorText(element)) === normalize(text)) {
      await new Promise((resolve) => setTimeout(resolve, 150));
      if (element.isConnected && normalize(editorText(element)) === normalize(text)) return;
      throw new Error(`${label} changed while being verified. Review it manually.`);
    }
    element.focus();
    if (element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement) {
      const prototype = element instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
      Object.getOwnPropertyDescriptor(prototype, 'value').set.call(element, text);
      element.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: text ? 'insertText' : 'deleteContentBackward', data: text || null }));
    } else {
      const selectContents = () => {
        element.focus();
        const range = document.createRange(); range.selectNodeContents(element);
        const selection = window.getSelection(); selection.removeAllRanges(); selection.addRange(range);
        if (!selection.anchorNode || !element.contains(selection.anchorNode)) throw new Error(`${label} could not be selected safely.`);
      };
      if (normalize(editorText(element))) {
        selectContents();
        // insertText with an empty string can be a no-op in WhatsApp's editor.
        // Use an actual editing deletion, so its editor state receives the change.
        if (!document.execCommand('delete', false)) throw new Error(`${label} did not accept clearing the text.`);
        await wait(() => element.isConnected && !normalize(editorText(element)), `${label} could not be cleared.`, 2500);
      }
      if (text) {
        selectContents();
        if (!document.execCommand('insertText', false, text)) throw new Error(`${label} did not accept the draft text.`);
      }
    }
    await wait(() => element.isConnected && normalize(editorText(element)) === normalize(text), `${label} text could not be verified.`, 2500);
    // Let controlled editors process the input before checking that it persisted.
    await new Promise((resolve) => setTimeout(resolve, 150));
    if (!element.isConnected || normalize(editorText(element)) !== normalize(text)) throw new Error(`${label} reverted the draft text. Review it manually.`);
  }
  function captionEditor() {
    const candidates = document.querySelectorAll('[contenteditable="true"][role="textbox"], textarea, input[type="text"]');
    return [...candidates].find((element) => visible(element) && !element.closest('#main footer') && (/caption/i.test(element.getAttribute('aria-label') || '') || element.closest('[data-testid="media-caption-input-container"], [data-testid="media-editor"], [data-animate-modal-popup], [role="dialog"]')));
  }
  function documentInput() {
    const candidates = [...document.querySelectorAll('input[type="file"]')].filter((element) => {
      const accept = (element.getAttribute('accept') || '').toLowerCase().replace(/\s+/g, '');
      // An omitted/empty accept attribute is a generic document picker too.
      const types = accept.split(',');
      return !element.disabled && types.some((type) => ['', '*', '*/*', 'application/pdf', '.pdf', 'application/*'].includes(type));
    });
    return candidates.length === 1 ? candidates[0] : null;
  }
  function contactIdentity(main) {
    const header = main.querySelector('header');
    const title = header?.querySelector('[data-testid="conversation-info-header-chat-title"], span[title]');
    return title?.getAttribute('title') || title?.textContent?.trim() || header?.innerText?.trim().split('\n')[0];
  }
  async function prepare(file) {
    await wait(() => document.body, 'WhatsApp did not finish loading.');
    const { main } = await wait(() => {
      const main = document.querySelector('#main');
      const composer = main?.querySelector('footer [contenteditable="true"][role="textbox"]');
      return visible(composer) && contactIdentity(main) && normalize(editorText(composer)) === normalize(message) ? { main, composer } : null;
    }, 'The student chat and prepared message were not confirmed. Check login, phone number and WhatsApp layout.', 45000);
    const identity = contactIdentity(main);
    const checkRecipient = () => { if (!main.isConnected || contactIdentity(main) !== identity) throw new Error('The selected chat changed. Review the recipient before retrying.'); };
    if (captionEditor()) throw new Error('An attachment preview is already open. Finish or cancel it before trying again.');
    checkRecipient();
    const attachIcon = main.querySelector('footer [data-icon="plus-rounded"], footer [data-icon="plus"], footer [data-icon="clip"], footer [data-icon="attach-menu-plus"]');
    const attach = attachIcon?.closest('button, [role="button"]') || [...main.querySelectorAll('footer button, footer [role="button"]')].find((element) => /^(attach|attach file|add attachment)$/i.test(element.getAttribute('aria-label') || ''));
    if (!attach) throw new Error('The WhatsApp attachment control was not found. Its layout may have changed.');
    attach.click();
    // Menus can animate in late and some WhatsApp versions use plain list items.
    const control = await wait(() => {
      const input = documentInput();
      if (input) return { input };
      const labels = [...document.querySelectorAll('[role="menuitem"], [role="button"], button, li, span, [aria-label]')];
      const label = labels.find((element) => visible(element) && !element.closest('#side, #pane-side, header, [data-id], [data-testid="msg-container"]') && /^(document|documents)$/i.test(normalize(element.getAttribute('aria-label') || element.textContent)));
      const item = label?.closest('[role="menuitem"], [role="button"], button, li') || label;
      return item ? { item } : null;
    }, 'The WhatsApp Document control was not found. Open the paperclip menu and attach the downloaded PDF manually.', 8000);
    let input = control.input;
    if (!input) {
      checkRecipient(); control.item.click();
      input = await wait(documentInput, 'The document file input was not found.');
    }
    checkRecipient();
    const binary = atob(file.base64);
    const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
    if (!binary.startsWith('%PDF-')) throw new Error('The file is not a PDF.');
    const transfer = new DataTransfer();
    transfer.items.add(new File([bytes], file.filename, { type: 'application/pdf' }));
    // Do not edit the chat composer: controlled editors can reject clearing it.
    // Attach first, then prepare only the document caption.
    checkRecipient();
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'files').set.call(input, transfer.files);
    input.dispatchEvent(new Event('change', { bubbles: true }));
    const caption = await wait(captionEditor, 'WhatsApp did not open a caption-enabled document preview. Review the draft before retrying.', 15000);
    checkRecipient();
    if (normalize(editorText(caption)) && normalize(editorText(caption)) !== normalize(message)) throw new Error('The attachment already has a different caption. Review it manually.');
    await setText(caption, message, 'WhatsApp document caption');
    checkRecipient();
    const preview = caption.closest('[role="dialog"], [data-animate-modal-popup], [data-testid="media-editor"]') || caption.parentElement?.parentElement;
    if (!preview?.textContent.includes(file.filename)) throw new Error('The document filename could not be confirmed. Review the preview manually.');
    return { ok: true, prepared: true };
  }
  chrome.runtime.onMessage.addListener((request, sender, respond) => {
    if (sender.id !== chrome.runtime.id || sender.tab) return false;
    if (request?.type === 'CODERZ_WA_DOCUMENT_ID') { respond({ documentNonce }); return false; }
    if (!phone || !message || request?.phone !== phone || request.text !== message) return false;
    if (request.type === 'CODERZ_WA_DOCUMENT_CONTEXT') {
      if (typeof request.token !== 'string' || !request.token || (token && token !== request.token)) return false;
      token = request.token; respond({ ok: true, documentNonce }); return false;
    }
    if (!token || request.token !== token || request.documentNonce !== documentNonce) return false;
    if (request.type !== 'CODERZ_WA_PREPARE_PDF' || running) return false;
    running = true;
    prepare(request).then(respond, (error) => {
      const detail = `${error.message} No message was sent automatically. Review any open preview before retrying.`;
      respond({ ok: false, error: detail });
    }).finally(() => { running = false; });
    return true;
  });
})();
