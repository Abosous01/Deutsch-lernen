// Разбор «кода слов». Чистые функции без DOM, проверяются в tests/parser.test.js

const ARTICLE = /^((?:der|die|das)(?:\/(?:der|die|das))*)\s+(.+)$/i;
const AUX = /^(?:hat|ist|haben|sein|hat\/ist|ist\/hat)\s/i;
const NO_PLURAL = /^(?:sg|singular|ед)\.?$/i;
const ONLY_PLURAL = /^(?:pl|plural|мн)\.?$/i;
const CASE = /\b(?:akk|dat|gen|akkusativ|dativ|genitiv)\b\.?/i;
const CYR = /[а-яёіїєґ]/i;
const LAT = /[a-zäöüß]/i;
// «- der Hund = собака», «1. der Hund = собака»: маркеры из заметок и чатов
const BULLET = /^(?:[-–—•*·]|\d+[.)])\s+(?=[^\s=])/;
// словарная запись множественного числа с умлаутом: «¨-er», «"-er», «-̈er»
const UMLAUT_SUFFIX = /^(?:[¨⸚"“”„\u0308]\s*[-–—]?|[-–—]\s*[¨⸚"“”„\u0308])\s*([a-zäöüß]*)$/i;
const UMLAUT = { a: 'ä', o: 'ö', u: 'ü', A: 'Ä', O: 'Ö', U: 'Ü', au: 'äu', Au: 'Äu' };

export const PLURAL = 'Множественное число';

const clean = s => s.replace(/\s+/g, ' ').trim();

// Делит по запятым, но не внутри скобок: «мочь (уметь, быть в силах), смочь»
export function splitList(s) {
  const out = [];
  let depth = 0, cur = '';
  for (const ch of s) {
    if (ch === '(') depth++;
    if (ch === ')') depth = Math.max(0, depth - 1);
    if (ch === ',' && depth === 0) { out.push(cur); cur = ''; } else cur += ch;
  }
  out.push(cur);
  return out.map(clean).filter(Boolean);
}

function pluralOf(f, word) {
  const u = f.match(UMLAUT_SUFFIX);
  if (u) {
    const hit = [...word.matchAll(/au|[aou]/gi)].pop();
    const stem = hit ? word.slice(0, hit.index) + (UMLAUT[hit[0]] || hit[0]) + word.slice(hit.index + hit[0].length) : word;
    return stem + u[1];
  }
  if (/^[-–—]/.test(f)) return word + f.slice(1).trim(); // (-n) добавить окончание, (-) форма та же
  return f;
}

function nounForms(raw, card) {
  const out = [];
  for (const f of raw) {
    if (NO_PLURAL.test(f)) continue;
    if (ONLY_PLURAL.test(f)) card.pluralOnly = true;
    else if (/^(?:des|der)\s/i.test(f)) out.push({ label: 'Genitiv', value: f });
    else out.push({ label: PLURAL, value: 'die ' + pluralOf(f.replace(/^die\s+/i, ''), card.word) });
  }
  return out;
}

function verbForms(raw) {
  const pi = raw.findIndex(f => AUX.test(f));
  const rest = raw.filter((_, i) => i !== pi);
  const names = rest.length === 1 && pi >= 0 ? ['Präteritum'] : ['er / sie / es', 'Präteritum'];
  const out = rest.map((value, i) => ({ label: names[i] || 'Форма ' + (i + 1), value }));
  if (pi >= 0) out.push({ label: 'Perfekt', value: raw[pi] });
  return out;
}

