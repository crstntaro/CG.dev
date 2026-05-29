/* ===========================================================
   storage.js — persistence + shared helpers (Supabase + RLS)
   -----------------------------------------------------------
   Data lives in Postgres, gated by Row-Level Security so each
   user only ever sees their own rows. A small in-memory cache
   keeps the UI synchronous; writes go through to Supabase and
   are recorded in the activity log.
   =========================================================== */

const SETTINGS_LEGACY_KEY = 'cgdev.settings.v1';   // (legacy localStorage, read-only fallback)

/* ----- default issuer / brand profile (editable in-app) ----- */
const DEFAULT_SETTINGS = {
  from: {
    name: 'Cristian Gannaban',
    business: 'CG.dev',
    email: 'cristian.gannaban24@gmail.com',
    phone: '0997 079 0786',
    social: '@crstntaro',
    address: ''
  },
  currency: { code: 'PHP', symbol: '₱' },
  counters: { quotation: 0, invoice: 0, proposal: 0 }
};

const CURRENCIES = [
  { code:'PHP', symbol:'₱' }, { code:'USD', symbol:'$' }, { code:'EUR', symbol:'€' },
  { code:'GBP', symbol:'£' }, { code:'JPY', symbol:'¥' }, { code:'AUD', symbol:'A$' },
  { code:'CAD', symbol:'C$' }, { code:'SGD', symbol:'S$' }, { code:'AED', symbol:'د.إ' },
  { code:'INR', symbol:'₹' }, { code:'CNY', symbol:'¥' }, { code:'HKD', symbol:'HK$' }
];

const DOC_TYPES = {
  quotation: { label:'Quotation', title:'QUOTATION', prefix:'QUO', dateLabel:'Valid Until',
               statuses:['draft','sent','accepted','declined'] },
  invoice:   { label:'Invoice',   title:'INVOICE',   prefix:'INV', dateLabel:'Due Date',
               statuses:['draft','sent','paid','overdue'] },
  proposal:  { label:'Proposal',  title:'PROPOSAL',  prefix:'PRO', dateLabel:'Valid Until',
               statuses:['draft','sent','accepted','declined'] }
};

function mergeSettings(s){
  if(!s) return structuredClone(DEFAULT_SETTINGS);
  return {
    ...DEFAULT_SETTINGS, ...s,
    from:{...DEFAULT_SETTINGS.from, ...(s.from||{})},
    currency:{...DEFAULT_SETTINGS.currency, ...(s.currency||{})},
    counters:{...DEFAULT_SETTINGS.counters, ...(s.counters||{})}
  };
}

