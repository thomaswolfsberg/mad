import test from 'node:test';
import assert from 'node:assert/strict';
import { laesVare, laesTal, lavVarer, findAfdeling, lavKladde, ret, laesPortioner, lavBackup, laesBackup, delRetter, lavKladder, omregn, omregnTrin, soegeord } from '../kerne.js';
import { kurvLink, dele, forslag } from '../nemlig.js';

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

/* ---------- Det unødvendige skæres fra ---------- */

const kant = (b, nr = b.linjer.length - 1) => { b.linjer[nr].konf = 20; b.hoejde = b.linjer[nr].y1; return b; };
const trinene = (k) => k.trin.filter((x) => x.type === 'trin').map((x) => x.tekst);

test('overskårne linjer og volapyk fjernes', () => {
  let k = lavKladde([kant(billede(0, 9, ['Ingredienser', '200 g mel', '2 æg', 'VV ATYrAÆ AJDcrria']))]);
  assert.deepEqual(varer(k), ['200 g mel', '2 æg']);
  const midt = billede(0, 9, ['Fremgangsmåde', '1. Kog pastaen, og gem en kop', 'vrøvl xkq zzhest']);
  midt.linjer[2].y0 -= 30;
  midt.linjer[2].y1 -= 30;
  k = lavKladde([kant(midt)]);
  assert.deepEqual(trinene(k), ['Kog pastaen, og gem en kop']);
  assert.match(k.trin[0].tvivl.tekst, /Slutningen/);
  k = lavKladde([kant(billede(0, 9, ['Fremgangsmåde', '1. Kog pastaen.', '2. Vrøvl xkq zzhest']))]);
  assert.deepEqual(trinene(k), ['Kog pastaen.']);
  assert.equal(k.trin[0].tvivl, undefined);
  const b = billede(0, 9, ['Ingredienser', '200 g mel', 'Xq wrr zk', 'salt']);
  b.linjer[2].konf = 20;
  assert.deepEqual(varer(lavKladde([b])), ['200 g mel', 'salt']);
});

test('usikkert læste ingredienser markeres stadig', () => {
  const b = billede(0, 9, ['Ingredienser', '200 g mel', 'grovt saIt', '1isksalt', '50 g smør']);
  b.linjer[2].konf = 45;
  b.linjer[3].konf = 24;
  const k = lavKladde([b]);
  assert.equal(varer(k).length, 4);
  assert.equal(k.ingredienser.filter((x) => x.tvivl).length, 2);
});

test('knapper, reklamer og menuer fjernes', () => {
  const b = billede(0, 9, ['Ingredienser', '200 g mel', 'Annonce', '2 æg', 'Tilføj til indkøbsliste', 'Forside Søg Favoritter']);
  b.linjer[5].spredt = true;
  assert.deepEqual(varer(lavKladde([b])), ['200 g mel', '2 æg']);
});

const F = 'Fremgangsmåde';
// Der er luft over overskrifterne i fremgangsmåden.
const luft = (b) => { let y = 0; for (const l of b.linjer) { if (!/^\d/.test(l.tekst)) y += 60; l.y0 += y; l.y1 += y; } return b; };
const ret2 = (ing, trin) => lavKladde([billede(0, 40, ['Ingredienser', ...ing]), luft(billede(0, 40, [F, ...trin]))]);
const STEG = ['STEG', '500 g oksekød', '1 stk. løg', '1 spsk. olie', '1 spsk. tomatpuré'];
const STEGTRIN = ['Steg', '1. Brun kødet og løget i olie med tomatkoncentrat.'];
const SOVSEN = ['SOVS', '4 dl bouillon', '2 spsk. mel', '1 dl fløde'];
const SOVSTRIN = ['Sovs', '2. Kog bouillon og fløde op, og jævn med mel.'];

