/* ===========================================================
   app.js — views, landing transition, dashboard, editor
   =========================================================== */

const $  = (s, r=document) => r.querySelector(s);
const $$ = (s, r=document) => [...r.querySelectorAll(s)];

let current = null;   // doc being edited
let filter  = 'all';
let query   = '';

/* ===================== LANDING → DASHBOARD ===================== */
/* ---- real auth: Supabase email/password, gated by RLS server-side ---- */
function loginError(form, msg){
  window.SFX && SFX.play('deny');
  $('#loginErr').textContent = msg || 'ACCESS DENIED';
  form.classList.remove('shake'); void form.offsetWidth; form.classList.add('shake');
  $('#password').value = '';
  $('#password').focus();
}

async function startSession(){
  // load this user's data (Supabase RLS only returns their own rows), then enter
  await Store.init();
  window.SFX && SFX.play('confirm');
  enterApp();
  renderDashboard();
}

function initAuth(){
  const form = $('#loginForm');
  setTimeout(()=> $('#username').focus(), 400);

  if(!window.SB_READY){
    $('#loginErr').textContent = 'BACKEND NOT CONFIGURED — see assets/js/config.js';
    $('#loginBtn').disabled = true;
    return;
  }

  // resume an existing session if one is already stored
  sb.auth.getSession().then(async ({ data:{ session } })=>{
    if(session){ try{ await startSession(); }catch(e){ console.error(e); } }
  });

  form.addEventListener('submit', async e=>{
    e.preventDefault();
    const email = $('#username').value.trim(), pass = $('#password').value;
    if(!email || !pass){ return loginError(form, 'ENTER EMAIL + PASSWORD'); }
    $('#loginBtn').disabled = true;
    try{
      const { error } = await sb.auth.signInWithPassword({ email, password: pass });
      if(error){ return loginError(form, 'ACCESS DENIED'); }
      $('#loginErr').textContent = '';
      await startSession();
    }catch(err){
      console.error(err);
      loginError(form, 'CONNECTION ERROR');
    }finally{
      $('#loginBtn').disabled = false;
    }
  });
}

async function logout(){
  try{ await sb.auth.signOut(); }catch(e){ console.error(e); }
  Store.reset();
  location.reload();
}

function enterApp(){
  const landing = $('#landing'), app = $('#app');
  if(landing.dataset.entered) return;
  landing.dataset.entered = '1';
  window.SFX && SFX.play('warp');
  landing.classList.add('warp');           // fade/scale the UI as we fly in
  app.classList.remove('hidden');
  requestAnimationFrame(()=> requestAnimationFrame(()=> app.classList.add('ready')));
  const finish = ()=>{
    landing.classList.add('gone');
    setTimeout(()=>{ landing.style.display='none'; window.Landing3D && window.Landing3D.stop(); }, 600);
  };
  if(window.Landing3D && window.Landing3D.warp) window.Landing3D.warp(finish);   // 3D camera dolly
  else setTimeout(finish, 700);
}

/* ===================== ROUTER ===================== */
function show(view){
  $('#dashboard').classList.toggle('hidden', view!=='dashboard');
  $('#editor').classList.toggle('hidden', view!=='editor');
  window.scrollTo({top:0});
}

