// Шесть режимов учёбы
import { h, icon, words, plural, tone, term, formsLine, prepLine, fit, soundButton, say, fan, toast, calm } from './ui.js';
import * as S from './store.js';
import { checkTerm, checkForm, overlaps, norm, PLURAL } from './parser.js';
import { hush } from './speech.js';

export const MODES = {
  cards: { name: 'Карточки', hint: 'Листай свайпами' },
  test: { name: 'Тест', hint: 'Выбери из четырёх' },
  write: { name: 'Написать', hint: 'Слово с артиклем' },
  match: { name: 'Пары', hint: 'Соедини на время' },
  article: { name: 'Артикли', hint: 'der, die или das', skill: 'art' },
  forms: { name: 'Формы', hint: 'Мн. число и глаголы', skill: 'forms' },
};

// Какие слова подходят режиму
export function usable(mode, cards) {
  if (mode === 'article') return cards.filter(c => c.type === 'noun' && !c.pluralOnly && !c.article.includes('/'));
  if (mode === 'forms') return cards.filter(c => c.forms.length);
  return cards;
}
// Пустая строка: режим доступен; иначе причина, почему нет
export function blocked(mode, cards) {
  const n = usable(mode, cards).length;
  if (mode === 'article') return n ? '' : 'Нужны слова с der, die, das';
  if (mode === 'forms') return n ? '' : 'Нужны формы в скобках';
  if (mode === 'match') return n > 1 ? '' : 'Нужно хотя бы 2 слова';
  if (mode === 'test') return n && S.allCards().length > 1 ? '' : 'Нужно хотя бы 2 слова';
  return n ? '' : 'Нет слов';
}

const ru = c => c.translations.join(', ');
const small = s => (/^[А-Я]/.test(s) ? s[0].toLowerCase() + s.slice(1) : s); // Präteritum остаётся с большой
const auto = text => { if (S.db.settings.autoSpeak) say(text); };

// ---------- лицо карточки ----------

// Подгоняет текст под карточку: сначала самое длинное слово по ширине, потом всё вместе по высоте.
// Срабатывает и при смене размера, например когда открывается клавиатура.
const watch = new ResizeObserver(list => list.forEach(e => refit(e.target)));
function refit(el) {
  if (!el.isConnected) { watch.unobserve(el); return; }
  const inner = el.firstElementChild, big = inner.querySelector('.big'), sound = el.querySelector('.sound');
  const set = (name, v) => inner.style.setProperty(name, v);
  let size = Number(big.dataset.cap);
  big.classList.remove('break');
  const short = el.clientHeight < 230;
  el.classList.remove('low', 'lean', 'leaner');
  el.classList.toggle('short', short);
  set('--k', 1); set('--big', size + 'px');
  for (let i = 0; i < 4 && big.scrollWidth > big.clientWidth && size > 15; i++) {
    size = Math.max(15, Math.floor(size * big.clientWidth / big.scrollWidth));
    set('--big', size + 'px');
  }
  if (big.scrollWidth > big.clientWidth) big.classList.add('break');
  // высокий текст не должен заходить под кнопку звука
  if (sound && !short && inner.offsetTop < 60) el.classList.add('low');
  const css = getComputedStyle(el);
  const over = () => inner.offsetHeight > el.clientHeight - parseFloat(css.paddingTop) - parseFloat(css.paddingBottom);
  const shrink = min => { for (let k = 1; k >= min; k -= 0.05) { set('--k', k.toFixed(2)); if (!over()) return true; } return false; };
  // совсем тесно: убираем пример с заметкой, потом формы; само слово и перевод остаются всегда
  if (shrink(short ? 0.7 : 0.5)) return;
  el.classList.add('lean');
  if (shrink(0.6)) return;
  el.classList.add('leaner');
  shrink(0.5);
}
function box(cls, kids, { ghost = null, sound = null } = {}) {
  const el = h('div', { class: 'face ' + cls, 'data-ghost': ghost }, h('div', { class: 'face-in' }, kids), sound);
  watch.observe(el);
  return el;
}
const big = (text, { lang = null, max = 54, node = text } = {}) => h('div', {
  class: 'big', lang, 'data-cap': text.length > 120 ? 22 : text.length > 60 ? 27 : text.length > 30 ? 36 : max,
}, node);

