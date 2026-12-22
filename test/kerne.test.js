import test from 'node:test';
import assert from 'node:assert/strict';
import { laesVare, laesTal, lavVarer, findAfdeling, lavKladde, ret, laesPortioner, lavBackup, laesBackup } from '../kerne.js';

const op = (portioner, ...tekster) => ({ navn: 'x', portioner, trin: [], ingredienser: tekster.map((tekst) => ({ type: 'vare', tekst })) });
const liste = (...valg) => lavVarer(valg.map(([o, p]) => ({ opskrift: o, portioner: p || o.portioner }))).map((v) => `${v.maengde} ${v.navn}`.trim());

test('tal og brøker', () => {
  for (const [t, n] of [['1/2', 0.5], ['1 1/2', 1.5], ['½', 0.5], ['2½', 2.5], ['0,5', 0.5], ['1.5', 1.5], ['1.000', 1000], ['x', null]]) assert.equal(laesTal(t), n, t);
});

test('varer', () => {
  const t = (s) => { const v = laesVare(s); return [v.min, v.max, v.enhed && v.enhed.ental, v.navn, v.note]; };
  assert.deepEqual(t('3 - 5 stængler timian'), [3, 5, 'stængel', 'timian', '']);
  assert.deepEqual(t('1 stk. løg'), [1, 1, null, 'løg', '']);
  assert.deepEqual(t('2 løg, finthakkede'), [2, 2, null, 'løg', 'finthakkede']);
  assert.deepEqual(t('2 fed hvidløg'), [2, 2, null, 'hvidløgsfed', '']);
  assert.deepEqual(t('Smør 100 g'), [100, 100, 'g', 'Smør', '']);
  assert.deepEqual(t('2 x 400 g tomater'), [800, 800, 'g', 'tomater', '']);
  assert.deepEqual(t('salt og peber'), [null, null, null, 'salt og peber', '']);
  assert.deepEqual(t('1 dåse tomater (400 g)'), [1, 1, 'dåse', 'tomater (400 g)', '']);
});

test('eksemplerne fra kravene', () => {
  assert.deepEqual(liste([op(4, '2 løg')], [op(4, '1 løg')]), ['3 løg']);
  assert.deepEqual(liste([op(4, '1 dåse tomater', '400 g tomater')]), ['1 dåse tomater', '400 g tomater']);
  assert.deepEqual(liste([op(4, '500 g kylling'), 2]), ['250 g kylling']);
});

test('lægger kun sikre mængder sammen', () => {
  assert.deepEqual(liste([op(4, '1 kg mel', '200 g mel')]), ['1,2 kg mel']);
  assert.deepEqual(liste([op(4, '1 spsk. olie', '1 tsk. olie')]), ['1 spsk. olie', '1 tsk. olie']);
  assert.deepEqual(liste([op(4, 'olie', '1 spsk. olie')]), ['olie', '1 spsk. olie']);
  assert.deepEqual(liste([op(4, '1 gulerod', '2 gulerødder')]), ['3 gulerødder']);
  assert.deepEqual(liste([op(4, '3-5 stængler persille', '1 stængel persille')]), ['4-6 stængler persille']);
  assert.deepEqual(liste([op(4, 'salt', 'salt')]), ['salt']);
  assert.deepEqual(liste([op(4, '2 rødløg', '1 løg')]), ['2 rødløg', '1 løg']);
});

test('siger til, når et tal i teksten ikke kan omregnes', () => {
  const [v] = lavVarer([{ opskrift: op(4, 'saft af 1 citron'), portioner: 2 }]);
  assert.match(v.note, /ikke omregnet/);
});

