// Данные на телефоне (localStorage), выбор слов и умное повторение
import { parse } from './parser.js';

const KEY = 'deutsch-lernen.v1';
export const DAYS = [0, 1, 3, 7, 16, 35, 90]; // через сколько дней вернётся слово
export const LEARNED = 4;                     // столько верных повторений в разные дни

export const SAMPLE = `# Пример: первые слова
@ Еда
der Apfel (die Äpfel) = яблоко
die Birne (die Birnen) = груша ; Die Birne ist süß.
das Brot (die Brote) = хлеб
der Käse (sg) = сыр
das Ei (die Eier) = яйцо
die Milch (sg) = молоко
@ Глаголы
gehen (geht, ging, ist gegangen) = идти, ходить !
essen (isst, aß, hat gegessen) = есть, кушать
trinken (trinkt, trank, hat getrunken) = пить
warten (wartet, wartete, hat gewartet) + auf Akk = ждать // ждать кого-то: auf
@ Прилагательные
gut (besser, am besten) = хороший
groß (größer, am größten) = большой`;

const obj = x => !!x && typeof x === 'object' && !Array.isArray(x);
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

const defaults = () => ({
  sets: [], progress: {}, best: {}, log: {}, drafts: {}, removed: [],
  settings: { theme: 'auto', dir: 'de', autoSpeak: false, installHint: true },
});

function adopt(raw) {
  const base = defaults();
  return {
    ...base,
    sets: raw.sets.filter(s => obj(s) && typeof s.id === 'string' && typeof s.code === 'string')
      .map(s => ({ id: s.id, code: s.code, created: Number(s.created) || Date.now(), ...(typeof s.base === 'string' && { base: s.base }) })),
    removed: Array.isArray(raw.removed) ? raw.removed : [],
    ...Object.fromEntries(['progress', 'best', 'log', 'drafts'].map(k => [k, obj(raw[k]) ? raw[k] : {}])),
    settings: { ...base.settings, ...(obj(raw.settings) ? raw.settings : {}) },
  };
}

function load() {
  let text = null, raw = null;
  try { text = localStorage.getItem(KEY); raw = JSON.parse(text); } catch { /* пусто или повреждено */ }
  if (obj(raw) && Array.isArray(raw.sets)) return adopt(raw);
  // повреждённые данные не затираем, а откладываем в сторону
  if (text) try { localStorage.setItem(KEY + '.broken', text); } catch { /* нет места */ }
  fresh = true;
  const base = defaults();
  base.sets.push({ id: uid(), code: SAMPLE, created: Date.now() });
  return base;
}

let fresh = false;
export const db = load();

let onFail = () => {};
export const onSaveFail = f => { onFail = f; };
export function save() {
  try { localStorage.setItem(KEY, JSON.stringify(db)); return true; } catch { onFail(); return false; }
}
if (fresh) save(); // чтобы группа с примером не получала новый id при каждом открытии

// ---------- группы ----------

// Раздел группы: встроенная тема, общая из папки words (файлы lektion-… отдельно) или добавленная на этом телефоне
export const kindOf = s => (s.id.startsWith('basic-') || s.code === SAMPLE ? 'basic'
  : s.id.startsWith('shared-lektion-') ? 'lektion' : s.id.startsWith('shared-') ? 'shared' : 'own');

const cache = new Map();
export function view(set) {
  const hit = cache.get(set.id);
  if (hit && hit.code === set.code) return hit.v;
  const p = parse(set.code).sets[0] || { title: '', topics: [], cards: [] };
  const v = { id: set.id, kind: kindOf(set), sample: set.code === SAMPLE, title: p.title || 'Без названия', topics: p.topics, cards: p.cards.map(c => ({ ...c, setId: set.id })) };
  cache.set(set.id, { code: set.code, v });
  return v;
}
export const allSets = () => db.sets.map(view);
export const allCards = () => allSets().flatMap(s => s.cards);
export const rawSet = id => db.sets.find(s => s.id === id);
export const getSet = id => { const s = rawSet(id); return s ? view(s) : null; };

const MONTHS = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
export function autoTitle(date = new Date(), taken = allSets().map(s => s.title)) {
  const base = `Слова ${date.getDate()} ${MONTHS[date.getMonth()]}`;
  let t = base;
  for (let n = 2; taken.includes(t); n++) t = `${base} (${n})`;
  return t;
}

// Сохраняет разобранный код: каждая группа (#) отдельно. Возвращает id групп.
export function saveSets(parsed, id = null) {
  const taken = allSets().filter(s => s.id !== id).map(s => s.title);
  const ready = parsed.sets.filter(s => s.cards.length).map((s, i) => {
    // при правке без строки «#» группа сохраняет прежнее название
    const title = s.title || (i === 0 && id && getSet(id)?.title) || autoTitle(new Date(), taken);
    taken.push(title);
    return s.title ? s.code : `# ${title}\n${s.code}`;
  });
  const ids = [];
  const added = [];
  ready.forEach((code, i) => {
    const old = i === 0 && id && rawSet(id);
    if (old) { old.code = code; ids.push(id); return; }
    const s = { id: uid(), code, created: Date.now() };
    added.push(s); ids.push(s.id);
  });
  db.sets.unshift(...added);
  save();
  return ids;
}
// Общие группы из папки words и встроенные темы: base хранит последнюю присланную версию.
// Своя правка и удаление на этом телефоне важнее: такую группу больше не трогаем.
// Что изменится, если применить общие группы
export function sharedNews(list) {
  return {
    first: ![...db.removed, ...db.sets.map(s => s.id)].some(id => id.startsWith('shared-')),
    added: list.filter(({ id }) => !rawSet(id) && !db.removed.includes(id)),
    changed: list.filter(({ id, code }) => { const old = rawSet(id); return old && old.code === old.base && old.code !== code; }),
  };
}
// last: в конец списка и по порядку (встроенные темы), иначе новые группы встают первыми
export function applyShared(list, { last = false } = {}) {
  const added = [];
  let changed = false;
  for (const { id, code } of list) {
    const old = rawSet(id);
    if (old) {
      if (old.code === old.base && old.code !== code) { old.code = old.base = code; changed = true; }
    } else if (!db.removed.includes(id)) {
      db.sets[last ? 'push' : 'unshift']({ id, code, base: code, created: Date.now() });
      added.push(id);
    }
  }
  if (changed || added.length) save();
  return { added, changed: changed || added.length > 0 };
}
export function removeSet(id) {
  if (rawSet(id)?.base !== undefined) db.removed.push(id);
  db.sets = db.sets.filter(s => s.id !== id);
  for (const k of ['progress', 'best', 'drafts']) delete db[k][id];
  cache.delete(id);
  save();
}