export function parseLine(line) {
  const warnings = [];
  let rest = line.replace(BULLET, ''), note = '', example = '', hard = false;
  const flag = () => { if (/\s!$/.test(rest)) { hard = true; rest = rest.slice(0, -1).trim(); } };

  flag();
  let i = rest.indexOf('//');
  if (i >= 0) { note = clean(rest.slice(i + 2)); rest = rest.slice(0, i); }
  i = rest.indexOf(';');
  if (i >= 0) { example = clean(rest.slice(i + 1)); rest = rest.slice(0, i); }
  rest = rest.trim();
  flag();

  let left, right;
  i = rest.indexOf('=');
  if (i >= 0) { left = rest.slice(0, i); right = rest.slice(i + 1); }
  else {
    const m = rest.match(/^(.+?)(?:\s+[-–—]\s+|\t+|\s*:\s+)(.+)$/);
    if (!m) return { error: 'Нет знака «=» между словом и переводом' };
    left = m[1]; right = m[2];
  }
  left = clean(left); right = clean(right);
  // «яблоко = der Apfel»: стороны перепутаны, меняем местами
  if (CYR.test(left) && !LAT.test(left) && LAT.test(right) && !CYR.test(right)) [left, right] = [right, left];
  if (!left) return { error: 'Перед «=» нет немецкого слова' };
  const translations = splitList(right);
  if (!translations.length) return { error: 'После «=» нет перевода' };
  if (CYR.test(left)) {
    if (!LAT.test(left)) return { error: 'Слева от «=» нужно немецкое слово' };
    warnings.push('В немецком слове есть русские буквы');
  }

  let raw = [];
  if (/[()]/.test(left)) {
    const m = left.match(/^([^()]*)\(([^()]*)\)([^()]*)$/);
    if (!m) return { error: 'Проверь скобки: нужна одна пара ( )' };
    raw = splitList(m[2]);
    left = clean(m[1] + ' ' + m[3]);
  }
  let prep = '';
  i = left.indexOf('+');
  if (i >= 0) { prep = clean(left.slice(i + 1)); left = clean(left.slice(0, i)); }
  if (!left) return { error: 'Перед «=» нет немецкого слова' };

  const card = { type: 'other', article: '', word: left, forms: [], prep, translations, example, note, hard };
  const art = left.match(ARTICLE);
  if (art) {
    card.type = 'noun';
    card.article = art[1].toLowerCase();
    card.word = art[2];
    card.forms = nounForms(raw, card);
    if (card.word[0] !== card.word[0].toUpperCase()) warnings.push('Существительное пишется с большой буквы');
  } else if (/^(?:der|die|das)$/i.test(left)) {
    card.forms = []; // сам артикль как слово
  } else if (raw.some(f => AUX.test(f))) {
    card.type = 'verb';
    card.forms = verbForms(raw);
  } else if (raw.some(f => /^am\s/i.test(f))) {
    card.type = 'adj';
    const names = raw.length === 1 ? ['Превосходная степень'] : ['Сравнительная степень', 'Превосходная степень'];
    card.forms = raw.map((value, k) => ({ label: names[k] || 'Форма ' + (k + 1), value }));
  } else {
    // без скобок глагол узнаём по окончаниям: gehen и «идти»
    if (/(?:en|ern|eln|sein|tun)$/.test(left) && /(?:ть|ться|ти|тись|чь|чься)$/.test(translations[0])) card.type = 'verb';
    card.forms = card.type === 'verb' ? verbForms(raw)
      : raw.map((value, k) => ({ label: raw.length > 1 ? 'Форма ' + (k + 1) : 'Форма', value }));
  }
  if (prep) {
    const onlyCase = !clean(prep.replace(new RegExp(CASE, 'gi'), ''));
    card.forms.push({ label: onlyCase ? 'Какой падеж?' : 'Предлог и падеж', value: prep, prep: true });
  }
  card.term = card.article ? card.article + ' ' + card.word : card.word;
  return { card, warnings };
}

