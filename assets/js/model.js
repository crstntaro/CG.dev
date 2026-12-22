export const TYPES = {
  quotation: { label: 'Quotation', prefix: 'QUO', verb: 'Estimate the work.', description: 'Set a clear price before you begin.', dateLabel: 'Valid until', statuses: ['draft', 'sent', 'accepted', 'declined'] },
  proposal: { label: 'Proposal', prefix: 'PRO', verb: 'Share the bigger picture.', description: 'Bring scope, timeline, and budget together.', dateLabel: 'Valid until', statuses: ['draft', 'sent', 'accepted', 'declined'] },
  invoice: { label: 'Invoice', prefix: 'INV', verb: 'Make the next step simple.', description: 'A clear bill, ready for your client.', dateLabel: 'Due date', statuses: ['draft', 'sent', 'paid', 'overdue'] },
};
export const CURRENCIES = ['PHP', 'USD', 'EUR', 'GBP', 'JPY', 'AUD', 'CAD', 'SGD', 'AED', 'INR', 'CNY', 'HKD'];
export const DEFAULT_SETTINGS = {
  from: { name: 'Cristian Gannaban', business: 'CG.dev', email: 'cristian.gannaban24@gmail.com', phone: '', social: '@crstntaro', address: '' },
  currency: { code: 'PHP', symbol: '₱' }, counters: { quotation: 0, proposal: 0, invoice: 0 },
};
export const clone = value => structuredClone(value);
export const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const id = () => 'd_' + crypto.randomUUID();
export function today(date = new Date()) { return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`; }
export function daysFromNow(days) { const date = new Date(); date.setDate(date.getDate() + days); return today(date); }
export function validDate(value) { if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false; const d = new Date(value + 'T12:00:00'); return !Number.isNaN(+d) && today(d) === value; }
export function dateLabel(value) { return validDate(value || '') ? new Date(value + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '—'; }
export function timeLabel(value) { return new Date(value).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }); }
export const currencyCode = value => CURRENCIES.includes(typeof value === 'string' ? value : value?.code) ? (typeof value === 'string' ? value : value.code) : 'PHP';
export function money(value, currency = 'PHP') { return new Intl.NumberFormat('en-US', { style: 'currency', currency: currencyCode(currency) }).format(Number(value) || 0); }
export function currencyObject(code) { code = currencyCode(code); return { code, symbol: new Intl.NumberFormat('en-US', { style: 'currency', currency: code }).formatToParts(0).find(p => p.type === 'currency')?.value || code }; }
function factor(currency) { return 10 ** new Intl.NumberFormat('en-US', { style: 'currency', currency: currencyCode(currency) }).resolvedOptions().maximumFractionDigits; }
function round(value) { return Math.round(value + Number.EPSILON * Math.abs(value)); }
function minor(value, unit) { const [coefficient, exponent = '0'] = String(value).split('e'); return round(Number(`${coefficient}e${Number(exponent) + Math.log10(unit)}`)); }
export function totals(doc) {
  const unit = factor(doc.currency), safe = v => Math.max(0, Number(v) || 0);
  const lines = (doc.items || []).map(item => round(minor(safe(item.price), unit) * safe(item.qty)));
  const subtotal = lines.reduce((a, b) => a + b, 0);
  const discount = Math.min(subtotal, doc.discountType === 'percent' ? round(subtotal * Math.min(100, safe(doc.discount)) / 100) : minor(safe(doc.discount), unit));
  const tax = round((subtotal - discount) * safe(doc.taxRate) / 100);
  return { sub: subtotal / unit, discount: discount / unit, tax: tax / unit, total: (subtotal - discount + tax) / unit, lines: lines.map(n => n / unit) };
}
export function statusOf(doc) { return doc.type === 'invoice' && doc.status === 'sent' && doc.dueDate && doc.dueDate < today() ? 'overdue' : doc.status; }
export function nextNumber(type, docs, counters = {}) {
  const prefix = `${TYPES[type].prefix}-${new Date().getFullYear()}-`;
  const maximum = docs.reduce((max, d) => { const n = Number(d.number?.slice(prefix.length)); return d.number?.startsWith(prefix) && Number.isSafeInteger(n) && n <= 1e7 ? Math.max(max, n) : max; }, Number(counters[type]) || 0);
  if (maximum >= 1e7) throw Error('The automatic document numbering limit has been reached.');
  return prefix + String(maximum + 1).padStart(4, '0');
}
export function blankDocument(type, settings, docs) {
  if (!Object.hasOwn(TYPES, type)) throw Error('Choose a document type.');
  return { id: id(), type, number: nextNumber(type, docs, settings.counters), status: 'draft', issueDate: today(), dueDate: daysFromNow(type === 'invoice' ? 14 : 30), currency: clone(settings.currency), from: clone(settings.from), client: { name: '', company: '', email: '', phone: '', address: '' }, title: type === 'proposal' ? 'Project proposal' : '', intro: '', sections: type === 'proposal' ? [{ heading: 'Overview', body: '' }, { heading: 'Scope of work', body: '' }, { heading: 'Timeline', body: '' }] : [], items: [{ desc: '', qty: 1, price: 0 }], taxRate: 0, discount: 0, discountType: 'amount', payInfo: '', notes: '', terms: '', createdAt: Date.now(), updatedAt: Date.now() };
}
const string = (value, max = 500) => { if (value == null) return ''; if (typeof value !== 'string' || value.length > max) throw Error('A text field is invalid or too long.'); return value; };
function number(value, max = 1e9) { if (value === '' || value == null) return 0; const n = Number(value); if (!Number.isFinite(n) || n < 0 || n > max) throw Error('Amounts and quantities must be valid, non-negative numbers.'); return n; }
export function normalizeSettings(source = {}) {
  if (!source || typeof source !== 'object' || Array.isArray(source)) throw Error('The brand profile is invalid.');
  const from = {}; for (const key of Object.keys(DEFAULT_SETTINGS.from)) from[key] = string(source.from?.[key] ?? DEFAULT_SETTINGS.from[key], key === 'address' ? 3000 : 500);
  const counters = {}; for (const type of Object.keys(TYPES)) counters[type] = Math.floor(number(source.counters?.[type] || 0, 1e7));
  return { from, currency: currencyObject(source.currency), counters };
}
export function normalizeDocument(source) {
  if (!source || typeof source !== 'object' || !Object.hasOwn(TYPES, source.type)) throw Error('Unknown document type.');
  if (typeof source.id !== 'string' || !/^[A-Za-z0-9_-]{1,120}$/.test(source.id)) throw Error('A document ID is invalid.');
  if (!TYPES[source.type].statuses.includes(source.status)) throw Error('A document status is invalid.');
  if (!validDate(source.issueDate) || source.dueDate && !validDate(source.dueDate)) throw Error('A document date is invalid.');
  if (!Array.isArray(source.items) || source.items.length > 200) throw Error('A document must have at most 200 line items.');
  const from = {}, client = {}; for (const key of Object.keys(DEFAULT_SETTINGS.from)) from[key] = string(source.from?.[key], key === 'address' ? 3000 : 500);
  for (const key of ['name', 'company', 'email', 'phone', 'address']) client[key] = string(source.client?.[key], key === 'address' ? 3000 : 500);
  const doc = { id: source.id, type: source.type, number: string(source.number, 100).trim(), status: source.status, issueDate: source.issueDate, dueDate: source.dueDate || '', currency: currencyObject(source.currency), from, client,
    title: string(source.title), intro: string(source.intro, 20000), sections: [], items: source.items.map(item => ({ desc: string(item.desc, 5000), qty: number(item.qty, 1e6), price: number(item.price, 1e9) })), taxRate: number(source.taxRate, 100), discount: number(source.discount), discountType: source.discountType === 'percent' ? 'percent' : 'amount', payInfo: string(source.payInfo, 10000), notes: string(source.notes, 20000), terms: string(source.terms, 20000), createdAt: number(source.createdAt || Date.now(), 9e15), updatedAt: number(source.updatedAt || Date.now(), 9e15) };
  if (!doc.number) throw Error('Give this document a number.');
  if (doc.discountType === 'percent' && doc.discount > 100) throw Error('A percentage discount cannot exceed 100%.');
  if (source.sections != null && (!Array.isArray(source.sections) || source.sections.length > 50)) throw Error('A proposal must have at most 50 sections.');
  doc.sections = (source.sections || []).map(s => ({ heading: string(s.heading), body: string(s.body, 30000) }));
  if (!Number.isSafeInteger(Math.round(totals(doc).total * factor(doc.currency))) || totals(doc).total > 1e12) throw Error('The document total is too large.');
  return doc;
}
export function reviewIssues(doc) {
  const issues = [];
  if (!doc.client.name.trim()) issues.push({ step: 0, text: 'Add a client name.' });
  if (doc.client.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(doc.client.email)) issues.push({ step: 0, text: 'Check the client email address.' });
  if (!doc.items.some(i => i.desc.trim() && Number(i.qty) > 0)) issues.push({ step: 1, text: 'Describe at least one line item with a quantity.' });
  if (doc.items.some(i => !i.desc.trim() || Number(i.qty) <= 0)) issues.push({ step: 1, text: 'Complete each line item or remove empty rows.' });
  if (doc.dueDate && doc.dueDate < doc.issueDate) issues.push({ step: 2, text: `${TYPES[doc.type].dateLabel} must be on or after the issue date.` });
  if (!doc.from.name.trim()) issues.push({ step: 2, text: 'Add your name to the issuer details.' });
  return issues;
}
