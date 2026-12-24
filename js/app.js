// Экраны и переходы между ними
import * as S from './store.js';
import { BUILTIN } from './builtin.js';
import { parse } from './parser.js';
import { MODES, usable, blocked, study } from './study.js';
import {
  h, icon, glyph, words, plural, term, formsLine, prepLine, soundButton, say, fan, meter, segmented,
  sheet, toast, copyText,
} from './ui.js';

const root = document.getElementById('app');
const choice = new Map(); // что выбрано в каждой группе: фильтр, количество, отмеченные слова
const scrolls = {};
let session = null, leave = null, place = 0;

// ---------- переходы ----------

function go(hash, { replace = false } = {}) {
  const i = (history.state?.i || 0) + (replace ? 0 : 1);
  history[replace ? 'replaceState' : 'pushState']({ i }, '', hash);
  delete scrolls[i]; // новый экран открывается сверху, «назад» возвращает на прежнее место
  render();
}
const back = (fallback = '#/') => ((history.state?.i || 0) > 0 ? history.back() : go(fallback, { replace: true }));

function render() {
  session?.stop(); session = null;
  leave?.(); leave = null;
  document.querySelectorAll('dialog[open]').forEach(d => d.close());
  place = history.state?.i || 0;
  const [, page = '', id, mode] = location.hash.split('/').map(decodeURIComponent);
  const screens = { '': home, set: () => (mode ? session_(id, mode) : group(id)), new: () => editor(), edit: () => editor(id), stats, settings, help };
  const el = (screens[page] || home)();
  if (!el) return;
  root.replaceChildren(el);
  document.documentElement.classList.toggle('fixed', el.classList.contains('screen'));
  // пока ждёт обновление, главная открывается сверху: там плашка с кнопкой
  scrollTo(0, !page && news ? 0 : scrolls[place] || 0);
  if (session) session.start();
  else el.querySelector('h1')?.focus({ preventScroll: true });
}

const head = (title, { fallback = '#/', right = null, onback } = {}) => h('header', { class: 'head' },
  h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Назад', onclick: onback || (() => back(fallback)) }, icon('back')),
  title && h('span', { class: 'head-title' }, title), h('span', { class: 'spring' }), right);
const h1 = text => h('h1', { tabindex: '-1' }, text);

// ---------- главная ----------

const inDays = n => (n === 1 ? 'завтра' : n === 2 ? 'послезавтра' : `через ${n} ${plural(n, 'день', 'дня', 'дней')}`);