function face(card, side, { back = false, form = null } = {}) {
  if (side === 'ru') {
    const [first, ...rest] = card.translations;
    return box('soft', [
      back && h('div', { class: 'echo' }, term(card)),
      big(first),
      rest.length > 0 && h('div', { class: 'more' }, rest.join(', ')),
      back && card.note && h('p', { class: 'note' }, card.note)]);
  }
  // форма слова без цвета: «die Äpfel» на синем фоне der сбивала бы с толку
  if (form) {
    return box('fill t-plain', [h('div', { class: 'echo' }, `${card.term}: ${small(form.label)}`), big(form.value, { lang: 'de' })],
      { sound: soundButton(form.value, 'icon-btn on-fill sound') });
  }
  const forms = formsLine(card), prep = prepLine(card);
  return box('fill t-' + tone(card), [
    back && h('div', { class: 'echo' }, ru(card)),
    card.article && h('div', { class: 'big-art', lang: 'de' }, card.article),
    big(card.word, { lang: 'de' }),
    prep && h('div', { class: 'more', lang: 'de' }, prep),
    forms && h('div', { class: 'forms', lang: card.pluralOnly ? null : 'de' }, forms),
    card.example && h('p', { class: 'example', lang: 'de' }, card.example),
    back && card.note && h('p', { class: 'note' }, card.note),
  ], { ghost: card.article.split('/')[0] || null, sound: soundButton(card.term, 'icon-btn on-fill sound') });
}

function verdict(ok, note = '') {
  return h('div', { class: 'verdict ' + (ok ? 'ok' : 'no') }, icon(ok ? 'check' : 'close', 22), h('span', {}, note || (ok ? 'Верно' : 'Неверно')));
}

// ---------- режим «Карточки» ----------

function cardsView(run) {
  const deck = h('div', { class: 'deck' });
  const undo = h('button', { class: 'round', type: 'button', 'aria-label': 'Вернуть прошлую карточку', onclick: () => run.undo() }, icon('undo'));
  const el = h('div', { class: 'cards-view' }, deck, h('div', { class: 'judges' },
    h('button', { class: 'judge no', type: 'button', onclick: () => fly(false) }, icon('close'), 'Не знаю'),
    undo,
    h('button', { class: 'judge yes', type: 'button', onclick: () => fly(true) }, icon('check'), 'Знаю')));
  let top = null, busy = false, flipped = false, item = null, timer;
  const sides = run.dir === 'de' ? ['de', 'ru'] : ['ru', 'de'];

  function build(it, live) {
    const front = face(it.card, sides[0]), back = face(it.card, sides[1], { back: true });
    back.classList.add('is-back');
    if (live && !run.moved) front.append(h('div', { class: 'tip' }, 'Нажми, чтобы перевернуть'));
    const card = h('div', { class: 'card' + (live ? '' : ' under') }, h('div', { class: 'spin' }, front, back),
      live && [h('div', { class: 'stamp yes' }, 'Знаю'), h('div', { class: 'stamp no' }, 'Не знаю')]);
    if (!live) card.inert = true;
    else {
      card.tabIndex = 0;
      card.setAttribute('role', 'group');
      card.setAttribute('aria-label', 'Карточка, нажми, чтобы перевернуть');
      back.inert = true; // обратная сторона не читается и не нажимается, пока не видна
      drag(card);
    }
    return card;
  }
  function show(it, next, how = '') {
    item = it; flipped = false; busy = false;
    top = build(it, true);
    if (how) top.classList.add(how);
    deck.replaceChildren(...(next && next !== it ? [build(next, false)] : []), top);
    undo.disabled = !run.canUndo();
    if (sides[0] === 'de') auto(it.card.term);
  }
  function flip() {
    if (busy) return;
    flipped = !flipped;
    run.moved = true;
    top.querySelector('.tip')?.remove();
    top.classList.toggle('flipped', flipped);
    const [front, back] = top.querySelectorAll('.spin > .face');
    front.inert = flipped; back.inert = !flipped;
    if (flipped && sides[1] === 'de') auto(item.card.term);
  }
  const pull = dx => {
    const k = Math.min(1, Math.abs(dx) / 90);
    top.style.transform = `translateX(${dx}px) rotate(${dx / 22}deg)`;
    top.style.setProperty('--is-yes', dx > 0 ? k : 0);
    top.style.setProperty('--is-no', dx < 0 ? k : 0);
  };
  function fly(ok) {
    if (busy || !top) return;
    busy = true;
    run.moved = true;
    top.classList.remove('grab');
    top.classList.add('fly');
    pull((ok ? 1 : -1) * (innerWidth / 2 + 380));
    timer = setTimeout(() => { run.hold(ok); run.next(); }, calm() ? 0 : 230);
  }
  function drag(card) {
    let id = null, x0 = 0, y0 = 0, t0 = 0, dx = 0, moved = false, px = 0, pt = 0, v = 0;
    card.addEventListener('pointerdown', e => {
      if (busy || id !== null || e.button) return;
      id = e.pointerId; px = x0 = e.clientX; y0 = e.clientY; pt = t0 = e.timeStamp; dx = v = 0; moved = false;
      card.classList.remove('rise', 'from-left', 'from-right');
      card.classList.add('grab');
      try { card.setPointerCapture(id); } catch { /* палец уже поднят */ }
    });
    card.addEventListener('pointermove', e => {
      if (e.pointerId !== id) return;
      dx = e.clientX - x0;
      if (!moved && Math.hypot(dx, e.clientY - y0) > 8) moved = true;
      if (!moved) return;
      if (e.timeStamp > pt) { v = 0.6 * v + 0.4 * ((e.clientX - px) / (e.timeStamp - pt)); px = e.clientX; pt = e.timeStamp; }
      pull(dx);
    });
    const end = e => {
      if (e.pointerId !== id) return;
      id = null;
      card.classList.remove('grab');
      if (e.type === 'pointerup') {
        if (!moved) { if (e.timeStamp - t0 < 700) flip(); return; }
        const far = Math.abs(dx) > Math.min(110, card.offsetWidth * 0.3);
        const quick = Math.abs(v) > 0.45 && Math.abs(dx) > 28 && Math.sign(v) === Math.sign(dx);
        if (far || quick) return fly(dx > 0);
      }
      pull(0);
    };
    card.addEventListener('pointerup', end);
    card.addEventListener('pointercancel', end);
  }
  return {
    el, show,
    key(e) {
      if (e.key === 'ArrowRight') fly(true);
      else if (e.key === 'ArrowLeft') fly(false);
      else if ((e.key === ' ' || e.key === 'Enter') && !e.target.closest('button')) flip();
      else return false;
      return true;
    },
    stop() { clearTimeout(timer); },
  };
}