// ---------- умное повторение ----------

export const today = () => { const d = new Date(); return Math.floor((d.getTime() - d.getTimezoneOffset() * 6e4) / 864e5); };
export const prog = c => db.progress[c.setId]?.[c.key];
export const isNew = c => prog(c)?.due === undefined;
export const isDue = c => !isNew(c) && prog(c).due <= today();
export const isLearned = c => !isNew(c) && prog(c).s >= LEARNED;
export const isHard = c => !isLearned(c) && (c.hard || (prog(c)?.bad || 0) >= 2);

function entry(c) {
  const m = (db.progress[c.setId] ||= {});
  return (m[c.key] ||= { s: 0, bad: 0 });
}
function count(ok) {
  const t = today(), d = (db.log[t] ||= [0, 0]);
  d[ok ? 0 : 1]++;
  for (const k of Object.keys(db.log)) if (k < t - 60) delete db.log[k];
}

// repeat: слово вернулось в том же занятии после ошибки
export function record(c, ok, repeat = false) {
  const p = entry(c), t = today();
  if (repeat) {
    if (ok) { p.s = Math.max(1, p.s); p.due = t + 1; }
  } else {
    count(ok);
    if (!ok) { p.s = Math.max(0, p.s - 2); p.due = t; p.bad++; }
    else if (p.due === undefined || p.due <= t) {
      p.s = Math.min(p.s + 1, DAYS.length - 1);
      p.due = t + (c.hard ? Math.ceil(DAYS[p.s] / 2) : DAYS[p.s]);
    }
  }
  save();
}
// Артикли и формы: свой счёт, расписание самого слова не сдвигают
export function recordSkill(c, skill, ok) {
  const p = entry(c);
  count(ok);
  p[skill] = Math.max(-3, Math.min(5, (p[skill] || 0) + (ok ? 1 : -2)));
  save();
}
export function snapshot(c) {
  const p = prog(c), t = today();
  return { p: p ? { ...p } : null, t, log: db.log[t] ? [...db.log[t]] : null };
}
export function restore(c, snap) {
  const m = (db.progress[c.setId] ||= {});
  if (snap.p) m[c.key] = { ...snap.p }; else delete m[c.key];
  if (snap.log) db.log[snap.t] = [...snap.log]; else delete db.log[snap.t];
  save();
}

export function stats(cards) {
  const r = { total: cards.length, learned: 0, learning: 0, fresh: 0, due: 0 };
  for (const c of cards) {
    if (isNew(c)) r.fresh++; else if (isLearned(c)) r.learned++; else r.learning++;
    if (isDue(c)) r.due++;
  }
  return r;
}
export function lastWeek() {
  let ok = 0, bad = 0;
  const t = today();
  for (let d = t - 6; d <= t; d++) if (db.log[d]) { ok += db.log[d][0]; bad += db.log[d][1]; }
  return { ok, bad, total: ok + bad };
}
// Ближайший будущий день, когда есть что повторять
export function nextDue(cards) {
  const t = today();
  let day = Infinity, n = 0;
  for (const c of cards) {
    if (isNew(c)) continue;
    const d = prog(c).due;
    if (d <= t) continue;
    if (d < day) { day = d; n = 1; } else if (d === day) n++;
  }
  return n ? { inDays: day - t, count: n } : null;
}

// ---------- выбор слов на занятие ----------

export function shuffle(a) {
  a = [...a];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
// Сначала то, что пора повторить, потом новые, потом остальные; сложные вперёд
export function pick(cards, limit = 0) {
  const rank = c => (isDue(c) ? 0 : isNew(c) ? 1 : 2);
  const sorted = shuffle(cards).sort((a, b) =>
    rank(a) - rank(b) || (b.hard - a.hard) || (rank(a) === 2 ? prog(a).due - prog(b).due : 0));
  return shuffle(limit ? sorted.slice(0, limit) : sorted);
}
export function pickSkill(cards, skill, limit = 0) {
  const score = c => prog(c)?.[skill] || 0;
  const sorted = shuffle(cards).sort((a, b) => score(a) - score(b));
  return shuffle(limit ? sorted.slice(0, limit) : sorted);
}

// ---------- резервная копия ----------

export function exportData() {
  const { drafts, ...rest } = db;
  return JSON.stringify({ app: 'deutsch-lernen', version: 1, ...rest });
}
export function readBackup(text) {
  const d = JSON.parse(text);
  if (!obj(d) || d.app !== 'deutsch-lernen' || !Array.isArray(d.sets) || !obj(d.progress)) throw new Error('not a backup');
  return adopt(d);
}
export function applyBackup(d) {
  Object.assign(db, d, { drafts: {} });
  cache.clear();
  return save();
}
