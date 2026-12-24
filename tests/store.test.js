import test from 'node:test';
import assert from 'node:assert/strict';

const mem = new Map();
globalThis.localStorage = { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)) };
const S = await import('../js/store.js');
const { parse } = await import('../js/parser.js');

const RealDate = Date;
let shift = 0;
globalThis.Date = class extends RealDate {
  constructor(...a) { if (a.length) super(...a); else super(RealDate.now() + shift * 864e5); }
  static now() { return RealDate.now() + shift * 864e5; }
};
const add = code => S.getSet(S.saveSets(parse(code))[0]);

test('при первом запуске есть группа с примером', () => {
  assert.equal(S.allSets().length, 1);
  assert.equal(S.allSets()[0].cards.length, 12);
  assert.equal(parse(S.SAMPLE).issues.length, 0);
});

test('интервалы растут, слово становится выученным', () => {
  const [w] = add('# T1\nder Hund = собака').cards;
  assert.equal(S.isNew(w), true);
  const gaps = [];
  for (let i = 0; i < 4; i++) {
    S.record(w, true);
    const gap = S.prog(w).due - S.today();
    gaps.push(gap);
    S.record(w, true); // второй раз в тот же день ничего не ускоряет
    assert.equal(S.prog(w).due - S.today(), gap);
    shift += gap;
    assert.equal(S.isDue(w), true);
  }
  assert.deepEqual(gaps, [1, 3, 7, 16]);
  assert.equal(S.isLearned(w), true);
  S.record(w, false);
  assert.equal(S.isLearned(w), false);
  assert.equal(S.isDue(w), true);
  S.record(w, true, true); // исправлено в том же занятии: вернётся завтра
  assert.equal(S.prog(w).due - S.today(), 1);
  assert.equal(S.prog(w).s, 2);
});

test('сложное слово возвращается чаще', () => {
  const [w] = add('# T2\ngehen = идти !').cards;
  S.record(w, true); shift += 1;
  S.record(w, true);
  assert.equal(S.prog(w).due - S.today(), 2);
});

test('отмена возвращает прогресс и счётчик', () => {
  const [w] = add('# T3\ndas Ei = яйцо').cards;
  const before = S.lastWeek().total, snap = S.snapshot(w);
  S.record(w, false);
  assert.equal(S.lastWeek().total, before + 1);
  S.restore(w, snap);
  assert.equal(S.isNew(w), true);
  assert.equal(S.lastWeek().total, before);
});

test('выбор: сначала пора повторить, потом новые', () => {
  const cards = add('# T4\n' + Array.from({ length: 10 }, (_, i) => `Wort${i} = слово${i}`).join('\n')).cards;
  S.record(cards[7], false);
  S.record(cards[8], true);
  const three = S.pick(cards, 3);
  assert.equal(three.length, 3);
  assert.ok(three.includes(cards[7]));
  assert.ok(!three.includes(cards[8]), 'уже повторённое сегодня идёт последним');
  assert.equal(S.pick(cards).length, 10);
  S.recordSkill(cards[0], 'art', false);
  assert.ok(S.pickSkill(cards, 'art', 1)[0] === cards[0]);
  assert.equal(S.isNew(cards[0]), true, 'артикли не двигают расписание слова');
});

test('каждая группа сохраняется отдельно, название по дате', () => {
  const n = S.allSets().length;
  const ids = S.saveSets(parse('# A\nder Hund = собака\n# B\ndie Katze = кошка'));
  assert.equal(ids.length, 2);
  assert.equal(S.allSets().length, n + 2);
  assert.deepEqual(S.allSets().slice(0, 2).map(s => s.title), ['A', 'B']);
  const a = S.getSet(S.saveSets(parse('der Hund = собака'))[0]).title;
  const b = S.getSet(S.saveSets(parse('der Hund = собака'))[0]).title;
  assert.match(a, /^Слова \d+ [а-я]+$/);
  assert.equal(b, a + ' (2)');
});

test('правка группы сохраняет прогресс слов', () => {
  const set = add('# P\nder Hund = собака\ndie Katze = кошка');
  S.record(set.cards[0], true);
  const n = S.allSets().length;
  S.saveSets(parse('# P2\n@ Звери\nder Hund (die Hunde) = собака, пёс\ndie Maus = мышь'), set.id);
  const v = S.getSet(set.id);
  assert.equal(S.allSets().length, n);
  assert.equal(v.title, 'P2');
  assert.equal(S.isNew(v.cards[0]), false);
  assert.equal(S.isNew(v.cards[1]), true);
});