const Store = {
  _uid: null,
  _docs: [],
  _settings: structuredClone(DEFAULT_SETTINGS),
  _activity: [],
  ready: false,

  /* ---------- bootstrap: load everything for the signed-in user ---------- */
  async init(){
    const { data:{ user } } = await sb.auth.getUser();
    if(!user) throw new Error('Not authenticated');
    this._uid = user.id;
    await Promise.all([ this._loadSettings(), this._loadDocs(), this._loadActivity() ]);
    this.ready = true;
  },
  reset(){ this._uid=null; this._docs=[]; this._activity=[]; this._settings=structuredClone(DEFAULT_SETTINGS); this.ready=false; },

  /* ---------- settings ---------- */
  async _loadSettings(){
    const { data, error } = await sb.from('settings').select('data').maybeSingle();
    if(error) console.error('settings load', error);
    if(data && data.data){ this._settings = mergeSettings(data.data); return; }
    // first run for this user — seed a row (migrate legacy local settings if present)
    let seed = DEFAULT_SETTINGS;
    try{ const l = JSON.parse(localStorage.getItem(SETTINGS_LEGACY_KEY)); if(l) seed = l; }catch(e){}
    this._settings = mergeSettings(seed);
    await this._persistSettings();
  },
  getSettings(){ return this._settings; },
  async saveSettings(s){ this._settings = mergeSettings(s); await this._persistSettings(); },
  async _persistSettings(){
    const { error } = await sb.from('settings').upsert({
      user_id:this._uid, data:this._settings, updated_at:new Date().toISOString()
    });
    if(error){ console.error('settings save', error); throw error; }
  },

  /* ---------- documents ---------- */
  async _loadDocs(){
    const { data, error } = await sb.from('documents')
      .select('doc').order('updated_at',{ ascending:false });
    if(error){ console.error('docs load', error); this._docs=[]; return; }
    this._docs = (data||[]).map(r => r.doc);
  },
  all(){ return this._docs.slice(); },
  get(id){ return this._docs.find(d => d.id === id) || null; },

  async save(doc){
    const exists = this._docs.some(d => d.id === doc.id);
    doc.updatedAt = Date.now();
    if(!exists) doc.createdAt = doc.createdAt || Date.now();

    const i = this._docs.findIndex(d => d.id === doc.id);
    if(i >= 0) this._docs[i] = doc; else this._docs.unshift(doc);

    const { error } = await sb.from('documents').upsert({
      id: doc.id, user_id:this._uid, type: doc.type, doc,
      created_at: new Date(doc.createdAt).toISOString(),
      updated_at: new Date(doc.updatedAt).toISOString()
    });
    if(error){ console.error('doc save', error); throw error; }
    await this._log(exists ? 'edit' : 'create', doc);
    return doc;
  },

  async remove(id){
    const doc = this.get(id);
    this._docs = this._docs.filter(d => d.id !== id);
    const { error } = await sb.from('documents').delete().eq('id', id);
    if(error){ console.error('doc delete', error); throw error; }
    await this._log('delete', doc);
  },

  async duplicate(id){
    const src = this.get(id); if(!src) return null;
    const copy = structuredClone(src);
    copy.id = uid();
    copy.number = await nextNumber(copy.type);
    copy.status = 'draft';
    copy.issueDate = todayISO();
    copy.createdAt = copy.updatedAt = Date.now();
    delete copy._isNew;
    // insert without firing a 'create' log; record a 'duplicate' instead
    this._docs.unshift(copy);
    const { error } = await sb.from('documents').upsert({
      id: copy.id, user_id:this._uid, type: copy.type, doc: copy,
      created_at: new Date(copy.createdAt).toISOString(),
      updated_at: new Date(copy.updatedAt).toISOString()
    });
    if(error){ console.error('doc duplicate', error); throw error; }
    await this._log('duplicate', copy, `from ${src.number||''}`.trim());
    return copy;
  },

  /* ---------- numbering ---------- */
  async bumpCounter(type){
    this._settings.counters[type] = (this._settings.counters[type]||0) + 1;
    await this._persistSettings();
    return this._settings.counters[type];
  },

  /* ---------- activity log ---------- */
  async _loadActivity(){
    const { data, error } = await sb.from('activity_log')
      .select('*').order('created_at',{ ascending:false }).limit(200);
    if(error){ console.error('activity load', error); this._activity=[]; return; }
    this._activity = data||[];
  },
  activity(){ return this._activity.slice(); },
  async _log(action, doc, detail){
    const row = {
      user_id:this._uid, action,
      doc_id: doc?.id || null,
      doc_number: doc?.number || null,
      doc_type: doc?.type || null,
      detail: detail || null
    };
    const { data, error } = await sb.from('activity_log').insert(row).select().single();
    if(error){ console.error('activity log', error); return; }
    if(data) this._activity.unshift(data);
  },

  /* ---------- backup ---------- */
  exportAll(){
    return JSON.stringify({ settings:this._settings, docs:this._docs, exportedAt:Date.now() }, null, 2);
  },
  async importAll(json){
    const data = JSON.parse(json);
    if(data.settings) await this.saveSettings(data.settings);
    if(Array.isArray(data.docs) && data.docs.length){
      for(const d of data.docs){
        const i = this._docs.findIndex(x => x.id === d.id);
        if(i >= 0) this._docs[i] = d; else this._docs.unshift(d);
      }
      const rows = data.docs.map(d => ({
        id:d.id, user_id:this._uid, type:d.type, doc:d,
        updated_at:new Date().toISOString()
      }));
      const { error } = await sb.from('documents').upsert(rows);
      if(error){ console.error('import', error); throw error; }
      await this._log('import', null, `${data.docs.length} document(s)`);
    }
  }
};

/* ===================== shared helpers ===================== */
function uid(){ return 'd_' + Date.now().toString(36) + Math.random().toString(36).slice(2,7); }
function todayISO(){ return new Date().toISOString().slice(0,10); }
function addDaysISO(days){ const d=new Date(); d.setDate(d.getDate()+days); return d.toISOString().slice(0,10); }

async function nextNumber(type){
  const n = await Store.bumpCounter(type);
  const year = new Date().getFullYear();
  return `${DOC_TYPES[type].prefix}-${year}-${String(n).padStart(4,'0')}`;
}

function fmtMoney(amount, currency){
  const a = Number(amount)||0;
  try{
    return new Intl.NumberFormat('en-US',{style:'currency',currency:currency.code,
      minimumFractionDigits:2, maximumFractionDigits:2}).format(a);
  }catch(e){
    return (currency.symbol||'') + a.toLocaleString('en-US',{minimumFractionDigits:2, maximumFractionDigits:2});
  }
}
function fmtDate(iso){
  if(!iso) return '—';
  const d = new Date(iso+'T00:00:00');
  if(isNaN(d)) return iso;
  return d.toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'});
}
function fmtDateTime(ts){
  const d = new Date(ts);
  if(isNaN(d)) return '—';
  return d.toLocaleString('en-US',{month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit'});
}
function esc(s){ return String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])); }

/* totals from a doc */
function computeTotals(doc){
  const sub = (doc.items||[]).reduce((s,it)=> s + (Number(it.qty)||0)*(Number(it.price)||0), 0);
  let discount = 0;
  if(doc.discountType === 'percent') discount = sub * (Number(doc.discount)||0)/100;
  else discount = Number(doc.discount)||0;
  const taxed = Math.max(0, sub - discount);
  const tax = taxed * (Number(doc.taxRate)||0)/100;
  const total = taxed + tax;
  return { sub, discount, tax, total };
}