/* ===================== DASHBOARD ===================== */
function renderDashboard(){
  show('dashboard');
  const s = Store.getSettings();
  $('#crumb').innerHTML = `<b>Dashboard</b>`;

  let docs = Store.all();
  if(filter !== 'all') docs = docs.filter(d => d.type === filter);
  if(query){
    const q = query.toLowerCase();
    docs = docs.filter(d =>
      (d.number||'').toLowerCase().includes(q) ||
      (d.client?.name||'').toLowerCase().includes(q) ||
      (d.client?.company||'').toLowerCase().includes(q) ||
      (d.title||'').toLowerCase().includes(q));
  }

  $('#docCount').textContent = docs.length;

  const list = $('#doclist');
  if(!docs.length){
    list.innerHTML = `<div class="empty">${ICON.doc}
      <h3>No documents yet</h3>
      <p>Create your first quotation, invoice, or proposal above.</p></div>`;
    return;
  }

  list.innerHTML = docs.map(d=>{
    const cur = d.currency || s.currency;
    const T = computeTotals(d);
    const who = d.client?.name ? esc(d.client.name) : '<span style="color:var(--muted-2)">No client</span>';
    const company = d.client?.company ? ` · ${esc(d.client.company)}` : '';
    return `<div class="docrow" data-id="${d.id}">
      <div class="tic ic ${d.type}">${ICON[d.type]}</div>
      <div class="meta">
        <div class="num">${esc(d.number||'—')} <span class="type-tag">${DOC_TYPES[d.type].label}</span></div>
        <div class="who">${who}${company}</div>
      </div>
      <div><span class="badge ${d.status}">${esc(d.status||'draft')}</span></div>
      <div class="amt">${fmtMoney(T.total,cur)}</div>
      <div class="date">${fmtDate(d.issueDate)}</div>
      <div class="acts">
        <button class="btn icon sm" data-act="open"  title="Edit">${ICON.edit}</button>
        <button class="btn icon sm" data-act="copy"  title="Duplicate">${ICON.copy}</button>
        <button class="btn icon sm danger" data-act="del" title="Delete">${ICON.trash}</button>
      </div>
    </div>`;
  }).join('');
}

/* ===================== NEW / OPEN DOC ===================== */
async function blankDoc(type){
  const s = Store.getSettings();
  return {
    id: uid(), type,
    number: await nextNumber(type),
    status: 'draft',
    issueDate: todayISO(),
    dueDate: addDaysISO(type==='invoice'?14:30),
    currency: {...s.currency},
    from: {...s.from},
    client: { name:'', company:'', email:'', phone:'', address:'' },
    title: type==='proposal' ? 'Project Proposal' : '',
    intro: '',
    sections: type==='proposal'
      ? [{heading:'Overview', body:''},{heading:'Scope of Work', body:''},{heading:'Timeline', body:''}]
      : [],
    items: [{desc:'', qty:1, price:0}],
    taxRate: 0, discount: 0, discountType:'amount',
    payInfo: '', notes:'', terms:'',
    _isNew: true
  };
}

function openDoc(doc){
  current = doc;
  buildEditor(doc);
  show('editor');
  fitPaper();                       // scale preview now that the view is visible
  $('#crumb').innerHTML = `<span id="crumbHome">Dashboard</span> / <b>${esc(doc.number)}</b>`;
  $('#crumbHome').onclick = goDashboard;
}

function goDashboard(){ current=null; renderDashboard(); }