test('правка без строки # не переименовывает группу', () => {
  const set = add('# Имя\nder Hund = собака');
  S.saveSets(parse('der Hund = собака\ndie Katze = кошка'), set.id);
  assert.equal(S.getSet(set.id).title, 'Имя');
  assert.equal(S.getSet(set.id).cards.length, 2);
});

test('резервная копия', () => {
  const text = S.exportData(), before = S.allSets().map(s => s.title);
  const d = S.readBackup(text);
  S.removeSet(S.allSets()[0].id);
  S.applyBackup(d);
  assert.deepEqual(S.allSets().map(s => s.title), before);
  assert.throws(() => S.readBackup('{"a":1}'));
  assert.throws(() => S.readBackup('нет'));
});

test('общие группы: приходят, обновляются, правка и удаление сохраняются', () => {
  const a = { id: 'shared-a', code: '# A1\nder Hund = собака' };
  assert.deepEqual(S.applyShared([a]).added, ['shared-a']);
  S.record(S.getSet('shared-a').cards[0], true);
  assert.equal(S.applyShared([a]).changed, false);
  a.code += '\ndie Katze = кошка';
  assert.equal(S.applyShared([a]).changed, true);
  assert.equal(S.getSet('shared-a').cards.length, 2);
  assert.equal(S.isNew(S.getSet('shared-a').cards[0]), false, 'прогресс остался');
  S.applyBackup(S.readBackup(S.exportData()));
  S.saveSets(parse('# Моё\nder Hund = пёс'), 'shared-a');
  assert.equal(S.applyShared([{ ...a, code: a.code + '\ndas Ei = яйцо' }]).changed, false);
  assert.equal(S.getSet('shared-a').title, 'Моё');
  S.removeSet('shared-a');
  S.applyBackup(S.readBackup(S.exportData()));
  assert.equal(S.applyShared([a]).changed, false, 'удалённая не возвращается');
});

test('встроенные темы: появляются по порядку, удаление и правка сохраняются', () => {
  const list = [{ id: 'basic-a', code: '# A\nder Hut = шляпа' }, { id: 'basic-b', code: '# B\ndas Hemd = рубашка' }];
  assert.deepEqual(S.applyShared(list, { last: true }).added, ['basic-a', 'basic-b']);
  assert.deepEqual(S.allSets().slice(-2).map(s => [s.title, s.kind]), [['A', 'basic'], ['B', 'basic']]);
  S.removeSet('basic-a');
  S.saveSets(parse('# B2\ndas Hemd = рубашка'), 'basic-b');
  assert.equal(S.applyShared(list, { last: true }).changed, false);
  assert.equal(S.getSet('basic-a'), null);
  assert.equal(S.getSet('basic-b').title, 'B2');
  S.removeSet('basic-b');
});

test('раздел группы и первый запуск общих слов', () => {
  const own = add('# Своя\nder Hut = шляпа');
  assert.equal(own.kind, 'own');
  assert.equal(S.kindOf({ id: 'x', code: S.SAMPLE }), 'basic');
  assert.equal(S.kindOf({ id: 'shared-day-01', code: '# x' }), 'shared');
  assert.equal(S.kindOf({ id: 'shared-lektion-1-2', code: '# x' }), 'lektion');
  const { sets, removed } = S.db;
  S.db.sets = [{ id: 'basic-day', code: '# x', base: '# x' }]; S.db.removed = ['basic-home'];
  assert.equal(S.sharedNews([]).first, true, 'встроенные темы не мешают первому запуску');
  S.db.removed = ['shared-day-01'];
  assert.equal(S.sharedNews([]).first, false);
  Object.assign(S.db, { sets, removed });
});

test('все файлы приложения сохраняются для работы без интернета', async () => {
  const { readFileSync, readdirSync } = await import('node:fs');
  const root = new URL('../', import.meta.url), sw = readFileSync(new URL('sw.js', root), 'utf8');
  for (const dir of ['js', 'css']) for (const f of readdirSync(new URL(dir + '/', root))) assert.ok(sw.includes(`'${dir}/${f}'`), `${dir}/${f} нет в sw.js`);
});

test('номер версии одинаковый во всех файлах', async () => {
  const { readFileSync } = await import('node:fs');
  const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
  const { version, news } = JSON.parse(read('version.json'));
  assert.ok(news);
  assert.equal(Number(read('js/app.js').match(/const VERSION = (\d+)/)[1]), version);
  assert.equal(Number(read('sw.js').match(/'deutsch-lernen-(\d+)'/)[1]), version);
});