test('delret med kun ingredienser eller kun fremgangsmåde fjernes', () => {
  let k = ret2([...STEG, ...SOVSEN, 'RØDKÅLSSALAT', '400 g rødkål', '2 spsk. olivenolie', '1 spsk. ahornsirup'], [...STEGTRIN, ...SOVSTRIN]);
  assert.deepEqual(varer(k), [...STEG, ...SOVSEN]);
  k = ret2([...STEG, ...SOVSEN, 'RØDKÅLSSALAT', '400 g rødkål', '1 spsk. ahornsirup'], [...STEGTRIN, ...SOVSTRIN, '3. Server stegen med rødkålssalat.']);
  assert.deepEqual(varer(k), [...STEG, ...SOVSEN]);
  k = ret2([...STEG, ...SOVSEN], [...STEGTRIN, ...SOVSTRIN, 'Kartoffelmos', '3. Kog kartoflerne, og mos dem med mælk og smør.']);
  assert.equal(k.trin.length, 4);
  k = ret2([...STEG, 'KARTOFFELMOS'], [...STEGTRIN, ...SOVSTRIN]);
  assert.deepEqual(varer(k), STEG);
});

test('intet fjernes, når det er uklart eller kun den ene side er med', () => {
  const alle = (ing, trin) => { const k = ret2(ing, trin); assert.deepEqual(varer(k), ing); assert.equal(trinene(k).length, trin.filter((t) => /^\d/.test(t)).length); };
  // Kun den ene side har delretter.
  alle([...STEG, ...SOVSEN], ['1. Brun kødet og løget.', '2. Kog sovsen.']);
  alle(['500 g oksekød', '1 stk. løg', '4 dl bouillon'], [...STEGTRIN, ...SOVSTRIN]);
  // Delen bruges i trin under en anden overskrift.
  alle([...STEG, 'MARINADE', '2 spsk. sojasauce', '1 spsk. honning'], ['Steg', '1. Vend kødet i sojasauce og honning.', '2. Brun kødet og løget i olie.']);
  alle([...STEG, 'KRYDDERIBLANDING', '1 tsk. spidskommen', '1 tsk. paprika'], ['Steg', '1. Gnid kødet med krydderiblandingen.', '2. Brun kødet.']);
  alle([...STEG, 'DRESSING', '2 spsk. sojasauce', '1 stk. lime'], ['Steg', '1. Brun kødet og løget.', '2. Anret det i skåle, og hæld dressing over.']);
  alle([...STEG, 'RIS', '300 g jasminris', '6 dl vand'], ['Steg', '1. Brun kødet og løget.', '2. Kog risene, og server dem til.']);
  alle([...STEG, 'RUB', '1 tsk. spidskommen', '1 tsk. paprika'], ['Steg', '1. Gnid kødet med krydderierne.', '2. Brun kødet.']);
  alle(['MØRBRAD', '1 stk. svinemørbrad', '1 stk. løg', ...SOVSEN], ['Brun kødet', '1. Varm smør og olie op, og steg det på alle sider.', ...SOVSTRIN]);
  // Trinnene bruger kortere og bredere ord end listen.
  alle(['500 g hakket oksekød', '2 stk. rødløg', '1 dåse hakkede tomater', '400 g spaghetti'], ['1. Kog spaghettien.', 'Kødsovs', '2. Brun kødet i en gryde.', '3. Tilsæt løg.', '4. Hæld tomaterne ved.']);
  alle(['MOS', '1 kg kartofler', '1 dl mælk', 'FARS', '500 g hakket svinekød', '1 stk. skalotteløg', '1 stk. æg'], ['Mos', '1. Kog kartoflerne, og mos dem med mælk.', 'Frikadeller', '2. Rør kødet med æg og løg.', '3. Steg dem.']);
  alle(['RIS', '300 g jasminris', 'GRYDERET', '500 g oksekød', '2 stk. rødløg', '1 stk. peberfrugt'], ['Ris', '1. Kog risene.', 'Sådan laver du retten', '2. Brun kødet med løg.', '3. Tilsæt peberfrugt.']);
  alle(['500 g kylling', '3 stk. gulerødder', '1 stk. broccoli', '1 spsk. karry', '2 spsk. soja'], ['1. Skær kyllingen ud.', 'Wok', '2. Steg grøntsagerne ved høj varme.', '3. Tilsæt krydderierne og soja.']);
  alle([...STEG, 'PANERING', '2 stk. æg', '1 dl rasp'], ['Steg', '1. Paner kødet, og steg det med løg.']);
  alle([...STEG, 'RIS', '300 g basmatiris'], ['Steg', '1. Brun kødet og løget.', '2. Server med ris.']);
  alle([...SOVSEN, 'TORSK', '700 g torskeryg', '2 spsk. olivenolie'], [...SOVSTRIN, 'Fisk', '3. Pensl fisken med olie, og bag den i ovnen.']);
  alle(['500 g kylling', '300 g jasminris'], ['1. Steg kyllingen.', 'Risene', '2. Kog risene.']);
  // Fælles trin og varer til servering.
  alle([...STEG, ...SOVSEN], ['Klargøring', '1. Tænd ovnen, og smør et fad med smør.', ...STEGTRIN, ...SOVSTRIN, 'Afslutning', '3. Drys med persille og citron.']);
  alle([...STEG, 'TIL SERVERING', '1 bundt persille'], [...STEGTRIN, 'Samling', '2. Skær kødet i skiver, og anret det på et fad.']);
  // Overskrifterne er ikke navne på delretter.
  alle([...STEG, ...SOVSEN], ['Dag 1', '1. Brun kødet.', 'Dag 2', '2. Varm det hele op.']);
  // Overskrifterne er skrevet lidt forskelligt.
  alle(['TIL SALATEN', '1 stk. agurk', '2 stk. tomater', 'BRUN SOVS', '4 dl bouillon', '2 spsk. mel'], ['Salat', '1. Skær grøntsagerne ud.', 'Sovsen', '2. Kog det op.']);
  assert.deepEqual(varer(lavKladde([billede(0, 40, ['Ingredienser', ...STEG, ...SOVSEN])])), [...STEG, ...SOVSEN]);
  assert.equal(lavKladde([luft(billede(0, 40, [F, ...STEGTRIN, ...SOVSTRIN]))]).trin.length, 4);
});