/* ===================== EDITOR ===================== */
function buildEditor(doc){
  const t = DOC_TYPES[doc.type];
  const isProposal = doc.type === 'proposal';
  const curOpts = CURRENCIES.map(c=>`<option value="${c.code}" data-sym="${c.symbol}" ${c.code===doc.currency.code?'selected':''}>${c.code} (${c.symbol})</option>`).join('');
  const statusOpts = t.statuses.map(st=>`<option value="${st}" ${st===doc.status?'selected':''}>${st[0].toUpperCase()+st.slice(1)}</option>`).join('');

  $('#editor').innerHTML = `
    <div class="editor-bar">
      <button class="btn" id="btnBack">${ICON.back} Back</button>
      <span class="etitle">${t.label.toUpperCase()} · <span style="color:var(--red)">${esc(doc.number)}</span></span>
      <span class="espacer"></span>
      <button class="btn primary" id="btnSave">${ICON.save} Save</button>
      <button class="btn red" id="btnPDF">${ICON.pdf} Save as PDF</button>
    </div>
    <div class="mtabs">
      <button data-m="form" class="active">Edit</button>
      <button data-m="preview">Preview</button>
    </div>
    <div class="editor-cols show-form">
    <div class="form-pane">
      <div class="fgroup">
        <div class="legend">${ICON.doc} ${t.label} details</div>
        <div class="row2">
          <div class="field"><label>Document #</label><input id="f-number" value="${esc(doc.number)}"></div>
          <div class="field"><label>Status</label><select id="f-status">${statusOpts}</select></div>
        </div>
        <div class="row3">
          <div class="field"><label>Issued</label><input type="date" id="f-issue" value="${esc(doc.issueDate)}"></div>
          <div class="field"><label>${esc(t.dateLabel)}</label><input type="date" id="f-due" value="${esc(doc.dueDate)}"></div>
          <div class="field"><label>Currency</label><select id="f-currency">${curOpts}</select></div>
        </div>
        ${isProposal?`<div class="field"><label>Proposal title</label><input id="f-title" value="${esc(doc.title)}" placeholder="Project Proposal"></div>`:''}
      </div>

      <div class="fgroup">
        <div class="legend">${ICON.user} Bill to (client)</div>
        <div class="row2">
          <div class="field"><label>Client name</label><input id="f-cl-name" value="${esc(doc.client.name)}" placeholder="Juan Dela Cruz"></div>
          <div class="field"><label>Company</label><input id="f-cl-company" value="${esc(doc.client.company)}" placeholder="Acme Inc."></div>
        </div>
        <div class="row2">
          <div class="field"><label>Email</label><input id="f-cl-email" value="${esc(doc.client.email)}" placeholder="client@email.com"></div>
          <div class="field"><label>Phone</label><input id="f-cl-phone" value="${esc(doc.client.phone)}"></div>
        </div>
        <div class="field"><label>Address</label><textarea id="f-cl-address" placeholder="Street, City, Country">${esc(doc.client.address)}</textarea></div>
      </div>

      ${isProposal?`<div class="fgroup">
        <div class="legend">${ICON.list} Proposal content</div>
        <div class="field"><label>Introduction</label><textarea id="f-intro" placeholder="A short opening paragraph for your client...">${esc(doc.intro)}</textarea></div>
        <div id="sections"></div>
        <button class="btn sm add-item" id="addSection">${ICON.plus} Add section</button>
      </div>`:''}

      <div class="fgroup">
        <div class="legend">${ICON.invoice} ${isProposal?'Investment / line items':'Line items'}</div>
        <div class="items-head"><span>Description</span><span>Qty</span><span>Rate</span><span style="text-align:right">Amount</span><span></span></div>
        <div id="items"></div>
        <button class="btn sm add-item" id="addItem">${ICON.plus} Add item</button>
        <div class="row3" style="margin-top:14px">
          <div class="field"><label>Tax %</label><input type="number" id="f-tax" value="${doc.taxRate||0}" min="0" step="0.1"></div>
          <div class="field"><label>Discount</label><input type="number" id="f-disc" value="${doc.discount||0}" min="0" step="0.01"></div>
          <div class="field"><label>Disc. type</label><select id="f-disctype">
            <option value="amount" ${doc.discountType==='amount'?'selected':''}>Amount</option>
            <option value="percent" ${doc.discountType==='percent'?'selected':''}>Percent</option>
          </select></div>
        </div>
      </div>

      <div class="fgroup">
        <div class="legend">${ICON.edit} Notes &amp; terms</div>
        <div class="field"><label>Payment details</label><textarea id="f-pay" placeholder="GCash / Bank transfer / etc.">${esc(doc.payInfo)}</textarea></div>
        <div class="field"><label>Notes</label><textarea id="f-notes" placeholder="Anything the client should know...">${esc(doc.notes)}</textarea></div>
        <div class="field"><label>Terms &amp; conditions</label><textarea id="f-terms" placeholder="50% upfront, balance on delivery...">${esc(doc.terms)}</textarea></div>
      </div>

    </div>
    <div class="preview-pane"><div id="paper-host"></div></div>
    </div>`;

  renderItems();
  if(isProposal) renderSections();
  refreshPreview();
  wireEditor();
}

