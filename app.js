import { lavKladder, omregn, omregnTrin, lavVarer, laesVare, findAfdeling, AFDELINGER, lavBackup, laesBackup, skrivTal } from './kerne.js';
import { laesBilleder } from './aflaes.js';
import { dele, forslag, kurvLink } from './nemlig.js';
import * as lager from './lager.js';

const side = document.getElementById('side');
const nytId = () => crypto.randomUUID();
let opskrifter = [], liste = null, kladde = null, nemligValg = {};

/* ---------- Småting ---------- */

function h(navn, egenskaber = {}, ...boern) {
  const el = document.createElement(navn);
  for (const [k, v] of Object.entries(egenskaber)) {
    if (v === undefined || v === false || v === null) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v;
    else if (k in el && k !== 'list') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...boern.flat().filter((b) => b !== null && b !== undefined && b !== false));
  return el;
}

// Tomme dele (false) springes over, ellers bliver de vist som tekst.
const saet = (...dele) => side.append(...dele.flat().filter(Boolean));

let beskedUr;
function besked(tekst, fejl = false) {
  const b = document.getElementById('besked');
  b.textContent = tekst;
  b.className = fejl ? 'vis fejl' : 'vis';
  clearTimeout(beskedUr);
  beskedUr = setTimeout(() => { b.className = ''; }, fejl ? 8000 : 4000);
}

function spoerg(tekst, ja, nej = 'Annuller') {
  return new Promise((svar) => {
    const d = h('dialog', { onclose: () => { d.remove(); svar(d.returnValue === 'ja'); } },
      h('p', {}, tekst),
      h('div', { class: 'knapper' },
        h('button', { class: 'let', type: 'button', onclick: () => d.close('nej') }, nej),
        h('button', { type: 'button', onclick: () => d.close('ja') }, ja)));
    document.body.append(d);
    d.showModal();
  });
}

const proev = (f) => async (...a) => {
  try { await f(...a); } catch (e) { besked(e && e.message ? e.message : 'Noget gik galt. Prøv igen.', true); }
};

// Til knapper, der gemmer: et hurtigt dobbelttryk må ikke gemme to gange.
const enGang = (f) => {
  let igang = false;
  return proev(async (...a) => {
    if (igang) return;
    igang = true;
    try { await f(...a); } finally { igang = false; }
  });
};

const erstat = (sti) => { history.replaceState(null, '', sti); tegn(); scrollTo(0, 0); };

/* ---------- Opskrifter ---------- */

function visOpskrifter() {
  const vaelg = h('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp', multiple: true, hidden: true, onchange: proev(async () => { const f = [...vaelg.files]; vaelg.value = ''; if (f.length) await laes(f); }) });
  const hentFil = h('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: proev(async () => { const f = hentFil.files[0]; hentFil.value = ''; if (f) await hentBackup(f); }) });
  const sorteret = [...opskrifter].sort((a, b) => a.navn.localeCompare(b.navn, 'da'));
  saet(
    h('header', {}, h('h1', {}, 'Opskrifter')),
    vaelg, hentFil,
    h('button', { class: 'stor', type: 'button', onclick: () => vaelg.click() }, 'Ny opskrift fra screenshots'),
    sorteret.length
      ? h('ul', { class: 'opskrifter' }, sorteret.map((o) => h('li', {}, h('a', { class: 'kort', href: `#/opskrift/${o.id}` }, h('strong', {}, o.navn), h('span', {}, portionstekst(o.portioner))))))
      : h('p', { class: 'tom' }, 'Vælg alle de screenshots, der hører til samme opskrift. Appen læser dem og samler dem. Står der flere retter, bliver hver ret til sin egen opskrift.'),
    sorteret.length > 0 && h('a', { class: 'knap', href: '#/vaelg' }, 'Vælg, hvad du skal lave'),
    h('section', { class: 'backup' },
      h('h2', {}, 'Backup'),
      h('p', {}, 'Opskrifterne og dine valg af varer hos nemlig ligger kun på denne telefon. Gem en backupfil, så du kan hente dem ind igen.'),
      h('div', { class: 'knapper' },
        h('button', { class: 'let', type: 'button', disabled: !opskrifter.length && !Object.keys(nemligValg).length, onclick: proev(gemBackup) }, 'Gem backup'),
        h('button', { class: 'let', type: 'button', onclick: () => hentFil.click() }, 'Hent backup'))));
}

