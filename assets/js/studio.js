import { Workspace, WORKSPACE_KEY } from './workspace.js';
import { TYPES, CURRENCIES, clone, esc, money, totals, statusOf, dateLabel, timeLabel, today, currencyObject, normalizeDocument, reviewIssues } from './model.js';
import { ICON, renderPaper } from './paper.js';
import { editorMarkup, collectEditor, itemsMarkup, sectionsMarkup, reviewMarkup, field, area, select } from './editor.js';
import { mountWelcome, welcomeType } from './welcome.js';

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const store = new Workspace();
let bootError = '', current = null, original = '', step = 0, activeFilter = 'all', search = '', statusFilter = 'all', recoveryTimer, toastTimer, modalResolve, modalOpener, menuOverlay;
let currentView = 'library', previewFrame;
try { store.init(); } catch (error) { bootError = error.message; }
function paintIcons(root = document) { $$('[data-icon]', root).forEach(el => el.innerHTML = ICON[el.dataset.icon] || ''); }
paintIcons(); $$('[data-year]').forEach(el => el.textContent = new Date().getFullYear());
const welcome = mountWelcome();
$('#today-label').textContent = new Date().toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
const dirty = () => current && JSON.stringify(current) !== original;
const reportError = error => { const text = error?.message || 'Something went wrong. Your saved documents are unchanged.'; toast(text, true); const field = $('#editor-error'); if (field) { field.textContent = text; field.hidden = false; } };
function toast(message, error = false) { const node = $('#toast'); node.setAttribute('role', error ? 'alert' : 'status'); node.textContent = message; node.classList.add('visible'); clearTimeout(toastTimer); toastTimer = setTimeout(() => node.classList.remove('visible'), error ? 8000 : 3500); }
function setCrumb(label) { $('#breadcrumb').innerHTML = `Workspace <span>/</span> ${esc(label)}`; }
function focusDesk() { $('#desk').focus({ preventScroll: true }); window.scrollTo({ top: 0, behavior: 'instant' }); }
function closeMenu() { $('.sidebar').classList.remove('open'); $('[data-action="menu"]').setAttribute('aria-expanded', 'false'); menuOverlay?.remove(); menuOverlay = null; $('.workspace-main').inert = false; }
function toggleMenu() {
  if ($('.sidebar').classList.contains('open')) { closeMenu(); $('[data-action="menu"]').focus(); return; }
  $('.sidebar').classList.add('open'); $('[data-action="menu"]').setAttribute('aria-expanded', 'true');
  menuOverlay = document.createElement('button'); menuOverlay.className = 'sidebar-overlay'; menuOverlay.setAttribute('aria-label', 'Close navigation'); menuOverlay.onclick = closeMenu; $('#workspace').append(menuOverlay); $('.workspace-main').inert = true; $('.side-nav button.active').focus();
}
async function modal(title, body, buttons = [], eyebrow = 'YOUR WORKSPACE') {
  if ($('#dialog').open) await new Promise(resolve => { $('#dialog').addEventListener('close', resolve, { once: true }); $('#dialog').close('cancel'); });
  modalOpener = document.activeElement; $('#dialog-title').textContent = title; $('#dialog-eyebrow').textContent = eyebrow;
  $('#dialog-body').innerHTML = body; $('#dialog-actions').innerHTML = buttons.map(b => `<button class="button ${b.primary ? 'primary' : b.danger ? 'danger' : ''}" data-dialog-result="${esc(b.value)}">${esc(b.label)}</button>`).join('');
  $('#dialog').returnValue = 'cancel'; $('#dialog').showModal(); document.documentElement.style.overflow = 'hidden';
  return new Promise(resolve => { modalResolve = resolve; });
}
$('#dialog').addEventListener('close', () => {
  document.documentElement.style.overflow = ''; const resolve = modalResolve; modalResolve = null; const result = $('#dialog').returnValue || 'cancel'; resolve?.(result);
  if (modalOpener?.isConnected && getComputedStyle(modalOpener).visibility !== 'hidden') modalOpener.focus({ preventScroll: true }); else $('#desk').focus({ preventScroll: true });
});
$('#dialog').addEventListener('click', event => { if (event.target.closest('[data-dialog-result]')) $('#dialog').close(event.target.closest('[data-dialog-result]').dataset.dialogResult); else if (event.target === $('#dialog')) { const r = $('#dialog').getBoundingClientRect(); if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) $('#dialog').close('cancel'); } });
$('#dialog').addEventListener('keydown', event => {
  if (event.key !== 'Tab') return;
  const controls = $$('button:not(:disabled),input:not(:disabled),select,textarea,a[href]', $('#dialog')).filter(n => n.getClientRects().length);
  if (!controls.length) return; const first = controls[0], last = controls.at(-1);
  if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); } else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
});
async function canLeave() {
  clearTimeout(recoveryTimer);
  if (!dirty()) return true;
  const result = await modal('Keep your changes?', '<p>This document has changes that haven’t been saved to your library yet.</p><p>Save them to keep working later, or discard this editing session.</p>', [{ value: 'cancel', label: 'Keep editing' }, { value: 'discard', label: 'Discard' }, { value: 'save', label: 'Save changes', primary: true }]);
  if (result === 'save') return saveCurrent();
  if (result === 'discard') { store.clearRecovery(); current = null; if (currentView === 'editor') renderLibrary(); return true; }
  return false;
}
async function enterWorkspace(samples = false) {
  if (bootError) { $('#boot-error').hidden = false; $('#boot-error').textContent = bootError; return; }
  if (samples && !store.all().some(d => d.client.email === 'hello@example.com')) store.seedSamples();
  $('#welcome').hidden = true; $('#workspace').hidden = false; $('.skip-link').href = '#desk'; history.replaceState(null, '', '#workspace');
  renderLibrary(); focusDesk(); $('#workspace').classList.add('app-enter');
}
function navCounts() {
  const docs = store.all(); $$('[data-count]').forEach(el => { const type = el.dataset.count; el.textContent = docs.filter(d => type === 'all' || type === 'draft' && d.status === 'draft' || d.type === type).length; });
  $$('.side-nav [data-filter]').forEach(button => { const selected = button.dataset.filter === activeFilter; button.classList.toggle('active', selected); if (selected) button.setAttribute('aria-current', 'page'); else button.removeAttribute('aria-current'); });
}
function groupedMoney(docs) { const groups = new Map(); docs.forEach(d => groups.set(d.currency.code, (groups.get(d.currency.code) || 0) + totals(d).total)); return groups.size ? [...groups].map(([code, total]) => `<span class="currency-sum">${money(total, code)}</span>`).join('') : '<span class="currency-sum">—</span>'; }
function titleMarkup(title, kicker, description = '') { return `<div class="desk-title"><div><p class="eyebrow">${kicker}</p><h1>${title}</h1></div>${description ? `<p class="intro">${description}</p>` : ''}</div>`; }
function renderLibrary() {
  current = null; original = ''; clearTimeout(recoveryTimer); currentView = 'library'; setCrumb('Your library'); navCounts();
  const docs = store.all(), awaiting = docs.filter(d => d.type !== 'invoice' && d.status === 'sent'), unpaid = docs.filter(d => d.type === 'invoice' && ['sent', 'overdue'].includes(statusOf(d))), recovery = store.recovery();
  $('#desk').innerHTML = `${titleMarkup('Your document desk<span style="color:var(--accent)">.</span>', 'YOUR WORK, IN ORDER', 'Thoughtful documents for the work you care about.<br><span>Pick up a draft, or begin something new.</span>')}
    ${recovery ? `<div class="recovery-banner">${ICON.edit}<div><p>You have an unfinished ${TYPES[recovery.doc.type].label.toLowerCase()}.</p><small>${esc(recovery.doc.number)} · draft recovered on this browser</small></div><button class="text-button" data-action="resume">Continue ${ICON.arrow}</button><button class="icon-button" data-action="discard-recovery" aria-label="Discard recovered draft">${ICON.close}</button></div>` : ''}
    <div class="summary-grid"><div class="summary-card"><span class="summary-caption">${ICON.grid}Your library</span><div class="summary-value">${docs.length}<small>${docs.length === 1 ? 'document' : 'documents'}</small></div><p>Every project starts somewhere.</p></div><div class="summary-card"><span class="summary-caption">${ICON.clock}Awaiting a response</span><div class="summary-value">${awaiting.length}<small>${awaiting.length === 1 ? 'document' : 'documents'}</small></div><p>Quotations & proposals marked sent.</p></div><div class="summary-card"><span class="summary-caption">${ICON.invoice}Outstanding invoices</span><div class="summary-value">${groupedMoney(unpaid)}</div><p>${unpaid.length ? `${unpaid.length} unpaid ${unpaid.length === 1 ? 'invoice' : 'invoices'} · currencies kept separate.` : 'No unpaid invoices to follow up.'}</p></div></div>
    <div class="create-section-title"><h2>Begin with a blank page.</h2><span>What are we making today?</span></div><div class="create-grid">${Object.entries(TYPES).map(([key, t]) => `<button class="create-card" data-action="create" data-type="${key}"><span class="create-icon">${ICON[key]}</span><span class="create-arrow">${ICON.arrow}</span><h3>${t.label}</h3><p>${t.description}</p></button>`).join('')}</div>
    <div class="library-bar"><div class="library-title"><h2 id="library-heading">Your library</h2><span class="count-pill" id="visible-count">${docs.length}</span></div><div class="library-controls"><label class="search-box">${ICON.search}<input type="search" id="search" aria-label="Search documents" placeholder="Find a document or client…" value="${esc(search)}"></label><select id="status-filter" class="small-select" aria-label="Filter by status"><option value="all">All statuses</option>${['draft', 'sent', 'accepted', 'paid', 'overdue', 'declined'].map(s => `<option value="${s}" ${statusFilter === s ? 'selected' : ''}>${s[0].toUpperCase() + s.slice(1)}</option>`).join('')}</select></div></div><div id="library-results"></div><p class="library-footnote">${ICON.device}Saved on this browser. Your documents are never published with the website.</p>`;
  renderList();
}
function renderList() {
  const docs = store.all().filter(d => activeFilter === 'all' || activeFilter === 'draft' && d.status === 'draft' || d.type === activeFilter).filter(d => statusFilter === 'all' || statusOf(d) === statusFilter).filter(d => `${d.number} ${d.title} ${d.client.name} ${d.client.company}`.toLowerCase().includes(search.toLowerCase()));
  $('#visible-count').textContent = docs.length;
  $('#library-heading').textContent = activeFilter === 'all' ? 'Your library' : activeFilter === 'draft' ? 'Your drafts' : TYPES[activeFilter].label + 's';
  if (!docs.length) {
    const filtered = search || statusFilter !== 'all' || activeFilter !== 'all';
    $('#library-results').innerHTML = `<div class="empty-state"><span class="empty-icon">${ICON.quotation}</span><h3>${filtered ? 'A fresh page here.' : 'Good work starts here.'}</h3><p>${filtered ? 'No documents match this view. Try a different filter, or start something new.' : 'Your library is ready for its first document. Create one above, or explore a few examples.'}</p><div class="empty-actions">${filtered ? `<button class="button" data-action="clear-filters">Show all documents ${ICON.arrow}</button>` : `<button class="button" data-action="new">${ICON.plus}Create your first document</button><button class="text-button" data-action="sample">Explore with samples ${ICON.arrow}</button>`}</div></div>`; return;
  }
  $('#library-results').innerHTML = `<table class="library-table"><thead><tr><th scope="col">Document</th><th scope="col" class="client-column">Prepared for</th><th scope="col">Status</th><th scope="col">Amount</th><th scope="col" class="date-column">Issued</th><th scope="col"><span class="visually-hidden">Actions</span></th></tr></thead><tbody>${docs.map(doc => `<tr><td><button class="doc-open" data-action="open" data-id="${esc(doc.id)}"><span class="doc-icon">${ICON[doc.type]}</span><span><strong>${esc(doc.number)}</strong><small>${TYPES[doc.type].label}${doc.client.email === 'hello@example.com' ? ' · Sample' : ''}</small><span class="mobile-client">${esc(doc.client.name) || 'Client not added'}</span></span></button></td><td class="client-cell"><strong>${esc(doc.client.name) || 'Client not added'}</strong><small>${esc(doc.client.company)}</small></td><td><span class="badge ${statusOf(doc)}">${statusOf(doc)}</span></td><td class="money-cell">${money(totals(doc).total, doc.currency)}</td><td class="date-cell">${dateLabel(doc.issueDate)}</td><td><div class="row-actions"><button class="icon-button" data-action="duplicate" data-id="${esc(doc.id)}" aria-label="Duplicate ${esc(doc.number)}">${ICON.copy}</button><button class="icon-button" data-action="document-actions" data-id="${esc(doc.id)}" aria-label="Actions for ${esc(doc.number)}">${ICON.more}</button></div></td></tr>`).join('')}</tbody></table>`;
}
async function begin(type) {
  if (!await canLeave()) return;
  const recovery = store.recovery();
  if (!current && recovery) { const answer = await modal('Start a fresh document?', `<p>You have an unfinished ${esc(TYPES[recovery.doc.type].label.toLowerCase())} (${esc(recovery.doc.number)}). Starting a new document replaces its recovery copy.</p><p>Saved library documents are kept.</p>`, [{ value: 'cancel', label: 'Go back' }, { value: 'new', label: 'Start new', primary: true }]); if (answer !== 'new') return; store.clearRecovery(); }
  openDocument(store.create(type));
}
function openDocument(doc, recovered = false) {
  if (!doc) throw Error('This document no longer exists.');
  current = clone(doc); original = JSON.stringify(current); if (recovered) original = JSON.stringify(store.get(doc.id)); step = 0; currentView = 'editor'; setCrumb(`${TYPES[doc.type].label} editor`);
  $('#desk').innerHTML = editorMarkup(current); refreshPreview(false); updateSaveIndicator(); focusDesk();
}
function updateSaveIndicator(recovery = false) { if (!$('#save-indicator')) return; $('#save-indicator').innerHTML = `${dirty() ? ICON.edit : ICON.check}${dirty() ? recovery ? 'Recovery copy saved · save to add to library' : 'Unsaved changes' : store.get(current.id) ? 'Saved to your library' : 'New document · not saved yet'}`; }
function fitPaper() {
  const host = $('#paper-host'), paper = $('.document-paper', host || document), bed = $('.preview-bed'); if (!host || !paper || !bed || !bed.clientWidth) return;
  paper.style.transform = 'none'; const width = bed.clientWidth - parseFloat(getComputedStyle(bed).paddingLeft) - parseFloat(getComputedStyle(bed).paddingRight); const scale = Math.min(1, width / 794); paper.style.transform = `scale(${scale})`; host.style.width = `${794 * scale}px`; host.style.height = `${paper.offsetHeight * scale}px`;
}
function refreshPreview(collect = true) {
  if (!current || !$('#document-form')) return;
  if (collect) current = collectEditor($('#document-form'), current);
  $('#paper-host').innerHTML = renderPaper(current); $('#review-content').innerHTML = reviewMarkup(current); $('#document-number').textContent = current.number;
  $$('.line-item').forEach((row, index) => { $('.line-amount', row).textContent = money(totals(current).lines[index], current.currency); const label = $(`label[for="item-price-${index}"]`, row); if (label) label.textContent = `Rate (${current.currency.code})`; });
  cancelAnimationFrame(previewFrame); previewFrame = requestAnimationFrame(fitPaper);
}
function setStep(index) {
  step = Math.max(0, Math.min(3, Number(index))); refreshPreview();
  $$('[data-panel]').forEach(panel => panel.hidden = Number(panel.dataset.panel) !== step); $$('.step-nav button').forEach(button => { if (Number(button.dataset.step) === step) button.setAttribute('aria-current', 'step'); else button.removeAttribute('aria-current'); });
  $('#previous-step').classList.toggle('invisible', step === 0); $('#next-step').hidden = step === 3; $('#finish-step').hidden = step !== 3;
  const panel = $(`[data-panel="${step}"]`); panel.querySelector('h2').setAttribute('tabindex', '-1'); panel.querySelector('h2').focus({ preventScroll: true });
  if (innerWidth <= 1000) { setEditorView('form'); $('.step-nav').scrollIntoView({ block: 'start', behavior: 'instant' }); }
}
function setEditorView(view) { $('.editor-layout').dataset.view = view; $$('.mobile-view-tabs button').forEach(b => { b.classList.toggle('active', b.dataset.view === view); b.setAttribute('aria-pressed', String(b.dataset.view === view)); }); requestAnimationFrame(fitPaper); }
function validEditor() {
  const form = $('#document-form'), invalid = $('input:invalid,textarea:invalid,select:invalid', form); if (!invalid) return true;
  setStep(Number(invalid.closest('[data-panel]').dataset.panel)); const detail = invalid.closest('details'); if (detail) detail.open = true; invalid.reportValidity(); return false;
}
function saveCurrent() {
  if (!current) return false; clearTimeout(recoveryTimer); current = collectEditor($('#document-form'), current);
  if (!validEditor()) return false;
  try { current = store.save(current); original = JSON.stringify(current); store.clearRecovery(); $('#editor-error').hidden = true; updateSaveIndicator(); navCounts(); toast('Saved to your library, on this browser.'); return true; } catch (error) { reportError(error); return false; }
}
function printCurrent() {
  current = collectEditor($('#document-form'), current);
  if (!validEditor()) return;
  normalizeDocument(current); const issues = reviewIssues(current);
  if (issues.length) { setStep(3); toast('A few details need your attention before exporting.', true); return; }
  if (!saveCurrent()) return;
  $('#print-root').innerHTML = renderPaper(current); document.title = `${current.number} — ${TYPES[current.type].label}`;
  requestAnimationFrame(() => requestAnimationFrame(() => window.print()));
}
window.addEventListener('afterprint', () => { document.title = 'CG.dev — Document studio'; $('#print-root').innerHTML = ''; });
function recoverDraft() { const recovery = store.recovery(); if (!recovery) return; openDocument(recovery.doc, true); toast('Your unfinished draft is ready.'); }
async function newPicker() {
  if (!await canLeave()) return;
  const type = await modal('What are we making?', `<div class="document-picker">${Object.entries(TYPES).map(([key, t]) => `<button data-dialog-result="${key}">${ICON[key]}<span><h3>${t.label}</h3><p>${t.description}</p></span><span class="picker-arrow">${ICON.arrow}</span></button>`).join('')}</div>`, [], 'A CLEAR BEGINNING');
  if (Object.hasOwn(TYPES, type)) await begin(type);
}
async function documentActions(docId) {
  const doc = store.get(docId); if (!doc) return;
  const action = await modal(doc.number, `<p>${esc(TYPES[doc.type].label)} for ${esc(doc.client.name || 'a new client')}. Choose what you’d like to do next.</p><div class="document-picker" style="margin-top:18px">${[['open', 'Open document', 'Review or edit the details.', ICON.edit], ['duplicate', 'Make a copy', 'Keep the original and start a fresh draft.', ICON.copy], ...(doc.type !== 'invoice' ? [['convert', 'Create an invoice', 'Carry the client and line items into an invoice.', ICON.invoice]] : []), ['delete', 'Delete document', 'Remove this document from your library.', ICON.trash]].map(([key, title, description, icon]) => `<button data-dialog-result="${key}">${icon}<span><h3>${title}</h3><p>${description}</p></span></button>`).join('')}</div>`);
  if (action === 'open') openDocument(doc); else if (action === 'duplicate' || action === 'convert') { const copy = store.duplicate(docId, action === 'convert'); navCounts(); openDocument(copy); toast(action === 'convert' ? 'Invoice created. Review its dates and payment details.' : 'A fresh copy is ready.'); }
  else if (action === 'delete') { const choice = await modal('Delete this document?', `<p>${esc(doc.number)} will be removed from this browser’s library. Download a backup first if you need a copy.</p>`, [{ value: 'cancel', label: 'Keep document' }, { value: 'delete', label: 'Delete document', danger: true }]); if (choice === 'delete') { store.remove(docId); renderLibrary(); toast('Document deleted.'); } }
}
async function convertCurrent() { if (!saveCurrent()) return; const source = current.id; const answer = await modal('Create an invoice?', `<p>We’ll copy the client and line items from ${esc(current.number)} into a new draft invoice. Your ${TYPES[current.type].label.toLowerCase()} stays in the library.</p>`, [{ value: 'cancel', label: 'Go back' }, { value: 'convert', label: 'Create invoice', primary: true }]); if (answer === 'convert') { openDocument(store.duplicate(source, true)); navCounts(); toast('Invoice created. Review its dates and payment details.'); } }
function renderProfile() {
  current = null; currentView = 'profile'; const settings = store.settings(); setCrumb('Your profile');
  $('#desk').innerHTML = `${titleMarkup('Put your name to it<span style="color:var(--accent)">.</span>', 'YOUR BRAND PROFILE', 'The details behind your work.<br>Used as the starting point for new documents.')}<form id="profile-form" class="profile-form"><div class="row-two">${field('Your name', 'name', settings.from.name, 'text', 'maxlength="500" required')}${field('Studio / business', 'business', settings.from.business, 'text', 'maxlength="500"')}</div><div class="row-two">${field('Email', 'email', settings.from.email, 'email', 'maxlength="500"')}${field('Phone', 'phone', settings.from.phone, 'tel', 'maxlength="500"')}</div><div class="row-two">${field('Social handle', 'social', settings.from.social, 'text', 'maxlength="500"')}${select('Default currency', 'currency', CURRENCIES, settings.currency.code)}</div>${area('Address', 'address', settings.from.address)}<p class="inline-note">${ICON.info}Existing documents keep their issuer details. To update one, open Details and choose “Use current brand profile”.</p><div class="profile-foot"><p>Changes stay on this browser until you export a backup.</p><button class="button primary" type="submit">${ICON.check}Save profile</button></div><p id="profile-error" class="inline-error" role="alert" hidden></p></form>`;
  $('#profile-form').addEventListener('submit', event => { event.preventDefault(); try { const from = {}; $$('[data-field]', event.target).forEach(el => { if (el.dataset.field !== 'currency') from[el.dataset.field] = el.value; }); store.saveSettings({ ...settings, from, currency: currencyObject($('#f-currency').value) }); toast('Your brand profile is saved.'); } catch (error) { $('#profile-error').hidden = false; $('#profile-error').textContent = error.message; } }); focusDesk();
}
function renderActivity() {
  current = null; currentView = 'activity'; setCrumb('Activity'); const labels = { create: 'Created a document', edit: 'Saved changes', duplicate: 'Made a copy', convert: 'Created an invoice', delete: 'Deleted a document', import: 'Restored a backup', profile: 'Updated your profile', sample: 'Added a sample document' };
  $('#desk').innerHTML = `${titleMarkup('The story so far<span style="color:var(--accent)">.</span>', 'WORKSPACE ACTIVITY', 'A small record of what you’ve made and changed.<br>Your most recent 200 actions, on this browser.')}<ul class="activity-list">${store.activity().map(entry => `<li><span class="activity-dot"></span><div><b>${esc(labels[entry.action] || entry.action)}</b><p>${esc(entry.number)}${entry.detail ? ` · ${esc(entry.detail)}` : ''}</p></div><time>${timeLabel(entry.at)}</time></li>`).join('') || `<li><div><b>A quiet beginning.</b><p>Your document activity will appear here.</p></div></li>`}</ul>`; focusDesk();
}
async function backupDialog() {
  if (!await canLeave()) return;
  await modal('Keep a copy of your work.', `<p>Your documents are stored in this browser profile. A backup lets you restore them after clearing browser data or continue on another device.</p><div class="backup-actions"><button class="button primary" data-action="export">${ICON.download}Download backup</button><button class="button" data-action="import">${ICON.upload}Restore a backup</button></div><div class="backup-info">${store.all().length} documents + your brand profile. The JSON file contains your client details, so keep it somewhere private. Restoring merges documents and keeps existing copies when a number or ID already exists.</div>`);
}
function download(filename, content, type = 'application/json') { const url = URL.createObjectURL(new Blob([content], { type })); const anchor = document.createElement('a'); anchor.href = url; anchor.download = filename; document.body.append(anchor); anchor.click(); anchor.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000); }
function importBackup() {
  const input = document.createElement('input'); input.type = 'file'; input.accept = '.json,application/json';
  input.addEventListener('change', async () => {
    const file = input.files[0]; if (!file) return;
    try {
      if (file.size > 10 * 1024 * 1024) throw Error('Choose a JSON backup smaller than 10 MB.');
      const prepared = store.inspectImport(await file.text());
      const confirm = await modal('Restore this backup?', `<p>This backup contains <b>${prepared.docs.length} documents</b>. Existing documents with the same ID or number will be kept. Everything is checked before any changes are saved.</p>${prepared.settings ? '<label class="checkbox-label"><input type="checkbox" id="import-profile">Also use the brand profile from this backup.</label>' : ''}`, [{ value: 'cancel', label: 'Cancel' }, { value: 'restore', label: 'Restore backup', primary: true }]);
      if (confirm === 'restore') { const count = store.importAll(prepared, Boolean($('#import-profile')?.checked)); renderLibrary(); toast(`${count} ${count === 1 ? 'document' : 'documents'} restored. Existing copies were kept.`); }
    } catch (error) { reportError(error); }
  }); input.click();
}
async function handleAction(action, element) {
  if (action === 'raw-backup') { const text = localStorage.getItem(WORKSPACE_KEY); if (!text) throw Error('No saved workspace was found.'); download(`cgdev-recovery-${today()}.json`, text); toast('Saved data downloaded without changing the workspace.'); return; }
  if (action === 'enter') return enterWorkspace();
  if (action === 'sample') { if (current && !await canLeave()) return; return enterWorkspace(true); }
  if (action === 'home') { if (!await canLeave()) return; current = null; $('#welcome').hidden = false; $('#workspace').hidden = true; $('.skip-link').href = '#main-content'; history.replaceState(null, '', '#welcome'); $('#welcome-title').setAttribute('tabindex', '-1'); $('#welcome-title').focus(); window.scrollTo(0, 0); requestAnimationFrame(welcome.fit); return; }
  if (action === 'menu') return toggleMenu();
  if (action === 'close-dialog') return $('#dialog').close('cancel');
  if (!store.ready) throw Error(bootError || 'Your workspace could not be opened.');
  if (action === 'start-welcome') { await enterWorkspace(); if (!$('#workspace').hidden) await begin(welcomeType()); return; }
  if (action === 'create') return begin(element.dataset.type);
  if (action === 'new') return newPicker();
  if (action === 'library') { if (await canLeave()) { renderLibrary(); focusDesk(); } return; }
  if (action === 'clear-filters') { activeFilter = 'all'; search = ''; statusFilter = 'all'; renderLibrary(); return; }
  if (action === 'open') { if (await canLeave()) openDocument(store.get(element.dataset.id)); return; }
  if (action === 'duplicate') { openDocument(store.duplicate(element.dataset.id)); navCounts(); toast('A fresh copy is ready.'); return; }
  if (action === 'document-actions') return documentActions(element.dataset.id);
  if (action === 'step') return setStep(element.dataset.step);
  if (action === 'previous-step') return setStep(step - 1);
  if (action === 'next-step') return setStep(step + 1);
  if (action === 'view') return setEditorView(element.dataset.view);
  if (action === 'save') return saveCurrent();
  if (action === 'save-library') { if (saveCurrent()) { renderLibrary(); focusDesk(); } return; }
  if (action === 'print') return printCurrent();
  if (action === 'convert-current') return convertCurrent();
  if (['add-item', 'remove-item', 'add-section', 'remove-section'].includes(action)) {
    current = collectEditor($('#document-form'), current);
    if (action === 'add-item') { if (current.items.length >= 200) throw Error('A document can contain up to 200 line items.'); current.items.push({ desc: '', qty: 1, price: 0 }); }
    if (action === 'remove-item') current.items.splice(Number(element.dataset.index), 1);
    if (action === 'add-section') { if (current.sections.length >= 50) throw Error('A proposal can contain up to 50 sections.'); current.sections.push({ heading: '', body: '' }); }
    if (action === 'remove-section') current.sections.splice(Number(element.dataset.index), 1);
    if (action.endsWith('item')) $('#line-items').innerHTML = itemsMarkup(current); else $('#proposal-sections').innerHTML = sectionsMarkup(current);
    refreshPreview(false); queueRecovery();
    const target = action === 'add-item' ? $('.line-item:last-child .item-desc') : action === 'add-section' ? $('.section-editor:last-child input') : action === 'remove-item' ? $('[data-action="add-item"]') : $('[data-action="add-section"]'); target?.focus(); return;
  }
  if (action === 'refresh-issuer') { const profile = store.settings().from; for (const [key, value] of Object.entries(profile)) { const input = $(`[data-field="from.${key}"]`); if (input) input.value = value; } refreshPreview(); queueRecovery(); return; }
  if (action === 'profile') { if (await canLeave()) renderProfile(); return; }
  if (action === 'activity') { if (await canLeave()) renderActivity(); return; }
  if (action === 'backup') return backupDialog();
  if (action === 'export') { download(`cgdev-backup-${today()}.json`, store.exportAll()); toast('Backup downloaded. Keep this file private.'); return; }
  if (action === 'import') return importBackup();
  if (action === 'resume') return recoverDraft();
  if (action === 'discard-recovery') { const result = await modal('Discard this unfinished draft?', '<p>This removes its recovery copy. Documents already saved in your library stay in place.</p>', [{ value: 'cancel', label: 'Keep draft' }, { value: 'discard', label: 'Discard draft', danger: true }]); if (result === 'discard') { store.clearRecovery(); renderLibrary(); } return; }
  if (action === 'reload') { if (!await canLeave()) return; store.init(); $('#conflict-banner').hidden = true; renderLibrary(); return; }
}
function queueRecovery() {
  updateSaveIndicator(); clearTimeout(recoveryTimer);
  recoveryTimer = setTimeout(() => { if (!dirty()) return; try { store.saveRecovery(current); updateSaveIndicator(true); } catch (error) { reportError(error); } }, 700);
}
document.addEventListener('click', event => {
  const filter = event.target.closest('[data-filter]');
  if (filter) { (async () => { if (!await canLeave()) return; activeFilter = filter.dataset.filter; statusFilter = 'all'; search = ''; closeMenu(); renderLibrary(); focusDesk(); })().catch(reportError); return; }
  const action = event.target.closest('[data-action]'); if (!action) return; event.preventDefault();
  if (menuOverlay && action.dataset.action !== 'menu') closeMenu();
  Promise.resolve().then(() => handleAction(action.dataset.action, action)).catch(reportError);
});
document.addEventListener('input', event => {
  if (event.target.id === 'search') { search = event.target.value; renderList(); return; }
  if (event.target.closest('#document-form')) { refreshPreview(); queueRecovery(); }
});
document.addEventListener('change', event => { if (event.target.id === 'status-filter') { statusFilter = event.target.value; renderList(); } else if (event.target.closest('#document-form')) { refreshPreview(); queueRecovery(); } });
document.addEventListener('submit', event => { if (event.target.id === 'document-form') { event.preventDefault(); saveCurrent(); } });
window.addEventListener('resize', () => { fitPaper(); if (innerWidth > 760) closeMenu(); });
window.addEventListener('storage', event => { if (event.key === WORKSPACE_KEY) { if (current) $('#conflict-banner').hidden = false; else { try { store.init(); if (!$('#workspace').hidden && currentView === 'library') renderLibrary(); } catch (error) { reportError(error); } } } });
window.addEventListener('beforeunload', event => { if (dirty()) { try { store.saveRecovery(current); } catch { /* The unsaved-change prompt remains. */ } event.preventDefault(); event.returnValue = ''; } });
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && menuOverlay) { closeMenu(); $('[data-action="menu"]').focus(); }
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's' && current) { event.preventDefault(); saveCurrent(); }
  if (event.key === 'Tab' && menuOverlay) { const controls = $$('a,button', $('.sidebar')); if (event.shiftKey && document.activeElement === controls[0]) { event.preventDefault(); controls.at(-1).focus(); } else if (!event.shiftKey && document.activeElement === controls.at(-1)) { event.preventDefault(); controls[0].focus(); } }
});
if (bootError) { $('#boot-error').hidden = false; $('#boot-error').textContent = bootError; try { $('#recovery-download').hidden = !localStorage.getItem(WORKSPACE_KEY); } catch { /* Storage is unavailable. */ } }
if (location.hash === '#workspace') enterWorkspace().catch(reportError);