// ---------- общая рамка: вопрос сверху, ответ снизу ----------

function reveal(panel, node) {
  node.classList.add('reveal');
  panel.replaceChildren(node);
}

// ---------- режим «Тест» ----------

function testView(run) {
  const panel = h('div', { class: 'panel' }), list = h('div', { class: 'options' }), foot = h('div', { class: 'foot' });
  const el = h('div', { class: 'ask' }, panel, list, foot);
  const [q, a] = run.dir === 'de' ? ['de', 'ru'] : ['ru', 'de'];
  let item, done = false, timer;

  function options(card) {
    const near = c => (c.type === card.type ? 0 : 1);
    const fits = c => c !== card && c.term !== card.term && !overlaps(c, card);
    const own = S.shuffle(run.all.filter(fits)).sort((x, y) => near(x) - near(y));
    const more = own.length >= 3 ? [] : S.shuffle(S.allCards().filter(fits)).sort((x, y) => near(x) - near(y));
    const out = [card];
    for (const c of [...own, ...more]) {
      if (out.length === 4) break;
      if (!out.some(o => norm(o.term) === norm(c.term) || norm(ru(o)) === norm(ru(c)))) out.push(c);
    }
    return S.shuffle(out);
  }
  function show(it) {
    item = it; done = false;
    panel.replaceChildren(face(it.card, q));
    list.replaceChildren(...options(it.card).map(c => {
      const text = a === 'de' ? c.term : ru(c);
      const b = h('button', { class: 'option' + (text.length > 70 ? ' xs' : text.length > 34 ? ' s' : ''), type: 'button', onclick: () => choose(c) }, h('span', { class: 'o-text' }, a === 'de' ? term(c) : text));
      b.card = c;
      return b;
    }));
    foot.replaceChildren(h('button', { class: 'btn ghost', type: 'button', onclick: () => choose(null) }, 'Не знаю'));
    if (q === 'de') auto(it.card.term);
  }
  function choose(c) {
    if (done) return;
    done = true;
    const ok = c === item.card;
    run.hold(ok);
    for (const b of list.children) {
      b.disabled = true;
      if (b.card === item.card) { b.classList.add('ok'); b.append(icon('check')); }
      else if (b.card === c) { b.classList.add('no'); b.append(icon('close')); }
      else b.classList.add('dim');
    }
    if (a === 'de') { reveal(panel, face(item.card, 'de', { back: true })); auto(item.card.term); }
    else if (!ok) reveal(panel, face(item.card, 'de', { back: true }));
    if (ok) { foot.replaceChildren(verdict(true)); timer = setTimeout(run.next, 850); }
    else foot.replaceChildren(h('button', { class: 'btn primary', type: 'button', onclick: run.next }, 'Дальше'));
  }
  return {
    el, show,
    key(e) {
      const n = Number(e.key);
      if (done && e.key === 'Enter') { clearTimeout(timer); run.next(); } else if (!done && n >= 1 && n <= list.children.length) list.children[n - 1].click();
      else return false;
      return true;
    },
    stop() { clearTimeout(timer); },
  };
}

