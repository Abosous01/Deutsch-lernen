import test from 'node:test';
import assert from 'node:assert/strict';
import { parse, parseLine, checkTerm, checkForm } from '../js/parser.js';

const c = l => parseLine(l).card;
const form = (l, i = 0) => c(l).forms[i];

test('существительное: артикль, множественное число, род', () => {
  const x = c('der Apfel (die Äpfel) = яблоко');
  assert.equal(x.type, 'noun');
  assert.equal(x.article, 'der');
  assert.equal(x.word, 'Apfel');
  assert.equal(x.term, 'der Apfel');
  assert.equal(x.forms[0].value, 'die Äpfel');
  assert.equal(c('Der Hund = собака').term, 'der Hund');
  assert.equal(c('die Eltern (pl) = родители').pluralOnly, true);
  assert.deepEqual(c('die Milch (sg) = молоко').forms, []);
  assert.deepEqual(c('der Hund (des Hundes, die Hunde) = собака').forms.map(f => f.value), ['des Hundes', 'die Hunde']);
});

test('словарная запись множественного числа', () => {
  assert.equal(form('die Birne (-n) = груша').value, 'die Birnen');
  assert.equal(form('das Fenster (-) = окно').value, 'die Fenster');
  assert.equal(form('das Haus (¨-er) = дом').value, 'die Häuser');
  assert.equal(form('die Mutter ("-) = мать').value, 'die Mütter');
  assert.equal(form('der Apfel (-̈) = яблоко').value, 'die Äpfel');
  assert.equal(form('die Tochter (“-) = дочь').value, 'die Töchter');
});

test('глагол, прилагательное, управление', () => {
  const g = c('gehen (geht, ging, ist gegangen) = идти, ходить !');
  assert.equal(g.type, 'verb');
  assert.equal(g.hard, true);
  assert.deepEqual(g.translations, ['идти', 'ходить']);
  assert.deepEqual(g.forms.map(f => f.label), ['er / sie / es', 'Präteritum', 'Perfekt']);
  assert.deepEqual(c('gehen (ging, ist gegangen) = идти').forms.map(f => f.label), ['Präteritum', 'Perfekt']);
  for (const l of ['warten (wartet, wartete, hat gewartet) + auf Akk = ждать // кого-то', 'warten + auf Akk (wartet, wartete, hat gewartet) = ждать // кого-то']) {
    const w = c(l);
    assert.equal(w.word, 'warten');
    assert.equal(w.note, 'кого-то');
    assert.deepEqual(w.forms.at(-1), { label: 'Предлог и падеж', value: 'auf Akk', prep: true });
  }
  assert.equal(form('helfen + Dat = помогать').label, 'Какой падеж?');
  assert.equal(c('gut (besser, am besten) = хороший').type, 'adj');
  assert.equal(c('sieben = семь').type, 'other');
  assert.equal(c('gehen = идти').type, 'verb');
});

test('пример, заметка, сложное слово', () => {
  const x = c('kommen = приходить ! ; Komm schon! // часто');
  assert.equal(x.hard, true);
  assert.equal(x.example, 'Komm schon!');
  assert.equal(x.note, 'часто');
  assert.equal(c('kommen = приходить // часто !').hard, true);
  assert.equal(c('Achtung! = внимание!').hard, false);
  assert.deepEqual(c('können = мочь (уметь, быть в силах), смочь').translations, ['мочь (уметь, быть в силах)', 'смочь']);
});

test('прощает мелочи: тире, маркеры, перепутанные стороны, рамка кода', () => {
  assert.equal(c('das Haus — дом').translations[0], 'дом');
  assert.equal(c('das Haus\tдом').word, 'Haus');
  assert.equal(c('- der Hund = собака').term, 'der Hund');
  assert.deepEqual(c('• die Quittung: чек, квитанция').translations, ['чек', 'квитанция']);
  assert.equal(c('12. der Hund = собака').term, 'der Hund');
  assert.equal(c('яблоко = der Apfel (die Äpfel)').term, 'der Apfel');
  assert.equal(c('E-Mail = письмо').word, 'E-Mail');
  assert.equal(parse('```\nder Hund = собака\n```').issues.length, 0);
});

test('понятные ошибки с номером строки', () => {
  const r = parse('# A\n@ T\nder Hund = собака\nпросто текст\n\n# B\ndie Katze (die Katzen = кошка\ndas Auto = машина\nкот = кошка\nder Tisch =\n= стол');
  assert.equal(r.sets.length, 2);
  assert.equal(r.sets[0].cards[0].topic, 'T');
  assert.equal(r.sets[1].cards[0].topic, '', 'тема не переходит в следующую группу');
  assert.deepEqual(r.issues.map(i => i.line), [4, 7, 9, 10, 11]);
  assert.ok(r.issues.every(i => i.level === 'error'));
  assert.equal(parse(r.sets[1].code).sets[0].title, 'B');
  assert.deepEqual(parse('').sets, []);
  assert.deepEqual(parse('\n\n').sets, []);
  assert.match(parseLine('dеr Hund = собака').warnings[0], /русские буквы/); // «е» кириллицей
});

test('код группы сохраняет текст без потерь', () => {
  const code = '# A\n// заметка\n\n@ T\nder Hund = собака ; Der Hund bellt.';
  assert.equal(parse(code).sets[0].code, code);
});

test('повторяющееся слово получает свой ключ', () => {
  const [a, b] = parse('die Bank = банк\ndie Bank = скамейка').sets[0].cards;
  assert.notEqual(a.key, b.key);
});