test('afdelinger', () => {
  for (const [t, a] of [['mælk', 'Mejeri og æg'], ['kokosmælk', 'Kolonial'], ['1 løg', 'Frugt og grønt'], ['1 dåse hakkede tomater', 'Kolonial'], ['kaffe', 'Drikkevarer'], ['1 tsk. timian', 'Krydderier'], ['3 stængler timian', 'Frugt og grønt'], ['500 g hakket oksekød', 'Kød og fisk'], ['radiser', 'Frugt og grønt'], ['frosne ærter', 'Frost'], ['hvidløgspulver', 'Krydderier'], ['gryn', 'Andet']]) {
    const v = laesVare(t);
    assert.equal(findAfdeling(v.navn, v.enhed, v.note), a, t);
  }
});

test('typiske læsefejl rettes', () => {
  for (const [a, b] of [['Tstk. løg', '1 stk. løg'], ['T spsk. olie', '1 spsk. olie'], ['1spsk. mel', '1 spsk. mel'], ['ved 200 ?C over', 'ved 200 °C over'], ['• 2 dl vand', '2 dl vand'], ['1tsksalt', '1 tsk salt'], ['Timian', 'Timian'], ['200g mel', '200 g mel']]) assert.equal(ret(a), b);
});

test('portioner', () => {
  for (const [t, n] of [['Til 4 personer', 4], ['4 portioner', 4], ['Portioner: 6', 6], ['— 84 H+ Portioner', null]]) assert.equal(laesPortioner(t), n, t);
});

/* ---------- Overlap ---------- */

const SIDE = ['Ingredienser', 'STEG', '1 stk. løg', '1 spsk. olie', '1 spsk. tomatpuré', '300 g linser', '50 g nødder', 'salt og peber', 'SOVS', '1 stk. løg', '1 spsk. olie', '1 spsk. tomatpuré', '4 dl bouillon', '1 spsk. mel', 'salt og peber'];
// Klipper linjerne fra-til ud af siden, som når man ruller og tager et nyt screenshot.
const billede = (fra, til, linjer = SIDE, top = []) => ({
  bredde: 1000, hoejde: 3000,
  linjer: [...top.map((tekst, i) => ({ tekst, konf: 90, x0: 40, y0: 20 + i * 50, y1: 50 + i * 50 })),
    ...linjer.slice(fra, til).map((tekst, i) => ({ tekst, konf: 95, x0: tekst === tekst.toUpperCase() ? 40 : 140, y0: 200 + i * 90, y1: 236 + i * 90 }))],
});
const varer = (k) => k.ingredienser.map((x) => x.tekst);
const facit = SIDE.slice(1);

test('overlap tages kun med én gang, og bevidste gentagelser bevares', () => {
  for (const b of [[billede(0, 15)], [billede(0, 9), billede(5, 15)], [billede(5, 15), billede(0, 9)], [billede(0, 15), billede(0, 15)], [billede(0, 7), billede(3, 12), billede(9, 15)], [billede(0, 15), billede(4, 9)]]) {
    const k = lavKladde(b);
    assert.deepEqual(varer(k), facit);
    assert.equal(k.ingredienser.filter((x) => x.tvivl).length, 0);
  }
});

test('faste menuer ødelægger ikke samlingen', () => {
  const top = ['Madbloggen', 'Forside Opskrifter Søg'];
  assert.deepEqual(varer(lavKladde([billede(0, 9, SIDE, top), billede(5, 15, SIDE, top)])), facit);
});

test('uden overlap forsvinder intet; samme vare på to billeder markeres', () => {
  const k = lavKladde([billede(0, 10), billede(10, 15)]);
  assert.deepEqual(varer(k), facit);
  assert.ok(k.ingredienser.slice(9).some((x) => x.tvivl && x.tvivl.slags === 'dobbelt'));
});

test('kort fælles stykke er tvivl, ikke overlap', () => {
  const k = lavKladde([billede(0, 5, ['Ingredienser', '2 æg', '3 dl mælk', '100 g smør', '1 tsk. salt']), billede(0, 3, ['1 tsk. salt', '250 g mel', '50 g sukker'])]);
  assert.equal(varer(k).filter((t) => t === '1 tsk. salt').length, 2);
  assert.equal(k.ingredienser.filter((x) => x.tvivl).length, 1);
});

