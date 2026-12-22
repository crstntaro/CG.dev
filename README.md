# CG.dev — Document studio

A working document desk for Cristian Gannaban’s freelance work. The interface keeps the portfolio’s self-hosted Zen typography and considered layout, with a distinct ink, sage, and cool-paper palette. Quotations, proposals, and invoices follow a four-step flow: **People → Scope → Details → Review**.

## Use it

The original [CG.dev address](https://crstntaro.github.io/CG.dev/) opens the owner-only [private workspace](https://taro-private-workspaces.meanderinghero5.chatgpt.site/login?app=cg). The working application is served by a protected backend with a server-verified login. GitHub Pages contains only the sign-in and browser-record transfer entry. No password, password verifier, session secret, client documents or private profile is included in this public repository.

If this browser has old saved work, choose **Sign in & move my work** at the original address. The transfer opens the protected site, requires successful sign-in and validates both window origins and a random nonce. Existing destination records win conflicts; the originals remain saved. An authenticated backup download is also available.

Documents still stay on the current browser; use the app's backup export to move between devices. The animated login is shared with Taro, and either app can sign out the server session for both. The portfolio shows screenshot previews only.

For local development, `npm start` serves the public entry at <http://127.0.0.1:4395/CG.dev/>. Full private application hosting and account secrets are maintained separately in the owner-only Sites project.

## What works

- Create, edit, duplicate, search, filter, and delete all three document types.
- Guided client details, line items, discount/tax adjustments, dates, currencies, issuer details, notes, and terms.
- Proposal introductions and editable sections for scope, timeline, or other project details.
- Live A4 preview and browser **Print / save PDF**, with pagination for longer proposals. Incomplete drafts can be saved; PDF export checks the client, line items, dates, and issuer first.
- Convert a quotation or proposal into a separate draft invoice without altering the original.
- Edit a reusable brand profile. Existing documents keep a snapshot of their issuer details.
- Recover unfinished edits after a reload, with save/discard controls before leaving the editor.
- Download JSON backups and restore validated backups, including the earlier `{settings, docs, exportedAt}` format. Restore merges documents and keeps existing copies on ID/number conflicts. Importing the backup’s profile is optional.
- Track the most recent 200 workspace actions. Paid/sent/etc. are manual tracking states; sent invoices past their due date display as overdue.
- Use keyboard-accessible dialogs, responsive navigation, mobile edit/preview controls, and reduced-motion settings.

## Where your data lives

Documents, profile, and activity use the browser’s `localStorage` under `cgdev.workspace.v2`. An unfinished editing session uses `cgdev.recovery.v2`. Documents are **not uploaded to GitHub or a server**. Hosting the code does not publish saved documents.

The hosted workspace requires sign-in; documents are stored in a **device-local workspace**. Browser storage is accessible to someone using the same browser profile and to scripts on the same origin; it is not an encrypted vault. Clearing browser data, using a private window, or changing browsers/devices can remove or separate records. Download backups regularly and store them privately; they contain client details. Cross-device transfer uses backup/restore.

The previous release required a configured Supabase account and otherwise stopped at sign-in. The editor continues to use browser-local document storage. It does not read, modify, delete, or sync previous cloud records. The previous owner-only database schema is retained in `supabase/schema.sql` for a future cloud integration; it is not used by the new app. Import an existing JSON backup to bring old documents into this workspace. A legacy local brand profile is migrated when available.

No email is sent and no payment is processed. A PDF opens the browser print dialog; choose **Save as PDF** and select A4 if needed. Currency changes relabel values rather than perform exchange-rate conversion. Totals are grouped by currency in the library. Rounding uses each currency’s minor units, discounts are capped at the subtotal, and tax follows the discount.

## Reliability and validation

```sh
npm run check
npm test
```

The Node tests cover persistence, money rounding, failed writes, stale tabs, document conversion, numbering after deletion/import, issuer snapshots, backup validation, atomic imports, and draft recovery. Writes commit to storage before replacing in-memory state. A stale tab cannot overwrite a newer saved revision. Malformed imports are checked in full before changes are committed. The browser import limit is 10 MB; the workspace limit is 2,000 documents, with 200 line items and 50 proposal sections per document. Actual capacity also depends on the browser’s storage quota.

Rendered workflows are also checked in Chromium at desktop, 390px, and 360px widths, including PDF pagination, backup download/restore, simulated quota errors, and draft recovery.

## Structure

| File | Purpose |
| --- | --- |
| `index.html` | Welcome page, workspace shell, and shared dialog |
| `assets/js/studio.js` | Navigation, library, profile, editing actions, and backup UI |
| `assets/js/editor.js` | Guided editor and data collection |
| `assets/js/welcome.js` | Interactive public document examples and selected-type entry |
| `assets/js/model.js` | Document validation, dates, currency math, and numbering |
| `assets/js/workspace.js` | Atomic persistence, activity, recovery, and backup merge |
| `assets/js/paper.js` | Escaped document rendering and icons |
| `assets/css/studio.css` | Portfolio-inspired responsive interface |
| `assets/css/welcome.css` | Paper-toned document workbench entrance |
| `assets/css/document.css` | Document preview and print layout |
| `scripts/serve.mjs` | Loopback-only local static server |

Fonts are served locally. Attribution and SIL OFL licenses are retained in `assets/fonts/` and [THIRD-PARTY.md](THIRD-PARTY.md).