function renderItems(){
  const host = $('#items');
  host.innerHTML = current.items.map((it,i)=>`
    <div class="item-row" data-i="${i}">
      <input class="it-desc" placeholder="e.g. Landing page design" value="${esc(it.desc)}">
      <input class="it-qty" type="number" min="0" step="1" value="${it.qty}">
      <input class="it-price" type="number" min="0" step="0.01" value="${it.price}">
      <div class="lineamt">${fmtMoney((Number(it.qty)||0)*(Number(it.price)||0), current.currency)}</div>
      <button class="rm" title="Remove">${ICON.trash}</button>
    </div>`).join('');
}

function renderSections(){
  const host = $('#sections'); if(!host) return;
  host.innerHTML = current.sections.map((s,i)=>`
    <div class="section-block" data-i="${i}">
      <div class="shead">
        <input class="sec-head" placeholder="Section heading" value="${esc(s.heading)}">
        <button class="btn icon sm danger sec-rm" title="Remove">${ICON.trash}</button>
      </div>
      <textarea class="sec-body" placeholder="Section content...">${esc(s.body)}</textarea>
    </div>`).join('');
}

function collect(){
  if(!current || !$('#f-number')) return;   // not on the editor view
  const g = id => { const el=$('#'+id); return el?el.value:''; };
  current.number = g('f-number');
  current.status = g('f-status');
  current.issueDate = g('f-issue');
  current.dueDate = g('f-due');
  const csel = $('#f-currency');
  current.currency = { code: csel.value, symbol: csel.selectedOptions[0].dataset.sym };
  if($('#f-title')) current.title = g('f-title');
  if($('#f-intro')) current.intro = g('f-intro');
  current.client = {
    name:g('f-cl-name'), company:g('f-cl-company'), email:g('f-cl-email'),
    phone:g('f-cl-phone'), address:g('f-cl-address')
  };
  current.items = $$('#items .item-row').map(r=>({
    desc:$('.it-desc',r).value, qty:$('.it-qty',r).value, price:$('.it-price',r).value
  }));
  if($('#sections')) current.sections = $$('#sections .section-block').map(r=>({
    heading:$('.sec-head',r).value, body:$('.sec-body',r).value
  }));
  current.taxRate = g('f-tax');
  current.discount = g('f-disc');
  current.discountType = g('f-disctype');
  current.payInfo = g('f-pay');
  current.notes = g('f-notes');
  current.terms = g('f-terms');
}

function refreshPreview(){
  if(!current || !$('#paper-host')) return;   // guard against other views
  collect();
  $('#paper-host').innerHTML = renderPaper(current);
  // live update line amounts
  $$('#items .item-row').forEach(r=>{
    const amt=(Number($('.it-qty',r).value)||0)*(Number($('.it-price',r).value)||0);
    $('.lineamt',r).textContent = fmtMoney(amt, current.currency);
  });
  fitPaper();
}

/* scale the A4 preview so it always fits its column (no overflow / overlap) */
function fitPaper(){
  const host = $('#paper-host'); if(!host) return;
  const paper = host.querySelector('.paper'); if(!paper) return;
  const pane = host.closest('.preview-pane'); if(!pane) return;
  const avail = pane.clientWidth;
  if(avail <= 0) return;                       // view hidden — skip
  paper.style.transform = 'none';
  const scale = Math.min(1, avail / paper.offsetWidth);
  paper.style.transform = `scale(${scale})`;
  host.style.width  = (paper.offsetWidth  * scale) + 'px';
  host.style.height = (paper.offsetHeight * scale) + 'px';
}