// ---------- режимы «Написать» и «Формы» ----------

const HINTS = { [PLURAL]: 'die …', Perfekt: 'hat … или ist …', 'Предлог и падеж': 'например, auf Akk', 'Какой падеж?': 'Akk, Dat или Gen' };

function typeView(run) {
  const keep = e => e.preventDefault(); // клавиатура не закрывается при нажатии кнопок
  const panel = h('div', { class: 'panel' });
  const input = h('input', {
    class: 'answer', id: 'answer', type: 'text', lang: 'de', 'aria-label': 'Ответ по-немецки', autocomplete: 'off', autocapitalize: 'off',
    autocorrect: 'off', spellcheck: 'false', enterkeyhint: 'done',
  });
  const status = h('div', { class: 'status', 'aria-live': 'polite' });
  const keys = h('div', { class: 'keys' }, ['ä', 'ö', 'ü', 'ß'].map(ch => h('button', { class: 'key', type: 'button', onmousedown: keep, onclick: () => put(ch) }, ch)));
  const accept = h('button', { class: 'btn ghost', type: 'button', onmousedown: keep, onclick: () => { run.hold(true); run.next(); } }, 'Засчитать');
  const go = h('button', { class: 'btn primary', type: 'submit', onmousedown: keep });
  // кнопки только прячем и показываем: если вынимать их из формы, Enter перестаёт её отправлять
  const el = h('form', { class: 'ask', onsubmit: e => { e.preventDefault(); submit(); } }, panel, status, input, h('div', { class: 'type-row' }, keys, accept, go));
  let item, done = false, timer;

  input.addEventListener('beforeinput', e => { if (done) e.preventDefault(); });
  input.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); if (!e.repeat) submit(); } });
  input.addEventListener('input', () => { status.replaceChildren(); label(); });

  function put(ch) {
    if (done) return;
    input.focus({ preventScroll: true });
    const at = input.selectionStart, before = input.value.slice(0, at);
    // первая буква существительного: сразу заглавная
    const start = item.card.type === 'noun' && ch !== 'ß' && (before === '' || /(^|\s)(der|die|das)\s+$/i.test(before));
    input.setRangeText(start ? ch.toUpperCase() : ch, at, input.selectionEnd, 'end');
    status.replaceChildren();
    label();
  }
  function label() {
    if (done) return;
    const empty = !input.value.trim();
    go.textContent = empty ? 'Не знаю' : 'Проверить';
    go.className = 'btn ' + (empty ? 'ghost' : 'primary');
  }
  function show(it) {
    item = it; done = false;
    const { card, form } = it;
    panel.replaceChildren(form
      ? box('soft', [h('div', { class: 'echo' }, ru(card)), big(card.term, { max: 40, node: term(card) }), h('div', { class: 'question' }, form.label)])
      : face(card, 'ru'));
    input.value = '';
    input.placeholder = form ? HINTS[form.label] || 'Напиши форму' : card.type === 'noun' ? 'der, die, das …' : 'Напиши по-немецки';
    input.className = 'answer';
    status.replaceChildren();
    keys.hidden = false; accept.hidden = true;
    label();
    input.focus({ preventScroll: true });
  }
  function submit() {
    if (done) { clearTimeout(timer); run.next(); return; }
    const { card, form } = item;
    const r = form ? checkForm(input.value, form) : checkTerm(input.value, card, run.all);
    if (r.retry) { status.replaceChildren(h('div', { class: 'verdict soft' }, r.note)); input.select(); return; }
    done = true;
    run.hold(r.ok);
    reveal(panel, face(card, 'de', { back: true, form }));
    auto(form ? form.value : card.term);
    const typed = input.value.trim();
    status.replaceChildren(verdict(r.ok, r.note || (r.ok || !typed ? (r.ok ? '' : 'Запомни ответ') : '')));
    input.classList.add(r.ok ? 'ok' : 'no');
    go.textContent = 'Дальше';
    go.className = 'btn primary';
    keys.hidden = true; accept.hidden = r.ok || !typed;
    if (r.ok && !r.note) timer = setTimeout(run.next, 1000);
  }
  return {
    el, show,
    key(e) {
      if (e.key !== 'Enter' || !done || e.target === input) return false;
      clearTimeout(timer); run.next();
      return true;
    },
    stop() { clearTimeout(timer); },
  };
}