test('korte trin uden nummer og punktum forsvinder ikke', () => {
  const k = lavKladde([billede(0, 40, ['Ingredienser', '300 g ris', '2 stk. løg', '50 g smør', F, 'Kog risene', 'Hak løgene fint', 'Steg løgene i smør', 'Vend risene i', 'Server'])]);
  assert.equal(k.trin.length, 5);
});

test('navnet på en delret kan også være en vare', () => {
  const b = billede(0, 40, ['Ingredienser', 'Kødboller', '500 g kød', '1 stk. løg', '1 stk. æg', 'Kartofler', '1 kg kartofler', '1 dl mælk']);
  for (const i of [1, 5]) b.linjer[i].x0 = 40;
  const k = lavKladde([b, luft(billede(0, 40, [F, 'Kødboller', '1. Rør kød, løg og æg sammen.']))]);
  assert.deepEqual(k.ingredienser.map((x) => [x.type, x.tekst]), [['overskrift', 'Kødboller'], ['vare', '500 g kød'], ['vare', '1 stk. løg'], ['vare', '1 stk. æg']]);
  assert.equal(k.ingredienser.some((x) => x.tvivl), false);
});

test('en ekstra delret fjernes, også når hovedretten ikke har overskrift', () => {
  const k = ret2(['500 g oksekød', '1 stk. løg', 'TZATZIKI', '1 stk. agurk', '3 dl yoghurt'], ['1. Brun kødet og løget.']);
  assert.deepEqual(varer(k), ['500 g oksekød', '1 stk. løg']);
});

test('navnet bliver, når det står samme sted på to billeder', () => {
  const med = (linjer) => { const b = billede(0, 40, linjer); b.linjer.unshift({ tekst: 'Moussaka', konf: 95, x0: 40, y0: 100, y1: 160 }); return b; };
  const k = lavKladde([med(['Ingredienser', '500 g oksekød', '2 stk. auberginer', '1 stk. løg']), med([F, '1. Brun kødet og løget.', '2. Læg auberginerne i et fad.'])]);
  assert.equal(k.navn, 'Moussaka');
  assert.equal(varer(k).length, 3);
  assert.equal(k.trin.length, 2);
});

