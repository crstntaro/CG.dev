/* ===========================================================
   templates.js — SVG icons, inline logo, paper renderer
   =========================================================== */

/* inline logo so it inherits page font (Poppins) + currentColor */
function logoSVG(cls=''){
  return `<svg class="logo ${cls}" viewBox="0 0 268 72" xmlns="http://www.w3.org/2000/svg" aria-label="CG.dev">
    <defs><linearGradient id="lg-red" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#f2705c"/><stop offset="1" stop-color="#e85440"/></linearGradient></defs>
    <rect x="6" y="8" width="56" height="56" rx="16" fill="#1b1b1f"/>
    <circle cx="50.5" cy="19.5" r="3.4" fill="url(#lg-red)"/>
    <text x="34" y="48" text-anchor="middle" font-family="Poppins,'Segoe UI',sans-serif" font-size="26" font-weight="700" letter-spacing="-1" fill="#fff">CG</text>
    <text x="78" y="48" font-family="Poppins,'Segoe UI',sans-serif" font-size="34" font-weight="700" letter-spacing="-1" fill="currentColor">CG</text>
    <circle cx="142" cy="46" r="4" fill="url(#lg-red)"/>
    <text x="152" y="48" font-family="Poppins,'Segoe UI',sans-serif" font-size="34" font-weight="500" letter-spacing="-1" fill="currentColor" opacity="0.78">dev</text>
  </svg>`;
}

const ICON = {
  quotation:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 14l2 2 4-4"/><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/></svg>',
  invoice:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M12 17V11"/><path d="M9.5 12.5c0-.8.7-1.5 2.5-1.5s2.5.6 2.5 1.4-1 1.1-2.5 1.6-2.5.8-2.5 1.6.7 1.4 2.5 1.4 2.5-.7 2.5-1.5"/></svg>',
  proposal:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>',
  arrow:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
  search:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/></svg>',
  plus:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14M5 12h14"/></svg>',
  trash:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2m2 0v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/></svg>',
  copy:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>',
  edit:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>',
  pdf:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12m0 0 4-4m-4 4-4-4"/><path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/></svg>',
  save:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><path d="M17 21v-8H7v8M7 3v5h8"/></svg>',
  back:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 12H5M11 18l-6-6 6-6"/></svg>',
  check:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>',
  user:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>',
  doc:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/></svg>',
  list:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/></svg>',
  gear:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>',
  download:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/></svg>',
  upload:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12"/></svg>',
  sound:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H2v6h4l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M19 5a9 9 0 0 1 0 14"/></svg>',
  mute:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H2v6h4l5 4z"/><path d="m23 9-6 6M17 9l6 6"/></svg>'
};