// ---------- режим «Артикли» ----------

function articleView(run) {
  const panel = h('div', { class: 'panel' }), foot = h('div', { class: 'foot' });
  const row = h('div', { class: 'articles' });
  const el = h('div', { class: 'ask' }, panel, row, foot);
  let item, done = false, timer;

  function show(it) {
    item = it; done = false;
    panel.replaceChildren(box('soft', [big(it.card.word, { lang: 'de' }), h('div', { class: 'more' }, ru(it.card))]));
    row.replaceChildren(...['der', 'die', 'das'].map(a => h('button', { class: 'art-btn fill t-' + a, type: 'button', lang: 'de', onclick: e => choose(a, e.currentTarget) }, a)));
    foot.replaceChildren();
  }
  function choose(a, btn) {
    if (done) return;
    done = true;
    const ok = a === item.card.article;
    run.hold(ok);
    [...row.children].forEach(b => { b.disabled = true; b.classList.toggle('dim', b.textContent !== item.card.article); });
    if (!ok) { btn.append(icon('close')); btn.classList.add('miss'); }
    reveal(panel, face(item.card, 'de', { back: true }));
    auto(item.card.term);
    if (ok) { foot.replaceChildren(verdict(true)); timer = setTimeout(run.next, 900); }
    else foot.replaceChildren(h('button', { class: 'btn primary', type: 'button', onclick: run.next }, 'Дальше'));
  }
  return {
    el, show,
    key(e) {
      const n = Number(e.key);
      if (done && e.key === 'Enter') { clearTimeout(timer); run.next(); } else if (!done && n >= 1 && n <= 3) row.children[n - 1].click();
      else return false;
      return true;
    },
    stop() { clearTimeout(timer); },
  };
}

// ---------- режим «Пары» ----------

const PENALTY = 2000;
export const fmtTime = ms => {
  const t = Math.round(ms / 100), m = Math.floor(t / 600), s = ((t % 600) / 10).toFixed(1).replace('.', ',');
  return m ? `${m}:${s.padStart(4, '0')}` : `${s} с`;
};

// По 6 пар в раунде, поровну; слова с одинаковым переводом разводим по разным раундам
export function rounds(cards, size = 6) {
  const n = Math.ceil(cards.length / size), base = Math.floor(cards.length / n), extra = cards.length % n;
  const out = Array.from({ length: n }, (_, i) => ({ cap: base + (i < extra ? 1 : 0), list: [] }));
  for (const c of cards) {
    const free = out.filter(r => r.list.length < r.cap);
    (free.find(r => !r.list.some(o => overlaps(o, c) || norm(o.term) === norm(c.term))) || free[0]).list.push(c);
  }
  return out.map(r => r.list);
}

