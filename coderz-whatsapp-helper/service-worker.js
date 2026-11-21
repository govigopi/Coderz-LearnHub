importScripts('config.js');
const allowedOrigins = new Set(globalThis.CoderzWhatsAppConfig.allowedCrmOrigins);
let pendingOpen = Promise.resolve();

function allowedSender(sender) {
  try {
    return sender.id === chrome.runtime.id && sender.frameId === 0 &&
      Number.isInteger(sender.tab?.id) && Number.isInteger(sender.tab?.windowId) && !sender.tab.incognito &&
      allowedOrigins.has(new URL(sender.url).origin) &&
      (!sender.tab.url || allowedOrigins.has(new URL(sender.tab.url).origin));
  } catch { return false; }
}
function targetUrl(value) {
  if (typeof value !== 'string' || value.length > 24000) throw new Error('Invalid request');
  const url = new URL(value);
  if (url.origin !== 'https://web.whatsapp.com' || url.pathname !== '/send' || url.username || url.password || url.hash) throw new Error('Invalid target');
  if ([...url.searchParams.keys()].some((key) => !['text', 'phone'].includes(key))) throw new Error('Invalid parameters');
  if (url.searchParams.getAll('text').length !== 1 || url.searchParams.getAll('phone').length > 1) throw new Error('Repeated parameters');
  const text = url.searchParams.get('text');
  const phone = url.searchParams.get('phone');
  if (!text || text.length > 6000 || (phone !== null && !/^[1-9][0-9]{6,14}$/.test(phone))) throw new Error('Invalid message');
  const result = new URL('https://web.whatsapp.com/send');
  if (phone) result.searchParams.set('phone', phone);
  result.searchParams.set('text', text);
  return result.href;
}
function chooseTab(tabs, source) {
  return tabs.filter((tab) => Number.isInteger(tab.id) && !tab.incognito && (tab.url || tab.pendingUrl || '').startsWith('https://web.whatsapp.com/'))
    .sort((a, b) => Number(b.windowId === source.windowId) - Number(a.windowId === source.windowId) || Number(Boolean(b.active)) - Number(Boolean(a.active)) || (b.lastAccessed || 0) - (a.lastAccessed || 0))[0];
}
async function activate(tab) {
  // Focus only: changing the URL reloads WhatsApp and interrupts the current chat.
  await chrome.tabs.update(tab.id, { active: true });
  const window = await chrome.windows.get(tab.windowId);
  await chrome.windows.update(tab.windowId, { focused: true, ...(window.state === 'minimized' ? { state: 'normal' } : {}) });
}
async function openTarget(url, source, direct = false) {
  let tab = chooseTab(await chrome.tabs.query({ url: 'https://web.whatsapp.com/*' }), source);
  if (tab) {
    try { if (direct) await chrome.tabs.update(tab.id, { url, active: true }); await activate(tab); return { ok: true, reused: true }; }
    catch {
      // The user may close the chosen tab between querying and activating it.
      tab = chooseTab(await chrome.tabs.query({ url: 'https://web.whatsapp.com/*' }), source);
      if (tab) { if (direct) await chrome.tabs.update(tab.id, { url, active: true }); await activate(tab); return { ok: true, reused: true }; }
    }
  }
  await chrome.tabs.create({ url, active: true, windowId: source.windowId });
  return { ok: true, reused: false };
}
function pdfPayload(message) {
  const maxBytes = 8 * 1024 * 1024;
  if (typeof message.filename !== 'string' || !/^[a-zA-Z0-9_. -]{1,116}\.pdf$/.test(message.filename)) throw new Error('Invalid filename');
  if (typeof message.base64 !== 'string' || message.base64.length > Math.ceil(maxBytes / 3) * 4 || !/^[A-Za-z0-9+/]+={0,2}$/.test(message.base64) || !atob(message.base64.slice(0, 12)).startsWith('%PDF-')) throw new Error('Invalid PDF');
  return { filename: message.filename, base64: message.base64 };
}
async function preparePdf(url, source, file) {
  const target = new URL(url);
  const phone = target.searchParams.get('phone');
  if (!phone) throw new Error('A student phone number is required.');
  const token = crypto.randomUUID();
  let tab = chooseTab(await chrome.tabs.query({ url: 'https://web.whatsapp.com/*' }), source);
  const reused = Boolean(tab);
  let previousDocument;
  if (tab) { try { previousDocument = (await chrome.tabs.sendMessage(tab.id, { type: 'CODERZ_WA_DOCUMENT_ID' }, { frameId: 0 }))?.documentNonce; } catch {} }
  if (tab) {
    // PDF drafting explicitly opens the intended student's chat, unlike text-only focus.
    await chrome.tabs.update(tab.id, { url: target.href, active: true });
    await activate(tab);
  } else tab = await chrome.tabs.create({ url: target.href, active: true, windowId: source.windowId });
  const context = { token, phone, text: target.searchParams.get('text') };
  const until = Date.now() + 20000;
  while (Date.now() < until) {
    let ready;
    try { ready = await chrome.tabs.sendMessage(tab.id, { type: 'CODERZ_WA_DOCUMENT_CONTEXT', ...context }, { frameId: 0 }); } catch {}
    if (ready?.ok && typeof ready.documentNonce === 'string' && ready.documentNonce !== previousDocument) {
      const result = await chrome.tabs.sendMessage(tab.id, { type: 'CODERZ_WA_PREPARE_PDF', ...context, documentNonce: ready.documentNonce, ...file }, { frameId: 0 });
      return { ...result, reused };
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  return { ok: false, error: 'WhatsApp did not load the PDF helper. Reload the extension, check WhatsApp login and try again. No message was sent automatically.' };
}
chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (!allowedSender(sender) || !['CODERZ_WHATSAPP_OPEN', 'CODERZ_WHATSAPP_PREPARE_PDF'].includes(message?.type)) {
    respond({ ok: false, error: 'This request is not allowed.' }); return false;
  }
  let url, file;
  try { url = targetUrl(message.url); if (message.direct === true && !new URL(url).searchParams.get('phone')) throw new Error('Missing recipient'); if (message.type === 'CODERZ_WHATSAPP_PREPARE_PDF') { file = pdfPayload(message); if (!new URL(url).searchParams.get('phone')) throw new Error('Missing recipient'); } }
  catch { respond({ ok: false, error: 'The WhatsApp link is invalid.' }); return false; }
  // Serialize rapid clicks so two requests cannot both create a new tab.
  const task = pendingOpen.catch(() => {}).then(() => file ? preparePdf(url, sender.tab, file) : openTarget(url, sender.tab, message.direct === true));
  pendingOpen = task.catch(() => {});
  task.then(respond, (error) => respond({ ok: false, error: 'Unable to prepare WhatsApp: ' + error.message + '. Reload the helper and refresh the CRM before retrying.' }));
  return true;
});