test('проверка слова', () => {
  const a = c('der Apfel = яблоко');
  assert.deepEqual(checkTerm(' der  Apfel ', a), { ok: true, note: '' });
  assert.match(checkTerm('der apfel', a).note, /большую/);
  assert.equal(checkTerm('der apfel', a).ok, true);
  for (const wrong of ['Apfel', 'die Apfel', 'das apfel']) {
    assert.equal(checkTerm(wrong, a).ok, false, wrong);
    assert.match(checkTerm(wrong, a).note, /артикль der/);
  }
  assert.match(checkTerm('der Apfl', a).note, /Почти/);
  assert.deepEqual(checkTerm('', a), { ok: false, note: '' });
  assert.equal(checkTerm('gross', c('groß = большой')).ok, true);
  assert.match(checkTerm('gross', c('groß = большой')).note, /ß/);
  const cafe = c('das Café (die Cafés) = кафе');
  assert.deepEqual(checkTerm('das Café', cafe), { ok: true, note: '' });
  assert.equal(checkTerm('das Cafe', cafe).ok, true);
  assert.match(checkTerm('das cafe', cafe).note, /через é: das Café/);
  assert.match(checkTerm('der Cafe', cafe).note, /артикль das/);
  assert.equal(checkTerm("wie geht's", c("Wie geht's? = как дела?")).ok, true);
  assert.equal(checkTerm('guten Tag', c('hallo, guten Tag = привет')).ok, true);
  assert.equal(checkTerm('die Angestellte', c('der/die Angestellte = служащий')).ok, true);
  assert.match(checkTerm('das Angestellte', c('der/die Angestellte = служащий')).note, /der или die/);
  assert.match(checkTerm('freuen', c('sich freuen = радоваться')).note, /sich/);
});

test('синоним не считается ошибкой', () => {
  const g = c('gehen = идти'), l = c('laufen = бежать, идти');
  assert.equal(checkTerm('laufen', g, [g, l]).retry, true);
  assert.equal(checkTerm('laufen', g, [g]).retry, undefined);
});

test('проверка форм', () => {
  const pl = form('der Apfel (die Äpfel) = яблоко');
  assert.equal(checkForm('Äpfel', pl).ok, true);
  assert.equal(checkForm('die äpfel', pl).ok, true);
  assert.equal(checkForm('Apfel', pl).ok, false);
  assert.match(checkForm('Cafes', form('das Café (die Cafés) = кафе')).note, /через é/);
  assert.equal(checkForm('Cafes', form('das Café (die Cafés) = кафе')).ok, true);
  const go = 'gehen (geht, ging, ist gegangen) = идти';
  assert.equal(checkForm('er geht', form(go, 0)).ok, true);
  assert.equal(checkForm('ist gegangen', form(go, 2)).ok, true);
  assert.match(checkForm('gegangen', form(go, 2)).note, /ist gegangen/);
  assert.match(checkForm('hat gegangen', form(go, 2)).note, /Причастие верное/);
  assert.equal(checkForm('ist geschwommen', form('schwimmen (schwimmt, schwamm, hat/ist geschwommen) = плавать', 2)).ok, true);
  const w = form('warten + auf Akk = ждать');
  assert.equal(checkForm('auf Akkusativ', w).ok, true);
  assert.equal(checkForm('auf akk.', w).ok, true);
  assert.equal(checkForm('auf Dat', w).ok, false);
  assert.equal(checkForm('über Akk', form('sich freuen + auf Akk / über Akk = радоваться')).ok, true);
  assert.match(checkForm('besten', form('gut (besser, am besten) = хороший', 1)).note, /am besten/);
});

test('общие группы разбираются без замечаний', async () => {
  const { readFileSync, readdirSync } = await import('node:fs');
  const dir = new URL('../words/', import.meta.url), names = JSON.parse(readFileSync(new URL('index.json', dir), 'utf8'));
  assert.deepEqual(readdirSync(dir).filter(f => f.endsWith('.txt')).sort(), names.map(n => n + '.txt').sort());
  for (const n of names) {
    const r = parse(readFileSync(new URL(n + '.txt', dir), 'utf8'));
    assert.deepEqual(r.issues, [], n);
    assert.equal(r.sets.length, 1, n);
    assert.ok(r.sets[0].title && r.sets[0].cards.length, n);
    assert.equal(n.startsWith('lektion-'), /^Лекцион/.test(r.sets[0].title), n + ': по имени lektion-… группа попадает в раздел «Лекционы»');
  }
});

test('встроенные темы: без замечаний, повторов и пропущенных форм', async () => {
  const { BUILTIN } = await import('../js/builtin.js');
  const seen = new Set();
  for (const { id, code } of BUILTIN) {
    const r = parse(code);
    assert.match(id, /^basic-[a-z]+$/);
    assert.deepEqual(r.issues, [], id);
    assert.equal(r.sets.length, 1, id);
    assert.ok(r.sets[0].title && r.sets[0].topics.length, id);
    assert.equal(r.sets[0].cards.length, 20, id);
    for (const line of code.split('\n')) if (/^(der|die|das) /.test(line)) assert.match(line, /^[^=]+\((die .+|sg|pl)\) = /, line);
    for (const c of r.sets[0].cards) {
      assert.ok(!seen.has(c.term), 'повтор: ' + c.term); seen.add(c.term);
      assert.ok(c.example, 'нет примера: ' + c.term);
      if (c.type === 'verb') assert.equal(c.forms.filter(f => !f.prep).length, 3, c.term);
      if (c.type === 'adj') assert.equal(c.forms.length, 2, c.term);
    }
  }
});