function matchGame(cards, ui, finish) {
  const all = rounds(S.shuffle(cards));
  const board = h('div', { class: 'board' });
  const clock = h('div', { class: 'clock', 'aria-hidden': 'true' });
  const tileWidth = (Math.min(innerWidth, 560) - 32 - 10) / 2 - 24;
  let t0 = performance.now(), penalty = 0, misses = 0, done = 0, tick, timer;
  const time = () => performance.now() - t0 + penalty;
  const draw = () => { clock.textContent = fmtTime(time()); };

  function round(i) {
    let first = null, left = all[i].length, lock = false;
    const tile = (card, side) => {
      const text = side === 'de' ? card.term : ru(card);
      const b = h('button', {
        type: 'button', class: `tile ${side === 'de' ? 'fill t-' + tone(card) : 'soft'}`, lang: side === 'de' ? 'de' : null,
        style: { 'font-size': fit(text, { width: tileWidth, max: 19, min: 14 }) },
        onclick: () => tap(b),
      }, text);
      return Object.assign(b, { card, side });
    };
    const tap = b => {
      if (lock || b.classList.contains('gone')) return;
      if (!first || first.side === b.side) { first?.classList.remove('sel'); first = first === b ? null : b; first?.classList.add('sel'); return; }
      const a = first;
      first = null;
      const [de, rus] = a.side === 'de' ? [a, b] : [b, a];
      if (de.card === rus.card || norm(ru(de.card)) === norm(ru(rus.card))) {
        [a, b].forEach(x => { x.classList.remove('sel'); x.classList.add('gone'); x.disabled = true; });
        done++; left--;
        ui.progress(done / cards.length);
        if (!left) { lock = true; timer = setTimeout(() => (all[i + 1] ? round(i + 1) : end()), calm() ? 0 : 260); }
      } else {
        misses++; penalty += PENALTY;
        a.classList.remove('sel');
        [a, b].forEach(x => { x.classList.remove('shake'); void x.offsetWidth; x.classList.add('shake'); });
        clock.classList.remove('hit'); void clock.offsetWidth; clock.classList.add('hit');
      }
    };
    const col = side => h('div', { class: 'col' }, S.shuffle(all[i]).map(c => tile(c, side)));
    board.replaceChildren(col('de'), col('ru'));
  }
  function end() { clearInterval(tick); finish({ ms: time(), misses, count: cards.length }); }

  ui.side(clock);
  round(0);
  draw();
  tick = setInterval(draw, 100);
  return { el: board, key: () => false, stop() { clearInterval(tick); clearTimeout(timer); } };
}

// ---------- занятие ----------

const VIEWS = { cards: cardsView, test: testView, write: typeView, forms: typeView, article: articleView };

