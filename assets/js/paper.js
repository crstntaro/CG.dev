import { TYPES, esc, money, dateLabel, totals, statusOf } from './model.js';
const svg = paths => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
export const ICON = {
  quotation: svg('<path d="M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8z"/><path d="M14 3v5h5M8 12h8M8 16h5"/>'),
  invoice: svg('<path d="M5 3h14v18l-3-2-4 2-4-2-3 2zM9 7h6M9 11h6M9 15h3"/>'),
  proposal: svg('<path d="M3 4h6a3 3 0 0 1 3 3v14a3 3 0 0 0-3-3H3zM21 4h-6a3 3 0 0 0-3 3v14a3 3 0 0 1 3-3h6z"/>'),
  arrow: svg('<path d="M5 12h14M13 6l6 6-6 6"/>'), back: svg('<path d="M19 12H5m6-6-6 6 6 6"/>'),
  grid: svg('<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>'),
  edit: svg('<path d="m15 4 5 5M4 20l5-1L20 8a2 2 0 0 0-5-5L4 14z"/>'),
  settings: svg('<circle cx="12" cy="12" r="3"/><path d="m10 3-.6 2.2-2 .9L5 5.5 3 9l1.7 1.6v2.8L3 15l2 3.5 2.4-.6 2 .9.6 2.2h4l.6-2.2 2-.9 2.4.6 2-3.5-1.7-1.6v-2.8L21 9l-2-3.5-2.4.6-2-.9L14 3z"/>'),
  plus: svg('<path d="M12 5v14M5 12h14"/>'), close: svg('<path d="m6 6 12 12M18 6 6 18"/>'),
  search: svg('<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>'),
  download: svg('<path d="M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5"/>'), upload: svg('<path d="M12 16V4m-5 5 5-5 5 5M4 15v5h16v-5"/>'),
  clock: svg('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
  device: svg('<rect x="3" y="4" width="18" height="13" rx="2"/><path d="M8 21h8m-4-4v4"/>'),
  check: svg('<path d="m5 12 4 4L19 6"/>'), copy: svg('<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M16 8V3H3v13h5"/>'),
  trash: svg('<path d="M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7"/>'),
  more: svg('<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>'),
  print: svg('<path d="M7 8V3h10v5M7 16H4V9h16v7h-3M7 13h10v8H7zM17 11h.01"/>'),
  menu: svg('<path d="M4 6h16M4 12h16M4 18h16"/>'), info: svg('<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7h.01"/>'), save: svg('<path d="M4 3h13l3 3v15H4zM8 3v6h8V3M8 21v-8h8v8"/>'),
};
export function renderPaper(doc) {
  const t = TYPES[doc.type], amount = totals(doc), from = doc.from, client = doc.client;
  const lines = values => values.filter(Boolean).map(esc).join('<br>');
  return `<article class="document-paper" aria-label="${t.label} preview">
    <div class="document-pad"><header class="document-header"><div class="document-brand"><div class="document-wordmark">${esc(from.business || from.name || 'Your studio')}<span>↗</span></div><div class="document-contact"><strong>${esc(from.name)}</strong>${lines([from.email, from.phone, from.social, from.address])}</div></div><div class="document-kind"><span>${t.label}</span><b>${esc(doc.number)}</b><span class="document-status">${esc(statusOf(doc))}</span></div></header>
    <div class="document-divider"></div><div class="document-client"><div><span class="document-label">${doc.type === 'invoice' ? 'Billed to' : 'Prepared for'}</span><h2>${esc(client.name) || 'Your client'}</h2><p>${lines([client.company, client.email, client.phone, client.address])}</p></div><dl><div><dt>Issued</dt><dd>${dateLabel(doc.issueDate)}</dd></div><div><dt>${t.dateLabel}</dt><dd>${dateLabel(doc.dueDate)}</dd></div><div><dt>Currency</dt><dd>${esc(doc.currency.code)}</dd></div></dl></div>
    ${doc.type === 'proposal' ? `<div class="document-proposal"><h1>${esc(doc.title) || 'Project proposal'}</h1>${doc.intro ? `<p>${esc(doc.intro)}</p>` : ''}${doc.sections.filter(s => s.heading || s.body).map(s => `<section><h2>${esc(s.heading) || 'Project details'}</h2><p>${esc(s.body)}</p></section>`).join('')}</div>` : ''}
    <table class="document-items"><colgroup><col style="width:49%"><col style="width:10%"><col style="width:20%"><col style="width:21%"></colgroup><thead><tr><th scope="col">${doc.type === 'proposal' ? 'The investment' : 'Description'}</th><th scope="col">Qty</th><th scope="col">Rate</th><th scope="col">Amount</th></tr></thead><tbody>${doc.items.map((item, index) => `<tr><td>${esc(item.desc) || '<span class="document-placeholder">Description of your work</span>'}</td><td>${esc(item.qty)}</td><td>${money(item.price, doc.currency)}</td><td>${money(amount.lines[index], doc.currency)}</td></tr>`).join('')}</tbody></table>
    <div class="document-totals"><div><dl><div><dt>Subtotal</dt><dd>${money(amount.sub, doc.currency)}</dd></div>${amount.discount ? `<div><dt>Discount${doc.discountType === 'percent' ? ` (${esc(doc.discount)}%)` : ''}</dt><dd>−${money(amount.discount, doc.currency)}</dd></div>` : ''}${amount.tax ? `<div><dt>Tax (${esc(doc.taxRate)}%)</dt><dd>${money(amount.tax, doc.currency)}</dd></div>` : ''}</dl><div class="document-grand"><span>${doc.type === 'invoice' && doc.status !== 'paid' ? 'Amount due' : 'Total'}</span><strong>${money(amount.total, doc.currency)}</strong></div></div></div>
    <div class="document-notes">${[['Payment details', doc.payInfo], ['A note for you', doc.notes], ['Terms & conditions', doc.terms]].filter(([, value]) => value).map(([label, value]) => `<section><h2>${label}</h2><p>${esc(value)}</p></section>`).join('')}</div><footer class="document-footer"><span>Thank you for working with ${esc(from.business || from.name || 'us')}.</span><span>${esc(doc.number)}</span></footer></div>
  </article>`;
}