function wireEditor(){
  // live-preview listener is attached once (see DOMContentLoaded), not here,
  // to avoid stacking duplicates across editor sessions.

  // mobile Edit / Preview switch
  $$('.mtabs button').forEach(b => b.onclick = ()=>{
    $$('.mtabs button').forEach(x => x.classList.remove('active'));
    b.classList.add('active');
    const cols = $('.editor-cols');
    cols.classList.toggle('show-preview', b.dataset.m === 'preview');
    cols.classList.toggle('show-form',    b.dataset.m === 'form');
    if(b.dataset.m === 'preview') fitPaper();
  });

  $('#addItem').onclick = ()=>{ collect(); current.items.push({desc:'',qty:1,price:0}); renderItems(); refreshPreview(); };
  $('#items').addEventListener('click', e=>{
    const rm = e.target.closest('.rm'); if(!rm) return;
    collect();
    const i = +rm.closest('.item-row').dataset.i;
    current.items.splice(i,1);
    if(!current.items.length) current.items.push({desc:'',qty:1,price:0});
    renderItems(); refreshPreview();
  });

  if($('#addSection')){
    $('#addSection').onclick = ()=>{ collect(); current.sections.push({heading:'',body:''}); renderSections(); refreshPreview(); };
    $('#sections').addEventListener('click', e=>{
      const rm = e.target.closest('.sec-rm'); if(!rm) return;
      collect();
      current.sections.splice(+rm.closest('.section-block').dataset.i,1);
      renderSections(); refreshPreview();
    });
  }

  $('#btnBack').onclick = async ()=>{
    if(current._isNew && !hasContent(current)){ goDashboard(); return; }
    if(confirm('Save changes before leaving?')) await saveCurrent(true);
    goDashboard();
  };
  $('#btnSave').onclick = ()=> saveCurrent();
  $('#btnPDF').onclick = async ()=>{
    await saveCurrent(true);
    printDoc(current);
  };
}

function hasContent(d){
  const items = d.items?.some(i => i.desc || Number(i.price) > 0);
  const proposalEdited = d.type==='proposal' && (d.intro || d.sections?.some(s=>s.body));
  return d.client?.name || items || d.notes || d.terms || proposalEdited;
}

async function saveCurrent(silent){
  collect();
  delete current._isNew;
  try{
    await Store.save(current);
    if(!silent){ window.SFX && SFX.play('save'); toast('Saved to library', ICON.check); }
  }catch(e){
    console.error(e);
    toast('Save failed — check your connection', ICON.trash);
  }
}

/* ===================== PDF ===================== */
function printDoc(doc){
  const root = $('#print-root');
  root.innerHTML = renderPaper(doc);
  document.title = `${doc.number} — ${DOC_TYPES[doc.type].label}`;
  setTimeout(()=> window.print(), 60);
}
window.addEventListener('afterprint', ()=>{ document.title='CG.dev — Document System'; $('#print-root').innerHTML=''; });