test('antal portioner og trin går ikke tabt sammen med menuer og reklamer', () => {
  const b = billede(0, 9, ['Portioner 4', 'Ingredienser', '200 g mel', '2 æg', F, '1. Bag brødet.', 'Læg brødet i en kurv']);
  b.linjer[0].spredt = true;
  const k = lavKladde([b]);
  assert.equal(k.portioner, 4);
  assert.match(trinene(k).join(' '), /kurv/);
});

/* ---------- Flere retter ---------- */

const del = (ing, trin) => delRetter(ret2(ing, trin)).map((k) => ({ navn: k.navn, ing: varer(k), trin: k.trin.map((x) => x.tekst) }));

test('to retter bliver til to opskrifter med hver sit navn', () => {
  const k = delRetter({ ...ret2(['LINSEBØF', '200 g linser', '1 stk. løg', '1 spsk. olie', 'BRUN SOVS', '1 stk. løg', '1 spsk. olie', '4 dl bouillon'], ['Linsebøf', '1. Steg løg i olie, og tilsæt linserne.', '2. Bag bøffen i ovnen.', 'Brun sovs', '3. Mens bøffen er i ovnen, steges løg i olie.', '4. Tilsæt bouillon.']), portioner: 4, tjekPortioner: true });
  assert.deepEqual(k.map((x) => [x.navn, x.portioner, x.tjekPortioner]), [['Linsebøf', 4, true], ['Brun sovs', 4, true]]);
  assert.deepEqual(k.map(varer), [['200 g linser', '1 stk. løg', '1 spsk. olie'], ['1 stk. løg', '1 spsk. olie', '4 dl bouillon']]);
  assert.deepEqual(k.map((x) => trinene(x).length), [2, 2]);
  assert.equal(k.some((x) => x.trin.some((t) => t.type === 'overskrift')), false);
});

test('steg og sovs deles, selv om trinnene nævner den anden ret', () => {
  const ing = ['LINSESTEG', '200 g linser', '1 stk. løg', 'BRUN SOVS', '4 dl bouillon', '1 dl fløde', 'KARTOFLER', '1 kg kartofler'];
  for (const [a, b] of [['Varm sovsen op.', 'Hæld sovsen over stegen.'], ['Lad stegen hvile.', 'Skær stegen i skiver.'], ['Gem væden til sovsen.', 'Kom stegeskyen fra stegen i.'], ['Si skyen, og brug den i sovsen.', 'Smag til.']]) {
    const k = del(ing, ['Linsesteg', '1. Steg linser og løg.', `2. ${a}`, 'Brun sovs', '3. Kog bouillon og fløde.', `4. ${b}`, 'Kartofler', '5. Kog kartoflerne.']);
    assert.deepEqual(k.map((x) => x.navn), ['Linsesteg', 'Brun sovs']);
    assert.deepEqual(k[1].ing, ['4 dl bouillon', '1 dl fløde']);
    assert.equal(k[1].trin.length, 2);
  }
});

test('to hele opskrifter på hver sit billede får hver sit navn og antal portioner', () => {
  const hel = (navn, antal, linjer) => { const b = billede(0, 40, [antal, 'Ingredienser', ...linjer]); b.linjer.unshift({ tekst: navn, konf: 95, x0: 40, y0: 100, y1: 160 }); return b; };
  const k = lavKladder([hel('Linsesteg', '4 portioner', ['200 g linser', '1 stk. løg', '1 spsk. olie', F, '1. Steg linser og løg i olie.']), hel('Brun sovs', '2 portioner', ['4 dl bouillon', '1 dl fløde', '2 spsk. mel', F, '1. Kog bouillon og fløde op.'])]);
  assert.deepEqual(k.map((x) => [x.navn, x.portioner, varer(x).length, x.trin.length]), [['Linsesteg', 4, 3, 1], ['Brun sovs', 2, 3, 1]]);
  const m = lavKladder(['Oksegryde', 'Glasur', 'Brownie med frosting', 'Chokolademousse'].map((navn, i) => hel(navn, `${i + 2} portioner`, [`${i + 3} dl fløde`, `${i + 2} stk. æg`, `${i + 1}00 g sukker`, F, `1. Pisk det hele i ${i + 3} minutter, og stil det koldt.`])));
  assert.deepEqual(m.map((x) => [x.navn, x.portioner, varer(x).length]), [['Oksegryde', 2, 6], ['Brownie med frosting', 4, 3], ['Chokolademousse', 5, 3]]);
  // Resten af den første opskrift på et tredje billede følger trinnenes numre.
  const l = lavKladder([hel('Linsesteg', '4 portioner', ['200 g linser', '1 stk. løg', '1 spsk. olie', F, '1. Steg linser og løg i olie.', '2. Bland det hele godt.']), hel('Brun sovs', '2 portioner', ['4 dl bouillon', '1 dl fløde', '2 spsk. mel', F, '1. Kog bouillon og fløde op.']), billede(0, 9, ['3. Kom massen i en form, og bag den i ovnen.', '4. Lad den hvile i ti minutter.'])]);
  assert.deepEqual(l.map((x) => x.trin.length), [4, 1]);
});

