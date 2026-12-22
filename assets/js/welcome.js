import { TYPES, DEFAULT_SETTINGS, blankDocument } from './model.js';
import { renderPaper } from './paper.js';
const descriptions = {
  quotation: { title: 'A clear price. A shared starting point.', text: 'Put a thoughtful estimate in front of your client before the work begins.', includes: ['Itemized scope & pricing', 'Validity dates, discounts & tax', 'A clean route from quote to invoice'] },
  proposal: { title: 'Give a good idea a considered plan.', text: 'Connect the direction, deliverables, timeline, and investment in one document.', includes: ['An introduction in your own words', 'Flexible scope & timeline sections', 'Project pricing, notes & terms'] },
  invoice: { title: 'Good work, ready to be paid.', text: 'Bring the bill, due date, and payment instructions together without the back-and-forth.', includes: ['Client details & line items', 'Due dates & payment instructions', 'Paid and overdue status tracking'] },
};
let selected = 'quotation';
export const welcomeType = () => selected;
export function mountWelcome() {
  const host = document.querySelector('#welcome-document');
  function fit() {
    const paper = host.querySelector('.document-paper'); if (!paper || !host.parentElement.clientWidth) return;
    const frame = host.parentElement, styles = getComputedStyle(frame), available = frame.clientWidth - parseFloat(styles.paddingLeft) - parseFloat(styles.paddingRight);
    const scale = Math.min(.84, available / 794); paper.style.transform = `scale(${scale})`; host.style.width = `${794 * scale}px`; host.style.height = `${paper.offsetHeight * scale}px`;
  }
  function choose(type, focus = false) {
    selected = type;
    const settings = structuredClone(DEFAULT_SETTINGS); settings.from = { name: 'Independent design & development', business: 'CG.dev', email: 'hello@example.com', phone: '', address: '', social: '' };
    const doc = blankDocument(type, settings, []); doc.number = `${TYPES[type].prefix}—EXAMPLE`; doc.client = { name: 'Jordan Lee', company: 'Sample Studio', email: '', phone: '', address: '' };
    doc.items = type === 'invoice' ? [{ desc: 'Website project · design milestone', qty: 1, price: 18000 }] : [{ desc: 'Website design & direction', qty: 1, price: 18000 }, { desc: 'Development & handover', qty: 1, price: 22000 }];
    if (type === 'proposal') { doc.title = 'A considered digital presence.'; doc.intro = 'A focused website that tells your story and makes the next step clear.'; doc.sections = [{ heading: 'The approach', body: 'Discovery, visual direction, design, development, and a practical handover. Four weeks from kickoff.' }]; }
    else if (type === 'invoice') doc.payInfo = 'Bank transfer · include the invoice number as your reference.';
    else doc.notes = 'This estimate gives us a shared starting point. Let’s confirm the scope before kickoff.';
    host.innerHTML = renderPaper(doc); host.parentElement.scrollTop = 0;
    document.querySelector('#welcome-document-name').textContent = TYPES[type].label;
    document.querySelector('#welcome-example-title').textContent = descriptions[type].title;
    document.querySelector('#welcome-example-description').textContent = descriptions[type].text;
    const includes = document.querySelector('#welcome-includes'); includes.replaceChildren(...descriptions[type].includes.map(text => { const li = document.createElement('li'); li.textContent = text; return li; }));
    document.querySelector('#welcome-start-label').textContent = `Draft ${type === 'invoice' ? 'an' : 'a'} ${TYPES[type].label.toLowerCase()}`;
    document.querySelectorAll('[data-welcome-type]').forEach(button => { const active = button.dataset.welcomeType === type; button.setAttribute('aria-selected', String(active)); button.tabIndex = active ? 0 : -1; if (focus && active) button.focus(); });
    document.querySelector('#welcome-preview-panel').setAttribute('aria-labelledby', 'welcome-tab-' + type);
    requestAnimationFrame(fit);
  }
  const tabs = [...document.querySelectorAll('[data-welcome-type]')];
  tabs.forEach((button, index) => {
    button.addEventListener('click', () => choose(button.dataset.welcomeType));
    button.addEventListener('keydown', event => { const position = event.key === 'ArrowRight' ? (index + 1) % tabs.length : event.key === 'ArrowLeft' ? (index + tabs.length - 1) % tabs.length : event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : -1; if (position < 0) return; event.preventDefault(); choose(tabs[position].dataset.welcomeType, true); });
  });
  window.addEventListener('resize', fit); document.fonts.ready.then(fit); choose('quotation');
  return { fit };
}