test('to afsnit med egne overskrifter er ikke overlap', () => {
  const k = lavKladde([billede(0, 5, ['STEG', '1 stk. løg', '1 spsk. olie', '300 g linser', '1 spsk. mel']), billede(0, 5, ['SOVS', '1 stk. løg', '1 spsk. olie', '4 dl bouillon', '1 dl fløde'])]);
  assert.equal(varer(k).length, 10);
  assert.equal(k.ingredienser.filter((x) => x.tvivl).length, 0);
});

test('fremgangsmåde, der overlapper midt i et trin', () => {
  const s = ['Fremgangsmåde', '1. Skræl løgene, og hak dem i små tern på et bræt.', '2. Varm olien op på en pande, og steg løgene, til de', 'er bløde og klare.', '3. Kom linserne i, og lad retten simre i 20 minutter', 'under låg ved svag varme.', '4. Smag til med salt.'];
  const k = lavKladde([billede(0, 5, s), billede(3, 7, s)]);
  assert.deepEqual(k.trin.map((x) => x.tekst), ['Skræl løgene, og hak dem i små tern på et bræt.', 'Varm olien op på en pande, og steg løgene, til de er bløde og klare.', 'Kom linserne i, og lad retten simre i 20 minutter under låg ved svag varme.', 'Smag til med salt.']);
});

test('intet findes på: tomme felter forbliver tomme', () => {
  const k = lavKladde([billede(0, 15)]);
  assert.equal(k.navn, '');
  assert.equal(k.portioner, null);
});

/* ---------- Fundet ved uafhængig kontrol ---------- */

const to = (a, b, ov = ['Ingredienser', 'Ingredienser']) => lavKladde([billede(0, 20, [ov[0], ...a]), billede(0, 20, [ov[1], ...b])]);
const antal = (k, t) => varer(k).filter((x) => x === t).length;

test('ens varer under to forskellige overskrifter bevares', () => {
  const k = to(['BUND', '200 g mel', '100 g smør', '2 dl vand', '1 tsk. salt', '50 g rasp'], ['LÅG', '200 g mel', '100 g smør', '2 dl vand', '1 tsk. salt', '75 g sukker']);
  for (const t of ['200 g mel', '100 g smør', '2 dl vand', '1 tsk. salt']) assert.equal(antal(k, t), 2, t);
});

test('tre ens linjer under en ny overskrift er ikke overlap', () => {
  const k = lavKladde([billede(0, 9, ['STEG', '500 g kylling', '1 stk. løg', '1 spsk. olie', '1 spsk. tomatpuré']), billede(0, 9, ['SOVS', '1 stk. løg', '1 spsk. olie', '1 spsk. tomatpuré', '4 dl bouillon'])]);
  assert.equal(varer(k).length, 10);
});

test('samme mængde af to forskellige varer er ikke samme linje', () => {
  const k = lavKladde([billede(0, 9, ['KYLLING', '1 stk. løg', '1 spsk. olie', '2 fed hvidløg', '1 tsk. karry']), billede(0, 9, ['SOVS', '1 stk. løg', '1 spsk. olie', '2 fed hvidløg', '1 tsk. paprika', '2 dl fløde'])]);
  for (const t of ['1 tsk. karry', '1 tsk. paprika', '2 dl fløde']) assert.equal(antal(k, t), 1, t);
});

test('ens trin i to dele bevares', () => {
  const f = 'Fremgangsmåde', a = '1. Rør alle ingredienserne godt sammen i en skål.';
  let k = to(['BUND', a, '2. Bag bunden i ovnen.'], ['CREME', a, '2. Stil cremen på køl.'], [f, f]);
  assert.equal(k.trin.filter((x) => x.type === 'trin').length, 4);
  k = to(['BUND', a, '2. Bages i ovnen ved 200 grader i 20 minutter.'], ['FYLD', '1. Pisk æggene lette.', '2. Bages i ovnen ved 180 grader i 35 minutter.', '3. Afkøl.'], [f, f]);
  assert.equal(k.trin.filter((x) => x.type === 'trin').length, 5);
});

