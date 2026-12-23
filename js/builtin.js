// Встроенные темы. Пишутся тем же кодом слов, что и обычные группы.
// id потом не менять: к нему привязан прогресс. Новую тему добавлять в конец.
export const BUILTIN = [
  ['day', `# Мой день
@ Время
der Wecker (die Wecker) = будильник ; Mein Wecker klingelt um sechs Uhr.
der Termin (die Termine) = встреча, запись (к врачу) ; Ich habe um zehn Uhr einen Termin. // назначенное время: у врача, в банке, на работе
die Pause (die Pausen) = перерыв ; Wir machen eine kurze Pause.
der Feierabend (die Feierabende) = конец рабочего дня ; Ich habe um fünf Uhr Feierabend.
das Wochenende (die Wochenenden) = выходные ; Was machst du am Wochenende?
die Freizeit (sg) = свободное время ; In meiner Freizeit lese ich viel.
@ Дела
aufwachen (wacht auf, wachte auf, ist aufgewacht) = просыпаться ; Ich bin heute früh aufgewacht.
aufstehen (steht auf, stand auf, ist aufgestanden) = вставать ; Wann stehst du morgens auf?
duschen (duscht, duschte, hat geduscht) = принимать душ ; Ich dusche immer abends.
sich anziehen (zieht sich an, zog sich an, hat sich angezogen) = одеваться ; Zieh dich warm an!
frühstücken (frühstückt, frühstückte, hat gefrühstückt) = завтракать ; Am Sonntag frühstücken wir lange.
einkaufen (kauft ein, kaufte ein, hat eingekauft) = делать покупки, покупать продукты ; Nach der Arbeit gehe ich einkaufen.
abholen (holt ab, holte ab, hat abgeholt) = забирать, встречать (кого-то) ; Kannst du heute die Kinder abholen?
anrufen (ruft an, rief an, hat angerufen) = звонить (по телефону) ; Ich rufe dich später an. // с Akkusativ: jemanden anrufen
sich treffen (trifft sich, traf sich, hat sich getroffen) + mit Dat = встречаться ; Ich treffe mich heute mit einer Freundin.
sich beeilen (beeilt sich, beeilte sich, hat sich beeilt) = торопиться, спешить ; Wir müssen uns beeilen.
einschlafen (schläft ein, schlief ein, ist eingeschlafen) = засыпать ; Ich kann nicht einschlafen.
@ Когда
früh (früher, am frühesten) = рано, ранний ; Der Kurs beginnt sehr früh.
spät (später, am spätesten) = поздно, поздний ; Es ist schon spät.
pünktlich (pünktlicher, am pünktlichsten) = вовремя, пунктуальный ; Sei bitte pünktlich!`],

  ['home', `# Дом и быт
@ Вещи
der Schlüssel (die Schlüssel) = ключ ; Ich finde meinen Schlüssel nicht.
die Küche (die Küchen) = кухня ; Wir essen heute in der Küche.
der Kühlschrank (die Kühlschränke) = холодильник ; Der Saft steht im Kühlschrank.
die Waschmaschine (die Waschmaschinen) = стиральная машина ; Die Waschmaschine ist fertig.
die Steckdose (die Steckdosen) = розетка ; Wo ist hier eine Steckdose?
die Heizung (die Heizungen) = отопление, батарея ; Mir ist kalt. Ist die Heizung an?
das Geschirr (sg) = посуда ; Das saubere Geschirr steht im Schrank.
das Handtuch (die Handtücher) = полотенце ; Ich brauche ein frisches Handtuch.
der Müll (sg) = мусор ; Kannst du bitte den Müll rausbringen?
die Miete (die Mieten) = плата за квартиру, аренда ; Wie hoch ist die Miete?
der Nachbar (die Nachbarn) = сосед ; Unser Nachbar ist sehr nett. // во всех падежах, кроме именительного: Nachbarn
@ Дела по дому
aufräumen (räumt auf, räumte auf, hat aufgeräumt) = убирать, наводить порядок ; Am Samstag räume ich die Wohnung auf.
putzen (putzt, putzte, hat geputzt) = чистить, мыть (полы, окна) ; Wer putzt heute das Bad?
waschen (wäscht, wusch, hat gewaschen) = стирать, мыть ; Ich muss heute die Bettwäsche waschen.
abwaschen (wäscht ab, wusch ab, hat abgewaschen) = мыть посуду ; Ich koche, und du wäschst ab.
einschalten (schaltet ein, schaltete ein, hat eingeschaltet) = включать ; Schalte bitte das Licht ein!
ausschalten (schaltet aus, schaltete aus, hat ausgeschaltet) = выключать ; Hast du den Herd ausgeschaltet?
@ Как в доме
sauber (sauberer, am saubersten) = чистый ; Das Bad ist wieder sauber.
schmutzig (schmutziger, am schmutzigsten) = грязный ; Deine Schuhe sind schmutzig.
laut (lauter, am lautesten) = громкий, шумный ; Die Musik ist mir zu laut.`],

  ['food', `# Еда и кафе
@ Еда
das Gemüse (sg) = овощи ; Ich esse jeden Tag Gemüse.
das Obst (sg) = фрукты ; Wir kaufen Obst auf dem Markt.
das Fleisch (sg) = мясо ; Isst du Fleisch?
das Getränk (die Getränke) = напиток ; Die Getränke sind im Kühlschrank.
@ В кафе
die Speisekarte (die Speisekarten) = меню ; Können wir bitte die Speisekarte haben?
der Kellner (die Kellner) = официант ; Der Kellner kommt gleich.
die Vorspeise (die Vorspeisen) = закуска ; Als Vorspeise nehme ich eine Suppe.
der Nachtisch (die Nachtische) = десерт ; Möchtest du noch einen Nachtisch?
die Rechnung (die Rechnungen) = счёт ; Die Rechnung, bitte!
das Trinkgeld (die Trinkgelder) = чаевые ; Wie viel Trinkgeld gibt man hier?
@ На столе
der Löffel (die Löffel) = ложка ; Ich brauche noch einen Löffel.
die Gabel (die Gabeln) = вилка ; Die Gabel liegt neben dem Teller.
das Messer (die Messer) = нож ; Kannst du mir ein Messer geben?
@ Глаголы
bestellen (bestellt, bestellte, hat bestellt) = заказывать ; Wir möchten gern bestellen.
probieren (probiert, probierte, hat probiert) = пробовать ; Darf ich mal probieren?
schmecken (schmeckt, schmeckte, hat geschmeckt) = быть вкусным, нравиться (о еде) ; Schmeckt dir die Suppe? // с Dativ: Das schmeckt mir
empfehlen (empfiehlt, empfahl, hat empfohlen) = рекомендовать, советовать ; Was können Sie uns empfehlen?
@ Вкус
scharf (schärfer, am schärfsten) = острый ; Die Soße ist mir zu scharf.
süß (süßer, am süßesten) = сладкий ; Der Kuchen ist sehr süß.
sauer (saurer, am sauersten) = кислый ; Die Zitrone ist sauer.`],

  ['city', `# Город и транспорт
@ Транспорт
der Bahnhof (die Bahnhöfe) = вокзал ; Wie komme ich zum Bahnhof?
die Haltestelle (die Haltestellen) = остановка ; Wo ist die nächste Haltestelle?
der Zug (die Züge) = поезд ; Unser Zug kommt in zehn Minuten.
das Gleis (die Gleise) = путь (на вокзале), платформа ; Der Zug fährt heute von Gleis 5 ab.
die Fahrkarte (die Fahrkarten) = билет (на проезд) ; Hast du schon eine Fahrkarte?
die Verspätung (die Verspätungen) = опоздание, задержка ; Der Zug hat zehn Minuten Verspätung.
der Stau (die Staus) = пробка (на дороге) ; Wir stehen im Stau.
@ На улице
die Ampel (die Ampeln) = светофор ; Die Ampel ist rot.
die Kreuzung (die Kreuzungen) = перекрёсток ; An der Kreuzung gehen Sie nach links.
der Eingang (die Eingänge) = вход ; Wir treffen uns am Eingang.
der Ausgang (die Ausgänge) = выход ; Wo ist hier der Ausgang?
geradeaus = прямо ; Gehen Sie immer geradeaus.
in der Nähe = рядом, поблизости ; Gibt es hier in der Nähe eine Apotheke?
@ Глаголы
einsteigen (steigt ein, stieg ein, ist eingestiegen) + in Akk = садиться (в транспорт) ; Steigen Sie bitte ein!
aussteigen (steigt aus, stieg aus, ist ausgestiegen) + aus Dat = выходить (из транспорта) ; Wir müssen hier aussteigen.
umsteigen (steigt um, stieg um, ist umgestiegen) + in Akk = пересаживаться, делать пересадку ; In Köln muss ich umsteigen.
abfahren (fährt ab, fuhr ab, ist abgefahren) = отправляться, отъезжать ; Der Bus fährt um acht Uhr ab.
ankommen (kommt an, kam an, ist angekommen) = прибывать, приезжать ; Wann kommst du in Berlin an?
abbiegen (biegt ab, bog ab, ist abgebogen) = поворачивать (за угол) ; Biegen Sie nach rechts ab.
verpassen (verpasst, verpasste, hat verpasst) = опоздать (на автобус), пропустить ; Ich habe den Bus verpasst.`],

  ['health', `# Здоровье и врач
@ Врач и аптека
der Arzt (die Ärzte) = врач ; Ich muss heute zum Arzt.
das Krankenhaus (die Krankenhäuser) = больница ; Meine Oma liegt im Krankenhaus.
die Apotheke (die Apotheken) = аптека ; Die Apotheke ist bis 18 Uhr geöffnet.
das Rezept (die Rezepte) = рецепт ; Für diese Tabletten brauchen Sie ein Rezept.
die Tablette (die Tabletten) = таблетка ; Nehmen Sie eine Tablette am Tag.
die Krankenkasse (die Krankenkassen) = больничная касса ; Das bezahlt die Krankenkasse. // страховая, которая оплачивает лечение
@ Что болит
die Erkältung (die Erkältungen) = простуда ; Ich habe eine starke Erkältung.
der Husten (sg) = кашель ; Der Husten ist schon besser.
der Schnupfen (sg) = насморк ; Ich habe nur Schnupfen.
das Fieber (sg) = температура, жар ; Das Kind hat hohes Fieber.
die Kopfschmerzen (pl) = головная боль ; Ich habe starke Kopfschmerzen.
der Hals (die Hälse) = горло, шея ; Mein Hals tut weh.
der Rücken (die Rücken) = спина ; Ich habe Probleme mit dem Rücken.
@ Глаголы
wehtun (tut weh, tat weh, hat wehgetan) = болеть (о части тела) ; Was tut Ihnen weh? // с Dativ: Der Kopf tut mir weh
sich fühlen (fühlt sich, fühlte sich, hat sich gefühlt) = чувствовать себя ; Heute fühle ich mich besser.
sich ausruhen (ruht sich aus, ruhte sich aus, hat sich ausgeruht) = отдыхать ; Du musst dich ausruhen.
untersuchen (untersucht, untersuchte, hat untersucht) = осматривать, обследовать ; Die Ärztin untersucht das Kind.
@ Состояние
krank (kränker, am kränksten) = больной ; Mein Sohn ist krank.
gesund (gesünder, am gesündesten) = здоровый, полезный ; Ich bin wieder gesund.
müde (müder, am müdesten) = уставший ; Ich bin heute sehr müde.`],
].map(([id, code]) => ({ id: 'basic-' + id, code }));