/* ===================== PAPER RENDERER ===================== */
function renderPaper(doc){
  const t   = DOC_TYPES[doc.type];
  const cur = doc.currency || Store.getSettings().currency;
  const T   = computeTotals(doc);
  const from = doc.from || {};
  const cl   = doc.client || {};

  const fromLines = [from.email, from.phone, from.social, from.address]
    .filter(Boolean).map(esc).join('<br>');
  const clientLines = [cl.company, cl.email, cl.phone, cl.address]
    .filter(Boolean).map(esc).join('<br>');

  const hasItems = (doc.items||[]).some(it => it.desc || it.qty || it.price);
  const itemsRows = (doc.items||[]).filter(it => it.desc || it.qty || it.price).map(it=>{
    const amt = (Number(it.qty)||0)*(Number(it.price)||0);
    return `<tr>
      <td class="desc">${esc(it.desc)||'—'}</td>
      <td class="r">${Number(it.qty)||0}</td>
      <td class="r">${fmtMoney(it.price,cur)}</td>
      <td class="r">${fmtMoney(amt,cur)}</td>
    </tr>`;
  }).join('');

  const itemsTable = hasItems ? `
    <table class="p-table">
      <thead><tr>
        <th>Description</th><th class="r">Qty</th><th class="r">Rate</th><th class="r">Amount</th>
      </tr></thead>
      <tbody>${itemsRows}</tbody>
    </table>
    <div class="p-totals"><div class="box">
      <div class="line"><span>Subtotal</span><b>${fmtMoney(T.sub,cur)}</b></div>
      ${T.discount>0?`<div class="line"><span>Discount${doc.discountType==='percent'?` (${doc.discount}%)`:''}</span><b>−${fmtMoney(T.discount,cur)}</b></div>`:''}
      ${T.tax>0?`<div class="line"><span>Tax (${doc.taxRate}%)</span><b>${fmtMoney(T.tax,cur)}</b></div>`:''}
      <div class="grand"><span class="gl">${doc.type==='invoice'?'Amount Due':'Total'}</span><span class="gv">${fmtMoney(T.total,cur)}</span></div>
    </div></div>` : '';

  const sections = (doc.sections||[]).filter(s => s.heading || s.body);
  const sectionsHTML = sections.length ? `
    <div class="p-sections">
      ${sections.map(s=>`<div class="sec"><h4>${esc(s.heading)||'Section'}</h4><p>${esc(s.body)}</p></div>`).join('')}
    </div>` : '';

  const notesHTML = (doc.notes || doc.terms || doc.payInfo) ? `
    <div class="p-notes">
      ${doc.payInfo?`<div class="nblk"><div class="lbl">Payment Details</div><p>${esc(doc.payInfo)}</p></div>`:''}
      ${doc.notes?`<div class="nblk"><div class="lbl">Notes</div><p>${esc(doc.notes)}</p></div>`:''}
      ${doc.terms?`<div class="nblk"><div class="lbl">Terms &amp; Conditions</div><p>${esc(doc.terms)}</p></div>`:''}
    </div>` : '';

  const badgeColor = {
    draft:'background:#f1efe9;color:#8a857d', sent:'background:#eaf0fa;color:#3a64a8',
    accepted:'background:#e9f3ee;color:#2f8d57', paid:'background:#e9f3ee;color:#2f8d57',
    declined:'background:#fbe9e5;color:#c63d2c', overdue:'background:#fbe9e5;color:#c63d2c'
  }[doc.status] || 'background:#f1efe9;color:#8a857d';

  return `<div class="paper">
    <div class="p-accent"></div>
    <div class="paper-pad">
      <div class="p-top">
        <div class="p-brand">
          ${logoSVG()}
          <div class="from-name">${esc(from.name)||'Cristian Gannaban'}${from.business?` · ${esc(from.business)}`:''}</div>
          <div class="from-line">${fromLines}</div>
        </div>
        <div class="p-doc">
          <div class="p-title">${doc.type==='proposal' && doc.title ? esc(doc.title) : t.title}</div>
          <div class="p-num">${esc(doc.number)||''}</div>
          <div class="p-badge-wrap"><span class="p-badge" style="${badgeColor}">${esc(doc.status||'draft')}</span></div>
        </div>
      </div>

      <div class="p-meta">
        <div class="blk">
          <div class="lbl">Billed To</div>
          <div class="billto">${esc(cl.name)||'Client name'}</div>
          <div class="billto-line">${clientLines}</div>
        </div>
        <div class="blk dates" style="text-align:right;max-width:200px">
          <div><span class="lbl" style="display:inline">Issued</span> &nbsp;<b>${fmtDate(doc.issueDate)}</b></div>
          <div><span class="lbl" style="display:inline">${esc(t.dateLabel)}</span> &nbsp;<b>${fmtDate(doc.dueDate)}</b></div>
          <div><span class="lbl" style="display:inline">Currency</span> &nbsp;<b>${esc(cur.code)}</b></div>
        </div>
      </div>

      ${doc.intro?`<p style="font-size:13.5px;color:#555;line-height:1.7;margin:0 0 24px;white-space:pre-wrap">${esc(doc.intro)}</p>`:''}
      ${sectionsHTML}
      ${itemsTable}
      ${notesHTML}

      <div class="p-foot">
        <div>Thank you for working with ${esc(from.business||from.name||'CG.dev')}.</div>
      </div>
    </div>
  </div>`;
}