/* ===================== SETTINGS / BRAND ===================== */
function openSettings(){
  const s = Store.getSettings();
  const html = `<div class="fgroup" style="max-width:520px;margin:0 auto">
    <div class="legend">${ICON.gear} Your brand profile</div>
    <div class="row2">
      <div class="field"><label>Your name</label><input id="s-name" value="${esc(s.from.name)}"></div>
      <div class="field"><label>Business</label><input id="s-biz" value="${esc(s.from.business)}"></div>
    </div>
    <div class="row2">
      <div class="field"><label>Email</label><input id="s-email" value="${esc(s.from.email)}"></div>
      <div class="field"><label>Phone</label><input id="s-phone" value="${esc(s.from.phone)}"></div>
    </div>
    <div class="row2">
      <div class="field"><label>Social</label><input id="s-social" value="${esc(s.from.social)}"></div>
      <div class="field"><label>Default currency</label><select id="s-cur">${CURRENCIES.map(c=>`<option value="${c.code}" data-sym="${c.symbol}" ${c.code===s.currency.code?'selected':''}>${c.code} (${c.symbol})</option>`).join('')}</select></div>
    </div>
    <div class="field"><label>Address</label><textarea id="s-addr">${esc(s.from.address)}</textarea></div>
    <div style="display:flex;gap:12px;margin-top:8px">
      <button class="btn" id="s-cancel">Cancel</button>
      <button class="btn primary" id="s-save">${ICON.save} Save profile</button>
    </div>
  </div>`;
  $('#dashboard').classList.add('hidden');
  $('#editor').classList.remove('hidden');
  $('#editor').innerHTML = html;
  $('#crumb').innerHTML = `<span style="cursor:pointer" id="crumbHome">Dashboard</span> / <b>Settings</b>`;
  $('#crumbHome').onclick = goDashboard;
  $('#s-cancel').onclick = goDashboard;
  $('#s-save').onclick = async ()=>{
    const cur = $('#s-cur');
    try{
      await Store.saveSettings({
        ...s,
        from:{ name:$('#s-name').value, business:$('#s-biz').value, email:$('#s-email').value,
               phone:$('#s-phone').value, social:$('#s-social').value, address:$('#s-addr').value },
        currency:{ code:cur.value, symbol:cur.selectedOptions[0].dataset.sym }
      });
      toast('Profile saved', ICON.check);
      goDashboard();
    }catch(e){ console.error(e); toast('Save failed', ICON.trash); }
  };
}

/* ===================== BACKUP ===================== */
function exportBackup(){
  const blob = new Blob([Store.exportAll()], {type:'application/json'});
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `cgdev-backup-${todayISO()}.json`;
  a.click();
  URL.revokeObjectURL(a.href);
  Store._log('export', null, `${Store.all().length} document(s)`);
  toast('Backup downloaded', ICON.check);
}
function importBackup(){
  const inp = document.createElement('input');
  inp.type='file'; inp.accept='application/json';
  inp.onchange = ()=>{
    const f = inp.files[0]; if(!f) return;
    const r = new FileReader();
    r.onload = async ()=>{
      try{ await Store.importAll(r.result); renderDashboard(); toast('Backup restored', ICON.check); }
      catch(e){ console.error(e); toast('Invalid backup file'); }
    };
    r.readAsText(f);
  };
  inp.click();
}

/* ===================== ACTIVITY LOG ===================== */
const ACTION_LABEL = {
  create:'Created', edit:'Edited', delete:'Deleted',
  duplicate:'Duplicated', import:'Imported backup', export:'Exported backup'
};
function openActivity(){
  const rows = Store.activity();
  const body = rows.length ? rows.map(r=>{
    const label = ACTION_LABEL[r.action] || r.action;
    const what  = r.doc_number
      ? `${esc(r.doc_number)}${r.doc_type?` · ${esc(DOC_TYPES[r.doc_type]?.label||r.doc_type)}`:''}`
      : (r.detail ? esc(r.detail) : '');
    return `<div class="docrow" style="cursor:default">
      <div class="tic ic" style="background:#1112">${ICON[r.doc_type]||ICON.list}</div>
      <div class="meta">
        <div class="num">${esc(label)} <span class="type-tag">${what}</span></div>
        <div class="who">${r.detail && r.doc_number?esc(r.detail):''}</div>
      </div>
      <div class="date" style="margin-left:auto">${fmtDateTime(r.created_at)}</div>
    </div>`;
  }).join('') : `<div class="empty">${ICON.list}<h3>No activity yet</h3>
      <p>Creating, editing, deleting or importing documents will show up here.</p></div>`;

  $('#dashboard').classList.add('hidden');
  $('#editor').classList.remove('hidden');
  $('#editor').innerHTML = `<div class="fgroup" style="max-width:720px;margin:0 auto">
    <div class="legend">${ICON.list} Activity log</div>
    <div class="doclist">${body}</div>
  </div>`;
  $('#crumb').innerHTML = `<span style="cursor:pointer" id="crumbHome">Dashboard</span> / <b>Activity</b>`;
  $('#crumbHome').onclick = goDashboard;
}