test('dele af samme ret bliver sammen', () => {
  assert.equal(del(['DEJ', '500 g mel', '2 dl vand', 'FYLD', '200 g ost', '1 stk. løg'], ['Dej', '1. Ælt mel og vand.', 'Fyld', '2. Bland ost og løg.']).length, 1);
  assert.equal(del(['KØDBOLLER', '500 g kød', '1 stk. æg', 'KARRYSOVS', '1 spsk. karry', '4 dl mælk'], ['Kødboller', '1. Rør kød og æg.', 'Karrysovs', '2. Rist karry, og tilsæt mælk.', '3. Vend kødbollerne i sovsen.']).length, 1);
  assert.equal(del(['500 g mel', '2 dl vand', '1 stk. æg'], ['1. Bland det hele.']).length, 1);
});

test('en dressing følger med den ret, den står under, og intet går tabt', () => {
  const k = del(['BØFFER', '500 g kød', '1 stk. løg', 'SALAT', '1 stk. agurk', '2 stk. tomater', 'DRESSING', '1 dl yoghurt', '1 spsk. honning'], ['Bøffer', '1. Form kød og løg, og steg.', 'Salat', '2. Skær agurk og tomater.', 'Dressing', '3. Rør yoghurt og honning.', 'Servering', '4. Server det hele.']);
  assert.deepEqual(k.map((x) => x.navn), ['Bøffer', 'Salat']);
  assert.deepEqual(k[1], { navn: 'Salat', ing: ['1 stk. agurk', '2 stk. tomater', 'DRESSING', '1 dl yoghurt', '1 spsk. honning'], trin: ['Skær agurk og tomater.', 'Dressing', 'Rør yoghurt og honning.', 'Servering', 'Server det hele.'] });
});

test('hovedretten kan stå uden overskrift, og én ret får navn efter sin overskrift', () => {
  assert.deepEqual(del(['500 g kød', '1 stk. løg', '1 stk. æg', 'BRUN SOVS', '4 dl bouillon', '1 dl fløde'], ['1. Rør kød, løg og æg, og steg det.', 'Brun sovs', '2. Kog bouillon og fløde.']).map((x) => [x.navn, x.ing.length, x.trin.length]), [['', 3, 1], ['Brun sovs', 2, 1]]);
  assert.deepEqual(del(['LINSEBØF', '200 g linser', '1 stk. løg'], ['Linsebøf', '1. Steg linser og løg.']).map((x) => x.navn), ['Linsebøf']);
});

test('mængder regnes om, når opskrifter ses samlet', () => {
  assert.equal(omregn('500 g mel, sigtet', 4, 4), '500 g mel, sigtet');
  assert.equal(omregn('500 g mel', 4, 2), '250 g mel');
  assert.equal(omregn('3 - 5 stængler timian', 4, 8), '6-10 stængler timian');
  assert.equal(omregn('salt og peber', 4, 2), 'salt og peber');
});