// select(): возвращает слова на занятие; rest: остались ли ещё слова сверх выбранного количества
export function study({ mode, title, select, all, rest, bestKey, exit }) {
  const M = MODES[mode];
  const bar = h('span'), side = h('div', { class: 'count' }), stage = h('div', { class: 'stage' });
  const el = h('main', { class: 'screen study', 'aria-label': `${M.name}: ${title}` },
    h('header', { class: 'study-head' },
      h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Закончить', onclick: exit }, icon('close')),
      h('div', { class: 'bar', 'aria-hidden': 'true' }, bar), side),
    stage);
  let view = null, commit = () => {};
  const ui = {
    progress: k => { bar.style.width = k * 100 + '%'; },
    side: x => side.replaceChildren(x),
  };
  const place = v => { view = v; stage.replaceChildren(v.el); };
  const stop = () => { commit(); commit = () => {}; view?.stop(); view = null; };

  // only: повторить именно эти вопросы (например, только формы с ошибками)
  function begin(cards, only = null) {
    stop();
    ui.progress(0);
    if (!cards.length) return exit();
    if (mode === 'match') return place(matchGame(cards, ui, r => timeResult(r, cards)));

    const items = only ? S.shuffle(only)
      : mode === 'forms' ? S.shuffle(cards.flatMap(card => card.forms.map(form => ({ card, form })))) : cards.map(card => ({ card }));
    const st = { queue: items.slice(), done: 0, first: 0, wrong: [], seen: new Set() };
    const past = [];
    let held = null;
    const paint = () => {
      ui.progress(st.done / items.length);
      ui.side(h('span', {}, h('b', {}, st.done), ' / ' + items.length));
    };
    const run = {
      dir: S.db.settings.dir, all, moved: false,
      hold(ok) { held = ok; },
      canUndo: () => past.length > 0,
      next() { settle(); if (st.queue.length) view.show(st.queue[0], st.queue[1], 'rise'); else { view.stop(); result(items, st); } },
      undo() {
        const p = past.pop();
        if (!p) return;
        Object.assign(st, p.st);
        S.restore(p.card, p.snap);
        paint();
        view.show(st.queue[0], st.queue[1], p.ok ? 'from-right' : 'from-left');
      },
    };
    // записывает ответ на текущий вопрос; при выходе посреди вопроса он тоже не теряется
    function settle() {
      if (held === null) return;
      const ok = held, item = st.queue[0], repeat = st.seen.has(item);
      held = null;
      past.push({ ok, card: item.card, snap: S.snapshot(item.card), st: { ...st, queue: st.queue.slice(), wrong: st.wrong.slice(), seen: new Set(st.seen) } });
      st.seen.add(item);
      if (!repeat) { if (ok) st.first++; else st.wrong.push(item); }
      if (!M.skill) S.record(item.card, ok, repeat);
      else if (!repeat) S.recordSkill(item.card, M.skill, ok);
      st.queue.shift();
      if (ok) st.done++; else st.queue.splice(Math.min(3, st.queue.length), 0, item);
      paint();
    }
    commit = settle;
    paint();
    place(VIEWS[mode](run));
    view.show(st.queue[0], st.queue[1]);
  }

  // ---------- итоги ----------

  function finishScreen(head, cards, extra, buttons) {
    ui.progress(1);
    side.replaceChildren();
    hush();
    view = null; commit = () => {};
    stage.replaceChildren(h('div', { class: 'result' }, fan(cards), head, extra, h('div', { class: 'result-actions' }, buttons)));
    el.scrollTop = 0;
  }
  const btn = (text, onclick, kind = '') => h('button', { class: 'btn ' + kind, type: 'button', onclick }, text);

  function result(items, st) {
    const cards = items.map(i => i.card), total = items.length, clean = st.first === total;
    finishScreen(
      h('div', { class: 'score' },
        h('h1', {}, clean ? 'Без единой ошибки' : `${st.first} из ${total}`),
        h('p', {}, clean ? `${total} ${plural(total, 'верный ответ', 'верных ответа', 'верных ответов')} с первого раза` : 'верно с первого раза')),
      cards,
      st.wrong.length > 0 && h('section', { class: 'misses' },
        h('h2', {}, 'Стоит повторить'),
        h('ul', {}, st.wrong.map(({ card, form }) => h('li', {},
          h('div', {}, h('div', { class: 'm-de' }, term(card), form && [' ', h('span', { class: 'm-form', lang: 'de' }, form.value)]), h('div', { class: 'm-ru' }, form ? form.label : ru(card))),
          soundButton(form ? form.value : card.term))))),
      [
        st.wrong.length > 0 && btn('Повторить ошибки', () => begin(st.wrong.map(i => i.card), st.wrong), 'primary'),
        btn(rest ? 'Следующие слова' : 'Ещё раз', () => begin(select()), st.wrong.length ? '' : 'primary'),
        btn('Готово', exit, 'ghost'),
      ]);
  }

  function timeResult({ ms, misses, count }, cards) {
    let line = `${count} ${plural(count, 'пара', 'пары', 'пар')}`;
    if (misses) line += `, ${misses} ${plural(misses, 'ошибка', 'ошибки', 'ошибок')} (+${misses * PENALTY / 1000} с)`;
    let record = '';
    if (bestKey) {
      const b = (S.db.best[bestKey] ||= {}), old = b[count];
      if (!old || ms < old) { b[count] = Math.round(ms); S.save(); if (old) record = `Новый рекорд! Было ${fmtTime(old)}`; }
      else record = `Рекорд: ${fmtTime(old)}`;
    }
    finishScreen(h('div', { class: 'score' }, h('h1', {}, fmtTime(ms)), h('p', {}, line), record && h('p', { class: 'record' }, record)), cards, null, [
      btn('Ещё раз', () => begin(S.shuffle(cards)), 'primary'),
      rest && btn('Следующие слова', () => begin(select())),
      btn('Готово', exit, 'ghost'),
    ]);
  }

  return {
    el,
    start: () => begin(select()),
    stop: () => { stop(); hush(); },
    key: e => view?.key(e) || false,
  };
}