const portionstekst = (n) => `${skrivTal(n)} ${n === 1 ? 'portion' : 'portioner'}`;

async function laes(filer) {
  // Galleriet kan levere billederne i tilfældig rækkefølge.
  filer.sort((a, b) => a.name.localeCompare(b.name, 'da', { numeric: true }));
  const tekst = h('p', { role: 'status' }, 'Gør klar …');
  const maaler = h('progress', { max: 1, value: 0 });
  const d = h('dialog', { class: 'laeser', oncancel: (e) => e.preventDefault() }, tekst, maaler);
  document.body.append(d);
  d.showModal();
  try {
    const billeder = await laesBilleder(filer, (nr, andel) => {
      if (nr) tekst.textContent = `Læser billede ${nr} af ${filer.length} …`;
      maaler.value = nr ? (nr - 1 + andel) / filer.length : 0;
    });
    const retter = lavKladder(billeder);
    const k = retter[0];
    // Hver ret ses igennem og gemmes for sig. De næste venter i "resten".
    kladde = { ...k, nr: 1, antal: retter.length, resten: retter.slice(1) };
    await lager.gem('kladde', kladde);
    if (!k.ingredienser.length && !k.trin.length) besked('Jeg kunne ikke finde ingredienser eller fremgangsmåde på billederne.', true);
    tegn();
    scrollTo(0, 0);
  } finally {
    d.close();
    d.remove();
  }
}