/* ===================== TOAST ===================== */
let toastTimer;
function toast(msg, icon=''){
  const el = $('#toast');
  el.innerHTML = (icon||'') + `<span>${esc(msg)}</span>`;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(()=> el.classList.remove('show'), 2400);
}

/* ===================== WIRE-UP ===================== */
document.addEventListener('DOMContentLoaded', ()=>{
  initAuth();
  window.addEventListener('resize', fitPaper);

  // ---- 8-bit sound wiring ----
  const soundBtn = $('#btnSound');
  const paintSound = ()=> soundBtn.innerHTML = SFX.isOn() ? ICON.sound : ICON.mute;
  paintSound();
  soundBtn.onclick = ()=>{ const v = SFX.toggle(); paintSound(); if(v) SFX.play('toggle'); };

  // icon + label (label hides on mobile via CSS .blabel)
  $('#btnActivity').innerHTML = `${ICON.list}<span class="blabel">Activity</span>`;
  $('#btnImport').innerHTML   = `${ICON.upload}<span class="blabel">Import</span>`;
  $('#btnExport').innerHTML   = `${ICON.download}<span class="blabel">Export</span>`;
  $('#btnSettings').innerHTML = `${ICON.gear}<span class="blabel">Settings</span>`;
  $('#btnLogout').innerHTML   = `${ICON.back}<span class="blabel">Logout</span>`;

  document.addEventListener('click', e=>{
    if(e.target.closest('.btn, .enter-btn, .newcard, .filter-tabs button, .mtabs button, .item-row .rm, .sec-rm') && !e.target.closest('#btnSound'))
      SFX.play('click');
  });
  $$('.newcard').forEach(c => c.addEventListener('mouseenter', ()=> SFX.play('blip')));

  // live preview: one delegated listener for the whole editor view
  $('#editor').addEventListener('input', refreshPreview);
  $('#editor').addEventListener('change', refreshPreview);

  // new-doc cards
  $$('.newcard').forEach(c => c.onclick = async ()=> openDoc(await blankDoc(c.dataset.type)));

  // dashboard list actions
  $('#doclist').addEventListener('click', async e=>{
    const row = e.target.closest('.docrow'); if(!row) return;
    const id = row.dataset.id;
    const act = e.target.closest('[data-act]')?.dataset.act;
    if(act==='open' || !act) openDoc(Store.get(id));
    else if(act==='copy'){
      try{ await Store.duplicate(id); renderDashboard(); toast('Duplicated', ICON.copy); }
      catch(err){ console.error(err); toast('Duplicate failed', ICON.trash); }
    }
    else if(act==='del'){
      if(confirm('Delete this document? This cannot be undone.')){
        try{ await Store.remove(id); renderDashboard(); toast('Deleted', ICON.trash); }
        catch(err){ console.error(err); toast('Delete failed', ICON.trash); }
      }
    }
  });

  // search + filters
  $('#searchInput').addEventListener('input', e=>{ query=e.target.value; renderDashboard(); });
  $$('.filter-tabs button').forEach(b => b.onclick = ()=>{
    $$('.filter-tabs button').forEach(x=>x.classList.remove('active'));
    b.classList.add('active'); filter=b.dataset.f; renderDashboard();
  });

  $('#btnSettings').onclick = openSettings;
  $('#btnActivity').onclick = openActivity;
  $('#btnExport').onclick = exportBackup;
  $('#btnImport').onclick = importBackup;
  $('#btnLogout').onclick = logout;

  // dashboard renders only after a successful login (see startSession),
  // because document data is loaded from Supabase for the signed-in user.
});
