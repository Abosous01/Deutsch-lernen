// Мелкие кирпичики интерфейса. Весь чужой текст попадает в DOM только как текст.
import { speak } from './speech.js';

export function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v;
    else if (k === 'style') for (const [p, x] of Object.entries(v)) el.style.setProperty(p, x);
    else if (k === 'value' || k === 'checked' || k === 'disabled') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.flat(Infinity).filter(x => x != null && x !== false));
  return el;
}

const PATHS = {
  back: '<path d="M15 5l-7 7 7 7"/>',
  next: '<path d="M9 5l7 7-7 7"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  check: '<path d="M5 12.5l4.6 4.5L19 7.5"/>',
  more: '<g fill="currentColor" stroke="none"><circle cx="5.5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="18.5" cy="12" r="1.8"/></g>',
  sound: '<path d="M4 9.6v4.8h3.3L12 18.4V5.6L7.3 9.6z"/><path d="M15.4 9a4.2 4.2 0 010 6M18 6.4a8 8 0 010 11.2"/>',
  undo: '<path d="M8.5 6L4 10.5 8.5 15"/><path d="M4 10.5h10.5a5 5 0 010 10H12"/>',
  tune: '<path d="M4 7.5h8M18 7.5h2M4 16.5h2M12 16.5h8"/><circle cx="15" cy="7.5" r="2.6"/><circle cx="9" cy="16.5" r="2.6"/>',
  chart: '<path d="M5.5 19.5v-7M12 19.5v-15M18.5 19.5v-10"/>',
  share: '<path d="M12 15V3.5M8 7l4-3.6L16 7"/><path d="M7.5 11H5.5v9.5h13V11h-2"/>',
  edit: '<path d="M4.5 19.5l.9-4L16 4.9l3.1 3.1L8.5 18.6z"/>',
  trash: '<path d="M5 7h14M9.5 7V4.5h5V7M7 7l.8 12.5h8.4L17 7"/>',
  copy: '<rect x="8.5" y="8.5" width="11" height="11.5" rx="2.5"/><path d="M5 15.5V6.5a2 2 0 012-2h8.5"/>',
  paste: '<rect x="5.5" y="5" width="13" height="15.5" rx="2.5"/><path d="M9.5 5V3.5h5V5M9 11h6M9 15h4"/>',
  help: '<circle cx="12" cy="12" r="8.7"/><path d="M9.6 9.7a2.5 2.5 0 113.6 2.2c-.8.4-1.2.9-1.2 1.8"/><path d="M12 16.6v.1"/>',
  refresh: '<path d="M19 12a7 7 0 11-2.1-5"/><path d="M19.5 3.5v4.3h-4.3"/>',
  down: '<path d="M12 4v10.5M7.8 10.6L12 14.8l4.2-4.2M5 19.5h14"/>',
  up: '<path d="M12 15V4.5M7.8 8.7L12 4.5l4.2 4.2M5 19.5h14"/>',
};
export function icon(name, size = 24) {
  const t = document.createElement('template');
  t.innerHTML = `<svg class="ico" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PATHS[name]}</svg>`;
  return t.content.firstChild;
}

// Значки режимов: маленькие картинки в цветах артиклей
const GLYPHS = {
  cards: '<rect class="g-die" x="15" y="5" width="19" height="25" rx="4.5" transform="rotate(12 24 18)"/><rect class="g-der g-ring" x="7" y="9" width="19" height="25" rx="4.5" transform="rotate(-6 16 22)"/>',
  test: '<rect class="g-mute" x="4" y="6" width="32" height="7" rx="3.5"/><rect class="g-das" x="4" y="16.5" width="32" height="7" rx="3.5"/><rect class="g-mute" x="4" y="27" width="32" height="7" rx="3.5"/>',
  write: '<rect class="g-mute" x="3" y="9" width="34" height="22" rx="7"/><rect class="g-ink" x="10" y="17" width="9" height="6" rx="3"/><rect class="g-der" x="22.5" y="13" width="3" height="14" rx="1.5"/>',
  match: '<path class="g-line" d="M12 11C22 11 18 29 28 29"/><path class="g-line g-faint" d="M12 29C22 29 18 11 28 11"/><circle class="g-der" cx="9.5" cy="11" r="5.5"/><circle class="g-das" cx="30.5" cy="11" r="5.5"/><circle class="g-das" cx="9.5" cy="29" r="5.5"/><circle class="g-der" cx="30.5" cy="29" r="5.5"/>',
  article: '<rect class="g-der" x="4" y="7" width="9" height="26" rx="4.5"/><rect class="g-die" x="15.5" y="7" width="9" height="26" rx="4.5"/><rect class="g-das" x="27" y="7" width="9" height="26" rx="4.5"/>',
  forms: '<path class="g-line" d="M13 20h6M19 20c5 0 4-10 9-10M19 20h9M19 20c5 0 4 10 9 10"/><circle class="g-ink" cx="9" cy="20" r="5.5"/><circle class="g-die" cx="31" cy="10" r="4"/><circle class="g-die" cx="31" cy="20" r="4"/><circle class="g-die" cx="31" cy="30" r="4"/>',
};
export function glyph(name) {
  const t = document.createElement('template');
  t.innerHTML = `<svg class="glyph" width="40" height="40" viewBox="0 0 40 40" aria-hidden="true">${GLYPHS[name]}</svg>`;
  return t.content.firstChild;
}