test('korte varer læst forskelligt på to billeder markeres', () => {
  const l = (x) => ['Ingredienser', '200 g mel', x, '100 g smør', '2 dl mælk', '50 g sukker'];
  let k = lavKladde([billede(0, 9, l('2 æg')), billede(0, 9, l('3 æg'))]);
  assert.equal(varer(k).length, 5);
  assert.equal(k.ingredienser.filter((x) => x.tvivl).length, 1);
  k = lavKladde([billede(0, 9, l('?')), billede(0, 9, l('2 æg'))]);
  assert.equal(antal(k, '2 æg'), 1);
});

test('tidslinjer er ikke overskrifter', () => {
  const k = lavKladde([billede(0, 20, ['Ingredienser', 'Forberedelse: 15 min', '500 g oksekød', '2 stk. løg', 'Fremgangsmåde', '1. Kog det hele.'])]);
  assert.deepEqual(varer(k), ['500 g oksekød', '2 stk. løg']);
  assert.equal(k.trin.length, 1);
});

test('fortsættelsesbillede med få varer kommer med', () => {
  const a = billede(0, 9, ['Ingredienser', '500 g oksekød', '2 stk. løg']);
  let k = lavKladde([a, billede(0, 9, ['1 dl fløde', 'salt', 'Fremgangsmåde', '1. Kog det hele.'])]);
  assert.deepEqual(varer(k), ['500 g oksekød', '2 stk. løg', '1 dl fløde', 'salt']);
  k = lavKladde([a, billede(0, 9, ['Salt', 'Peber', 'Frisk koriander'])]);
  assert.equal(varer(k).length, 5);
});

test('linjer forsvinder ikke sporløst', () => {
  const k = lavKladde([billede(0, 9, ['Ingredienser', '1 portion pizzadej', '2', 'løg', '3 æg'])]);
  assert.equal(antal(k, '1 portion pizzadej'), 1);
  assert.ok(k.ingredienser.some((x) => x.tekst === '2' && x.tvivl));
});

test('talord, varianter og løg', () => {
  assert.deepEqual(liste([op(4, 'et løg', 'to løg'), 8]), ['6 løg']);
  assert.deepEqual(liste([op(4, 'en smule salt')]), ['en smule salt']);
  assert.equal(liste([op(4, '200 g tomater (dåse)', '200 g tomater')]).length, 2);
  assert.equal(liste([op(4, '500 g kød, okse', '500 g kød, svin')]).length, 2);
  assert.deepEqual(liste([op(4, '1 løg, finthakket', '1 løg i tern', '1 løg')])[0], '2 løg');
  assert.equal(findAfdeling('rødløg'), 'Frugt og grønt');
  assert.deepEqual(liste([op(4, '1 spsk.olie')]), ['1 spsk. olie']);
});

test('næsten ens trin og varer bevares', () => {
  const f = 'Fremgangsmåde';
  let k = to(['1. Kog pastaen efter anvisningen på pakken.', '2. Steg kødet på en varm pande i 5 minutter.'], ['1. Kog risene efter anvisningen på pakken.', '2. Steg løget på en varm pande i 5 minutter.', '3. Server.'], [f, f]);
  assert.equal(k.trin.length, 5);
  k = to(['400 g hakkede tomater på dåse, gerne økologiske', '3 æg'], ['400 g flåede tomater på dåse, gerne økologiske', '2 dl vand']);
  assert.equal(varer(k).length, 4);
});

