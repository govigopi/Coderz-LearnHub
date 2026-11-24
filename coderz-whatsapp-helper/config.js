// Only these CRM origins may ask the helper to reuse a WhatsApp tab.
// Add an exact HTTPS production origin here and its matching manifest pattern when deployed.
globalThis.CoderzWhatsAppConfig = Object.freeze({
  allowedCrmOrigins: Object.freeze(['http://localhost:5173', 'http://127.0.0.1:5173', 'http://localhost:5174', 'http://127.0.0.1:5174', 'https://coderz-mangement-app.vercel.app', 'https://coderz-learnhub.vercel.app']),
});