test('ingrediensmængder i trinnene regnes om, og resten står fast', () => {
  const ing = ['200 g mel', '4 stk. løg', '2 stk. gulerødder', '3 stk. æg', '1 dåse hakkede tomater', '2 spsk. olie', '6 dl vand', '1 stk. citron', '50 g smør'].map((tekst) => ({ type: 'vare', tekst }));
  const halv = (t) => omregnTrin(t, 4, 2, ing);
  for (const [t, ventet] of [
    ['Tilsæt 200 g mel.', 'Tilsæt 100 g mel.'], ['Rør 2-3 dl vand i.', 'Rør 1-1,5 dl vand i.'], ['Tilsæt 1½ dl vand.', 'Tilsæt 0,75 dl vand.'],
    ['Hak to løg, og riv 2 gulerødder.', 'Hak 1 løg, og riv 1 gulerod.'], ['Pisk 2 æg.', 'Pisk 1 æg.'], ['Kom en dåse tomater i en gryde.', 'Kom 0,5 dåse tomater i en gryde.'],
    ['Steg i 1 spsk. olie i 3 minutter på hver side.', 'Steg i 0,5 spsk. olie i 3 minutter på hver side.'], ['Smelt 25 g smør (ca. 2 spsk.) i 5 minutter.', 'Smelt 12,5 g smør (ca. 1 spsk.) i 5 minutter.'],
  ]) assert.equal(halv(t), ventet);
  for (const t of ['Kog i 5 minutter.', 'Bag ved 200 °C over-/undervarme i 20-30 minutter.', 'Kom massen i en form (16 x 8,5 x 5,5 cm) med bagepapir.', 'Blend en tredjedel af massen.', 'Hæld ½ af vandet i.', 'Skær i 2 cm tern.',
    'Form kugler på ca. 50 g.', 'Læg 1 spsk. mel på hver pandekage.', 'Tilsæt et æg ad gangen.', 'Kog i 1½ time i en gryde på 3 l.', 'Kog i en halv time.', 'Tænd ovnen på 200.', 'Gentag 3 gange.', 'Se trin 3.', 'Træk kødet fra hinanden med to gafler.']) assert.equal(halv(t), t);
  assert.equal(omregnTrin('Tilsæt en dåse tomater, et løg og 1 citron.', 2, 4, ing), 'Tilsæt 2 dåser tomater, 2 løg og 2 citroner.');
  assert.equal(omregnTrin('Tilsæt 200 g mel.', 4, 4, ing), 'Tilsæt 200 g mel.');
});