test('tid i overskriften til fremgangsmåden', () => {
  for (const o of ['Tilberedning (ca. 1 time)', 'Tilberedning 30 min', 'Forberedelse (15 min)', 'Tilberedning']) {
    const k = lavKladde([billede(0, 9, ['Ingredienser', '500 g oksekød', '2 stk. løg', o, 'Hak løgene, og steg dem på panden sammen med kødet.'])]);
    assert.deepEqual([varer(k).length, k.trin.length], [2, 1], o);
  }
  const k = lavKladde([billede(0, 20, ['Lasagne med spinat', '4 personer', 'Forberedelse', '15 min', 'Tilberedning', '45 min', '500 g oksekød', '2 stk. løg', 'salt', 'Fremgangsmåde', '1. Kog det hele i', '2 minutter.'])]);
  assert.deepEqual(varer(k), ['500 g oksekød', '2 stk. løg', 'salt']);
  assert.deepEqual(k.trin.map((x) => x.tekst), ['Kog det hele i 2 minutter.']);
  assert.equal(k.portioner, 4);
});

test('varianter købes hver for sig', () => {
  for (const v of [['500 g oksekød, hakket', '500 g oksekød, i tern'], ['100 g ost, revet', '200 g ost, i skiver'], ['500 g mel, groft', '500 g mel, fint'], ['1 dl mælk, gerne soja', '5 dl mælk'], ['evt. 1 chili', '2 chilier']]) assert.equal(liste([op(4, ...v)]).length, 2, v[0]);
  assert.deepEqual(liste([op(4, '100 g smør, blødt', '50 g smør')]), ['150 g smør']);
});

test('hele listen vist to gange med én forskel giver en gul linje', () => {
  const l = (x) => ['Ingredienser', '200 g mel', x, '100 g smør', '2 dl mælk', '50 g sukker', '1 tsk. salt'];
  const b = billede(0, 9, l('3 æg'));
  b.linjer.forEach((x, i) => { x.y0 += i * 40; x.y1 += i * 40; });
  const k = lavKladde([billede(0, 9, l('2 æg')), b]);
  assert.equal(varer(k).length, 7);
  assert.equal(k.ingredienser.filter((x) => x.tvivl).length, 1);
});

test('tal, der ikke er mængder', () => {
  assert.deepEqual(liste([op(4, 'otte æg', '38% piskefløde', '4 x 4 cm ingefær', '0.125 l mælk'), 8]), ['16 æg', '38% piskefløde', '4 x 4 cm ingefær', '0,25 l mælk']);
  const k = lavKladde([billede(0, 9, ['Ingredienser', '½ portion pizzadej', '1 dl ris pr. person', 'I alt 500 g grønt'])]);
  assert.equal(varer(k).length, 3);
});

test('navnet på delen står i overskriften', () => {
  const v = ['200 g mel', '100 g smør', '50 g sukker', '1 æg'];
  for (const [a, b] of [['Ingredienser til bunden', 'Ingredienser til låget'], ['Det skal du bruge til dejen', 'Det skal du bruge til fyldet']]) {
    const k = to([...v, '1 tsk. salt'], [...v, '2 dl fløde'], [a, b]);
    assert.equal(k.ingredienser.filter((x) => x.type === 'vare').length, 10, a);
    assert.equal(k.ingredienser.filter((x) => x.type === 'overskrift').length, 2, a);
  }
  const t = '1. Rør alle ingredienserne godt sammen i en skål.';
  assert.equal(to([t, '2. Bag den.'], [t, '2. Stil den på køl.'], ['Fremgangsmåde for dejen', 'Fremgangsmåde for fyldet']).trin.filter((x) => x.type === 'trin').length, 4);
});

test('indhold på samme linje som overskriften bevares', () => {
  const k = lavKladde([billede(0, 9, ['Ingredienser: 2 æg, 3 dl mel', '1 dl mælk', 'Fremgangsmåde: Pisk æggene.'])]);
  assert.deepEqual(varer(k), ['2 æg', '3 dl mel', '1 dl mælk']);
  assert.deepEqual(k.trin.map((x) => x.tekst), ['Pisk æggene.']);
  assert.equal(lavKladde([billede(0, 9, ['Ingredienser til 4 personer', '2 æg', '3 dl mel'])]).portioner, 4);
});

