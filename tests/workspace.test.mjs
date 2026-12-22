import test from 'node:test';
import assert from 'node:assert/strict';
import { Workspace, WORKSPACE_KEY } from '../assets/js/workspace.js';
import { totals, DEFAULT_SETTINGS, clone, normalizeDocument, today, statusOf, reviewIssues } from '../assets/js/model.js';
class MemoryStorage { constructor() { this.data = new Map(); this.fail = false; } getItem(key) { return this.data.get(key) ?? null; } setItem(key, value) { if (this.fail) throw Error('Quota exceeded'); this.data.set(key, value); } removeItem(key) { this.data.delete(key); } }
const setup = () => { const storage = new MemoryStorage(); return { storage, store: new Workspace(storage).init() }; };
const complete = store => { const doc = store.create('quotation'); doc.client.name = 'Test Client'; doc.items = [{ desc: 'Design', qty: 2, price: 149.95 }]; return doc; };
test('currency totals round line items and tax in minor units', () => {
  const doc = { currency: { code: 'PHP' }, items: [{ qty: 3, price: .1 }, { qty: 1, price: .2 }], discountType: 'percent', discount: 10, taxRate: 12 };
  assert.deepEqual(totals(doc), { sub: .5, discount: .05, tax: .05, total: .5, lines: [.3, .2] });
  doc.currency.code = 'JPY'; doc.items = [{ qty: 3, price: 100 }]; doc.discount = 0; assert.equal(totals(doc).total, 336);
});
test('discounts cannot produce negative totals and percent discounts are validated', () => {
  const { store } = setup(); const doc = complete(store); doc.discount = 10000; assert.equal(totals(doc).total, 0);
  doc.discountType = 'percent'; doc.discount = 101; assert.throws(() => store.save(doc), /cannot exceed/); assert.equal(store.all().length, 0);
});
test('imported fractional prices round consistently with the displayed currency', () => { assert.equal(totals({ currency: { code: 'PHP' }, items: [{ qty: 1, price: 1.005 }] }).total, 1.01); assert.equal(totals({ currency: { code: 'PHP' }, items: [{ qty: 1, price: 1e-7 }] }).total, 0); });
test('deleting a document or updating the profile does not reuse its issued number', () => { const { store } = setup(); const saved = store.save(complete(store)); store.remove(saved.id); store.saveSettings(clone(DEFAULT_SETTINGS)); assert.notEqual(store.create('quotation').number, saved.number); });
test('save, edit and reload persist documents and preserve client text', () => {
  const { store, storage } = setup(); const doc = complete(store); doc.notes = '<script>example only</script>'; store.save(doc);
  const reopened = new Workspace(storage).init(); assert.equal(reopened.get(doc.id).notes, doc.notes); doc.client.name = 'Updated Client'; reopened.save(doc);
  assert.equal(new Workspace(storage).init().get(doc.id).client.name, 'Updated Client');
});
test('editing a fetched document never mutates the saved version until save succeeds', () => { const { store } = setup(); const doc = store.save(complete(store)); const draft = store.get(doc.id); draft.client.name = 'Unsaved'; assert.equal(store.get(doc.id).client.name, 'Test Client'); });
test('failed writes and deletes leave memory and saved data unchanged', () => {
  const { store, storage } = setup(); const doc = store.save(complete(store)); const before = storage.getItem(WORKSPACE_KEY); storage.fail = true; const modified = clone(doc); modified.notes = 'changed';
  assert.throws(() => store.save(modified), /could not save/); assert.throws(() => store.remove(doc.id), /could not save/); assert.equal(storage.getItem(WORKSPACE_KEY), before); assert.equal(store.get(doc.id).notes, '');
});
test('a stale tab cannot overwrite another tab’s changes', () => {
  const { store, storage } = setup(); const second = new Workspace(storage).init(); store.save(complete(store)); assert.throws(() => second.save(complete(second)), /another tab/); assert.equal(new Workspace(storage).init().all().length, 1);
});
test('duplicate and conversion use unique IDs, numbers and draft states', () => {
  const { store } = setup(); const doc = complete(store); doc.status = 'accepted'; store.save(doc); const duplicate = store.duplicate(doc.id), invoice = store.duplicate(doc.id, true);
  assert.notEqual(duplicate.id, doc.id); assert.notEqual(duplicate.number, doc.number); assert.equal(duplicate.status, 'draft'); assert.equal(invoice.type, 'invoice'); assert.equal(invoice.client.name, doc.client.name); assert.deepEqual(invoice.items, doc.items); assert.match(invoice.notes, new RegExp(doc.number)); assert.equal(store.get(doc.id).status, 'accepted');
});
test('new numbering reconciles imported documents and legacy counters', () => {
  const { store } = setup(); const doc = complete(store); doc.number = `QUO-${new Date().getFullYear()}-0123`; store.importAll(store.inspectImport(JSON.stringify({ docs: [doc] }))); assert.match(store.create('quotation').number, /-0124$/);
  const settings = clone(DEFAULT_SETTINGS); settings.counters.quotation = 400; store.saveSettings(settings); assert.match(store.create('quotation').number, /-0401$/);
});
test('backup round-trip preserves all document types and keeps existing copies', () => {
  const { store } = setup(); store.seedSamples(); const target = setup().store; const prepared = target.inspectImport(store.exportAll()); assert.equal(target.importAll(prepared, true), 3); assert.equal(target.importAll(prepared), 0); assert.deepEqual(target.all(), store.all()); assert.deepEqual(target.settings(), store.settings());
});
test('invalid imports are rejected before any document or settings are changed', () => {
  const { store, storage } = setup(); store.save(complete(store)); const before = storage.getItem(WORKSPACE_KEY), valid = complete(store); valid.id += '_new'; valid.number += '_new';
  assert.throws(() => store.inspectImport(JSON.stringify({ docs: [valid, { ...valid, id: 'bad', type: 'unknown' }] })), /Unknown/);
  assert.equal(storage.getItem(WORKSPACE_KEY), before); assert.equal(store.all().length, 1);
});
test('import does not overwrite same ID or same number with different content', () => {
  const { store } = setup(); const doc = store.save(complete(store)), imported = clone(doc); imported.client.name = 'Changed'; assert.equal(store.importAll(store.inspectImport(JSON.stringify({ docs: [imported] }))), 0); assert.equal(store.get(doc.id).client.name, 'Test Client');
});
test('malformed backups, duplicate numbers and invalid dates or values are rejected', () => {
  const { store } = setup(); const doc = complete(store);
  for (const bad of [null, [], { docs: 'not an array' }, { docs: [{ ...doc, issueDate: '2026-02-30' }] }, { docs: [{ ...doc, items: [{ desc: 'x', qty: -1, price: 1 }] }] }, { docs: [doc, { ...doc, id: 'other' }] }]) assert.throws(() => store.inspectImport(JSON.stringify(bad)));
  assert.throws(() => normalizeDocument({ ...doc, type: '__proto__' }), /Unknown/);
});
test('corrupt saved workspace remains intact on startup failure', () => { const storage = new MemoryStorage(); storage.setItem(WORKSPACE_KEY, '{broken'); assert.throws(() => new Workspace(storage).init(), /untouched/); assert.equal(storage.getItem(WORKSPACE_KEY), '{broken'); });
test('draft recovery survives reload independently of the library', () => { const { store, storage } = setup(); const doc = complete(store); store.saveRecovery(doc); const fresh = new Workspace(storage).init(); assert.equal(fresh.recovery().doc.client.name, doc.client.name); assert.equal(fresh.all().length, 0); fresh.clearRecovery(); assert.equal(fresh.recovery(), null); });
test('profile changes apply to new documents and preserve existing issuer snapshots', () => { const { store } = setup(); const doc = store.save(complete(store)), profile = store.settings(); profile.from.business = 'New Studio'; store.saveSettings(profile); assert.equal(store.create('invoice').from.business, 'New Studio'); assert.equal(store.get(doc.id).from.business, 'CG.dev'); });
test('overdue is derived for sent invoices and paid invoices remain paid', () => { const doc = { type: 'invoice', status: 'sent', dueDate: '2020-01-01' }; assert.equal(statusOf(doc), 'overdue'); doc.status = 'paid'; assert.equal(statusOf(doc), 'paid'); doc.status = 'sent'; doc.dueDate = today(); assert.equal(statusOf(doc), 'sent'); });
test('incomplete drafts save, but the PDF review identifies missing fields', () => { const { store } = setup(); const draft = store.create('quotation'); store.save(draft); assert(reviewIssues(draft).some(i => i.step === 0)); assert(reviewIssues(draft).some(i => i.step === 1)); const ready = complete(store); assert.deepEqual(reviewIssues(ready), []); });