// Возвращает { sets: [{ title, code, topics, cards }], issues: [{ line, text, message, level }] }
export function parse(code) {
  const sets = [], issues = [];
  let set = null, topic = '', keys = null;
  const start = title => {
    set = { title, lines: [], topics: [], cards: [] };
    keys = new Map(); topic = '';
    sets.push(set);
  };
  code.normalize('NFC').split(/\r\n|\r|\n/).forEach((rawLine, idx) => {
    const line = rawLine.replace(/[\u200b\ufeff]/g, '').replace(/\u00a0/g, ' ').trim();
    const issue = (level, message) => issues.push({ line: idx + 1, text: line, message, level });
    if (/^`{3}/.test(line)) return; // рамка кода из чата
    if (line.startsWith('#')) {
      const title = clean(line.replace(/^#+/, ''));
      if (!title) issue('error', 'После # нужно название группы');
      if (set && !set.title && !set.cards.length) set.title = title;
      else start(title);
      set.lines.push(rawLine);
      return;
    }
    if (!set) { if (!line) return; start(''); }
    set.lines.push(rawLine);
    if (!line || line.startsWith('//')) return;
    if (line.startsWith('@')) {
      topic = clean(line.slice(1));
      if (!topic) issue('error', 'После @ нужно название темы');
      return;
    }
    const r = parseLine(line);
    if (r.error) return issue('error', r.error);
    r.warnings.forEach(w => issue('warn', w));
    const n = (keys.get(r.card.term) || 0) + 1;
    keys.set(r.card.term, n);
    if (n > 1) issue('warn', '«' + r.card.term + '» уже есть в этой группе');
    r.card.key = n > 1 ? r.card.term + '#' + n : r.card.term;
    r.card.topic = topic;
    if (topic && !set.topics.includes(topic)) set.topics.push(topic);
    set.cards.push(r.card);
  });
  return {
    sets: sets.map(({ lines, ...s }) => ({ ...s, code: lines.join('\n').trim() })),
    issues,
  };
}

// ---------- проверка ответов ----------

export const norm = s => s.normalize('NFC').toLowerCase()
  .replace(/[’`´]/g, "'").replace(/[.,!?…:;]/g, ' ').replace(/\s+/g, ' ').trim();
const ss = s => s.replace(/ß/g, 'ss').replace(/é/g, 'e');
// «Strasse» и «Cafe» засчитываем, но напоминаем, как правильно
const spelling = (typed, right) => {
  const lost = [...'ßé'].find(c => right.includes(c) && !typed.includes(c));
  return lost ? `Правильно пишется через ${lost}: ${right}` : '';
};

export function distance(a, b) {
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++)
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[b.length];
}

export const overlaps = (a, b) => a.translations.some(t => b.translations.some(u => norm(t) === norm(u)));

const CLOSE = 'Почти! Ошибка в одной букве';
const nearly = (a, want) => want.length > 4 && distance(a, want) === 1;

export function checkTerm(input, card, others = []) {
  const typed = clean(input), a = norm(typed), want = norm(card.term);
  if (!a) return { ok: false, note: '' };
  const good = () => {
    const note = spelling(a, card.term);
    if (note) return { ok: true, note };
    const big = card.word.split(' ').pop(), mine = typed.split(' ').pop();
    if (card.type === 'noun' && mine[0] !== big[0] && mine[0].toUpperCase() === big[0])
      return { ok: true, note: 'Не забывай про большую букву: ' + card.word };
    return { ok: true, note: '' };
  };
  if (ss(a) === ss(want)) return good();
  // «hallo, guten Tag»: достаточно одного из вариантов
  if (!card.article && card.term.split(/\s+\/\s+|,\s+/).some(v => ss(norm(v)) === ss(a))) return good();
  if (card.article) {
    const m = a.match(/^(der|die|das)\s+(.+)$/);
    const bare = m ? m[2] : a, allowed = card.article.split('/');
    if (ss(bare) === ss(norm(card.word))) {
      if (m && allowed.includes(m[1])) return good();
      return { ok: false, note: 'Слово верное, но нужен артикль ' + allowed.join(' или ') };
    }
  }
  const synonym = others.some(o => norm(o.term) === a && overlaps(o, card));
  if (synonym) return { ok: false, retry: true, note: 'Тоже верно, но загадано другое слово' };
  if (want === 'sich ' + a) return { ok: false, note: 'Слово верное, но не хватает sich' };
  return { ok: false, note: nearly(a, want) ? CLOSE : '' };
}

const LONG_CASE = [[/\bakkusativ\b/g, 'akk'], [/\bdativ\b/g, 'dat'], [/\bgenitiv\b/g, 'gen']];

function variants(form) {
  const v = form.value;
  const aux = v.match(/^(hat|ist)\/(hat|ist)\s+(.+)$/i);
  if (aux) return [v, aux[1] + ' ' + aux[3], aux[2] + ' ' + aux[3]];
  return [v, ...v.split(/\s*[/,]\s*/)];
}

export function checkForm(input, form) {
  const strip = s => {
    let x = ss(norm(s));
    if (form.prep) for (const [re, to] of LONG_CASE) x = x.replace(re, to);
    if (form.label === PLURAL) x = x.replace(/^die /, '');
    return x.replace(/^(?:er|sie|es|er\/sie\/es|er \/ sie \/ es) (?=\S)/, '');
  };
  const a = strip(input);
  if (!a) return { ok: false, note: '' };
  const wants = variants(form).map(strip).filter(Boolean);
  if (wants.includes(a)) return { ok: true, note: spelling(norm(input), form.value) };
  if (wants.some(w => w.endsWith(' ' + a))) return { ok: false, note: 'Почти! Полностью: ' + form.value };
  if (AUX.test(form.value) && wants.some(w => w.replace(/^\S+ /, '') === a.replace(/^(?:hat|ist) /, '')))
    return { ok: false, note: 'Причастие верное, но нужно: ' + form.value };
  return { ok: false, note: wants.some(w => nearly(a, w)) ? CLOSE : '' };
}