test('en kort overskrift er ikke en afskåret linje', () => {
  const k = lavKladde([billede(0, 9, ['STEG', '500 g kylling', '1 stk. løg', '1 spsk. olie', '1 spsk. tomatpuré']), billede(0, 9, ['LÅG', '1 stk. løg', '1 spsk. olie', '1 spsk. tomatpuré', '4 dl bouillon'])]);
  assert.equal(varer(k).length, 10);
});

test('stor overskrift på billede 2 er en del af opskriften', () => {
  const stor = (b) => { b.linjer[0].y0 -= 30; return b; };
  const k = lavKladde([stor(billede(0, 9, ['Lasagne med spinat', '500 g oksekød', '2 stk. løg', '1 spsk. olie'])), stor(billede(0, 9, ['Bechamelsauce', '50 g smør', '5 dl mælk', '3 spsk. mel']))]);
  assert.equal(k.navn, 'Lasagne med spinat');
  assert.ok(k.ingredienser.some((x) => x.type === 'overskrift' && x.tekst === 'Bechamelsauce'));
});

test('varianter i noten, pr. person og store bogstaver', () => {
  assert.equal(liste([op(4, '1 peberfrugt, rød i tern', '1 peberfrugt, grøn i tern')]).length, 2);
  assert.equal(liste([op(4, '1 løg, rødt i skiver', '1 løg')]).length, 2);
  assert.deepEqual(liste([op(4, '2 løg, finthakkede', '1 løg, i små tern')]), ['3 løg']);
  assert.deepEqual(liste([op(4, '1 dl ris pr. person'), 8]), ['1 dl ris pr. person']);
  const k = lavKladde([billede(0, 9, ['Ingredienser', '500 G MEL', '2 DL VAND', 'SALT', 'PEBER', '1 TSK. SUKKER'])]);
  assert.equal(k.ingredienser.filter((x) => x.type === 'vare').length, 5);
});

test('en linje, der er skåret over ved kanten, bliver gul', () => {
  for (const sidste of [['1. Kog pastaen, og gem en kop', 'vrøvl xkq zzhest'], ['1. Kog pastaen.', '2. Vrøvl xkq zzhest']]) {
    const b = billede(0, 9, ['Fremgangsmåde', ...sidste]);
    b.linjer[2].konf = 20;
    b.hoejde = b.linjer[2].y1;
    const k = lavKladde([b]);
    assert.match(k.trin.at(-1).tvivl.tekst, /skåret over/);
  }
  const b = billede(0, 9, ['Ingredienser', '200 g mel', '2 æg', 'xkq zzhest']);
  b.linjer[3].konf = 20;
  assert.ok(lavKladde([b]).ingredienser.at(-1).tvivl);
});

/* ---------- Backup ---------- */

test('backup kan hentes ind og overskriver ikke', () => {
  let n = 0;
  const id = () => `ny${++n}`;
  const a = { id: 'a', navn: 'Suppe', portioner: 4, ingredienser: [{ type: 'vare', tekst: '2 løg' }], trin: [] };
  const fil = lavBackup([a]);
  assert.deepEqual(laesBackup(fil, [], id).nye, [a]);
  assert.equal(laesBackup(fil, [a], id).nye.length, 0);
  const rettet = { ...a, portioner: 2 };
  const { nye } = laesBackup(fil, [rettet], id);
  assert.equal(nye[0].navn, 'Suppe (fra backup)');
  assert.notEqual(nye[0].id, 'a');
  assert.equal(laesBackup(fil, [rettet, ...nye], id).nye.length, 0);
  assert.throws(() => laesBackup('{}', [], id), /ikke en backup/);
  assert.throws(() => laesBackup('hej', [], id));
});