test('er det uklart, om et tal er en mængde, står det ved tallet', () => {
  assert.equal(omregnTrin('Form 8 frikadeller, og steg dem i 5 minutter.', 4, 2, []), 'Form 8 frikadeller (ikke regnet om), og steg dem i 5 minutter.');
  assert.equal(omregnTrin('Fordel det på 4 tallerkener.', 4, 2, []), 'Fordel det på 4 tallerkener (ikke regnet om).');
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

test('mængder i trinnene: ovn, forme, stykstørrelser og småord i varenavne', () => {
  const ing = ['500 g mel', 'salt og peber', '1 dåse tun i vand', '4 stk. løg', '2 gulerødder', '2 dåser hakkede tomater', '3 dl mælk'].map((tekst) => ({ type: 'vare', tekst }));
  const halv = (t) => omregnTrin(t, 4, 2, ing);
  for (const t of ['Tænd ovnen på 200 og skræl løgene.', 'Skru ned til 180 og bag i 20 min.', 'Sæt den i ovnen ved 175 i en time.', 'Bag ved 200 gr. i 45 min.', 'Hæld i en form (3 liter).',
    'Tag en gryde på mindst 5 liter.', 'Hver bolle skal veje 80 g.', 'Del dejen i stykker af 80 g.', 'Læg 1 spsk. mel på hver pandekage.']) assert.equal(halv(t), t);
  for (const [t, v] of [['Tilsæt 500 g mel lidt ad gangen.', 'Tilsæt 250 g mel lidt ad gangen.'], ['Hak et stort løg.', 'Hak 0,5 stort løg.'], ['Skær 2 gulerødder i skiver.', 'Skær 1 gulerod i skiver.'],
    ['Tilsæt 2 dåser hakkede tomater a 400 g.', 'Tilsæt 1 dåse hakkede tomater a 400 g.']]) assert.equal(halv(t), v);
  // Det, der hører til hvert stykke, er det samme, uanset hvor mange der laves mad til.
  for (const t of ['Server hver portion med 2 spsk. mælk.', 'Fyld hver bolle med 1 skive ost og 1 tsk. ketchup.', 'Anret med 1 æg og 2 skiver bacon til hver.', 'Tril kugler af ca. 1 spsk. fars.', 'Rør den sidste 1/3 mel i.']) assert.equal(halv(t), t);
  for (const [t, v] of [['Skær 4 løg i 6 stykker hver.', 'Skær 2 løg i 6 stykker hver.'], ['Riv 2 cm ingefær.', 'Riv 1 cm ingefær.'], ['Hæld 1 dl dej på panden.', 'Hæld 1 dl dej (ikke regnet om) på panden.'],
    ['Steg 3 minutter på hver side, og tilsæt 2 dl mælk.', 'Steg 3 minutter på hver side, og tilsæt 1 dl mælk.'], ['Vend hver bøf og tilsæt 2 dl mælk.', 'Vend hver bøf og tilsæt 1 dl mælk.']]) assert.equal(halv(t), v);
  assert.equal(halv('Skrab kernerne ud med en teske.'), 'Skrab kernerne ud med en teske.');
  assert.equal(halv('Kom en teske mel i.'), 'Kom 0,5 teske mel i.');
  assert.equal(halv('Tilsæt 200 g mel en spiseskefuld ad gangen.'), 'Tilsæt 100 g mel en spiseskefuld ad gangen.');
  assert.equal(halv('Skrab kernerne ud med en ske eller en teske.'), 'Skrab kernerne ud med en ske eller en teske.');
  assert.equal(halv('Smør 1 tsk. ketchup på hver bolle, og læg 1 skive ost på.'), 'Smør 1 tsk. ketchup på hver bolle, og læg 1 skive ost (ikke regnet om) på.');
});

test('søgeord til nemlig.com: varens navn uden mængde og enhed', () => {
  for (const [t, v] of [['200 g tofu', 'tofu'], ['mælk 1 l', 'mælk'], ['3 fed hvidløg', 'hvidløg'], ['hvidløgsfed', 'hvidløg'], ['4 x 4 cm ingefær', 'ingefær'], ['tomater (400 g)', 'tomater'], ['2 dåser hakkede tomater à 400 g', 'hakkede tomater'],
    ['kylling på 1500 g', 'kylling'], ['1 blomkål på ca. 800 g', 'blomkål'], ['laksefileter à ca. 125 g', 'laksefileter'], ['4 bøffer af ca. 200 g', 'bøffer'], ['kylling ca. 1 kg', 'kylling'],
    ['2 x rugbrød', 'rugbrød'], ['bananer x 6', 'bananer'], ['saft af 1 citron', 'citron'], ['2 stk. à 200 g laks', 'laks'], ['Til servering: 200 g ris', 'ris'], ['Mel: 500 g', 'Mel'], ['æg: 10', 'æg'], ['Løg: 1 stort', 'Løg'], ['2 dl fløde eller 1 dl mælk', 'fløde'], ['et drys salt', 'salt'], ['saft af 2-3 citroner', 'citroner'], ['cola 6 x 33 cl', 'cola'], ['vitamin a', 'vitamin a'], ['olie til stegning', 'olie'], ['7-up', '7-up'], ['38% piskefløde', '38% piskefløde'], ['kaffe', 'kaffe'], ['20 g', '20 g']]) assert.equal(soegeord(t), v, t);
});

test('kurvlink: varenummer og én pakke', () => {
  assert.equal(kurvLink('5050406'), 'https://www.nemlig.com/basket?topup=external&skus=5050406-1');
});

const vare = (navn, maengde = '', note = '') => ({ navn, maengde, note });
test('dele: varens navn, "salt og peber" og friske eller tørrede urter', () => {
  assert.deepEqual(dele(vare('salt og peber')).map((d) => d.navn), ['salt', 'peber']);
  assert.equal(dele(vare('hakkede tomater', '1 dåse')).length, 1);
  assert.equal(dele(vare('timian', '4 stængler'))[0].urt, 'frisk');
  assert.equal(dele(vare('timian', '1 tsk.'))[0].urt, 'tørret');
  assert.equal(dele(vare('løg', '2 stk.'))[0].noegle, dele(vare('løg', '1 stk.'))[0].noegle);
  assert.notEqual(dele(vare('timian', '1 tsk.'))[0].noegle, dele(vare('timian', '4 stængler'))[0].noegle);
  assert.equal(dele({ navn: '1 l mælk', egen: true })[0].navn, 'mælk');
});

const KATALOG = [['1', 'Kålsalat m. gulerødder', '200 g'], ['2', 'Gulerødder', '2 kg'], ['3', 'Trøffelolie', '0,1 l'], ['4', 'Rapsolie', '1 l'], ['5', 'Timian', '50 g'], ['6', 'Timian', '15 g / Krydderi'], ['7', 'Koteletter af gris', '500 g'], ['8', 'Jasminris', '1 kg'], ['9', 'Grønne linser øko.', '400 g'], ['10', 'Iceberg salat', '1 stk.'], ['11', 'Blegselleri', '1 stk.'], ['12', 'Fraiche 9%', '250 g'], ['13', 'Creme fraiche 18%', '250 g'], ['14', 'Hakket oksekød 4-7%', '500 g'], ['15', 'Oksekød i tern', '600 g'], ['16', 'Tignanello Antinori', '0,75 l / rødvin'], ['17', 'Søde kartofler øko.', '500 g'], ['18', 'Haricots verts', '700 g / frost'], ['19', 'Bønner edamame', '400 g / Grøn Balance']];
const top = (navn, maengde) => { const f = forslag(dele(vare(navn, maengde))[0], KATALOG); return [f.varer[0]?.[0], f.taet]; };
test('forslag: bedste vare øverst, og ærligt når varen ikke findes', () => {
  assert.deepEqual(top('gulerødder'), ['2', true]);
  assert.deepEqual(top('olie'), ['4', true]);
  assert.deepEqual(top('timian', '4 stængler'), ['5', true]);
  assert.deepEqual(top('timian', '1 tsk.'), ['6', true]);
  assert.deepEqual(top('ris'), ['8', true]);
  assert.deepEqual(top('icebergsalat'), ['10', true]);
  assert.deepEqual(top('bladselleri'), ['11', true]);
  assert.deepEqual(top('creme fraiche'), ['13', true]);
  assert.deepEqual(top('brune linser'), ['9', false]);
  for (const n of ['xylofon', 'nori', 'constructor', '__proto__']) assert.deepEqual(top(n), [undefined, false], n);
  assert.deepEqual(top('oksekød i tern'), ['15', true]);
  assert.deepEqual(top('sødkartofler'), ['17', true]);
  for (const n of ['sødkartofler i tern', 'Sødkartofler I TERN', 'SØDKARTOFLER I SKIVER']) assert.deepEqual(top(n), ['17', true], n);
  assert.deepEqual(top('XYLOFON I TERN'), [undefined, false]);
  assert.deepEqual(top('grønne bønner'), ['18', true]);
  assert.deepEqual(top('stort løg'), top('løg'));
});

test('backup: valg af varer kommer med, og gamle filer kan stadig læses', () => {
  const valg = { tofu: { id: '123', navn: 'Tofu', str: '200 g' } };
  const nemlig = (tekst) => laesBackup(tekst, [], () => 'ny').nemlig;
  assert.deepEqual(nemlig(lavBackup([], valg)), valg);
  const gammel = JSON.parse(lavBackup([])); delete gammel.nemlig;
  assert.deepEqual(nemlig(JSON.stringify(gammel)), {});
  for (const d of [{ a: { id: 'x"><', navn: 'a', str: '' } }, { b: 5 }, []]) assert.throws(() => nemlig(JSON.stringify({ ...gammel, nemlig: d })), /beskadiget/);
});