function home() {
  document.title = 'Deutsch lernen';
  const note = updateNote();
  const sets = S.allSets(), cards = sets.flatMap(s => s.cards), due = cards.filter(S.isDue);
  const soon = S.nextDue(cards);

  let title, text = '', action = null;
  if (!cards.length) { title = 'Добавь первые слова'; text = 'Вставь список кодом, и приложение само разложит его на карточки.'; }
  else if (due.length) {
    title = `${words(due.length)} пора повторить`;
    action = h('button', { class: 'btn primary', type: 'button', onclick: () => go('#/set/due') }, 'Повторить');
  } else if (soon) {
    title = 'На сегодня всё повторено';
    text = `Следующее повторение ${inDays(soon.inDays)}: ${words(soon.count)}.`;
  } else { title = 'Выбери группу и начни'; text = 'Слова сами вернутся на повторение, когда придёт время.'; }

  return h('main', { class: 'page home' },
    h('header', { class: 'top' }, h1('Deutsch lernen'),
      h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Статистика', onclick: () => go('#/stats') }, icon('chart')),
      h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Настройки', onclick: () => go('#/settings') }, icon('tune'))),
    installHint(), note,
    h('section', { class: 'hero' }, fan(due.length ? due : cards), h('div', { class: 'hero-text' }, h('h2', {}, title), text && h('p', {}, text), action)),
    groups(sets),
    h('div', { class: 'dock' }, h('button', { class: 'btn float', type: 'button', onclick: () => go('#/new') }, icon('plus'), 'Добавить слова')));
}

// Разделы главной. Пустой раздел не показываем
const SECTIONS = [['basic', 'Встроенные'], ['shared', 'Наши слова'], ['lektion', 'Лекционы'], ['own', 'Мои']];
const openSection = kind => { S.db.settings.section = kind; S.save(); };
function groups(sets) {
  const have = SECTIONS.filter(([k]) => sets.some(s => s.kind === k));
  if (!have.length) return null;
  const list = h('ul');
  const draw = kind => list.replaceChildren(...sets.filter(s => s.kind === kind)
    .sort((a, b) => a.sample - b.sample) // пример после готовых тем
    .map(s => {
      const st = S.stats(s.cards);
      return h('li', {}, h('button', { class: 'group', type: 'button', onclick: () => go('#/set/' + s.id) },
        h('span', { class: 'group-title' }, s.title),
        h('span', { class: 'group-meta' }, words(st.total), st.due > 0 && h('span', { class: 'due' }, `повторить ${st.due}`)),
        meter(st)));
    }));
  const now = (have.find(([k]) => k === S.db.settings.section) || have[0])[0];
  draw(now);
  return h('section', { class: 'groups' },
    have.length > 1 ? [h('h2', { class: 'sr' }, 'Группы слов'), segmented('Раздел', have, now, k => { openSection(k); draw(k); })] : h('h2', {}, have[0][1]),
    list);
}

function installHint() {
  // navigator.standalone есть только на айфоне и айпаде: false значит «открыто в браузере»
  if (navigator.standalone !== false || !S.db.settings.installHint) return null;
  const el = h('aside', { class: 'install' },
    h('p', {}, h('b', {}, 'Сначала поставь на экран «Домой». '),
      'Нажми «Поделиться» в Safari, затем «На экран „Домой“». Слова в Safari и в установленном приложении хранятся отдельно.'),
    h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Скрыть', onclick: () => { S.db.settings.installHint = false; S.save(); el.remove(); } }, icon('close')));
  return el;
}

// ---------- группа: что учить, сколько и как ----------

function getGroup(id) {
  if (id === 'due') return { id, virtual: true, title: 'Пора повторить', topics: [], cards: S.allCards().filter(S.isDue) };
  if (id === 'hard') return { id, virtual: true, title: 'Трудные слова', topics: [], cards: S.allCards().filter(S.isHard) };
  return S.getSet(id);
}
const cid = c => c.setId + '|' + c.key;
const getChoice = id => {
  if (!choice.has(id)) choice.set(id, { filter: 'all', count: null, sel: new Set() });
  return choice.get(id);
};
const FILTERS = { all: () => true, due: S.isDue, fresh: S.isNew, hard: S.isHard };
const byFilter = (cards, f) => cards.filter(f.startsWith('t:') ? c => c.topic === f.slice(2) : FILTERS[f]);

function poolOf(g, ch) {
  const ids = new Set(g.cards.map(cid));
  for (const k of ch.sel) if (!ids.has(k)) ch.sel.delete(k);
  if (ch.sel.size) return g.cards.filter(c => ch.sel.has(cid(c)));
  let list = byFilter(g.cards, ch.filter);
  if (!list.length) { ch.filter = 'all'; list = g.cards; }
  return list;
}

function group(id) {
  const g = getGroup(id);
  if (!g) { go('#/', { replace: true }); return null; }
  document.title = g.title;
  const ch = getChoice(id);
  let picking = ch.sel.size > 0;

  const chips = h('div', { class: 'chips', role: 'group', 'aria-label': 'Какие слова' });
  const amount = h('div', { class: 'amount' });
  const modes = h('div', { class: 'modes' });
  const list = h('section', { class: 'words' });

  function drawChips() {
    const st = S.stats(g.cards), n = g.cards.length;
    const hard = g.cards.filter(S.isHard).length;
    const opts = [['all', 'Все'],
      ...(st.due && st.due < n ? [['due', `Повторить ${st.due}`]] : []),
      ...(st.fresh && st.fresh < n ? [['fresh', `Новые ${st.fresh}`]] : []),
      ...(hard && hard < n ? [['hard', `Трудные ${hard}`]] : []),
      ...(g.topics.length > 1 || (g.topics.length && g.cards.some(c => !c.topic)) ? g.topics.map(t => ['t:' + t, t]) : [])];
    chips.hidden = opts.length < 2 && !ch.sel.size;
    chips.replaceChildren(...(ch.sel.size
      ? [h('button', { class: 'chip on', type: 'button', onclick: () => { ch.sel.clear(); picking = false; draw(); } }, `Отмечено ${ch.sel.size}`, icon('close', 18))]
      : opts.map(([k, text]) => h('button', {
        class: 'chip' + (k === ch.filter ? ' on' : ''), type: 'button', 'aria-pressed': String(k === ch.filter),
        onclick: () => { ch.filter = k; draw(); },
      }, text))));
  }

  function drawAmount(pool) {
    const max = pool.length;
    amount.hidden = max < 2 || ch.sel.size > 0;
    if (amount.hidden) return;
    const now = () => Math.min(ch.count || max, max);
    const label = h('span', { class: 'amount-n', 'aria-live': 'polite' });
    const range = h('input', { type: 'range', id: 'amount', min: '1', max: String(max), step: '1', 'aria-label': 'Сколько слов учить' });
    const paint = () => {
      const n = now();
      label.replaceChildren(n === max ? h('b', {}, `все ${max}`) : h('b', {}, n), n === max ? '' : ` из ${max}`);
      range.value = n;
      range.style.setProperty('--fill', (n - 1) / (max - 1) * 100 + '%');
    };
    const set = n => { n = Math.max(1, Math.min(max, n)); ch.count = n === max ? null : n; paint(); drawModes(pool); };
    range.addEventListener('input', () => set(Number(range.value)));
    amount.replaceChildren(
      h('div', { class: 'amount-top' }, h('span', {}, 'Сколько слов'), label),
      h('div', { class: 'amount-row' },
        h('button', { class: 'step', type: 'button', 'aria-label': 'Меньше', onclick: () => set(now() - 1) }, icon('minus')),
        range,
        h('button', { class: 'step', type: 'button', 'aria-label': 'Больше', onclick: () => set(now() + 1) }, icon('plus'))));
    paint();
  }

  function drawModes(pool) {
    const limit = ch.sel.size ? 0 : ch.count || 0;
    modes.replaceChildren(...Object.entries(MODES).map(([k, m]) => {
      const why = blocked(k, pool), can = usable(k, pool).length, n = Math.min(limit || can, can);
      const narrowed = !why && n < Math.min(limit || pool.length, pool.length);
      return h('button', { class: 'mode', type: 'button', disabled: !!why, onclick: () => go(`#/set/${id}/${k}`) },
        glyph(k), h('span', { class: 'mode-name' }, m.name), h('span', { class: 'mode-hint' }, why || (narrowed ? `подходит ${words(n)}` : m.hint)));
    }));
  }

  function row(c) {
    const st = S.prog(c)?.s || 0, on = ch.sel.has(cid(c)), forms = [formsLine(c), prepLine(c)].filter(Boolean).join(' ');
    const main = [
      h('div', { class: 'w-de' }, term(c), forms && h('div', { class: 'w-forms', lang: c.pluralOnly ? null : 'de' }, forms)),
      h('div', { class: 'w-ru' }, c.translations.join(', '), c.hard && h('span', { class: 'w-hard', title: 'Сложное слово' }, ' !')),
      (c.example || c.note) && h('div', { class: 'w-extra' }, c.example && h('span', { lang: 'de' }, c.example), c.note && h('span', {}, c.note)),
    ];
    const level = h('div', { class: 'level', role: 'img', 'aria-label': `Выучено на ${Math.min(st, 4)} из 4` }, [1, 2, 3, 4].map(i => h('i', { class: i <= st ? 'on' : '' })));
    if (picking) {
      return h('li', {}, h('button', {
        class: 'word pick' + (on ? ' on' : ''), type: 'button', role: 'checkbox', 'aria-checked': String(on),
        onclick: e => {
          ch.sel.has(cid(c)) ? ch.sel.delete(cid(c)) : ch.sel.add(cid(c));
          const now = ch.sel.has(cid(c));
          e.currentTarget.classList.toggle('on', now);
          e.currentTarget.setAttribute('aria-checked', String(now));
          drawControls();
        },
      }, h('span', { class: 'tick' }, icon('check', 18)), main));
    }
    return h('li', { class: 'word' }, main, h('div', { class: 'w-side' }, soundButton(c.term), level));
  }

  function drawList() {
    const shown = byFilter(g.cards, ch.filter), blocks = [];
    for (const c of shown) {
      if (!blocks.length || blocks.at(-1).topic !== c.topic) blocks.push({ topic: c.topic, cards: [] });
      blocks.at(-1).cards.push(c);
    }
    const all = shown.length > 0 && shown.every(c => ch.sel.has(cid(c)));
    list.replaceChildren(
      h('div', { class: 'words-head' }, h('h2', {}, 'Слова'),
        picking && h('button', { class: 'link', type: 'button', onclick: () => { shown.forEach(c => (all ? ch.sel.delete(cid(c)) : ch.sel.add(cid(c)))); draw(); } }, all ? 'Снять все' : 'Отметить все'),
        h('button', { class: 'link', type: 'button', onclick: () => { picking = !picking; draw(); } }, picking ? 'Готово' : 'Выбрать')),
      picking ? h('p', { class: 'words-tip' }, 'Отметь слова, которые хочешь учить, и выбери режим выше.') : '',
      ...blocks.map(b => h('div', { class: 'block' }, b.topic && h('h3', {}, b.topic), h('ul', {}, b.cards.map(row)))));
  }

  const drawControls = () => { const pool = poolOf(g, ch); drawChips(); drawAmount(pool); drawModes(pool); };
  const draw = () => { drawControls(); drawList(); };
  const st = S.stats(g.cards);
  if (g.cards.length) draw();

  return h('main', { class: 'page' },
    head('', { right: !g.virtual && h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Действия с группой', onclick: () => menu(g) }, icon('more')) }),
    h1(g.title),
    g.cards.length === 0
      ? h('p', { class: 'empty' }, id === 'due' ? 'Всё повторено. Новые слова ждут в группах.' : 'Здесь пока пусто.')
      : [
        h('div', { class: 'state' }, meter(st), h('p', {}, stateLine(st))),
        chips, amount,
        h('div', { class: 'dir' }, h('span', {}, 'Сначала'),
          segmented('Какую сторону показывать сначала', [['de', 'Немецкий'], ['ru', 'Русский']], S.db.settings.dir, v => { S.db.settings.dir = v; S.save(); })),
        modes, list,
      ]);
}

const stateLine = st => [words(st.total), st.learned && `выучено ${st.learned}`, st.learning && `учу ${st.learning}`, st.fresh && st.fresh < st.total && `новых ${st.fresh}`].filter(Boolean).join(', ');

function menu(g) {
  const item = (ic, text, run, cls = '') => h('button', { class: 'menu-item ' + cls, type: 'button', onclick: () => { d.close(); run(); } }, icon(ic), text);
  const code = S.rawSet(g.id).code;
  const d = sheet({
    title: g.title,
    body: h('div', { class: 'menu' },
      item('edit', 'Изменить слова', () => go('#/edit/' + g.id)),
      item('share', 'Поделиться', () => share(code)),
      item('copy', 'Скопировать код', () => copyText(code)),
      item('trash', 'Удалить группу', () => sheet({
        title: 'Удалить группу?',
        body: h('p', {}, `«${g.title}»: ${words(g.cards.length)} и весь прогресс по ним. Вернуть будет нельзя.`),
        actions: [{ label: 'Удалить', kind: 'danger', run: () => { S.removeSet(g.id); choice.delete(g.id); back('#/'); } }, { label: 'Отмена' }],
      }), 'bad')),
  });
}

async function share(text) {
  if (!navigator.share) return copyText(text);
  try { await navigator.share({ text }); } catch (e) { if (e.name !== 'AbortError') copyText(text); }
}

// ---------- занятие ----------

function session_(id, mode) {
  const g = getGroup(id), fallback = '#/set/' + id;
  if (!g || !MODES[mode] || !g.cards.length || blocked(mode, poolOf(g, getChoice(id)))) { go(g ? fallback : '#/', { replace: true }); return null; }
  document.title = `${MODES[mode].name}: ${g.title}`;
  const ch = getChoice(id), pool = usable(mode, poolOf(g, ch)), limit = ch.sel.size ? 0 : ch.count || 0, skill = MODES[mode].skill;
  session = study({
    mode, title: g.title,
    all: g.virtual ? S.allCards() : g.cards,
    select: () => (skill ? S.pickSkill(pool, skill, limit) : S.pick(pool, limit)),
    rest: limit > 0 && limit < pool.length,
    bestKey: g.virtual ? null : g.id,
    exit: () => back(fallback),
  });
  return session.el;
}

// ---------- редактор ----------

const EXAMPLE = `# Урок 1
@ Еда
der Apfel (die Äpfel) = яблоко
die Birne (die Birnen) = груша
@ Глаголы
gehen (geht, ging, ist gegangen) = идти, ходить`;

function editor(id = null) {
  const old = id && S.rawSet(id);
  if (id && !old) { go('#/', { replace: true }); return null; }
  document.title = id ? 'Изменить слова' : 'Новые слова';
  const slot = id || 'new', drafts = S.db.drafts;
  const keep = e => e.preventDefault(); // клавиатура остаётся открытой
  let result = null, tab = 'code', timer;

  const area = h('textarea', {
    id: 'code', class: 'code', 'aria-label': 'Код слов', placeholder: EXAMPLE, autocomplete: 'off', autocapitalize: 'off',
    autocorrect: 'off', spellcheck: 'false', value: drafts[slot] ?? old?.code ?? '',
  });
  const check = h('div', { class: 'check', hidden: true });
  const status = h('button', { class: 'code-status', type: 'button', onmousedown: keep });
  const start = h('div', { class: 'start' },
    h('button', { class: 'btn', type: 'button', onclick: paste }, icon('paste'), 'Вставить'),
    h('button', { class: 'btn', type: 'button', onclick: () => sheet({ title: 'Как писать слова', body: guide(), tall: true }) }, icon('help'), 'Как писать'));

  const draft = h('div', { class: 'draft', hidden: !(old && drafts[slot] && drafts[slot] !== old.code) }, h('span', {}, 'Здесь несохранённые изменения'),
    h('button', { class: 'link', type: 'button', onclick: () => { area.value = old.code; delete drafts[slot]; S.save(); draft.hidden = true; read(); show(tab); } }, 'Отменить их'));

  const KEYS = [['der', 'der '], ['die', 'die '], ['das', 'das '], ['ä'], ['ö'], ['ü'], ['ß'], ['=', ' = '], ['( )', '()'], ['@', '@ ', 1], ['#', '# ', 1], ['+', ' + '], [';', ' ; '], ['//', ' // '], ['!', ' !']];
  const bar = h('div', { class: 'code-keys' }, KEYS.map(([label, text = label, line]) => h('button', { class: 'key', type: 'button', onmousedown: keep, onclick: () => insert(text, line) }, label)));

  function insert(text, ownLine) {
    area.focus({ preventScroll: true });
    const v = area.value, from = area.selectionStart, to = area.selectionEnd, prev = v[from - 1];
    if (ownLine && from > 0 && prev !== '\n') text = '\n' + text;
    if (text[0] === ' ' && (!prev || /\s/.test(prev))) text = text.slice(1);
    if (text.endsWith(' ') && v[to] === ' ') text = text.slice(0, -1);
    if (text === '()') text = '(' + v.slice(from, to) + ')';
    // execCommand сохраняет «отменить» на айфоне, setRangeText его теряет
    if (!document.execCommand('insertText', false, text)) { area.setRangeText(text, from, to, 'end'); changed(); }
    if (text[0] === '(' && from === to) area.selectionStart = area.selectionEnd = from + 1;
  }
  async function paste() {
    try {
      const text = await navigator.clipboard.readText();
      if (!text.trim()) return toast('В буфере нет текста');
      area.value = area.value.trim() ? area.value.replace(/\s*$/, '\n') + text : text;
      changed();
      area.scrollTop = 0;
    } catch { area.focus(); toast('Нажми и держи палец в поле, затем «Вставить»'); }
  }

  const total = () => result.sets.reduce((n, s) => n + s.cards.length, 0);
  const errors = () => result.issues.filter(i => i.level === 'error');
  function read() {
    result = parse(area.value);
    const n = total(), bad = errors(), hints = result.issues.length - bad.length;
    status.className = 'code-status' + (bad.length ? ' bad' : '');
    status.hidden = tab !== 'code' || !area.value.trim();
    const sets = result.sets.filter(s => s.cards.length).length;
    status.replaceChildren(bad.length
      ? h('span', {}, h('b', {}, `Строка ${bad[0].line}. `), bad[0].message)
      : h('span', {}, h('b', {}, words(n)), sets > 1 ? `, ${sets} ${plural(sets, 'группа', 'группы', 'групп')}` : '', hints ? `, ${hints} ${plural(hints, 'подсказка', 'подсказки', 'подсказок')}` : ''), icon('next', 18));
    start.hidden = !!area.value.trim();
    done.disabled = !n;
  }
  function changed() {
    clearTimeout(timer);
    timer = setTimeout(() => { read(); stash(); }, 250);
  }
  area.addEventListener('input', changed);
  status.addEventListener('click', () => { const bad = errors(); if (bad.length) jump(bad[0].line); else show('check'); });

  function jump(line) {
    show('code');
    const lines = area.value.split('\n'), from = lines.slice(0, line - 1).join('\n').length + (line > 1 ? 1 : 0);
    area.focus({ preventScroll: true });
    area.setSelectionRange(from, from + lines[line - 1].length);
    area.scrollTop = Math.max(0, (line - 3) * parseFloat(getComputedStyle(area).lineHeight));
  }
  function show(next) {
    tab = next;
    if (tab === 'check') { clearTimeout(timer); read(); drawCheck(); area.blur(); }
    area.hidden = bar.hidden = tab !== 'code';
    check.hidden = tab !== 'check';
    status.hidden = tab !== 'code' || !area.value.trim();
    start.hidden = tab !== 'code' || !!area.value.trim();
    tabs.querySelectorAll('button').forEach((b, i) => { const on = (i === 0) === (tab === 'code'); b.classList.toggle('on', on); b.setAttribute('aria-checked', String(on)); });
  }
  function drawCheck() {
    check.replaceChildren(
      result.issues.length > 0 && h('ul', { class: 'issues' }, result.issues.map(i => h('li', {}, h('button', { class: 'issue ' + i.level, type: 'button', onclick: () => jump(i.line) },
        h('b', {}, `Строка ${i.line}. ${i.message}`), i.text && h('span', {}, i.text))))) || '',
      ...result.sets.filter(s => s.cards.length).map(s => h('section', { class: 'preview' },
        h('h2', {}, s.title || (old ? S.view(old).title : 'Без названия'), h('small', {}, words(s.cards.length))),
        !s.title && !old && h('p', { class: 'words-tip' }, `Название можно написать первой строкой: # Урок 1. Без него группа получит имя «${S.autoTitle()}».`),
        h('ul', {}, s.cards.map((c, i) => [
          c.topic && c.topic !== s.cards[i - 1]?.topic && h('li', { class: 'p-topic' }, c.topic),
          h('li', { class: 'word' },
            h('div', { class: 'w-de' }, term(c), h('div', { class: 'w-forms' }, [formsLine(c), prepLine(c)].filter(Boolean).join(' '))),
            h('div', { class: 'w-ru' }, c.translations.join(', '), c.hard && h('span', { class: 'w-hard' }, ' !')),
            (c.example || c.note) && h('div', { class: 'w-extra' }, c.example && h('span', { lang: 'de' }, c.example), c.note && h('span', {}, c.note))),
        ])))),
      total() === 0 ? h('p', { class: 'empty' }, 'Пока нет ни одного слова.') : '');
    check.scrollTop = 0;
  }

  function submit() {
    clearTimeout(timer);
    read();
    if (!total()) return;
    const bad = errors().length;
    if (!bad) return store();
    sheet({
      title: `${bad} ${plural(bad, 'строка не разобрана', 'строки не разобраны', 'строк не разобрано')}`,
      body: h('p', {}, `Остальное в порядке: ${words(total())}. Ошибки останутся в тексте группы, их можно исправить потом.`),
      actions: [{ label: 'Исправить', kind: 'primary', run: () => jump(errors()[0].line) }, { label: 'Сохранить так', run: store }],
    });
  }
  function store() {
    const ids = S.saveSets(result, id);
    delete drafts[slot];
    openSection(S.getSet(ids[0]).kind); // «назад» ведёт туда, где лежит сохранённая группа
    leave = null;
    if (id) { back('#/set/' + id); if (ids.length > 1) toast(`Добавлено групп: ${ids.length - 1}`); }
    else if (ids.length === 1) go('#/set/' + ids[0], { replace: true });
    else { back('#/'); toast(`Добавлено групп: ${ids.length}`); }
  }

  const done = h('button', { class: 'btn primary small', type: 'button', onclick: submit }, 'Сохранить');
  const tabs = h('div', { class: 'seg', role: 'radiogroup', 'aria-label': 'Вид' }, [['code', 'Код'], ['check', 'Проверка']].map(([k, text]) => h('button', { type: 'button', role: 'radio', onclick: () => show(k) }, text)));
  const stash = () => {
    clearTimeout(timer);
    if (area.value.trim() && area.value !== (old?.code ?? '')) drafts[slot] = area.value; else delete drafts[slot];
    S.save();
  };
  leave = quiet => { stash(); if (!quiet && drafts[slot]) toast('Черновик сохранён'); };
  read();
  show('code');
  const el = h('main', { class: 'screen editor' },
    h('header', { class: 'head' }, h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Назад', onclick: () => back(id ? '#/set/' + id : '#/') }, icon('back')), tabs, done),
    h('h1', { class: 'sr', tabindex: '-1' }, id ? 'Изменить слова' : 'Новые слова'),
    draft, area, check, start, status, bar);
  return el;
}

// ---------- как писать ----------

const SIGNS = [
  ['=', 'слово и перевод', 'das Brot = хлеб'],
  [',', 'несколько верных переводов', 'gehen = идти, ходить'],
  ['( )', 'формы: множественное число, формы глагола или степени сравнения', 'der Apfel (die Äpfel) = яблоко\ngehen (geht, ging, ist gegangen) = идти\ngut (besser, am besten) = хороший'],
  ['+', 'предлог и падеж', 'warten + auf Akk = ждать'],
  [';', 'пример', 'die Birne = груша ; Die Birne ist süß.'],
  ['//', 'заметка для себя', 'warten = ждать // ждать кого-то: auf'],
  ['!', 'сложное слово, показывать чаще', 'gehen = идти !'],
  ['#', 'название группы, с него начинается новая группа', '# Урок 1'],
  ['@', 'тема внутри группы', '@ Еда'],
];
const guide = () => h('div', { class: 'guide' },
  h('p', {}, 'Одно слово на строке. Обязательно только «слово = перевод», остальное по желанию.'),
  h('dl', {}, SIGNS.map(([s, text, ex]) => h('div', {}, h('dt', {}, s), h('dd', {}, text, h('code', {}, ex))))),
  h('p', {}, 'Для множественного числа хватит окончания: die Birne (-n). Если множественного числа нет, пиши (sg), если есть только оно, пиши (pl).'),
  h('button', { class: 'btn', type: 'button', onclick: () => copyText(EXAMPLE) }, icon('copy'), 'Скопировать пример'));

function help() {
  document.title = 'Как писать слова';
  return h('main', { class: 'page' }, head('', { fallback: '#/settings' }), h1('Как писать слова'), guide());
}

// ---------- статистика ----------

function stats() {
  document.title = 'Статистика';
  const sets = S.allSets(), cards = sets.flatMap(s => s.cards), st = S.stats(cards), week = S.lastWeek();
  const hard = cards.filter(S.isHard).sort((a, b) => (S.prog(b)?.bad || 0) - (S.prog(a)?.bad || 0));
  const line = (cls, name, n) => h('li', {}, h('i', { class: cls }), h('span', {}, name), h('b', {}, n));
  const tile = (value, name) => h('div', { class: 'tile-stat' }, h('b', {}, value), h('span', {}, name));
  return h('main', { class: 'page' }, head(), h1('Статистика'),
    cards.length === 0 ? h('p', { class: 'empty' }, 'Статистика появится, когда добавишь слова.') : [
      h('section', { class: 'learned' },
        h('p', { class: 'hero-num' }, h('b', {}, st.learned), h('span', {}, `${plural(st.learned, 'слово выучено', 'слова выучено', 'слов выучено')} из ${st.total}`)),
        meter(st),
        h('ul', { class: 'legend' }, line('m-done', 'Выучено', st.learned), line('m-go', 'Учу', st.learning), line('m-new', 'Новые', st.fresh)),
        h('p', { class: 'words-tip' }, `Слово считается выученным после ${S.LEARNED} верных повторений в разные дни.`)),
      h('section', {}, h('h2', {}, 'За 7 дней'),
        week.total ? h('div', { class: 'tiles' }, tile(week.total, plural(week.total, 'ответ', 'ответа', 'ответов')), tile(Math.round(week.ok / week.total * 100) + ' %', 'верно с первого раза'))
          : h('p', { class: 'words-tip' }, 'Ответов пока нет.')),
      h('section', {}, h('div', { class: 'words-head' }, h('h2', {}, 'Самые трудные'), hard.length > 0 && h('button', { class: 'link', type: 'button', onclick: () => go('#/set/hard') }, 'Учить их')),
        hard.length ? h('ul', { class: 'hard' }, hard.slice(0, 10).map(c => {
          const bad = S.prog(c)?.bad || 0;
          return h('li', {}, h('div', {}, term(c), h('span', { class: 'm-ru' }, c.translations.join(', '))), h('span', { class: 'bad-n' }, bad ? `${bad} ${plural(bad, 'ошибка', 'ошибки', 'ошибок')}` : 'отмечено !'));
        })) : h('p', { class: 'words-tip' }, 'Сюда попадут слова, в которых было две ошибки и больше.')),
      sets.length > 1 && h('section', {}, h('h2', {}, 'По группам'), h('ul', { class: 'by-group' }, sets.map(s => {
        const x = S.stats(s.cards);
        return h('li', {}, h('div', {}, h('span', {}, s.title), h('span', {}, `${x.learned} из ${x.total}`)), meter(x));
      }))),
    ]);
}

// ---------- настройки ----------

function settings() {
  document.title = 'Настройки';
  const set = S.db.settings;
  const file = h('input', { type: 'file', accept: '.json,application/json', hidden: true, id: 'backup-file', onchange: () => { if (file.files[0]) load(file.files[0]); file.value = ''; } });
  async function load(f) {
    let d;
    try { d = S.readBackup(await f.text()); } catch { return toast('Это не копия из этого приложения'); }
    const n = d.sets.length;
    sheet({
      title: 'Загрузить копию?',
      body: h('p', {}, `В копии ${n} ${plural(n, 'группа', 'группы', 'групп')}. Слова и прогресс, которые сейчас в приложении, заменятся ими.`),
      actions: [{ label: 'Заменить', kind: 'danger', run: () => { if (S.applyBackup(d)) { S.applyShared(BUILTIN, { last: true }); choice.clear(); window.setTheme(S.db.settings.theme); render(); toast('Копия загружена'); } } }, { label: 'Отмена' }],
    });
  }
  async function backup() {
    const d = new Date(), pad = n => String(n).padStart(2, '0');
    const name = `deutsch-lernen-${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}.json`;
    const f = new File([S.exportData()], name, { type: 'application/json' });
    if (navigator.canShare?.({ files: [f] })) {
      try { await navigator.share({ files: [f] }); return; } catch (e) { if (e.name === 'AbortError') return; }
    }
    const url = URL.createObjectURL(f);
    h('a', { href: url, download: name }).click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }
  const row = (ic, title, text, run) => h('button', { class: 'set-row', type: 'button', onclick: run }, icon(ic), h('span', {}, h('b', {}, title), text && h('small', {}, text)), icon('next', 20));
  return h('main', { class: 'page' }, head(), h1('Настройки'),
    h('section', { class: 'set' }, h('h2', {}, 'Тема'), segmented('Тема', [['auto', 'Как в телефоне'], ['light', 'Светлая'], ['dark', 'Тёмная']], set.theme, v => { set.theme = v; S.save(); window.setTheme(v); })),
    h('section', { class: 'set' }, h('h2', {}, 'Озвучка'),
      h('label', { class: 'set-row' }, icon('sound'), h('span', {}, h('b', {}, 'Читать слова вслух'), h('small', {}, 'Сразу, когда появляется немецкое слово')),
        h('input', { type: 'checkbox', class: 'switch', id: 'auto-speak', checked: set.autoSpeak, onchange: e => { set.autoSpeak = e.target.checked; S.save(); if (set.autoSpeak) say('Hallo!'); } }))),
    h('section', { class: 'set' }, h('h2', {}, 'Слова'),
      row('help', 'Как писать слова', 'Все знаки с примерами', () => go('#/help')),
      row('down', 'Сохранить копию', 'Файл со всеми группами и прогрессом', backup),
      row('up', 'Загрузить копию', 'Например, на новом телефоне', () => file.click()), file),
    h('section', { class: 'set' }, h('h2', {}, 'Обновления'), row('refresh', 'Проверить обновления', `Новые слова и приложение, сейчас версия ${VERSION}`, checkNow)),
    h('p', { class: 'words-tip' }, 'Слова и прогресс хранятся только на этом телефоне. Если удалить приложение, они удалятся вместе с ним, поэтому иногда сохраняй копию.'));
}

// ---------- обновления ----------

// При каждом изменении приложения увеличить здесь, в version.json и в sw.js
const VERSION = 7;
let news = null; // { list, added, changed, app } или null, если всё свежее
let checking = null;

// Свежий файл с сервера. Запрос, который айфон отправил сразу после паузы, может зависнуть, такой обрываем
async function get(file) {
  const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 6000);
  try {
    const r = await fetch(file, { cache: 'no-store', signal: stop.signal });
    if (!r.ok) throw new Error(file);
    return await r.text();
  } finally { clearTimeout(timer); }
}
// words/index.json перечисляет файлы папки words, от старых к новым
async function look() {
  const [names, remote] = (await Promise.all(['words/index.json', 'version.json'].map(get))).map(text => JSON.parse(text));
  const list = (await Promise.all(names.map(async n => ({ id: 'shared-' + n, code: (await get(`words/${n}.txt`)).trim() }))))
    .filter(s => parse(s.code).sets.length);
  const { first, added, changed } = S.sharedNews(list);
  const app = remote.version > VERSION ? String(remote.news || '') || 'исправления' : null;
  const before = JSON.stringify(news);
  news = added.length || changed.length || app ? { list, added, changed, app, first } : null;
  // перерисовываем только главную, чтобы не прерывать занятие или правку
  if (JSON.stringify(news) !== before && atHome()) render();
}
// true: проверили, false: нет связи
const check = () => (checking ??= look().then(() => true, () => false).finally(() => { checking = null; }));
// Проверка с повторами: первая попытка после паузы часто срывается. Новый вызов отменяет прежние повторы
let turn = 0, asked = 0;
async function watch(wait = 1000) {
  const my = ++turn;
  asked = Date.now();
  for (const pause of [wait, 2000, 5000, 15000]) {
    await new Promise(r => setTimeout(r, pause));
    if (my !== turn || document.hidden || await check()) return;
  }
}
const atHome = () => /^(#\/?)?$/.test(location.hash) && !document.querySelector('dialog[open]');

function newsLines({ added, changed, app }) {
  const names = sets => sets.map(s => { const p = parse(s.code).sets[0]; return `${p.title} (${words(p.cards.length)})`; }).join(', ');
  return h('div', { class: 'news-lines' },
    added.length > 0 && h('p', {}, 'Новые слова: ' + names(added)),
    changed.length > 0 && h('p', {}, 'Исправлены слова: ' + names(changed)),
    app && h('p', {}, 'Новая версия: ' + app));
}
// Добавляет общие группы и открывает раздел, где лежит самая новая
function take(list) {
  const { added } = S.applyShared(list);
  if (added.length) openSection(S.getSet(added.at(-1)).kind);
  return added;
}
function updateNote() {
  if (!news) return null;
  // самый первый запуск: общие слова появляются сразу, без кнопки
  if (news.first && news.added.length) {
    const { list, app } = news, added = take(list);
    news = app ? { list, added: [], changed: [], app } : null;
    toast(added.length === 1 ? `Новая группа: ${S.getSet(added[0]).title}` : `Новых групп: ${added.length}`);
    if (!news) return null;
  }
  return h('aside', { class: 'update', 'aria-label': 'Обновление' }, h('h2', {}, 'Есть обновление'), newsLines(news),
    h('button', { class: 'btn primary', type: 'button', onclick: e => { e.currentTarget.disabled = true; e.currentTarget.textContent = 'Обновляю…'; update(); } }, icon('refresh'), 'Обновить'));
}
async function update() {
  const { list, app } = news;
  take(list);
  news = app ? { list, added: [], changed: [], app } : null;
  if (!app) { render(); return toast('Слова обновлены'); }
  try {
    await Promise.race([freshWorker(), new Promise((_, no) => setTimeout(no, 20000, new Error('timeout')))]);
    sessionStorage.setItem('updated', '1');
    location.reload();
  } catch { render(); toast('Не получилось. Проверь интернет и попробуй ещё раз'); }
}
// Новый sw.js сам скачивает все файлы; ждём, пока он закончит, и только потом перезагружаем
async function freshWorker() {
  const reg = await navigator.serviceWorker?.getRegistration();
  if (!reg) return;
  await reg.update();
  const w = reg.installing || reg.waiting;
  if (!w) return;
  await new Promise((ok, no) => {
    const see = () => { if (w.state === 'activated') ok(); else if (w.state === 'redundant') no(new Error('sw')); };
    w.addEventListener('statechange', see);
    see();
  });
}
async function checkNow() {
  toast('Проверяю…');
  if (!await check()) return toast('Нет связи. Попробуй, когда будет интернет');
  if (!news) return toast('Всё уже обновлено');
  sheet({ title: 'Есть обновление', body: newsLines(news), actions: [{ label: 'Обновить', kind: 'primary', run: update }, { label: 'Позже' }] });
}

// ---------- запуск ----------

history.scrollRestoration = 'manual';
addEventListener('popstate', render);
addEventListener('scroll', () => { if (!document.documentElement.classList.contains('fixed')) scrolls[place] = scrollY; }, { passive: true });
addEventListener('pagehide', () => { leave?.(true); });
addEventListener('keydown', e => {
  if (document.querySelector('dialog[open]') || e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.key === 'Escape' && session) { back('#/'); return; }
  if (session?.key(e)) e.preventDefault();
});

// Экраны занятия и редактора занимают ровно видимую часть, даже когда открыта клавиатура
const vv = window.visualViewport;
function fitScreen() {
  if (!vv || vv.scale > 1.01) return;
  const css = document.documentElement;
  css.style.setProperty('--vh', vv.height + 'px');
  css.style.setProperty('--vt', vv.offsetTop + 'px');
  css.classList.toggle('kb', css.clientHeight - vv.height > 120);
}
vv?.addEventListener('resize', fitScreen);
vv?.addEventListener('scroll', fitScreen);
fitScreen();

S.onSaveFail(() => toast('Не удалось сохранить: в телефоне закончилось место для сайтов'));
S.applyShared(BUILTIN, { last: true });
window.setTheme(S.db.settings.theme);
// До версии 4 лекционы лежали в «Наших словах»: один раз открываем их новый раздел
if (!S.db.settings.lektion) {
  S.db.settings.lektion = true;
  if (S.db.settings.section === 'shared' && S.allSets().some(s => s.kind === 'lektion')) S.db.settings.section = 'lektion';
  S.save();
}
render();
if (sessionStorage.getItem('updated')) { sessionStorage.removeItem('updated'); toast('Приложение обновлено'); }

// Обновления ищем при запуске, при возвращении в приложение, когда появилась связь, и каждые две минуты.
// О возвращении айфон сообщает не всегда, тогда его выдаёт скачок времени
watch(0);
document.addEventListener('visibilitychange', () => { if (!document.hidden) watch(); });
addEventListener('online', () => watch());
let seen = Date.now();
setInterval(() => {
  const now = Date.now(), slept = now - seen > 10000;
  seen = now;
  if (slept || now - asked > 2 * 60 * 1000) watch();
}, 3000);

navigator.storage?.persist?.().catch(() => {});
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