export const plural = (n, one, few, many) => {
  const a = n % 10, b = n % 100;
  return a === 1 && b !== 11 ? one : a >= 2 && a <= 4 && (b < 12 || b > 14) ? few : many;
};
export const words = n => `${n}\u00a0${plural(n, 'слово', 'слова', 'слов')}`; // неразрывный пробел

// ---------- слова ----------

export const tone = c => (['der', 'die', 'das'].includes(c.article) ? c.article : c.article ? 'mix' : 'plain');
export const term = c => h('span', { class: 'term', lang: 'de' },
  c.article && h('span', { class: 'art c-' + tone(c) }, c.article), c.article && ' ', c.word);
export const formsLine = c => c.pluralOnly ? 'только мн. число' : c.forms.filter(f => !f.prep).map(f => f.value).join(' · ');
export const prepLine = c => c.forms.filter(f => f.prep).map(f => '+ ' + f.value).join('');

// Примерный размер шрифта, при котором самое длинное слово помещается в строку
export function fit(text, { width, max, min }) {
  const longest = Math.max(1, ...text.split(/[\s-]+/).map(w => w.length));
  return Math.floor(Math.max(min, Math.min(text.length > 45 ? max - 4 : max, width / (longest * 0.64)))) + 'px';
}

export const soundButton = (text, cls = 'icon-btn') => h('button', {
  class: cls, type: 'button', 'aria-label': 'Послушать: ' + text,
  onpointerdown: e => e.stopPropagation(),
  onmousedown: e => e.preventDefault(),
  onclick: e => { e.stopPropagation(); say(text); },
}, icon('sound'));
export function say(text) {
  if (!speak(text)) toast('На этом устройстве нет немецкого голоса');
}

// Веер из трёх карточек с твоими словами
export function fan(pool) {
  const one = a => {
    const l = pool.filter(c => c.article === a && c.word.length <= 12);
    return l[Math.floor(Math.random() * l.length)];
  };
  return h('div', { class: 'fan', 'aria-hidden': 'true' }, ['der', 'die', 'das'].map(a => {
    const w = one(a)?.word || '';
    return h('div', { class: 'mini fill t-' + a, 'data-ghost': a },
      h('span', { class: 'mini-art' }, a),
      h('span', { class: 'mini-word', style: { 'font-size': fit(w, { width: 84, max: 26, min: 11 }) } }, w));
  }));
}

// Полоса «выучено / учу / новые»
export function meter(s) {
  const part = (n, cls) => n > 0 && h('span', { class: cls, style: { 'flex-grow': n } });
  return h('div', { class: 'meter', role: 'img', 'aria-label': `Выучено ${s.learned}, учу ${s.learning}, новые ${s.fresh}` },
    part(s.learned, 'm-done'), part(s.learning, 'm-go'), part(s.fresh, 'm-new'));
}

export function segmented(label, options, value, onpick) {
  const box = h('div', { class: 'seg', role: 'radiogroup', 'aria-label': label });
  const draw = v => box.replaceChildren(...options.map(([k, text]) => h('button', {
    type: 'button', role: 'radio', 'aria-checked': String(k === v), class: k === v ? 'on' : '',
    onclick: () => { if (k !== v) { draw(k); onpick(k); } },
  }, text)));
  draw(value);
  return box;
}

// ---------- шторка и уведомление ----------

export function sheet({ title, body, actions = [], tall = false }) {
  const d = h('dialog', { class: 'sheet' + (tall ? ' tall' : ''), 'aria-label': title });
  d.append(h('div', { class: 'sheet-in' },
    h('div', { class: 'sheet-head' }, h('h2', {}, title),
      h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Закрыть', onclick: () => d.close() }, icon('close'))),
    body && h('div', { class: 'sheet-body' }, body),
    actions.length > 0 && h('div', { class: 'sheet-actions' }, actions.map(a => h('button', {
      type: 'button', class: 'btn ' + (a.kind || ''),
      onclick: () => { d.close(); a.run?.(); },
    }, a.icon && icon(a.icon), a.label)))));
  d.addEventListener('click', e => { if (e.target === d) d.close(); });
  d.addEventListener('close', () => d.remove());
  document.body.append(d);
  d.showModal();
  return d;
}

let toastTimer;
export function toast(text) {
  let el = document.getElementById('toast');
  if (!el) document.body.append(el = h('div', { id: 'toast', role: 'status' }));
  // если открыта шторка, показываем поверх неё
  (document.querySelector('dialog[open]') || document.body).append(el);
  el.textContent = text;
  el.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('on'), 2600);
}

export async function copyText(text) {
  try { await navigator.clipboard.writeText(text); toast('Код скопирован'); }
  catch { toast('Не получилось скопировать'); }
}
export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
