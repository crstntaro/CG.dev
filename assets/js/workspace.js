import { TYPES, clone, id, today, daysFromNow, normalizeDocument, normalizeSettings, blankDocument, nextNumber, DEFAULT_SETTINGS } from './model.js';
export const WORKSPACE_KEY = 'cgdev.workspace.v2';
export const RECOVERY_KEY = 'cgdev.recovery.v2';
const initial = () => ({ version: 2, revision: 0, settings: clone(DEFAULT_SETTINGS), docs: [], activity: [] });
export class Workspace {
  constructor(storage = localStorage) { this.storage = storage; this.state = initial(); this.ready = false; }
  init() {
    const raw = this.storage.getItem(WORKSPACE_KEY);
    if (raw) {
      let parsed; try { parsed = JSON.parse(raw); } catch { throw Error('The saved workspace could not be read. Your data has been left untouched.'); }
      if (parsed.version !== 2 || !Array.isArray(parsed.docs) || parsed.docs.length > 2000 || !Number.isInteger(parsed.revision)) throw Error('This workspace format is not supported. Your data has been left untouched.');
      this.state = { version: 2, revision: parsed.revision, settings: normalizeSettings(parsed.settings), docs: parsed.docs.map(normalizeDocument), activity: Array.isArray(parsed.activity) ? parsed.activity.slice(0, 200) : [] };
    } else {
      const probe = 'cgdev.storage-check'; this.storage.setItem(probe, '1'); this.storage.removeItem(probe);
      try { const profile = JSON.parse(this.storage.getItem('cgdev.settings.v1')); if (profile) this.state.settings = normalizeSettings(profile); } catch { /* Keep defaults if legacy settings are invalid. */ }
    }
    this.ready = true; return this;
  }
  snapshot() { return clone(this.state); }
  all() { return clone(this.state.docs).sort((a, b) => b.updatedAt - a.updatedAt); }
  get(docId) { return clone(this.state.docs.find(doc => doc.id === docId) || null); }
  settings() { return clone(this.state.settings); }
  activity() { return clone(this.state.activity); }
  _commit(work) {
    if (!this.ready) throw Error('Open your workspace first.');
    let latest; try { latest = JSON.parse(this.storage.getItem(WORKSPACE_KEY) || 'null'); } catch { throw Error('Saved data changed unexpectedly. Export a backup before continuing.'); }
    if ((latest?.revision || 0) !== this.state.revision) throw Error('This workspace changed in another tab. Reload it before saving to avoid overwriting those changes.');
    const next = this.snapshot(); const result = work(next); next.revision++;
    try { this.storage.setItem(WORKSPACE_KEY, JSON.stringify(next)); } catch { throw Error('The browser could not save this change. Free some storage or download a backup. Your previous data is intact.'); }
    this.state = next; return result;
  }
  _log(state, action, doc, detail = '') { state.activity.unshift({ id: id(), action, number: doc?.number || '', type: doc?.type || '', detail, at: Date.now() }); state.activity = state.activity.slice(0, 200); }
  _rememberNumber(state, doc) {
    const prefix = `${TYPES[doc.type].prefix}-${new Date().getFullYear()}-`;
    const sequence = Number(doc.number.slice(prefix.length));
    if (doc.number.startsWith(prefix) && /^\d+$/.test(doc.number.slice(prefix.length)) && Number.isSafeInteger(sequence) && sequence <= 1e7) state.settings.counters[doc.type] = Math.max(state.settings.counters[doc.type] || 0, sequence);
  }
  create(type) { return blankDocument(type, this.state.settings, this.state.docs); }
  save(source) {
    const doc = normalizeDocument(source);
    return this._commit(state => {
      if (state.docs.some(d => d.id !== doc.id && d.number.toLowerCase() === doc.number.toLowerCase())) throw Error('That document number is already in use. Choose a different number.');
      const index = state.docs.findIndex(d => d.id === doc.id); doc.updatedAt = Date.now();
      if (index < 0) { if (state.docs.length >= 2000) throw Error('The workspace is full. Export and archive older documents first.'); state.docs.unshift(doc); } else state.docs[index] = doc;
      this._rememberNumber(state, doc); this._log(state, index < 0 ? 'create' : 'edit', doc); return clone(doc);
    });
  }
  remove(docId) { return this._commit(state => { const doc = state.docs.find(d => d.id === docId); if (!doc) throw Error('This document no longer exists.'); state.docs = state.docs.filter(d => d.id !== docId); this._log(state, 'delete', doc); }); }
  duplicate(docId, convert = false) {
    const source = this.get(docId); if (!source) throw Error('This document no longer exists.');
    const copy = clone(source); copy.id = id(); copy.type = convert ? 'invoice' : copy.type; copy.number = nextNumber(copy.type, this.state.docs, this.state.settings.counters); copy.status = 'draft'; copy.issueDate = today(); copy.dueDate = daysFromNow(copy.type === 'invoice' ? 14 : 30); copy.createdAt = copy.updatedAt = Date.now();
    if (convert) { copy.notes = `Prepared from ${source.number}.${copy.notes ? '\n' + copy.notes : ''}`; copy.title = ''; copy.intro = ''; copy.sections = []; }
    return this._commit(state => { const doc = normalizeDocument(copy); if (state.docs.length >= 2000) throw Error('The workspace is full.'); state.docs.unshift(doc); this._rememberNumber(state, doc); this._log(state, convert ? 'convert' : 'duplicate', doc, `From ${source.number}`); return clone(doc); });
  }
  saveSettings(settings) { return this._commit(state => { const next = normalizeSettings(settings); for (const type of Object.keys(TYPES)) next.counters[type] = Math.max(next.counters[type], state.settings.counters[type]); state.settings = next; this._log(state, 'profile', null); }); }
  exportAll() { return JSON.stringify({ format: 'cgdev-workspace', version: 2, exportedAt: new Date().toISOString(), settings: this.settings(), docs: this.all() }, null, 2); }
  inspectImport(text) {
    let data; try { data = JSON.parse(text); } catch { throw Error('Choose a valid CG.dev JSON backup.'); }
    if (!data || typeof data !== 'object' || !Array.isArray(data.docs) || data.docs.length > 2000 || data.version && data.version !== 2 || data.format && data.format !== 'cgdev-workspace') throw Error('This is not a supported CG.dev backup.');
    const docs = data.docs.map(normalizeDocument), ids = new Set(), numbers = new Set();
    for (const doc of docs) { if (ids.has(doc.id) || numbers.has(doc.number.toLowerCase())) throw Error('The backup contains duplicate IDs or document numbers.'); ids.add(doc.id); numbers.add(doc.number.toLowerCase()); }
    return { docs, settings: data.settings ? normalizeSettings(data.settings) : null };
  }
  importAll(prepared, importProfile = false) {
    return this._commit(state => {
      let added = 0; for (const doc of prepared.docs) { if (state.docs.some(d => d.id === doc.id || d.number.toLowerCase() === doc.number.toLowerCase())) continue; state.docs.push(clone(doc)); added++; }
      if (state.docs.length > 2000) throw Error('This backup would exceed the workspace limit. Nothing was imported.');
      if (importProfile && prepared.settings) { const counters = clone(state.settings.counters); state.settings = clone(prepared.settings); for (const key of Object.keys(TYPES)) state.settings.counters[key] = Math.max(counters[key], state.settings.counters[key]); }
      state.docs.forEach(doc => this._rememberNumber(state, doc));
      this._log(state, 'import', null, `${added} added; ${prepared.docs.length - added} already present`); return added;
    });
  }
  saveRecovery(doc) { try { this.storage.setItem(RECOVERY_KEY, JSON.stringify({ doc, at: Date.now() })); } catch { throw Error('Draft recovery could not be saved. Save your document or download a backup before leaving.'); } }
  recovery() { try { const value = JSON.parse(this.storage.getItem(RECOVERY_KEY)); return value ? { doc: normalizeDocument(value.doc), at: value.at } : null; } catch { return null; } }
  clearRecovery() { this.storage.removeItem(RECOVERY_KEY); }
  seedSamples() {
    return this._commit(state => {
      if (state.docs.some(d => d.client.email === 'hello@example.com')) throw Error('Sample documents are already in your library.');
      for (const [type, name, amount, status] of [['quotation', 'Website refresh', 18000, 'sent'], ['proposal', 'Brand & web direction', 32000, 'draft'], ['invoice', 'Landing page development', 12000, 'paid']]) {
        const doc = blankDocument(type, state.settings, state.docs); doc.client = { name: 'Alex Rivera', company: 'Sample Studio', email: 'hello@example.com', phone: '', address: 'Demonstration client · not a real record' }; doc.items = [{ desc: name, qty: 1, price: amount }]; doc.status = status; doc.notes = 'Sample document. Edit or delete this example before using it for client work.'; doc.title = type === 'proposal' ? 'A clearer digital presence' : '';
        if (type === 'proposal') { doc.intro = 'A considered identity and a practical website, built around your next chapter.'; doc.sections = [{ heading: 'The opportunity', body: 'Bring the brand story, services, and contact experience together in a focused digital home.' }, { heading: 'Scope & timeline', body: 'Discovery and direction, interface design, development, and handover. Estimated timeline: four weeks after kickoff.' }]; }
        state.docs.push(doc); this._rememberNumber(state, doc); this._log(state, 'sample', doc);
      }
    });
  }
}
