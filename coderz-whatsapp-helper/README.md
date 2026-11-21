# Coderz WhatsApp Helper 2.1.0

## Install or update
1. Open chrome://extensions and enable Developer mode.
2. Load unpacked: select this folder. If already installed from this folder, click Reload on its card instead.
3. If installed from an extracted ZIP, replace those files with the updated package first, or load this folder instead. Keep only one copy enabled.
4. Refresh the CRM tab. Use the same normal Chrome profile as WhatsApp Web.

## Bills and certificates
Click **Open WhatsApp Web** in Internship student communication. The CRM downloads its authenticated PDF and passes only the document and draft message to the helper. The helper reuses the WhatsApp tab (or creates one), opens the student's phone-number chat, attaches the PDF, and fills its caption. This flow may reload WhatsApp. Finish existing unsent drafts before starting.

Check the recipient, document and caption, then press **Send yourself**. The helper never presses Send. Preparation status and errors appear in the CRM; no green or red banners are added to WhatsApp. If a preview is open after an error, review or cancel it before retrying. Download PDF for sharing remains available as a fallback.

## Form links and application messages
The helper copies the message and focuses the existing WhatsApp tab without reloading. Select the student chat and paste with Ctrl+V. If no tab exists it opens one.

## Access and limitations
The allowed app origins are http://localhost:5173, http://127.0.0.1:5173, http://localhost:5174, http://127.0.0.1:5174 and https://coderz-mangement-app.vercel.app. Other origins are rejected. No API keys are required. Host access is limited to web.whatsapp.com; clipboard permission is write-only.

The WhatsApp content script checks the current header, prefilled composer, and attachment controls locally. It does not scan message history. PDF bytes are passed in memory, with no helper storage. WhatsApp can upload the document while preparing its preview; delivery requires your Send action.

This is best-effort browser interface automation, not an official WhatsApp integration. Interface/language changes, unsupported numbers, or a slow login can prevent drafting. It stops when the expected chat context or controls cannot be confirmed. Always review the recipient. Only a disposable mocked WhatsApp interface is tested automatically; verify a test student's real draft before regular use.

PDFs must have a .pdf filename and be at most 8 MB. Email setup remains separate.

Version 2.0.6 attaches the PDF before preparing its caption and never edits the chat composer. The original prefilled text may remain as an unsent draft after the document is sent; discard it if you do not want a separate text message. WhatsApp status banners are disabled. This supersedes the earlier composer-clearing approach.

## Enquiry follow-ups (2.0.8)
Click Open WhatsApp in Enquiries to open the student phone-number chat with the personalized message. The helper navigates and reuses the existing WhatsApp tab, so finish unsent drafts first. Review the recipient and message and press Send yourself. Edit message opens an optional preview. Reload this extension and refresh the CRM after updating.

Version 2.0.8 adds the exact hosted CRM origin for receipt, certificate and offer-letter PDF drafts. Reload the extension and refresh both CRM and WhatsApp tabs after updating.

## LearnHub integration (2.1.0)

This compatible copy supports LearnHub on http://localhost:5173 and http://127.0.0.1:5173 in addition to the existing CRM origins. It preserves the CRM PDF workflows. Install only one copy: either update the existing installation to this combined folder, or disable the old extension before loading this one. Files in your other app are unchanged.

In LearnHub, Admin > WhatsApp contains the message templates, login URL, app name and optional Play Store listing. Under Students, register with consent and Prepare login details enabled, or choose Login details / WhatsApp reminder later. Review/edit the draft and press Open WhatsApp Web. The helper reuses the WhatsApp tab and opens the intended phone-number chat. Finish any unsent draft before switching chats. Review the recipient and press Send yourself. Opening a draft does not prove sending or delivery.

Without the extension, Open WhatsApp Web still uses a normal prefilled link. WhatsApp app / mobile is available as a separate fallback. The Chrome extension does not run in a native mobile app. No WhatsApp API connection is needed. Template edits apply to newly prepared messages, not drafts already open in WhatsApp.

For a deployed LearnHub site, add its exact origin to config.js and its corresponding content_scripts.matches entry in manifest.json; reload the extension and refresh the app. No wildcard production origins are enabled. Extract the downloaded ZIP before using Load unpacked.