async function gemBackup() {
  const fil = new Blob([lavBackup(opskrifter, nemligValg)], { type: 'application/json' });
  const nu = new Date();
  const dato = [nu.getFullYear(), nu.getMonth() + 1, nu.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
  const url = URL.createObjectURL(fil);
  h('a', { href: url, download: `mad-backup-${dato}.json` }).click();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  besked('Backupfilen hentes ned på telefonen.');
}

async function hentBackup(fil) {
  const { nye, uaendrede, nemlig } = laesBackup(await fil.text(), opskrifter, nytId);
  // Valg, der allerede er på telefonen, bliver stående.
  const nyeValg = Object.keys(nemlig).filter((k) => !Object.hasOwn(nemligValg, k)).length;
  await lager.gemOpskrifter(nye);
  opskrifter = await lager.hentOpskrifter();
  if (nyeValg) {
    const samlet = { ...nemlig, ...nemligValg };
    await lager.gem('nemlig', samlet);
    nemligValg = samlet;
  }
  tegn();
  const n = (t) => `${t} ${t === 1 ? 'opskrift' : 'opskrifter'}`;
  besked(`${n(nye.length)} hentet ind.${uaendrede ? ` ${n(uaendrede)} havde du allerede.` : ''}${nyeValg ? ` ${nyeValg} valg af varer hentet ind.` : ''}`);
}

/* ---------- Én opskrift ---------- */

function visOpskrift(id) {
  const o = opskrifter.find((x) => x.id === id);
  if (!o) return erstat('#/');
  let nr = 0;
  saet(
    h('header', {}, h('a', { class: 'tilbage', href: '#/' }, 'Opskrifter'), h('h1', {}, o.navn), h('p', {}, portionstekst(o.portioner))),
    h('h2', {}, 'Ingredienser'),
    o.ingredienser.length ? h('ul', { class: 'ingredienser' }, o.ingredienser.map((x) => (x.type === 'overskrift' ? h('li', { class: 'del' }, x.tekst) : h('li', {}, x.tekst)))) : h('p', { class: 'tom' }, 'Ingen ingredienser.'),
    h('h2', {}, 'Fremgangsmåde'),
    o.trin.length ? h('div', { class: 'trinliste' }, o.trin.map((x) => (x.type === 'overskrift' ? h('h3', {}, x.tekst) : h('div', {}, h('b', {}, String(++nr)), h('p', {}, x.tekst))))) : h('p', { class: 'tom' }, 'Ingen fremgangsmåde.'),
    h('div', { class: 'knapper' },
      h('button', { class: 'let', type: 'button', onclick: proev(async () => {
        if (!(await spoerg(`Slet "${o.navn}"? Det kan ikke fortrydes.`, 'Slet'))) return;
        await lager.sletOpskrift(o.id);
        opskrifter = opskrifter.filter((x) => x.id !== o.id);
        erstat('#/');
      }) }, 'Slet'),
      h('button', { class: 'let', type: 'button', onclick: enGang(async () => {
        const k = { ...structuredClone(o), tjekPortioner: false };
        await lager.gem('kladde', k);
        kladde = k;
        tegn();
        scrollTo(0, 0);
      }) }, 'Ret')));
}

/* ---------- Ret og gem ---------- */

let gemUr;
function kladdeAendret() {
  document.getElementById('besked').className = '';
  clearTimeout(gemUr);
  gemUr = setTimeout(gemKladdeNu, 150);
}
function gemKladdeNu() {
  clearTimeout(gemUr);
  gemUr = null;
  return lager.gem('kladde', kladde).catch(() => besked('Kunne ikke gemme på telefonen.', true));
}

function visRet() {
  const k = kladde;
  const tvivl = [...k.ingredienser, ...k.trin].filter((x) => x.tvivl).length;

  const felt = (liste, x) => {
    const t = h('textarea', { rows: 1, value: x.tekst, 'aria-label': x.type === 'overskrift' ? 'Overskrift' : x.type === 'vare' ? 'Ingrediens' : 'Trin',
      oninput: () => { x.tekst = t.value.replace(/\n/g, ' '); hoejde(t); kladdeAendret(); } });
    const fjern = h('button', { class: 'fjern', type: 'button', 'aria-label': `Fjern ${x.tekst || 'linjen'}`, onclick: () => { liste.splice(liste.indexOf(x), 1); kladdeAendret(); gentegn(); } }, '×');
    const afgjort = (tekst, handling) => h('button', { class: 'let', type: 'button', onclick: () => { handling(); kladdeAendret(); gentegn(); } }, tekst);
    const fjernTvivl = () => { delete x.tvivl; };
    return h('li', { class: `${x.type}${x.tvivl ? ' tvivl' : ''}` },
      h('div', { class: 'raekke' }, t, fjern),
      x.tvivl && h('div', { class: 'afgoer' }, h('p', {}, x.tvivl.tekst),
        x.tvivl.slags === 'dobbelt'
          ? h('div', { class: 'knapper' }, afgjort('Den samme, tag én', () => liste.splice(liste.indexOf(x), 1)), afgjort('Behold begge', fjernTvivl))
          : h('div', { class: 'knapper' }, afgjort('Det er i orden', fjernTvivl))));
  };
  const redigerbar = (liste, type, knap) => h('div', {},
    h('ul', { class: 'rediger' }, liste.map((x) => felt(liste, x))),
    h('div', { class: 'knapper' },
      h('button', { class: 'let', type: 'button', onclick: () => tilfoej(liste, type) }, knap)));
  const tilfoej = (liste, type) => {
    const x = { type, tekst: '' };
    liste.push(x);
    kladdeAendret();
    gentegn();
    const ul = side.querySelectorAll('.rediger')[liste === k.ingredienser ? 0 : 1];
    ul.lastElementChild.querySelector('textarea').focus();
  };

  const navn = h('input', { type: 'text', id: 'navn', value: k.navn, autocomplete: 'off', oninput: () => { k.navn = navn.value; kladdeAendret(); } });
  const portioner = h('input', { type: 'text', inputMode: 'numeric', id: 'portioner', value: k.portioner ?? '', autocomplete: 'off',
    oninput: () => { k.portioner = portioner.value; k.tjekPortioner = false; kladdeAendret(); } });

  saet(
    h('header', {}, h('h1', {}, 'Se og ret'), k.antal > 1 && h('p', {}, `Opskrift ${k.nr} af ${k.antal}`)),
    tvivl > 0 && h('p', { class: 'obs' }, tvivl === 1 ? 'Der er 1 gul linje, jeg er i tvivl om.' : `Der er ${tvivl} gule linjer, jeg er i tvivl om.`),
    h('label', { htmlFor: 'navn' }, 'Navn'), navn,
    !k.navn && !k.id && h('p', { class: 'hjaelp' }, 'Navnet fandt jeg ikke på billederne.'),
    h('label', { htmlFor: 'portioner' }, 'Antal portioner'), portioner,
    k.tjekPortioner && h('p', { class: 'hjaelp gul' }, 'Tjek, at antallet passer. Jeg er i tvivl.'),
    !k.portioner && !k.id && h('p', { class: 'hjaelp' }, 'Antallet fandt jeg ikke på billederne.'),
    h('h2', {}, 'Ingredienser'), redigerbar(k.ingredienser, 'vare', 'Tilføj ingrediens'),
    h('h2', {}, 'Fremgangsmåde'), redigerbar(k.trin, 'trin', 'Tilføj trin'),
    h('div', { class: 'knapper bund' },
      h('button', { class: 'let', type: 'button', onclick: proev(async () => {
        if (!(await spoerg(k.id ? 'Drop rettelserne? Opskriften bliver, som den var.' : 'Drop opskriften? Den er ikke gemt.', 'Drop', 'Bliv her'))) return;
        await lukKladde();
        erstat(k.id ? `#/opskrift/${k.id}` : '#/');
      }) }, 'Drop'),
      h('button', { type: 'button', onclick: enGang(gemOpskrift) }, 'Gem opskrift')));
  side.querySelectorAll('textarea').forEach(hoejde);
}

function hoejde(t) { t.style.height = 'auto'; t.style.height = `${t.scrollHeight + 2}px`; }
function gentegn() { const y = scrollY; tegn(); scrollTo(0, y); }

let skiftet = 0; // et hurtigt ekstra tryk på Gem må ikke gemme den næste opskrift uset
async function lukKladde() {
  clearTimeout(gemUr);
  gemUr = null;
  const [naeste, ...resten] = (kladde && kladde.resten) || [];
  const ny = naeste ? { ...naeste, nr: kladde.nr + 1, antal: kladde.antal, resten } : null;
  await lager.gem('kladde', ny);
  kladde = ny;
  if (ny) skiftet = Date.now();
}

async function gemOpskrift() {
  if (Date.now() - skiftet < 800) return;
  const k = kladde;
  const stop = (el, tekst) => { el.scrollIntoView({ block: 'center' }); if (el.focus) el.focus({ preventScroll: true }); throw new Error(tekst); };
  const navn = k.navn.trim();
  if (!navn) stop(document.getElementById('navn'), 'Skriv navnet på opskriften.');
  const p = Number(String(k.portioner ?? '').trim().replace(',', '.'));
  if (!(p > 0 && p <= 1000)) stop(document.getElementById('portioner'), 'Skriv antal portioner som et tal.');
  const dobbelt = [...k.ingredienser, ...k.trin].findIndex((x) => x.tvivl && x.tvivl.slags === 'dobbelt');
  if (dobbelt >= 0) stop(side.querySelectorAll('.rediger > li')[dobbelt], 'Vælg først, om den gule linje skal med én eller to gange.');
  const gule = [...k.ingredienser, ...k.trin].filter((x) => x.tvivl && x.tekst.trim()).length;
  if (gule && !(await spoerg(gule === 1 ? 'Der er stadig 1 gul linje, jeg er i tvivl om. Gem alligevel?' : `Der er stadig ${gule} gule linjer, jeg er i tvivl om. Gem alligevel?`, 'Gem alligevel', 'Se på dem'))) return;
  const rens = (l) => l.map(({ type, tekst }) => ({ type, tekst: tekst.trim() })).filter((x) => x.tekst);
  const o = { id: k.id || nytId(), navn, portioner: p, ingredienser: rens(k.ingredienser), trin: rens(k.trin) };
  await lager.gemOpskrifter([o]);
  opskrifter = [...opskrifter.filter((x) => x.id !== o.id), o];
  await lukKladde();
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  erstat(k.antal > 1 ? '#/' : `#/opskrift/${o.id}`);
  besked(kladde ? 'Opskriften er gemt. Her er den næste.' : 'Opskriften er gemt.');
}

/* ---------- Vælg opskrifter til madlavning og indkøbsliste ---------- */

const valgt = new Map(); // id -> portioner

function visVaelg() {
  for (const id of valgt.keys()) if (!opskrifter.some((o) => o.id === id)) valgt.delete(id);
  const sorteret = [...opskrifter].sort((a, b) => a.navn.localeCompare(b.navn, 'da'));
  // Valget står i adressen, så siden er der endnu, hvis telefonen lukker appen under madlavningen.
  const se = h('button', { type: 'button', class: 'stor', disabled: !valgt.size, onclick: () => { location.hash = `#/samlet/${[...valgt].map(([id, p]) => `${id}:${p}`).join(',')}`; } }, 'Se opskrifterne samlet');
  const lav = h('button', { type: 'button', class: 'stor', disabled: !valgt.size, onclick: enGang(lavListe) }, 'Lav indkøbsliste');
  saet(
    h('header', {}, h('a', { class: 'tilbage', href: '#/' }, 'Opskrifter'), h('h1', {}, 'Hvad skal du lave?')),
    h('ul', { class: 'vaelg' }, sorteret.map((o) => {
      const tal = h('output', {}, '');
      const styr = h('div', { class: 'antal' },
        h('button', { type: 'button', 'aria-label': `Færre portioner af ${o.navn}`, onclick: () => skift(-1) }, '−'), tal,
        h('button', { type: 'button', 'aria-label': `Flere portioner af ${o.navn}`, onclick: () => skift(1) }, '+'));
      const boks = h('input', { type: 'checkbox', checked: valgt.has(o.id), onchange: () => { if (boks.checked) valgt.set(o.id, o.portioner); else valgt.delete(o.id); vis(); } });
      const skift = (d) => { valgt.set(o.id, Math.max(1, (d > 0 ? Math.floor(valgt.get(o.id)) : Math.ceil(valgt.get(o.id))) + d)); vis(); };
      const vis = () => { styr.hidden = !valgt.has(o.id); tal.textContent = portionstekst(valgt.get(o.id) ?? o.portioner); lav.disabled = se.disabled = !valgt.size; };
      vis();
      return h('li', { class: 'kort' }, h('label', {}, boks, h('span', {}, o.navn)), styr);
    })),
    se, lav);
}

// De valgte opskrifter vist sammen. Kombinationen gemmes ikke.
function visSamlet(valg) {
  const valgte = (valg || '').split(',').map((x) => { const [id, p] = x.split(':'); return { o: opskrifter.find((y) => y.id === id), p: Number(p) }; }).filter((x) => x.o && x.p > 0 && x.p < 1e6);
  if (!valgte.length) return erstat('#/vaelg');
  for (const { o, p } of valgte) valgt.set(o.id, p);
  saet(
    h('header', {}, h('a', { class: 'tilbage', href: '#/vaelg' }, 'Hvad skal du lave?'), h('h1', {}, valgte.map(({ o }) => o.navn).join(' + '))),
    h('h2', {}, 'Ingredienser'),
    valgte.map(({ o, p }) => [
      h('h3', {}, `${o.navn}, ${portionstekst(p)}`),
      h('ul', { class: 'ingredienser' }, o.ingredienser.map((x) => (x.type === 'overskrift' ? h('li', { class: 'del' }, x.tekst) : h('li', {}, omregn(x.tekst, o.portioner, p)))))]).flat(),
    h('h2', {}, 'Fremgangsmåde'),
    valgte.map(({ o, p }) => {
      let nr = 0;
      return [
        h('h3', {}, o.navn),
        h('div', { class: 'trinliste' }, o.trin.map((x) => (x.type === 'overskrift' ? h('h4', {}, x.tekst) : h('div', {}, h('b', {}, String(++nr)), h('p', {}, omregnTrin(x.tekst, o.portioner, p, o.ingredienser))))))];
    }).flat());
}

async function lavListe() {
  const egne = liste ? liste.varer.filter((v) => v.egen && !v.hakket) : [];
  if (liste && liste.varer.length) {
    const ekstra = egne.length ? ' De varer, du selv har tilføjet og ikke hakket af, kommer med over.' : '';
    if (!(await spoerg(`Den nuværende indkøbsliste bliver erstattet af en ny.${ekstra}`, 'Lav ny liste'))) return;
  }
  const valg = opskrifter.filter((o) => valgt.has(o.id)).map((o) => ({ opskrift: o, portioner: valgt.get(o.id) }));
  const ny = {
    varer: [...lavVarer(valg).map((v) => ({ id: nytId(), ...v, hakket: false, egen: false })), ...egne],
  };
  await lager.gem('liste', ny);
  liste = ny;
  valgt.clear();
  erstat('#/liste');
}

/* ---------- Indkøbsliste ---------- */

function visListe() {
  const varer = liste ? liste.varer : [];
  const felt = h('input', { type: 'text', id: 'egen', placeholder: 'F.eks. mælk', autocomplete: 'off', enterKeyHint: 'done' });
  const tilfoej = enGang(async () => {
    const tekst = felt.value.trim();
    if (!tekst) return;
    const v = laesVare(tekst);
    const ny = liste ? structuredClone(liste) : { varer: [] };
    ny.varer.push({ id: nytId(), navn: tekst, maengde: '', note: '', afdeling: findAfdeling(v.navn, v.enhed, v.note), hakket: false, egen: true });
    await lager.gem('liste', ny);
    liste = ny;
    gentegn();
    document.getElementById('egen').focus({ preventScroll: true });
  });
  saet(
    h('header', {}, h('h1', {}, 'Indkøbsliste')),
    h('form', { class: 'egen', onsubmit: (e) => { e.preventDefault(); tilfoej(); } }, h('label', { htmlFor: 'egen' }, 'Tilføj en vare'), h('div', { class: 'raekke' }, felt, h('button', { type: 'submit' }, 'Tilføj'))),
    varer.length ? AFDELINGER.map((afd) => {
      const her = varer.filter((v) => v.afdeling === afd);
      return her.length > 0 && h('section', { class: 'afdeling' }, h('h2', {}, afd), h('ul', { class: 'varer' }, her.map((v) => {
        const boks = h('input', { type: 'checkbox', checked: v.hakket, onchange: proev(async () => {
          v.hakket = boks.checked;
          try { await lager.gem('liste', liste); } catch (e) { v.hakket = boks.checked = !boks.checked; throw new Error('Kunne ikke gemme på telefonen.'); }
        }) });
        const d = dele(v);
        return h('li', {}, h('label', {}, boks, h('span', { class: 'vare' }, v.maengde && h('b', {}, v.maengde), v.maengde ? ' ' : '', v.navn, v.note && h('small', {}, v.note))),
          h('div', { class: 'nemlig' }, d.map((x) => kurvKnap(v, x, d.length > 1))), d.map((x) => skiftKnap(v, x)));
      })));
    }) : h('p', { class: 'tom' }, 'Listen er tom.'),
    opskrifter.length > 0 && h('a', { class: 'knap', href: '#/vaelg' }, varer.length ? 'Lav ny liste fra opskrifter' : 'Lav liste fra opskrifter'));
}

/* ---------- Læg en vare i kurven hos nemlig.com ---------- */

let katalog;
const hentKatalog = () => {
  katalog ||= fetch('varer.json').then((r) => { if (!r.ok) throw new Error(); return r.json(); });
  katalog.catch(() => { katalog = null; });
  return katalog.catch(() => { throw new Error('Varekataloget kunne ikke hentes. Prøv igen, når du har net.'); });
};

const valgtVare = (del) => Object.hasOwn(nemligValg, del.noegle) && nemligValg[del.noegle];

// Et tryk lægger den valgte vare i kurven. Er der ikke valgt en vare endnu, vises forslagene først.
function kurvKnap(v, del, flere) {
  const valgt = valgtVare(del);
  const tekst = flere ? `${del.navn} i kurv` : 'Læg i kurv';
  return valgt
    ? h('a', { href: kurvLink(valgt.id), target: '_blank', rel: 'noopener noreferrer', 'aria-label': `${tekst}: ${valgt.navn}` }, tekst)
    : h('button', { type: 'button', 'aria-label': `${tekst}: vælg vare til ${del.navn}`, onclick: enGang(() => vaelgVare(v, del)) }, tekst);
}

function skiftKnap(v, del) {
  const valgt = valgtVare(del);
  return valgt && h('div', { class: 'valgt' }, h('span', {}, [valgt.navn, valgt.str.split(' / ')[0]].filter(Boolean).join(', ')),
    h('button', { type: 'button', 'aria-label': `Skift ${valgt.navn} til en anden vare`, onclick: enGang(() => vaelgVare(v, del, valgt)) }, 'Skift'));
}

// Et dobbelttryk må ikke ramme det, der dukker op under fingeren, når vinduet åbner eller lukker.
let rolig = 0, sidst = [0, 0], maal = null;
const vent = () => { rolig = performance.now() + 500; };
document.addEventListener('click', (e) => {
  const sammeSted = Math.hypot(e.clientX - sidst[0], e.clientY - sidst[1]) < 40;
  // Et tryk på en vares navn giver selv et klik mere på dens felt. Det er ikke et dobbelttryk.
  const fraNavnet = [...(e.target.labels || [])].some((l) => l.contains(maal));
  if (e.detail && sammeSted && !fraNavnet && performance.now() < rolig) { e.preventDefault(); e.stopPropagation(); return; }
  sidst = [e.clientX, e.clientY];
  maal = e.target;
}, true);

async function vaelgVare(v, del, valgt) {
  const k = await hentKatalog();
  const { taet, varer: fundet } = forslag(del, k.varer);
  const gem = proev(async (x) => {
    const nye = { ...nemligValg, [del.noegle]: x };
    await lager.gem('nemlig', nye);
    nemligValg = nye;
    gentegn();
  });
  const oenske = [v.maengde, v.navn].filter(Boolean).join(' ');
  const d = h('dialog', { class: 'varevalg', onclose: () => d.remove() },
    h('h2', {}, fundet.length ? `Vælg vare til ${oenske}` : oenske),
    fundet.length > 0 && !taet && h('p', { class: 'obs' }, `Jeg fandt ikke "${del.navn}" i kataloget. Her er det, der ligner mest.`),
    fundet.length
      ? h('p', { class: 'hjaelp' }, valgt ? 'Dit nye valg huskes. Tryk bagefter på "Læg i kurv".' : 'Den, du trykker på, lægges i kurven med 1 pakke. Har du allerede flere af den i kurven, ændres antallet til 1. Valget huskes til næste gang.')
      : h('p', {}, 'Jeg fandt ingen god vare i kataloget. Find den selv hos nemlig.'),
    fundet.length > 0 && h('ul', {}, fundet.map(([id, navn, str]) => {
      const indhold = [h('strong', {}, navn), h('span', {}, str), valgt && valgt.id === id && h('em', {}, 'Valgt nu')];
      const vaelg = () => { gem({ id, navn, str }); d.close(); vent(); };
      return h('li', {}, valgt
        ? h('button', { class: 'kort', type: 'button', onclick: vaelg }, indhold)
        : h('a', { class: 'kort', href: kurvLink(id), target: '_blank', rel: 'noopener noreferrer', onclick: vaelg }, indhold));
    })),
    h('p', { class: 'hjaelp' }, `Varerne er fra ${k.hentet.split('-').reverse().map(Number).join('.')} og kan være ændret siden.`),
    h('button', { class: 'let stor', type: 'button', onclick: () => { d.close(); vent(); } }, !fundet.length ? 'Luk' : valgt ? 'Annuller' : 'Ingen af dem'));
  document.body.append(d);
  d.showModal();
  vent();
}

/* ---------- Skift mellem sider ---------- */

function tegn() {
  if (gemUr) gemKladdeNu();
  const [, navn = '', id] = location.hash.split('/');
  side.replaceChildren();
  // En læst opskrift skal gemmes eller droppes, før resten af appen kan bruges, så den ikke går tabt.
  document.getElementById('faner').hidden = !!kladde;
  if (kladde) visRet();
  else if (navn === 'opskrift') visOpskrift(id);
  else if (navn === 'vaelg') visVaelg();
  else if (navn === 'samlet') visSamlet(id);
  else if (navn === 'liste') visListe();
  else visOpskrifter();
  const faner = document.querySelectorAll('#faner a');
  const paaListe = location.hash.startsWith('#/liste') || location.hash.startsWith('#/vaelg');
  faner[0].toggleAttribute('aria-current', !paaListe);
  faner[1].toggleAttribute('aria-current', paaListe);
}

async function hentAlt() {
  [opskrifter, liste, kladde, nemligValg] = await Promise.all([lager.hentOpskrifter(), lager.hent('liste'), lager.hent('kladde'), lager.hent('nemlig')]);
  nemligValg ||= {};
  liste ||= null;
  kladde ||= null;
}

addEventListener('hashchange', () => { document.querySelectorAll('dialog:not(.laeser)').forEach((d) => d.close('nej')); tegn(); scrollTo(0, 0); });
document.addEventListener('visibilitychange', () => { if (document.hidden && gemUr) gemKladdeNu(); });

hentAlt().then(tegn, () => {
  side.replaceChildren(h('p', { class: 'tom' }, 'Appen kan ikke gemme data i denne browser. Er du i et privat vindue, så åbn den i et almindeligt vindue.'));
});
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
