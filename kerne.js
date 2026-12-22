// Regler uden skærm: mængder, sammensætning af screenshots, tolkning og indkøbsliste.

/* ---------- Mængder og enheder ---------- */

// [ental, flertal, andre skrivemåder, art, omregningsfaktor]
const ENHEDER = [
  ['g', 'g', ['gr', 'gram'], 'vægt', 1],
  ['kg', 'kg', ['kilo'], 'vægt', 1000],
  ['ml', 'ml', ['milliliter'], 'rum', 1],
  ['cl', 'cl', ['centiliter'], 'rum', 10],
  ['dl', 'dl', ['deciliter'], 'rum', 100],
  ['l', 'l', ['liter', 'ltr'], 'rum', 1000],
  ['spsk.', 'spsk.', ['spsk', 'spiseske', 'spiseskeer', 'spiseskefuld', 'spiseskefulde']],
  ['tsk.', 'tsk.', ['tsk', 'teske', 'teskeer', 'teskefuld', 'teskefulde']],
  ['stk.', 'stk.', ['stk']],
  ['stængel', 'stængler', ['stilk', 'stilke']],
  ['stang', 'stænger', []],
  ['kvist', 'kviste', []],
  ['bundt', 'bundter', ['bdt']],
  ['dåse', 'dåser', ['ds']],
  ['pakke', 'pakker', ['pk', 'pkt']],
  ['pose', 'poser', []],
  ['glas', 'glas', []],
  ['bæger', 'bægre', []],
  ['flaske', 'flasker', []],
  ['karton', 'kartoner', []],
  ['brev', 'breve', []],
  ['potte', 'potter', []],
  ['bakke', 'bakker', ['bk']],
  ['tube', 'tuber', []],
  ['rulle', 'ruller', []],
  ['hoved', 'hoveder', []],
  ['fed', 'fed', []],
  ['skive', 'skiver', []],
  ['stykke', 'stykker', []],
  ['blad', 'blade', []],
  ['plade', 'plader', []],
  ['terning', 'terninger', []],
  ['håndfuld', 'håndfulde', ['håndfulder']],
  ['knivspids', 'knivspidser', ['knsp']],
  ['nip', 'nip', []],
  ['kop', 'kopper', []],
  ['cm', 'cm', []],
];
const ENHED = new Map();
for (const [ental, flertal, andre, art, faktor] of ENHEDER) {
  const e = { ental, flertal, art: art || null, faktor: faktor || 1 };
  for (const n of [ental, flertal, ...andre]) ENHED.set(n.replace(/\.$/, ''), e);
}
const findEnhed = (s) => ENHED.get(s.toLowerCase().replace(/\.$/, '')) || null;

const BROEK = { '½': 1 / 2, '¼': 1 / 4, '¾': 3 / 4, '⅓': 1 / 3, '⅔': 2 / 3, '⅛': 1 / 8 };
const BT = '[½¼¾⅓⅔⅛]';
const TAL = `(?:\\d+\\s+\\d+/\\d+|\\d+/\\d+|\\d+\\s*${BT}|${BT}|[1-9]\\d{0,2}(?:\\.\\d{3})+(?!\\d)|\\d+(?:[.,]\\d+)?)`;
const RE_START = new RegExp(`^(${TAL})(?:\\s*(?:-|–|—|til)\\s*(${TAL}))?(?![\\d/])\\s*(.*)$`, 'i');
const RE_SLUT = new RegExp(`^(.*?\\p{L}.*?)[\\s,:]+(${TAL})(?:\\s*(?:-|–|—|til)\\s*(${TAL}))?\\s*(\\p{L}+)\\.?$`, 'u');

const TALORD = { 'en halv': '0,5', 'et halvt': '0,5', halvanden: '1,5', halvandet: '1,5', en: 1, et: 1, to: 2, tre: 3, fire: 4, fem: 5, seks: 6, syv: 7, otte: 8, ni: 9, ti: 10, elleve: 11, tolv: 12, trekvart: '0,75' };

export function laesTal(s) {
  s = s.trim();
  let m;
  if ((m = s.match(/^(\d+)\s+(\d+)\/(\d+)$/))) return +m[3] ? +m[1] + m[2] / m[3] : null;
  if ((m = s.match(/^(\d+)\/(\d+)$/))) return +m[2] ? m[1] / m[2] : null;
  if ((m = s.match(new RegExp(`^(\\d*)\\s*(${BT})$`)))) return +(m[1] || 0) + BROEK[m[2]];
  if (/^[1-9]\d{0,2}(\.\d{3})+$/.test(s)) return +s.replace(/\./g, '');
  if (/^\d+([.,]\d+)?$/.test(s)) return +s.replace(',', '.');
  return null;
}

function delEnhed(rest) {
  const m = rest.match(/^(\p{L}+)(?:\.\s*|(?=\s|$|\(|,)\s*)(.*)$/u);
  const e = m && findEnhed(m[1]);
  return e ? [e, m[2]] : [null, rest];
}

// "3 - 5 stængler timian" -> { min: 3, max: 5, enhed, navn: 'timian', ... }
export function laesVare(tekst) {
  let t = tekst.replace(/\s+/g, ' ').trim();
  const v = { min: null, max: null, enhed: null, navn: t, note: '', ca: false };
  let m;
  if ((m = t.match(/^(evt\.?|eventuelt)\s+(.+)$/i))) { v.note = 'evt.'; t = m[2]; }
  if ((m = t.match(/^(ca\.?|cirka)\s*(\d.*|[½¼¾⅓⅔⅛].*)$/i))) { v.ca = true; t = m[2]; }
  if ((m = t.match(/^(en halv|et halvt|halvanden|halvandet|trekvart|en|et|to|tre|fire|fem|seks|syv|otte|ni|ti|elleve|tolv)\s+(\p{L}.*)$/iu)) && !/^(smule|klat|drys|par|sjat|skvæt|anelse|god|håndfuld af)(?!\p{L})/iu.test(m[2])) {
    t = `${TALORD[m[1].toLowerCase()]} ${m[2]}`;
  }

  let navn = t;
  if ((m = t.match(RE_START))) {
    let min = laesTal(m[1]);
    let max = m[2] ? laesTal(m[2]) : min;
    let rest = m[3];
    const gange = !m[2] && rest.match(new RegExp(`^[x×]\\s*(${TAL})\\s*(.*)$`, 'i'));
    if (gange) { min *= laesTal(gange[1]); max = min; rest = gange[2]; }
    const [e, r] = delEnhed(rest);
    // "38% piskefløde" og "4 x 4 cm ingefær" er ikke mængder, der kan ganges op.
    if (r && min !== null && max !== null && !/^%/.test(rest) && !(gange && e && e.ental === 'cm') && !(min < 10 && max >= 100)) {
      Object.assign(v, { min: Math.min(min, max), max: Math.max(min, max), enhed: e });
      navn = r;
    }
  } else if ((m = t.match(RE_SLUT)) && findEnhed(m[4])) {
    const a = laesTal(m[2]);
    const b = m[3] ? laesTal(m[3]) : a;
    if (a !== null && b !== null) {
      Object.assign(v, { min: Math.min(a, b), max: Math.max(a, b), enhed: findEnhed(m[4]) });
      navn = m[1];
    }
  }

  // Tekst om tilberedning hører ikke til varens navn, men tal i den gør.
  const noter = v.note ? [v.note] : [];
  navn = navn.replace(/\(([^()]*)\)/g, (hel, inde) => {
    if (/\d/.test(inde)) return hel;
    noter.push(inde.trim());
    return ' ';
  });
  const k = navn.search(/,(?!\d)/);
  if (k > 0 && !/\d/.test(navn.slice(k))) {
    noter.push(navn.slice(k + 1).trim());
    navn = navn.slice(0, k);
  }
  v.navn = navn.replace(/\s+/g, ' ').trim() || t;
  v.note = noter.filter(Boolean).join(', ');
  if (v.enhed && v.enhed.ental === 'fed' && /^hvidløg$/i.test(v.navn)) {
    v.enhed = null;
    v.navn = 'hvidløgsfed';
  }
  if (v.enhed && v.enhed.ental === 'stk.') v.enhed = null;
  return v;
}

const rund = (n) => Math.round(n * 100) / 100;
export const skrivTal = (n) => String(rund(n)).replace('.', ',');

function skrivMaengde(min, max, enhed, ca) {
  if (min === null) return '';
  // Små mængder må ikke blive til 0 ved afrunding.
  const f = (n) => (n > 0 && n < 0.01 ? 'under 0,01' : skrivTal(n));
  const tal = f(min) === f(max) ? f(max) : `${f(min)}-${f(max)}`;
  const e = enhed ? ' ' + (max > 1 ? enhed.flertal : enhed.ental) : '';
  return (ca ? 'ca. ' : '') + tal + e;
}

/* ---------- Indkøbsliste ---------- */

// Kun par, hvor ental og flertal sikkert er samme vare.
const FLERTAL = {
  gulerod: 'gulerødder', tomat: 'tomater', kartoffel: 'kartofler', champignon: 'champignoner',
  agurk: 'agurker', citron: 'citroner', appelsin: 'appelsiner', banan: 'bananer', æble: 'æbler',
  pære: 'pærer', peberfrugt: 'peberfrugter', aubergine: 'auberginer', avocado: 'avocadoer',
  skalotteløg: 'skalotteløg', forårsløg: 'forårsløg', porre: 'porrer', chili: 'chilier',
  rødbede: 'rødbeder', valnød: 'valnødder', valnøddekerne: 'valnøddekerner', kyllingebryst: 'kyllingebryster',
  pastinak: 'pastinakker', cherrytomat: 'cherrytomater', bouillonterning: 'bouillonterninger', tortilla: 'tortillaer', oliven: 'oliven',
};
const TIL_FLERTAL = new Map(Object.entries(FLERTAL));

export function vareNoegle(navn) {
  const n = navn.toLowerCase().replace(/é/g, 'e').replace(/[.\s]+/g, ' ').trim();
  return TIL_FLERTAL.get(n) || n;
}

// Kun noter om tilberedning kan ses bort fra. "frossen", "dåse" eller "okse" er en anden vare.
// Hakket løg købes som løg, men hakket kød og revet ost er andre varer.
export function noteNoegle(note, groent) {
  const ligegyldig = (n) => {
    if (/^(til (pynt|servering|stegning|drys)|efter smag)$/.test(n)) return true;
    const rest = n.split(/[^\p{L}]+/u).filter((o) => o && !/^(i|og|på|af|meget|godt|let)$/.test(o) && !(groent && /^(fint|groft|små|store|tynde|tykke)$/.test(o)));
    return rest.every((o) => /^(smelte|blød|stuetemp|dræn|skyl|afdryp)/.test(o)
      || (groent && /^(fin|grof)?t?(hak|skår|skær|snit|rev|pres|skræl|tern|strimler|skive|både|delt|flæk|halver|kvart|knus|mos|rens|udsten|pluk)/.test(o)));
  };
  return note.toLowerCase().split(', ').filter((n) => n && !ligegyldig(n)).sort().join(',');
}

const AFDELINGER = ['Frugt og grønt', 'Kød og fisk', 'Mejeri og æg', 'Brød', 'Kolonial', 'Krydderier', 'Frost', 'Drikkevarer', 'Husholdning', 'Andet'];
export { AFDELINGER };
const ORD = {
  'Frugt og grønt': 'løg hvidløg hvidløgsfed porre gulerod tomat kartoffel champignon svampe kantareller agurk citron lime appelsin banan æble pære peberfrugt aubergine squash courgette avocado chili chilifrugt rødbede pastinak selleri bladselleri knoldselleri kål rødkål hvidkål blomkål grønkål spidskål rosenkål kinakål savojkål broccoli spinat salat icebergsalat rucola fennikel ingefær radise radiser majroe græskar hokkaido asparges ærteskud bønnespirer jordskok persillerod persille basilikum koriander dild purløg mynte estragon citrongræs vindruer jordbær hindbær blåbær brombær mango ananas melon granatæble fersken nektarin blomme kiwi tofu krydderurter grøntsager citronsaft limesaft ærter ært majs majskolber zucchini peberrod karse sødkartoffel sødkartofler babyspinat sukkerærter grøntsag frugt',
  'Kød og fisk': 'kød oksekød kalvekød svinekød lammekød hakkekød kylling kyllingebryst kyllingelår kyllingefilet kyllingeinderfilet kalkun and flæsk svinemørbrad mørbrad oksemørbrad bacon skinke pølse pølser medister chorizo salami pancetta laks torsk rødspætte sej fisk fiskefilet rejer muslinger tun ørred makrel bøf bøffer kotelet koteletter culotte entrecote spareribs lever frikadeller svinekam flæskesteg ribbensteg nakkefilet oksefilet laksefilet filet bacontern hamburgerryg pepperoni kebab spegepølse leverpostej ansjoser tunfisk torskefilet',
  'Mejeri og æg': 'mælk letmælk sødmælk minimælk skummetmælk kærnemælk fløde piskefløde madlavningsfløde smør æg æggeblomme æggeblommer æggehvide æggehvider ost parmesan mozzarella feta fetaost flødeost cheddar ricotta mascarpone skyr yoghurt fraiche creme fraîche kvark hytteost smøreost havredrik gær margarine plantemargarine',
  'Brød': 'brød rugbrød franskbrød flute baguette boller burgerboller pitabrød fladbrød tortilla toastbrød naan naanbrød knækbrød surdejsbrød',
  'Kolonial': 'mel hvedemel rugmel majsmel maizena sukker rørsukker flormelis farin salt olie olivenolie rapsolie sesamolie solsikkeolie eddike balsamico balsamicoeddike sojasauce soja sauce ketchup sennep mayonnaise pesto tomatpuré tomatpure tomatkoncentrat tomatsauce passata bouillon grøntsagsbouillon hønsebouillon oksebouillon bouillonterning fond linser bønner kidneybønner kikærter ris pasta spaghetti penne fusilli lasagneplader nudler couscous bulgur quinoa havregryn müsli rasp nødder valnød valnøddekerne mandler cashewnødder hasselnødder peanuts pinjekerner sesamfrø solsikkekerner græskarkerner hørfrø chiafrø kokosmælk honning sirup ahornsirup marmelade chokolade kakao bagepulver natron vaniljesukker husblas rosiner dadler kapers oliven peanutbutter tahin kiks chips risottoris jasminris basmatiris grødris gnocchi lasagne tacoskaller cornflakes bouillonterninger remoulade eddikesyre husblas maltsirup sardiner',
  'Krydderier': 'peber peberkorn paprika oregano timian rosmarin kanel karry karrypasta spidskommen gurkemeje muskat muskatnød kardemomme nelliker laurbærblad laurbærblade cayennepeber chiliflager chilipulver hvidløgspulver løgpulver merian salvie krydderi krydderier vanilje vaniljestang stjerneanis garam masala sennepsfrø fennikelfrø korianderfrø allehånde safran',
  'Frost': 'is flødeis vaniljeis isterninger',
  'Drikkevarer': 'kaffe kaffebønner te vand danskvand sodavand cola juice æblejuice appelsinjuice saft øl vin rødvin hvidvin portvin',
  'Husholdning': 'toiletpapir køkkenrulle opvaskemiddel opvasketabs vaskepulver vaskemiddel sæbe håndsæbe shampoo tandpasta bagepapir stanniol sølvpapir husholdningsfilm fryseposer affaldsposer servietter stearinlys batterier skraldeposer',
};
// Korte ord må kun passe på hele ordet, ellers bliver f.eks. "radis" til is.
const ORDLISTE = [];
for (const [afd, ord] of Object.entries(ORD)) {
  for (const o of ord.split(' ')) for (const f of new Set([o, TIL_FLERTAL.get(o) || o])) ORDLISTE.push([f, afd]);
}

export const harMadord = (w) => ORDLISTE.some(([o]) => w === o || stamme(w) === stamme(o) || (o.length >= 4 && w.endsWith(o)));
const ENDELSER = new Set(['løg', 'kål', 'ost']);
const harKendtOrd = (t) => (t.toLowerCase().match(/\p{L}+/gu) || []).some((w) => findEnhed(w) || ORDLISTE.some(([o]) => w === o || ((o.length >= 4 || ENDELSER.has(o)) && w.endsWith(o))));
const KENDTE_ORD = new Set(ORDLISTE.map(([o]) => o));

export function findAfdeling(navn, enhed, note = '') {
  const n = navn.toLowerCase();
  if (/på dåse|i glas/.test(n)) return 'Kolonial';
  if (/\b(frosne?|frossen|frost)(?!\p{L})/u.test(`${n} ${note.toLowerCase()}`)) return 'Frost';
  const e = enhed ? enhed.ental : '';
  if (e === 'dåse' || e === 'glas') return 'Kolonial';
  if (/grønne bønner/.test(n)) return 'Frugt og grønt';
  if (/hakkede tomater|flåede tomater|soltørrede tomater/.test(n)) return 'Kolonial';
  let bedst = null;
  const ordINavn = n.split(/[^\p{L}]+/u).filter(Boolean);
  ordINavn.forEach((w, nr) => {
    for (const [o, afd] of ORDLISTE) {
      const hele = w === o;
      if (!hele && !((o.length >= 4 || ENDELSER.has(o)) && w.endsWith(o))) continue;
      const point = o.length + (hele ? 100 : 0) - nr / 100;
      if (!bedst || point > bedst.point) bedst = { afd, o, point };
    }
  });
  if (!bedst) return 'Andet';
  const tekst = `${n} ${note.toLowerCase()}`;
  const toerret = /tørre(t|de)|stødt|malet/.test(tekst) || e === 'tsk.';
  const frisk = /frisk/.test(tekst) || ['stængel', 'kvist', 'bundt', 'potte', 'blad', 'håndfuld'].includes(e);
  if (/^(persille|basilikum|koriander|dild|purløg|mynte|estragon|chili|ingefær)$/.test(bedst.o) && toerret && !frisk) return 'Krydderier';
  if (/^(timian|rosmarin|oregano|salvie|merian)$/.test(bedst.o) && frisk && !/tørre(t|de)/.test(tekst)) return 'Frugt og grønt';
  return bedst.afd;
}

// valg: [{ opskrift, portioner }]  ->  varer, hvor kun sikre mængder er lagt sammen
export function lavVarer(valg) {
  const samlet = new Map();
  for (const { opskrift, portioner } of valg) {
    const faktor = portioner / opskrift.portioner;
    for (const raekke of opskrift.ingredienser) {
      if (raekke.type !== 'vare' || !raekke.tekst.trim()) continue;
      const v = laesVare(raekke.tekst);
      const prPerson = /\bpr\.?\s*(person|pers|portion|mand|næse)/i.test(raekke.tekst);
      if (prPerson) Object.assign(v, { min: null, max: null, enhed: null, navn: raekke.tekst.trim(), note: '' });
      const art = v.min === null ? 'uden' : v.enhed ? v.enhed.art || v.enhed.ental : 'stk';
      const noegle = `${vareNoegle(v.navn)}|${noteNoegle(v.note, findAfdeling(v.navn, v.enhed) === 'Frugt og grønt')}|${art}`;
      const noter = v.note ? [v.note] : [];
      if (prPerson) noter.push('ikke ganget op');
      else if (faktor !== 1 && /\d|[½¼¾⅓⅔⅛]|(?:^|\s)(?:en|et|to|tre|fire|fem|seks|halv|halve|halvt)(?=[\s-])/i.test(v.navn)) noter.push('tallet i teksten er ikke omregnet');
      const f = v.enhed ? v.enhed.faktor : 1;
      let s = samlet.get(noegle);
      if (!s) {
        s = { navn: v.navn, min: v.min === null ? null : 0, max: v.min === null ? null : 0, enhed: v.enhed, ca: false, noter: [], antal: 0, afdeling: '' };
        samlet.set(noegle, s);
      }
      if (v.min !== null) { s.min += v.min * faktor * f; s.max += v.max * faktor * f; }
      if (v.enhed && v.enhed.faktor > s.enhed.faktor) s.enhed = v.enhed;
      s.ca = s.ca || v.ca;
      s.antal++;
      for (const n of noter) if (!s.noter.includes(n)) s.noter.push(n);
      const afd = findAfdeling(v.navn, v.enhed, v.note);
      if (!s.afdeling) s.afdeling = afd;
    }
  }
  return [...samlet.values()].map((s) => {
    const f = s.enhed ? s.enhed.faktor : 1;
    const min = s.min === null ? null : s.min / f;
    const max = s.max === null ? null : s.max / f;
    const flertal = max > 1 && !s.enhed && TIL_FLERTAL.get(s.navn.toLowerCase());
    return { navn: flertal || s.navn, maengde: skrivMaengde(min, max, s.enhed, s.ca), note: s.noter.join(', '), afdeling: s.afdeling };
  });
}

// Det, der søges efter i varekataloget: varens navn uden mængde, enhed og anvendelse.
const RE_SAFT = new RegExp(`^(?:(?:fint?)?reven?t?\\s+)?(?:saft|saften|skal|skallen)(?:\\s+og\\s+(?:saft|skal))?\\s+(?:af|fra)\\s+(?:ca\\.?\\s+)?(?:(?:en halv|en|et|to|${TAL}(?:\\s*[-–]\\s*${TAL})?)\\s+)?(?=\\p{L})`, 'iu');
const RE_LIDT = /^(?:(?:en|et)\s+)?(?:(?:lille|god|stor|stort)\s+)?(?:smule|klat|sjat|skvæt|drys|anelse|håndfuld|knivspids|nip|par|lidt)\s+(?!til(?!\p{L}))(?=\p{L})/iu;
const RE_VAEGT_FOER = new RegExp(`^(?:[àáa]\\s*)?(?:ca\\.?\\s*)?${TAL}\\s*(?:[x×]\\s*${TAL}\\s*)?(?:g|gram|kg|ml|cl|dl|l|liter|cm)\\.?\\s+(?=\\p{L})`, 'iu');
const RE_VAEGT_EFTER = new RegExp(`(?:\\s(?:[àáa]|på|af))?(?:\\s+(?:ca\\.?|cirka))?\\s+${TAL}\\s*(?:g|gram|kg|ml|cl|dl|l|liter|cm)(?!\\p{L}).*$`, 'iu');
export function soegeord(navn) {
  // "Til servering: 200 g ris" er ris, men "Mel: 500 g" er mel.
  const kolon = navn.match(/^([^:\d]{2,30}):\s+(\S.*)$/);
  if (kolon) {
    const e = laesVare(kolon[2]);
    const rest = e.navn.replace(/^(?:[\s,.\d½¼¾⅓⅔⅛]|(?:ca|cirka|stk|stor|stort|store|lille|små|hel|helt|hele|rød|røde|grøn|grønne|gul|gule|moden|modne)(?!\p{L}))+/iu, '');
    if (!/\p{L}/u.test(rest) || e.navn.startsWith(',') || /^(?:efter (?:smag|behov)|lidt)$/i.test(rest)) navn = kolon[1];
    else if (e.min !== null || /^(?:til |tilbehør|topping|pynt|servering)/i.test(kolon[1])) navn = kolon[2];
  }
  // "2 x rugbrød" og "bananer x 6" er antal.
  const tekst = navn.replace(/^\s*\d+\s*[x×]\s+(?=\p{L})/iu, '').replace(/(\p{L})\s+[x×]\s*\d+\s*$/iu, '$1');
  const v = laesVare(tekst);
  // "7-up" og "6-korns brød" begynder ikke med en mængde.
  const foerst = !v.enhed && /^\s*\d+-?\p{L}/u.test(tekst) ? tekst.trim() : v.navn;
  const t = foerst
    .replace(/\([^()]*\)/g, ' ')
    .replace(RE_VAEGT_FOER, '')
    .replace(RE_SAFT, '')
    .replace(RE_LIDT, '')
    .replace(RE_VAEGT_EFTER, '')
    .replace(/(?:\s(?:[àáa]|på|af))?\s+(?:ca\.?|cirka)\s*$/i, '')
    .replace(/\s+\d+\s*[x×]\s*(?:\d.*)?$/i, '') // "cola 6 x 33 cl"
    .replace(v.min === null ? /\s(?:på|af)\s*$/i : /\s(?:[àáa]|på|af)\s*$/i, '')
    .replace(/\s+pr\.?\s*(?:person|pers|portion|mand|næse).*$/i, '')
    .replace(/\s+(?:til (?:stegning|friture|pynt|servering|pensling|drys|formen|panden)|efter smag)(?!\p{L}).*$/iu, '')
    .replace(/\s+(?:eller|og|samt|plus|\+|&|[-–])(?:\s+lidt)?\s*$/i, '')
    .replace(/\s+/g, ' ').trim() || foerst;
  return /^hvidløgsfed$/i.test(t) ? 'hvidløg' : t;
}

// Én ingrediens regnet om til et andet antal portioner.
export function omregn(tekst, fra, til) {
  if (fra === til) return tekst;
  const [v] = lavVarer([{ opskrift: { portioner: fra, ingredienser: [{ type: 'vare', tekst }] }, portioner: til }]);
  return v ? `${v.maengde ? `${v.maengde} ` : ''}${v.navn}${v.note ? ` (${v.note})` : ''}` : tekst;
}

/* ---------- Mængder i fremgangsmåden ---------- */

const IKKE_OMREGNET = '(ikke regnet om)';
// Mål, der altid er en mængde. "Skiver" og "glas" kan også være noget, der skæres eller hældes i.
const MAAL = new Set(['g', 'kg', 'ml', 'cl', 'dl', 'l', 'spsk.', 'tsk.', 'fed', 'bundt', 'håndfuld', 'knivspids', 'nip']);
const TALORD_TRIN = { ...TALORD, 'en halv': 0.5, 'et halvt': 0.5, halvanden: 1.5, halvandet: 1.5, trekvart: 0.75, 'en kvart': 0.25, 'et kvart': 0.25 };
const RE_TALORD = '(?:en|et) (?:halvt?|kvart)|halvanden|halvandet|trekvart|en|et|to|tre|fire|fem|seks|syv|otte|ni|ti|elleve|tolv';
const RE_TRINTAL = new RegExp(`(?<![\\p{L}\\d.,½¼¾⅓⅔⅛]|\\d/)(?:(${TAL})(?:(\\s*[-–—]\\s*|\\s+(?:til|eller)\\s+)(${TAL}))?|(${RE_TALORD})(?:(-|\\s+(?:til|eller)\\s+)(${RE_TALORD}))?(?![\\p{L}\\d]))(?![\\d/]|[.,]\\d)`, 'giu');
const SMAAORD = 'i|på|og|til|ved|af|eller|over|under|med|uden|fra|så|som|der|før|efter|om|den|det|de|ad|pr|per';
const RE_SMAAORD = new RegExp(`^(?:${SMAAORD})$`, 'i');
const FAST_EFTER = [
  /^[\s-]*(?:(?:små|gode|hele|korte|lange|ekstra|yderligere) )?(sek|sekund|sekunder|min|minut|minutter|minutters|time|times|timer|timers|t|døgn|dag|dage|uge|uger|måned|måneder|mdr|kvarter)(?!\p{L})/iu,
  /^\s*(?:°|º|%|[x×]\s*\d)/iu,
  /^[\s-]*(c|graders?|varmluft|procent|cm|mm|centimeter|millimeter|meter|w|watt|gange?|omgange?|hold|sider?|lag|dele?|liters|gafler|skeer|knive|gryder|pander|bageplader|ad gangen)(?!\p{L})/iu,
  /^[\s-]*(halve|tredjedele?|fjerdedele?|femtedele?|sjettedele?|ottendedele?|kvarte)(?!\p{L})/iu,
  /^\.\s*(gang|trin|del|omgang)/i,
];
const RE_CM_VARE = /^\s*cm\.?\s+(?:(?:frisk|friskrevet|revet|stykke|stk\.?)\s+){0,2}(ingefær|peberrod|gurkemeje|galanga)(?!\p{L})/iu;
// "Top hver bolle med 1 skive ost og 1 tsk. ketchup": alt, der hører til det enkelte stykke.
const RE_HVER_FOER = /(?<!\p{L})hvert?(?!\p{L})(?! (?:side|gang|især|for sig|anden|deres))(?:(?!,(?!\s*(?:\d|$))|;|(?<!\p{L})og(?!\s+(?:\d|$)|\p{L})|(?<!\p{L})(?:derefter|så)(?!\p{L})).)*$/iu;
const RE_BLANDING = /^\s*(?:\p{L}+(?:e|et|t)\s+)?\p{L}*(?:dej|fars|farsen|dejen|masse|massen|fyld|fyldet|blanding|blandingen)(?!\p{L})/iu;
const RE_KAR = /(form|gryde|skål|fad|kasserolle|beholder|glas|pande|kande|spand)(en|et)?(?!\p{L})[^.;]{0,30}?(på|rummer|rumme|\(|,)\s*(mindst|ca\.?|cirka|omkring)?\s*$/iu;
const RE_STYKKER = /(?:(?:stykker|kugler|boller|bøffer|klumper|skiver|deller|frikadeller|emner|pizzaer)\s+(?:af|på)|(?<!\p{L})vej(?:er|e)|størrelse[^.;]*,|(?<!\p{L})[àáa])\s*(?:på\s+)?(?:ca\.?|cirka|omkring|mindst)?\s*$/iu;
const BOEJNING = [...TIL_FLERTAL, ['æggeblomme', 'æggeblommer'], ['æggehvide', 'æggehvider'], ['vaniljestang', 'vaniljestænger']];

function talI(t) {
  const n = laesTal(t);
  if (n !== null) return n;
  const o = TALORD_TRIN[t.toLowerCase().replace(/\s+/g, ' ')];
  return o === undefined ? null : Number(o);
}

// "50 g pr. stykke", "1 spsk. på hver" og "½ dl ad gangen" er det samme, uanset hvor mange der laves mad til.
// "500 g mel lidt ad gangen" og "3 minutter på hver side" er noget andet.
function erPrStk(rest) {
  const m = rest.replace(/(?<!\p{L})(pr|spsk|tsk|stk|ca)\.\s*/giu, '$1 ').split(/[.;!?]/)[0].match(/^(.*?)(?<!\p{L})(pr|per|ad gangen|hvert?|stykket)(?!\p{L})(?! (side|gang|især|for sig|anden))/iu);
  if (!m || m[1].trim().split(/\s+/).length > 6 || /\s(og(?=\s+\D)|derefter|så|indtil|til de)\s/i.test(m[1]) || /\s(på|i|à|a)\s+(ca\.?\s*)?\d|mellem\s*$/i.test(m[1]) || /,(?!\s*for\s*$)/.test(m[1])) return false;
  return !/^ad/i.test(m[2]) || !/(?<![\p{L}\d])(lidt|gradvist|en|et|én|ét|to|tre|fire|\d+|par|nogle|få|små)(?![\p{L}\d])/iu.test(m[1]);
}

// Regner ingrediensmængder i et trin om. Tider, temperaturer, mål, andele og størrelsen pr. stykke er de samme.
// Er det uklart, hvad et tal er, bliver det stående, og det skrives ved tallet.
export function omregnTrin(tekst, fra, til, ingredienser = []) {
  if (fra === til) return tekst;
  // Kun selve varens navn: "tun i vand" er tun, og "salt og peber" er salt og peber.
  const varer = ingredienser.filter((x) => x.type === 'vare').map((x) => {
    const v = laesVare(x.tekst);
    const navn = v.navn.toLowerCase().split(/\s(?:i|på|med|uden|til|af|fra)\s/)[0];
    return { ord: (navn.match(/\p{L}+/gu) || []).filter((w) => !RE_SMAAORD.test(w) && !FYLDORD.has(w)), taelles: v.min !== null && !(v.enhed && MAAL.has(v.enhed.ental)) };
  });
  const ental = (w) => (BOEJNING.find(([, f]) => f === w) || [w])[0];
  const flertal = (w) => (BOEJNING.find(([e]) => e === w) || [0, w])[1];
  const erVare = (w, kunTalte) => {
    const x = w.toLowerCase();
    if (RE_SMAAORD.test(x)) return false;
    return varer.some((v) => (!kunTalte || v.taelles) && v.ord.some((o) => ental(o) === ental(x) || (o === 'æg' && /^ægge(blomme|hvide)/.test(x))
      || (harMadord(o) && x.length >= 3 && (stamme(o) === stamme(x) || o.endsWith(ental(x)) || o.endsWith(x)))));
  };
  // Varen står lige efter, højst med to tillægsord imellem: "2 store, røde løg" og "et finthakket løg".
  const vareEfter = (t, kunTalte) => {
    const ord = t.replace(/^\s*\([^)]*\)/, '').match(/^\s*\p{L}+(?:,?\s+\p{L}+){0,2}/u);
    if (!ord) return null;
    const o = ord[0].match(/\p{L}+/gu);
    for (let i = 0; i < o.length; i++) {
      if (erVare(o[i], kunTalte)) return { ord: o[i], direkte: i === 0 && !/^\s*\(/.test(t) };
      if (RE_SMAAORD.test(o[i]) || !/(e|t|en|ig)$/i.test(o[i])) return null;
    }
    return null;
  };

  let ud = '', nu = 0;
  for (const m of tekst.matchAll(RE_TRINTAL)) {
    if (m.index < nu) continue;
    const slut = m.index + m[0].length;
    const foer = tekst.slice(0, m.index), efter = tekst.slice(slut);
    const saetning = foer.split(/(?<!(?:^|\s)(?:ca|kl|nr|min|pr|spsk|tsk|stk))[.!?]\s+/i).pop();
    const ord = !!m[4]; // skrevet med bogstaver
    const artikel = ord && !m[6] && /^(en|et)$/i.test(m[4]);
    const min = talI(m[1] || m[4]), max = m[3] || m[6] ? talI(m[3] || m[6]) : null;
    if (min === null) continue;

    // Det, der sikkert ikke er en mængde.
    const cmVare = RE_CM_VARE.test(efter); // "2 cm ingefær"
    if (!cmVare && FAST_EFTER.some((r) => r.test(efter))) continue;
    if (RE_HVER_FOER.test(saetning)) continue;
    if (/^\s*:\s*\d/.test(efter) || /\d\s*:\s*$/.test(foer) || /(?<!\p{L})(blus|trin)\s+\d+\s+af\s*$/iu.test(foer)) continue;
    if (/\d\s*[x×]\s*$/.test(foer) && !/^\s*(g|kg|ml|cl|dl|l)(?!\p{L})/iu.test(efter)) continue;
    if (/(?<!\p{L})(trin|punkt|dag|nr\.?|nummer|kl\.?|klokken|blus|hastighed)\s*$/iu.test(foer) || /(?<!\p{L})hvert?\s*$/iu.test(foer)) continue;
    if (!foer.trim() && /^[.)]\s+\p{L}/u.test(efter)) continue; // trinnets eget nummer
    if (/^(-del|\s*(af\s|op(?!\p{L})|fuld|fyldt))/iu.test(efter) && (min < 1 || ord)) continue; // "⅓ af massen"
    if (!ord && min >= 50 && min <= 300 && /(?<!\p{L})(på|ved|til)\s*(ca\.?|cirka)?\s*$/iu.test(foer) && (/^\s*gr\.?(?!\p{L})/iu.test(efter) ? /(ovn|bag|varm|steg|grill|ved)/i.test(saetning)
      : /(ovn|bag|varm|grill|temperatur|steg|skru)/i.test(saetning) && !/^\s*(g|kg|ml|cl|dl|l|gram|kilo|liter)(?!\p{L})/iu.test(efter) && !vareEfter(efter))) continue; // "ovnen på 200"
    if (/(?<!\p{L})(skær|flæk|halvér|halver|del|fold)(?!\p{L})[^.]*\si\s*$/iu.test(foer) && !artikel && /^\s*(?:$|[.,;:!]|og(?!\p{L}))/iu.test(efter)) continue; // "flæk dem i to"
    if (erPrStk(efter) || /(?<!\p{L})hvert?(?!\p{L})[^,.;]*\si\s*$/iu.test(foer)) continue; // "skær hver rulle i 8 stykker"

    const e = efter.match(/^\s*(?:(?:god|gode|godt|stor|stort|store|lille|små|strøget|strøgne|toppet|toppede|rigelig|rigelige|knap)\s+)?(\p{L}+)(\.?)(?!\p{L})/iu);
    const enhed = e && findEnhed(e[1]);
    const rest = enhed ? efter.slice(e[0].length) : efter;
    if (enhed && /^(te|spise)ske(er)?$/i.test(e[1]) && (ord ? !/(?<!\p{L})(ca\.?|cirka|omkring)\s*$/iu.test(foer) : /(?<!\p{L})(med|brug|af|eller)\s*$/iu.test(foer))
      && new RegExp(`^\\s*(?:$|[.,;:!…–-]|(?:${SMAAORD})(?!\\p{L}))`, 'iu').test(rest)) continue; // "skrab kernerne ud med en teske"
    const maal = !!enhed && MAAL.has(enhed.ental);
    const vare = vareEfter(rest, artikel && !enhed);
    if (enhed && /(?<!\p{L})[àáa]\s*(?:ca\.?\s*)?$/iu.test(foer)) continue; // "2 dåser à 400 g"
    // "Den sidste 1/3 chokolade" og "smelt 2/3 over vandbad" er andele, men "1/2 løg" er en mængde.
    if (!enhed && !ord && min < 1 && (/(?<!\p{L})(sidste|resterende|første|næste|øvrige)\s*$/iu.test(foer)
      || (!vareEfter(rest, true) && (vare || new RegExp(`^\\s*(?:$|[.,;:]|(?:${SMAAORD})(?!\\p{L}))`, 'iu').test(efter))))) continue;
    if (maal) {
      const g = min * enhed.faktor;
      if ((enhed.art === 'vægt' ? g <= 250 : g <= 100) && RE_STYKKER.test(foer)) continue; // "kugler på 50 g"
      if (!vare && (RE_KAR.test(foer) && enhed.art === 'rum')) continue; // "en gryde på 3 l"
      if (!vare && /(?<!\p{L})på\s*(?:mindst|ca\.?|cirka|omkring)?\s*$/iu.test(foer)) continue;
      if (!vare && /^[\s-]*(gryde|form|skål|kasserolle|fad|springform|glas|kande|pose|bøf|bøffer|kugler|boller|stykker)(?!\p{L})/iu.test(rest)) continue;
    }
    if (artikel && !(maal || vare || cmVare)) continue; // "en gryde", "et fad"

    // "Form 8 boller": antallet er det, der bliver lavet, og ikke noget, der kommes i.
    // "Smør hver bolle med smør, og læg 2 skiver ost på": kan være både til hver og i alt.
    const hverFoer = /(?<!\p{L})hvert?(?!\p{L})(?! (?:side|gang|især|for sig|anden))/iu.exec(saetning);
    const maaskeHver = hverFoer && (/(?<!\p{L})med(?!\p{L})/iu.test(saetning.slice(hverFoer.index))
      || /^[^.;]*(?<!\p{L})(i|på|over|ovenpå|i (?:det|den|hullet|midten))\s*(?:[.,;!]|$)/iu.test(rest));
    const ok = !maaskeHver && (cmVare || !(maal && !vare && RE_BLANDING.test(rest)) && !/\d\s*[x×]\s*$/.test(foer) && (maal || (vare && (enhed || !/(?<!\p{L})(form|rul|tril)(?!\p{L})[^.;:]*$/iu.test(saetning)))));
    if (!ok) {
      if (ord && !m[6] && /(?<!\p{L})(de|den|det|disse|alle)\s*$/iu.test(foer)) continue; // "de to blandinger"
      const n = (enhed ? rest : efter).match(new RegExp(`^\\s*(?!(?:${SMAAORD})(?!\\p{L}))(?:(?:små|stor|lige store|\\p{L}+(?:e|et|t))\\s+(?!(?:${SMAAORD})(?!\\p{L})))?\\p{L}+(?!\\p{L})`, 'iu'));
      const navn = (enhed ? (enhed.ental.endsWith('.') ? e[0] : e[0].replace(/\.$/, '')) : '') + (n ? n[0] : '');
      ud += `${tekst.slice(nu, slut)}${navn} ${IKKE_OMREGNET}`;
      nu = slut + navn.length;
      continue;
    }

    const a = min * til / fra, b = max === null ? a : max * til / fra;
    const skriv = (n) => (n > 0 && n < 0.01 ? 'under 0,01' : skrivTal(n));
    ud += tekst.slice(nu, m.index) + (max === null || skriv(a) === skriv(b) ? skriv(b) : `${skriv(a)}${m[2] || m[5]}${skriv(b)}`);
    nu = slut;
    // "2 dåser" bliver til "1 dåse", og "2 gulerødder" til "1 gulerod".
    const flere = Math.max(a, b) > 1;
    const w = enhed ? e[1].toLowerCase() : vare.direkte ? vare.ord.toLowerCase() : null;
    const ny = enhed ? ([enhed.ental, enhed.flertal].includes(w) ? (flere ? enhed.flertal : enhed.ental) : w) : w && (flere ? flertal(w) : ental(w));
    if (w && ny !== w) {
      const start = slut + efter.toLowerCase().indexOf(w);
      ud += tekst.slice(nu, start) + ny;
      nu = start + w.length;
    }
  }
  return ud + tekst.slice(nu);
}

/* ---------- Oprydning i den læste tekst ---------- */

const ENHEDSORD = '(?:stk|spsk|tsk|dl|cl|ml|kg|fed|dåser?|pakker?|bundt|stængel|kvist|glas|pose|håndfuld|knivspids|nip|skive|bæger|potte)';

export function ret(tekst) {
  let t = tekst.replace(/\s+/g, ' ').trim();
  t = t.replace(/(\d)\s?[%?*º"'’”]\s?C\b/g, '$1 °C');
  t = t.replace(/^(?:[^\p{L}\p{N}½¼¾⅓⅔⅛(%]+\s*)+/u, '');
  t = t.replace(/^[OoQ©®De]\s+(?=[\d½¼¾⅓⅔⅛])/, '');
  t = t.replace(new RegExp(`^[TIl|]\\s?(?=${ENHEDSORD}\\b)`), '1 ');
  t = t.replace(new RegExp(`^(\\d+(?:[.,]\\d+)?)(?=(?:${ENHEDSORD}|g|l)(?![\\p{L}]))`, 'u'), '$1 ');
  t = t.replace(/^(\d+(?:[.,]\d+)?\s?(?:spsk|tsk|stk|dl))(?=\p{L})/u, '$1 ').replace(/^(\d+(?:[.,]\d+)?)(?=(?:spsk|tsk|stk|dl) )/, '$1 ');
  t = t.replace(/^([\d.,½¼¾⅓⅔⅛ ]+)d[iI1|](?=\s)/, '$1dl');
  return t.trim();
}

const bogstaver = (s) => (s.match(/\p{L}/gu) || []).length;
const enkel = (s) => s.toLowerCase().replace(/[^\p{L}\p{N}½¼¾⅓⅔⅛]+/gu, '');
const cifre = (s) => (s.match(/[\d½¼¾⅓⅔⅛]+/g) || []).join(' ');

function afstand(a, b) {
  let forrige = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const nu = [i];
    for (let j = 1; j <= b.length; j++) {
      nu[j] = Math.min(forrige[j] + 1, nu[j - 1] + 1, forrige[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    forrige = nu;
  }
  return forrige[b.length];
}

export function ligner(a, b) {
  const x = enkel(a), y = enkel(b);
  if (!x || !y) return false;
  if (x === y) return cifre(a) === cifre(b);
  const lang = Math.max(x.length, y.length);
  if (Math.min(x.length, y.length) / lang < 0.8) return false;
  if (lang < 25 && cifre(a) !== cifre(b)) return false;
  // Læsefejl rammer enkelte bogstaver. Er et helt ord et andet, er det en anden linje.
  const ordA = a.toLowerCase().match(/\p{L}+/gu) || [], ordB = b.toLowerCase().match(/\p{L}+/gu) || [];
  if (ordA.length !== ordB.length) return 1 - afstand(x, y) / lang >= 0.93;
  return 1 - afstand(x, y) / lang >= 0.85 && ordA.every((o, i) => afstand(o, ordB[i]) <= Math.max(1, Math.floor(o.length / 5)));
}

/* ---------- Samling af screenshots, der overlapper ---------- */

const RE_ADRESSE = /https?:|www\.|\b[\w-]+\.(?:dk|com|se|no|net|org)(?:\/|\b)/i;
const RE_TRIN = /^(\d{1,2})\s?[.):]\s*(?=\p{L})/u;
// Knapper og reklamer, der står alene på en linje.
const RE_STOEJ = /^(annonce|reklame|sponsoreret|del|del opskrift(en)?|del med (en ven|venner|andre)|facebook|instagram|pinterest|sponsoreret indhold|bedøm denne opskrift|køb i nemlig|print|udskriv|print opskrift(en)?|gem|gem opskrift(en)?|læs mere|vis mere|se mere|se video|se alle|åbn i app|log ind|søg|menu|tilbage|følg|følg os( på \p{L}+)?|del på \p{L}+|synes godt om|tillad( alle)?( cookies)?|start madlavning|kopi[eé]r|svar|vis flere? opskrifter|køb ingredienser(ne)?|(tilføj|føj) .{0,20}(indkøbsliste|indkøbslisten|kurv|kurven|favoritter)|læg i (indkøbs)?kurv|hold skærmen tændt|(spring|hop) til opskrift(en)?|skriv en kommentar[ .…]*|accepter( alle)?( cookies)?|bedøm opskriften)$/iu;
const RE_REKLAME = /^(foto|læs også|se også)\s*:|\brabat\b|\bnyhedsbrev|^vi bruger cookies|\d\s*(anmeldelser|stemmer|kommentarer)\b|^(kalorier|energi|protein|fedt|kulhydrat(er)?|kostfibre)\s*:?\s*\d[\d.,]*\s*(g|kcal|kj|%)?$/i;
const erStoej = (t) => (/^\p{Lu}/u.test(t) && RE_STOEJ.test(t)) || RE_REKLAME.test(t);
const TAETHED = 9; // tilladt højdeforskel mellem samme linje på to billeder (bredden er sat til 1000)

export function klargoer(billede) {
  const s = 1000 / billede.bredde;
  const behold = (l) => {
    if ((l.spredt && !l.portioner && !harMaengde(l.tekst) && !RE_PORTION.test(l.tekst) && !(l.tekst.match(/\p{L}{3,}/gu) || ['-']).every(harKendtOrd)) || erStoej(l.tekst)) return false;
    // Telefonens statuslinje: øverst på billedet og med klokkeslæt eller ulæselige tegn.
    const status = l.y0 < 85 && !laesVare(l.tekst).enhed && (/^\D{0,3}\d{1,2}[.:]\d{2}/.test(l.raa) || l.konf < 35);
    return !status && !RE_ADRESSE.test(l.raa);
  };
  const linjer = billede.linjer
    .map((l) => ({ raa: l.tekst.trim(), tekst: ret(l.tekst), konf: l.konf, x: l.x0 * s, y0: l.y0 * s, y1: l.y1 * s, skaerm: l.y0 * s, portioner: l.portioner, broek: l.broek, spredt: l.spredt, kant: l.y0 * s < 12 || l.y1 * s > billede.hoejde * s - 12 }))
    .filter((l) => l.raa)
    .filter(behold)
    .sort((a, b) => a.y0 - b.y0);
  // Tekst på samme højde hører til samme linje (mængde og vare i hver sin kolonne).
  const ud = [];
  for (const l of linjer) {
    const f = ud[ud.length - 1];
    const faelles = f ? Math.min(f.y1, l.y1) - Math.max(f.y0, l.y0) : 0;
    const [v, h] = !f || f.x <= l.x ? [f, l] : [l, f];
    // Har begge sin egen mængde, er det to varer ved siden af hinanden.
    if (f && faelles > 0.6 * Math.min(f.y1 - f.y0, l.y1 - l.y0) && !(harMaengde(v.tekst) && harMaengde(h.tekst))) {
      Object.assign(f, { raa: `${v.raa} ${h.raa}`, tekst: ret(`${v.raa} ${h.raa}`), x: v.x, konf: Math.min(v.konf, h.konf), y0: Math.min(v.y0, h.y0), y1: Math.max(v.y1, h.y1), portioner: v.portioner || h.portioner, kant: f.kant || l.kant, broek: f.broek || l.broek });
    } else ud.push({ ...l });
  }
  return ud;
}

const erIndhold = (l) => l.konf >= 60 && bogstaver(l.tekst) >= 2;

function findOverlap(a, b) {
  const forsoeg = new Set();
  let bedst = null;
  for (const p of a) for (const q of b) {
    if (bogstaver(p.tekst) < 3 || !ligner(p.tekst, q.tekst)) continue;
    const dy = p.y0 - q.y0;
    const rundet = Math.round(dy / 4);
    if (forsoeg.has(rundet)) continue;
    forsoeg.add(rundet);
    const o = proevForskydning(a, b, dy);
    if (o && (!bedst || o.point > bedst.point)) bedst = o;
  }
  return bedst;
}

function proevForskydning(a, b, dy) {
  const A = a;
  const B = b.map((l) => ({ ...l, y0: l.y0 + dy, y1: l.y1 + dy }));
  const hoejde = (p, q) => Math.abs(q.y0 - p.y0) <= TAETHED;
  const par = [];
  for (const p of A) {
    const q = B.find((l) => hoejde(p, l) && ligner(p.tekst, l.tekst));
    if (q) par.push([p, q]);
  }
  const point = par.reduce((n, [p]) => n + enkel(p.tekst).length, 0);
  const staerk = par.length >= 3 || (par.length === 2 && point >= 50) || (par.length === 1 && point >= 35 && cifre(par[0][0].tekst) === cifre(par[0][1].tekst));
  if (!staerk) return null;
  // Ens højde på begge billeder er typisk faste menuer, medmindre det meste af billedet er ens.
  if (Math.abs(dy) < TAETHED && par.length < 0.6 * Math.min(A.length, B.length)) return null;

  const top = par[0][0].y0, bund = par[par.length - 1][0].y0;
  const i = (L) => L.filter((l) => l.y0 >= top - TAETHED && l.y0 <= bund + TAETHED);
  const foer = (L) => L.filter((l) => l.y0 < top - TAETHED);
  const efter = (L) => L.filter((l) => l.y0 > bund + TAETHED);
  const brugt = new Set(par.flat());
  const uenige = (L) => i(L).filter((l) => !brugt.has(l) && erIndhold(l)).length;
  if (Math.max(uenige(A), uenige(B)) > 0.34 * par.length) return null;

  // En fast menu står samme sted på begge skærme, uanset hvor langt der er rullet.
  const erMenu = (l, andre) => andre.some((o) => Math.abs(o.skaerm - l.skaerm) <= TAETHED && ligner(o.tekst, l.tekst));
  // Uden for det fælles stykke fortsætter kun det ene billede. Det andet må kun have menuer eller afskårne linjer dér.
  // Står der andet indhold, er det to forskellige steder i opskriften og ikke overlap.
  const vaelg = (x, y) => {
    const vaegt = (L) => L.filter(erIndhold).length;
    const [behold, kasser, andre] = vaegt(x) >= vaegt(y) ? [x, y, A] : [y, x, B];
    const ud = [...behold];
    const normal = median([...A, ...B].map((l) => l.y1 - l.y0));
    const uden = kasser.filter((k) => !erMenu(k, andre));
    // Yderste linje på skærmen kan være skåret over af kanten eller en menu. Så er den lav eller kun en stump.
    const afskaaret = (k, hel) => k.kant || ((k === uden[0] || k === uden[uden.length - 1])
      && (bogstaver(k.tekst) <= 3 || k.y1 - k.y0 < 0.75 * normal)
      && (k.konf < 70 || k.y1 - k.y0 < 0.5 * normal || (hel && enkel(hel.tekst).startsWith(enkel(k.tekst).slice(0, 2)))));
    for (const k of kasser) {
      if (erMenu(k, andre)) continue;
      const nr = ud.findIndex((l) => hoejde(k, l));
      if (nr >= 0 && ligner(k.tekst, ud[nr].tekst)) continue;
      if (!erIndhold(k)) continue;
      const lighed = nr < 0 ? 0 : 1 - afstand(enkel(k.tekst), enkel(ud[nr].tekst)) / Math.max(enkel(k.tekst).length, enkel(ud[nr].tekst).length);
      const titel = RE_ING.test(k.tekst) || RE_FREM.test(k.tekst);
      if (lighed < 0.5 || titel || !(harMaengde(k.tekst) || enkel(k.tekst).length >= 25 || lighed >= 0.8)) {
        if (titel || !afskaaret(k, nr < 0 ? null : ud[nr])) return null;
      } else if (enkel(k.tekst).length < 25 || cifre(k.tekst) !== cifre(ud[nr].tekst)) ud[nr] = { ...ud[nr], uens: k.tekst };
    }
    return ud;
  };
  const start = vaelg(foer(A), foer(B));
  const slut = vaelg(efter(A), efter(B));
  if (!start || !slut) return null;

  const midte = par.map(([p, q]) => {
    const nummer = (l) => RE_TRIN.test(l.tekst);
    const [bedst, anden] = (nummer(p) === nummer(q) ? q.konf > p.konf : nummer(q)) ? [q, p] : [p, q];
    const ud = { ...bedst, portioner: bedst.portioner || anden.portioner };
    const uden = (l) => l.tekst.replace(RE_TRIN, '');
    if (nummer(p) === nummer(q) && (cifre(p.tekst) !== cifre(q.tekst) || (enkel(uden(p)) !== enkel(uden(q)) && p.konf >= 80 && q.konf >= 80))) ud.uens = anden.tekst;
    return ud;
  });
  // Linjer, der kun er læst godt på det ene billede. De bedst læste kommer først.
  for (const l of [...i(A), ...i(B)].filter((x) => !brugt.has(x)).sort((x, y) => erIndhold(y) - erIndhold(x))) {
    const anden = midte.find((m) => hoejde(m, l));
    if (!anden) midte.push({ ...l });
    else if (erIndhold(l) && !ligner(anden.tekst, l.tekst)) anden.uens = anden.uens || l.tekst;
  }
  midte.sort((x, y) => x.y0 - y.y0);
  return { point, linjer: [...start, ...midte, ...slut] };
}

// En fast menu øverst eller nederst står samme sted på flere skærmbilleder.
function udenMenuer(dele, billeder) {
  const samme = (l, o) => Math.abs(l.y0 - o.y0) <= TAETHED && ligner(l.tekst, o.tekst);
  return dele.map((L, i) => {
    const hoejde = billeder[i].hoejde * 1000 / billeder[i].bredde;
    const andre = dele.filter((M, j) => j !== i && M.filter((o) => L.some((l) => samme(l, o))).length < 0.6 * Math.min(L.length, M.length));
    // Under "Ingredienser" eller "Fremgangsmåde" står opskriften og ikke en menu.
    const titel = L.find((l) => RE_ING.test(l.tekst) || RE_FREM.test(l.tekst));
    // En tydeligt større linje er opskriftens navn og ikke en menu.
    const normal = median(L.map((l) => l.y1 - l.y0));
    const erMenu = (l) => l.y1 - l.y0 < 1.35 * normal && ((l.y0 < 0.15 * hoejde && !(titel && titel.y0 < l.y0)) || l.y1 > 0.9 * hoejde) && !harMaengde(l.tekst) && !RE_ING.test(l.tekst) && !RE_FREM.test(l.tekst)
      && !harKendtOrd(l.tekst) && andre.some((M) => M.some((o) => samme(l, o)));
    return L.filter((l) => !erMenu(l));
  });
}

export function samlBilleder(billeder) {
  const dele = udenMenuer(billeder.map(klargoer), billeder);
  for (;;) {
    let bedst = null;
    for (let i = 0; i < dele.length; i++) for (let j = i + 1; j < dele.length; j++) {
      const o = findOverlap(dele[i], dele[j]);
      if (o && (!bedst || o.point > bedst.o.point)) bedst = { i, j, o };
    }
    if (!bedst) return dele;
    dele[bedst.i] = bedst.o.linjer;
    dele.splice(bedst.j, 1);
  }
}

/* ---------- Fra linjer til ingredienser og fremgangsmåde ---------- */

const RE_ING = /^(ingredienser|ingrediensliste|det skal du bruge|du skal bruge)(?![\p{L}])(?:.{0,25}|\s*:.*)$/iu;
const RE_FREM = /^(fremgangsmåde|forberedelse|tilberedning|sådan gør du|gør sådan|sådan laver du|instruktioner|vejledning|metode|trin for trin)(?![\p{L}])(?:.{0,20}|\s*:.*)$/iu;
const RE_TID = /^(tid|tidsforbrug|forberedelse|forberedelsestid|tilberedning|tilberedningstid|arbejdstid|samlet tid|i alt|klar på|bagetid|hævetid|køletid)(?![\p{L}]).*\d.*(min|tim|\dt|\d t)/iu;
const RE_RENTID = /^(ca\.?\s*)?\d+(\s*[-–]\s*\d+)?\s*(min(utter)?|timer?|t)\.?(\s*(og\s*)?\d+\s*min(utter)?\.?)?$/i;
const RE_STOP = /^(næringsindhold|næringsværdi|ernæring|kommentarer|anmeldelser|relaterede|lignende opskrifter|flere opskrifter|andre opskrifter|del opskrift|måske kan du også lide)/i;
const RE_PORTION = /portion|person(?:er)?\b|\bpers\b/i;

export function laesPortioner(t) {
  const m = t.match(/^(?:til\s+|antal\s+)?(?:ca\.\s*)?(\d{1,2})\s*(?:portion(?:er)?|personer|person|pers\.?)$/i)
    || t.match(/^(?:antal\s+)?(?:portioner|personer)\s*:?\s*(\d{1,2})$/i)
    || t.match(/^ingredienser\s*[,(:-]?\s*(?:til\s+)?(\d{1,2})\s*(?:portioner|personer|pers\.?)\)?$/i);
  return m && +m[1] > 0 ? +m[1] : null;
}

// "4-6 personer": det laveste tal foreslås, og feltet markeres.
const portionsInterval = (t) => { const m = t.match(/^(?:til\s+)?(\d{1,2})\s*(?:-|–)\s*\d{1,2}\s*(?:portioner|personer|pers\.?)$/i); return m && +m[1] > 0 ? +m[1] : null; };

// "1 dl ris pr. person" og "½ portion pizzadej" er varer og ikke antallet af portioner.
const erPortionsvare = (l) => !l.portioner && harMaengde(l.tekst) && !laesPortioner(l.tekst) && /\p{L}{3}/u.test(laesVare(l.tekst).navn.replace(/portion(er)?|person(er)?|\bpers\b|antal|til/giu, ''));

const median = (a) => (a.length ? [...a].sort((x, y) => x - y)[a.length >> 1] : 0);
const erStore = (t) => bogstaver(t) >= 3 && t === t.toUpperCase() && !/\d/.test(t);
export const harMaengde = (t) => !RE_TRIN.test(t) && t.length < 70 && laesVare(t).min !== null;

// "Forberedelse" og "Tilberedning" bruges både som overskrift og om tid ("Forberedelse: 15 min").
// Kommer der ingredienser lige efter, var det en oplysning om tid.
function findOverskrifter(linjer) {
  const L = [], type = [];
  const erTid = (l) => RE_RENTID.test(l.tekst) || RE_TID.test(l.tekst) || /^(forberedelse|tilberedning)\s*:?$/i.test(l.tekst);
  let iTrin = false;
  linjer.forEach((l, i) => {
    let t = RE_ING.test(l.tekst) ? 'ing' : RE_FREM.test(l.tekst) ? 'trin' : RE_STOP.test(l.tekst) ? 'stop' : null;
    if (!iTrin && erTid(l)) {
      const n = linjer.slice(i + 1).find((x) => !erTid(x) && !RE_PORTION.test(x.tekst));
      if (t !== 'trin' || !n || RE_ING.test(n.tekst) || (harMaengde(n.tekst) && n.tekst.length < 45)) {
        // Et afsluttende "Forberedelse" uden noget efter er stadig en overskrift.
        if (t !== 'trin' || n) return;
      }
    }
    if (t === 'trin') iTrin = true; else if (t) iTrin = false;
    if (RE_TRIN.test(l.tekst)) iTrin = true;
    L.push(l);
    type.push(t);
    if (t !== 'ing' && t !== 'trin') return;
    // "Ingredienser til låget" er også navnet på en del, og "Fremgangsmåde: Pisk æggene." er også et trin.
    const m = l.tekst.match(t === 'ing' ? RE_ING : RE_FREM);
    const rest = l.tekst.slice(m[1].length).replace(/^\s*[:,–-]?\s*/, '');
    if (!bogstaver(rest) || laesPortioner(l.tekst) || laesPortioner(rest.replace(/^\(|\)$/g, '')) || portionsInterval(rest)) return;
    if (RE_RENTID.test(rest.replace(/^\(|\)$/g, ''))) return;
    const del = rest.match(/^(?:til|for)\s+(?!\d)(.+?):?$/i);
    const dele = del ? [`Til ${del[1]}`] : t === 'ing' ? rest.split(/,\s+(?=[\d½¼¾⅓⅔⅛])/) : [rest];
    for (const tekst of dele) { L.push({ ...l, tekst, raa: tekst, portioner: undefined, overskrift: !!del }); type.push(null); }
  });
  return [L, type];
}

// Volapyk er tegn uden et eneste ord, der ligner et rigtigt ord.
const RE_BLANDET = /\p{Ll}\p{Lu}|\p{Lu}{2}\p{Ll}/u;
function erVolapyk(l) {
  if (l.konf >= 60) return false;
  const ord = l.tekst.match(/\p{L}+/gu) || [];
  const kendt = harKendtOrd(l.tekst) && (ord.length === 1 || harKendtOrd(ord.filter((w) => w.length >= 3).join(' ')));
  if (kendt) return false;
  if (l.konf >= 35 && !ord.some((w) => w.length >= 4 && RE_BLANDET.test(w))) return false;
  return !ord.some((w) => w.length >= 3 && /[aeiouyæøå]/i.test(w) && /[^aeiouyæøå]/i.test(w) && !RE_BLANDET.test(w));
}

// Linjer, der er skåret over af kanten eller en menu, og ren volapyk skæres fra.
function udenRester(linjer) {
  const normal = median(linjer.map((l) => l.y1 - l.y0));
  const erRest = (l) => {
    const h = l.y1 - l.y0;
    if (h < 0.5 * normal) return true;
    if (l.kant) return h < 0.8 * normal || l.konf < 35 || (l.konf < 60 && !harMaengde(l.tekst) && !harKendtOrd(l.tekst));
    return erVolapyk(l);
  };
  const ud = [];
  for (const l of linjer) {
    if (!erRest(l)) ud.push({ ...l });
    else if (ud.length) {
      if (!ud[ud.length - 1].hul && l.y0 - ud[ud.length - 1].y1 < 1.2 * normal) ud[ud.length - 1].brudt = true;
      ud[ud.length - 1].hul = true;
    }
  }
  return ud;
}

function tolkDel(alleLinjer, nr, alle) {
  const linjer = udenRester(alleLinjer);
  const r = { navn: '', portioner: null, tjekPortioner: false, ingredienser: [], trin: [] };
  const [L, type] = findOverskrifter(linjer);
  const foerste = type.findIndex(Boolean);
  const indledning = foerste < 0 ? L.length : foerste;

  const hoejde = median(L.map((l) => l.y1 - l.y0));
  const erStor = (l) => l.konf >= 75 && bogstaver(l.tekst) >= 4 && l.y1 - l.y0 >= 1.35 * hoejde && !RE_PORTION.test(l.tekst) && !harMaengde(l.tekst);

  // Et billede uden overskrift: find selv ud af, hvad det begynder med.
  let tilstand = null, startVed = 0;
  const hoved = L.slice(0, indledning);
  const m1 = hoved.findIndex((l, i) => harMaengde(l.tekst) && (!RE_PORTION.test(l.tekst) || erPortionsvare(l)) && (hoved.slice(i + 1, i + 4).some((n) => harMaengde(n.tekst)) || (laesVare(l.tekst).enhed && l.konf >= 60 && type[foerste] !== 'ing')));
  const t1 = hoved.findIndex((l) => RE_TRIN.test(l.tekst) && bogstaver(l.tekst) > 8);
  if (m1 >= 0 && (t1 < 0 || m1 < t1)) {
    tilstand = 'ing';
    startVed = m1;
    // Varer uden mængde eller en overskrift lige over hører med.
    while (startVed > 0) {
      const o = hoved[startVed - 1], u = hoved[startVed];
      if (o.konf < 50 || o.tekst.length > 45 || RE_PORTION.test(o.tekst) || u.y0 - o.y1 > 90) break;
      if (o.y1 - o.y0 > 1.5 * (u.y1 - u.y0)) break;
      startVed--;
    }
  } else if (t1 >= 0) {
    tilstand = 'trin';
    startVed = t1;
    while (startVed > 0 && hoved[startVed - 1].konf >= 60 && hoved[startVed].y0 - hoved[startVed - 1].y1 < 90) startVed--;
  } else if (foerste !== 0 && (foerste < 0 || type[foerste] !== 'ing') && hoved.filter((l) => l.konf >= 60 && l.tekst.length > 30).length >= 3) {
    tilstand = 'trin';
    startVed = hoved.findIndex((l) => l.konf >= 60 && l.tekst.length > 30);
  }

  // Et fortsættelsesbillede kan have få korte linjer uden mængder. Tag dem med, og spørg.
  const korte = hoved.filter((l) => erIndhold(l) && !RE_PORTION.test(l.tekst));
  if (!tilstand && alle.length > 1 && korte.length && type[foerste] !== 'ing' && !hoved.some(erStor)) {
    tilstand = korte.filter((l) => /[.!]$/.test(l.tekst)).length * 2 >= korte.length ? 'trin' : 'ing';
    startVed = 0;
    for (const l of korte) l.gaet = true;
  }

  // Navnet foreslås kun, hvis en tydeligt større linje står før opskriften.
  const foer = tilstand ? hoved.slice(0, startVed) : hoved;
  const store = foer.filter(erStor);
  if (store.length && nr > 0 && tilstand && !type.includes('ing')) {
    // En stor linje øverst på et fortsættelsesbillede er navnet på en del af opskriften.
    for (const l of store) (tilstand === 'ing' ? r.ingredienser : r.trin).push({ type: 'overskrift', tekst: l.tekst, del: nr });
  } else if (store.length) {
    const stoerst = store.reduce((x, y) => (y.y1 - y.y0 > x.y1 - x.y0 ? y : x));
    const k = store.indexOf(stoerst);
    r.navn = stoerst.tekst;
    const n = store[k + 1];
    if (n && n.y0 - stoerst.y1 < stoerst.y1 - stoerst.y0 && L.indexOf(n) === L.indexOf(stoerst) + 1) r.navn += ' ' + n.tekst;
  }
  for (const l of foer) {
    const p = laesPortioner(l.tekst) || l.portioner || portionsInterval(l.tekst);
    if (p) { if (!r.portioner) r.tjekPortioner = !laesPortioner(l.tekst); r.portioner = r.portioner || p; }
  }

  const ing = [], trin = [];
  L.forEach((l, i) => {
    if (i < indledning && (!tilstand || i < startVed)) return;
    if (type[i]) {
      tilstand = type[i];
      const p = laesPortioner(l.tekst);
      if (p && !r.portioner) r.portioner = p;
      return;
    }
    if (tilstand !== 'trin' && RE_PORTION.test(l.tekst) && l.tekst.length < 40 && !erPortionsvare(l)) {
      const p = laesPortioner(l.tekst) || l.portioner || portionsInterval(l.tekst);
      if (p && !r.portioner) { r.portioner = p; r.tjekPortioner = !laesPortioner(l.tekst); }
      return;
    }
    if (tilstand === 'ing' && RE_TRIN.test(l.tekst) && (l.tekst.length > 20 || /^\d+\s?[.):]\s*\p{Lu}\p{L}+\s/u.test(l.tekst))) tilstand = 'trin';
    if (tilstand === 'ing') ing.push(l);
    else if (tilstand === 'trin') trin.push(l);
  });

  tolkIngredienser(ing, r, nr);
  tolkTrin(trin, r, nr);
  return r;
}

function tolkIngredienser(L, r, nr) {
  const med = L.filter((l) => harMaengde(l.tekst));
  for (const l of L) l.tekst = l.tekst.replace(/^(\d+)(?=(\p{L}{2,}))/u, (hel, tal, ord) => (KENDTE_ORD.has(ord.toLowerCase()) ? tal + ' ' : hel));
  const vx = median(med.map((l) => l.x));
  const afst = L.slice(1).map((l, i) => l.y0 - L[i].y1);
  const normal = median(afst.filter((g, i) => !L[i].hul));
  const altStort = med.length > 0 && med.filter((l) => l.tekst === l.tekst.toUpperCase()).length > med.length / 2;
  L.forEach((l, i) => {
    const t = l.tekst, gab = i ? afst[i - 1] : Infinity;
    if (l.overskrift) { r.ingredienser.push({ type: 'overskrift', tekst: t, del: nr }); return; }
    const alene = /\d|[½¼¾⅓⅔⅛]/.test(t) && !harMaengde(t) && (!bogstaver(t) || new RegExp(`^${TAL}\\s*\\p{L}+\\.?$`, 'u').test(t) && !!findEnhed(t.replace(/^[^\p{L}]+/u, '')));
    if (!bogstaver(t) && !(alene && l.konf >= 60)) return;
    const forrige = r.ingredienser[r.ingredienser.length - 1];
    if (!harMaengde(t)) {
      const naesteMed = L[i + 1] && harMaengde(L[i + 1].tekst);
      const overskrift = (erStore(t) && !altStort) || /:$/.test(t) || /^til\s+\p{L}+(en|et|ne|ing|n)$/iu.test(t)
        || (/^\p{Lu}/u.test(t) && t.length < 40 && naesteMed && med.length > 1 && (vx - l.x > 15 || gab > 1.8 * normal) && !med.some((m) => /^[^\p{L}]*\p{Lu}/u.test(laesVare(m.tekst).navn) && Math.abs(m.x - l.x) < 15 && gab <= 1.8 * normal));
      if (overskrift && !erStore(t) && KENDTE_ORD.has(t.toLowerCase())) {
        r.ingredienser.push({ type: 'vare', tekst: t, del: nr, tvivl: { slags: 'laest', tekst: ER_OVERSKRIFT } });
        return;
      }
      if (overskrift) { r.ingredienser.push({ type: 'overskrift', tekst: t.replace(/:$/, ''), del: nr, ...(l.konf < 60 && { tvivl: { slags: 'laest', tekst: 'Læst usikkert. Se efter på dit billede.' } }) }); return; }
      // En lang vare, der er brudt over to linjer, står tættere end to varer.
      if (forrige && forrige.type === 'vare' && /^[\p{Ll}(]/u.test(t) && normal > 0 && gab < 0.7 * normal) {
        forrige.tekst += ' ' + t;
        if (l.konf < 60) forrige.tvivl = { slags: 'laest', tekst: 'Læst usikkert. Se efter på dit billede.' };
        return;
      }
    }
    const v = laesVare(t);
    const usikker = l.konf < (v.min === null ? 60 : 35) || !/^[\p{L}(]/u.test(v.navn) || /^([%Y&]|\d+\p{L}{3})/u.test(t);
    const raekke = { type: 'vare', tekst: t, del: nr };
    if (l.broek === 'laest') raekke.tvivl = { slags: 'laest', tekst: 'Her står en brøk. Tjek, at mængden passer.' };
    else if (l.broek) raekke.tvivl = { slags: 'laest', tekst: 'Her står vist en brøk, jeg ikke kan læse. Ret mængden.' };
    else if (l.uens) raekke.tvivl = { slags: 'laest', tekst: `Læst forskelligt på to billeder. Det andet sted står: "${l.uens}"` };
    else if (alene) raekke.tvivl = { slags: 'laest', tekst: 'Mængden står alene. Skriv varen her, eller fjern linjen.' };
    else if (l.gaet) raekke.tvivl = { slags: 'laest', tekst: 'Hører denne linje med i opskriften?' };
    else if (usikker) raekke.tvivl = { slags: 'laest', tekst: 'Læst usikkert. Se efter på dit billede.' };
    r.ingredienser.push(raekke);
  });
}

function tolkTrin(L, r, nr) {
  const nummereret = L.filter((l) => RE_TRIN.test(l.tekst)).length >= 1;
  // Afstand fra linjemidte til linjemidte. Den mindste almindelige afstand er linjer i samme afsnit.
  const midt = (l) => (l.y0 + l.y1) / 2;
  const afst = L.slice(1).map((l, i) => midt(l) - midt(L[i]));
  const taet = Math.min(...afst.filter((g) => g > 0), Infinity);
  const hoejde = median(L.map((l) => l.y1 - l.y0));
  const erLuft = (g) => g > 1.35 * taet || g > 2.2 * hoejde;
  let nyt = true;
  L.forEach((l, i) => {
    const t = l.tekst, gab = i ? afst[i - 1] : Infinity;
    if (/^(?:trin\s*)?\d{1,2}\s*[.):]?$/i.test(l.raa)) { nyt = true; return; }
    if (l.overskrift) { r.trin.push({ type: 'overskrift', tekst: t, del: nr }); nyt = true; return; }
    const tvivl = l.uens ? { slags: 'laest', tekst: `Læst forskelligt på to billeder. Det andet sted står: "${l.uens}"` } : l.konf < 60 ? { slags: 'laest', tekst: 'Læst usikkert. Se efter på dit billede.' } : null;
    if (!bogstaver(t)) return;
    const forrige = r.trin[r.trin.length - 1];
    const m = t.match(RE_TRIN);
    if (m) { r.trin.push({ type: 'trin', tekst: t.slice(m[0].length), nr: +m[1], del: nr, ...(tvivl && { tvivl }) }); nyt = false; return; }
    const n = L[i + 1];
    const luft = erLuft(gab);
    const naesteNyt = n && (RE_TRIN.test(n.tekst) || erLuft(afst[i]));
    if (t.length < 40 && /^\p{Lu}/u.test(t) && !/[.!?,]$/.test(t) && n && (luft || i === 0) && naesteNyt) {
      r.trin.push({ type: 'overskrift', tekst: t.replace(/:$/, ''), del: nr, ...(tvivl && { tvivl }) });
      nyt = true;
      return;
    }
    if (!nyt && forrige && forrige.type === 'trin' && (nummereret || !luft)) {
      forrige.tekst += (/\p{L}-$/u.test(forrige.tekst) ? '' : ' ') + t;
      if (tvivl) forrige.tvivl = tvivl;
      return;
    }
    const raekke = { type: 'trin', tekst: t, del: nr };
    if (tvivl) raekke.tvivl = tvivl;
    else if (l.gaet) raekke.tvivl = { slags: 'laest', tekst: 'Hører denne linje med i opskriften?' };
    else if (/^\p{Ll}/u.test(t)) raekke.tvivl = { slags: 'laest', tekst: 'Begyndelsen af dette trin er ikke på billedet.' };
    r.trin.push(raekke);
    nyt = false;
  });
  // Er resten af det sidste trin skåret fra, mangler slutningen.
  const sidste = r.trin[r.trin.length - 1], l = L[L.length - 1];
  if (l && l.brudt && sidste && sidste.type === 'trin' && !sidste.tvivl && !/[.!?)]$/.test(sidste.tekst)) sidste.tvivl = { slags: 'laest', tekst: 'Slutningen af dette trin er ikke på billedet.' };
}

const vareId = (t) => { const v = laesVare(t); return `${vareNoegle(v.navn)}|${v.min}|${v.max}|${v.enhed ? v.enhed.ental : ''}`; };

function samlIngredienser(dele) {
  const ud = [];
  for (const rk of dele.map((d) => d.ingredienser)) {
    if (!rk.length) continue;
    const gruppe = (liste, i) => { for (let k = i; k >= 0; k--) if (liste[k].type === 'overskrift') return enkel(liste[k].tekst); return null; };
    const nye = rk.map((x, i) => ({ x, id: x.type === 'vare' ? vareId(x.tekst) : 'o:' + enkel(x.tekst), g: gruppe(rk, i) }));
    const gamle = ud.map((x, i) => ({ x, id: x.type === 'vare' ? vareId(x.tekst) : 'o:' + enkel(x.tekst), g: gruppe(ud, i) }));

    // Er hele listen vist to gange, står varerne i samme rækkefølge begge steder.
    const varer = nye.filter((n) => n.x.type === 'vare'), gvarer = gamle.filter((n) => n.x.type === 'vare');
    const [lille, stor] = varer.length <= gvarer.length ? [varer, gvarer] : [gvarer, varer];
    const faelles = laengsteFaelles(lille, stor, (x, y) => x.id === y.id && x.g === y.g);
    const medMaengde = faelles.filter(([i]) => laesVare(lille[i].x.tekst).min !== null).length;
    const sammenhaeng = faelles.length ? faelles[faelles.length - 1][1] - faelles[0][1] + 1 : 0;
    if (medMaengde >= 4 && faelles.length >= 0.8 * lille.length && faelles.length >= 0.8 * sammenhaeng) {
      const daekket = new Set(faelles.map(([i, j]) => (lille === varer ? varer[i] : varer[j])));
      const harOverskrift = new Set(gamle.map((n) => n.id));
      const rest = nye.filter((n) => !daekket.has(n) && !(n.x.type === 'overskrift' && (harOverskrift.has(n.id) || !nye.some((v) => v.x.type === 'vare' && v.g === n.g && !daekket.has(v)))));
      ud.push(...rest.map(({ x }) => (x.type === 'vare' && !x.tvivl ? { ...x, tvivl: { slags: 'laest', tekst: 'Står kun på det ene billede. Er den læst rigtigt?' } } : x)));
      continue;
    }
    // Slutter det forrige billede med en overskrift, som også står her, hører den til her.
    if (ud.length && ud[ud.length - 1].type === 'overskrift' && nye.slice(1).some((n) => n.id === gamle[gamle.length - 1].id)) ud.pop();
    const sidste = gamle.length ? gamle[gamle.length - 1].g : null;
    nye.forEach((n, i) => {
      if (n.x.type === 'overskrift') {
        if (i === 0 && sidste === enkel(n.x.tekst)) return;
        ud.push(n.x);
        return;
      }
      const tvilling = gamle.find((o) => o.x.type === 'vare' && o.id === n.id && (!o.g || !n.g || o.g === n.g));
      ud.push(tvilling ? { ...n.x, tvivl: { slags: 'dobbelt', tekst: 'Står også på et andet billede. Er det den samme?' } } : n.x);
    });
  }
  return ud;
}

function laengsteFaelles(a, b, ens) {
  const T = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) T[i][j] = ens(a[i], b[j]) ? T[i + 1][j + 1] + 1 : Math.max(T[i + 1][j], T[i][j + 1]);
  const par = [];
  for (let i = 0, j = 0; i < a.length && j < b.length;) {
    if (ens(a[i], b[j])) par.push([i++, j++]);
    else if (T[i + 1][j] >= T[i][j + 1]) i++; else j++;
  }
  return par;
}

function samlTrin(dele) {
  const foerste = (d) => { const t = d.trin.find((x) => x.nr); return t ? t.nr : null; };
  const med = dele.filter((d) => d.trin.length);
  if (med.every(foerste)) med.sort((a, b) => foerste(a) - foerste(b));
  const ud = [];
  for (const d of med) {
    let g = null;
    for (const x of d.trin) { if (x.type === 'overskrift') g = x.tekst; x.g = g; }
  }
  for (const d of med) for (const x of d.trin) {
    // Samme sætning under to forskellige overskrifter er to trin.
    const andre = ud.filter((o) => o.del !== x.del && o.type === x.type && (!o.g || !x.g || ligner(o.g, x.g)));
    if (x.type === 'overskrift') {
      if (andre.some((o) => ligner(o.tekst, x.tekst))) continue;
    } else {
      const ens = andre.find((o) => ligner(o.tekst, x.tekst));
      if (ens && ens.nr && ens.nr === x.nr && enkel(ens.tekst) === enkel(x.tekst)) continue;
      if (ens && enkel(x.tekst).length >= 15) x.tvivl = { slags: 'dobbelt', tekst: 'Står også på et andet billede. Er det det samme trin?' };
    }
    ud.push(x);
  }
  return ud;
}

/* ---------- Ingredienser og fremgangsmåde skal passe sammen ---------- */

// Overskrifter, der ikke er navnet på en selvstændig ret. Dem skæres der aldrig i.
const RE_FAELLES = /^(til )?(server|servér|anret|nydes|ved siden af|tilbehør|samling|montering|bagning|stegning|forberedelse|tilberedning|klargøring|afslutning|dekor|finish|slut|sidst|øvrig|desuden|derudover|andet|diverse|hertil|dertil|ekstra|basisvarer|det skal du selv|evt|eventuel|generelt|sådan|dag \d|trin \d)/i;
const RE_DEL = /^(til )?(pynt|topping|drys|lag$|(kød|fisk)(et|en)?$|(hoved)?ret(ten)?$|grønt|grøntsager|krydderi|garnitur)|(rub|krydderi|krydderiblanding|krydderblanding|marinade|marinaden|lage|fyld|fyldet|topping|frosting|glasur|glasuren|crumble|drys|pynt)$/i;
// Dele, der hører til en ret, når trinnene nævner dem, også i "server med dressing".
const RE_TILRET = /(dressing|sovs|sauce|creme|coleslaw|dip|pesto)(en|n)?$/i;
const RE_HANDLING = /^(brun|kog|steg|bag|lav|skær|rør|pisk|bland|saml|forbered|tilbered|gør|læg|svits|damp|rist|grill|varm|hak|ælt|form|rul)\s+(\p{L}+\s+)*\p{L}+(en|et|ne)$/iu;
const FYLDORD = new Set('til og på med den det der som fra ved efter eller samt lidt frisk friske hakket hakkede finthakket revet brune hvide røde grønne gule sorte store små stor lille mørk mørke lys lyse tørret tørrede stødt fint groft ekstra gerne økologisk økologiske usaltet'.split(' '));
const BASIS = new Set('salt peber vand olie smør bagepapir'.split(' '));
export const stamme = (w) => { const f = TIL_FLERTAL.get(w) || w; return (f.length > 4 && !f.endsWith('ris') ? f.replace(/(erne|ene|ens|ets|en|et|er|ne|e|n|s)$/, '') : f).replace(/([^aeiouyæøå])\1$/, '$1'); };
const ordI = (t) => (t.toLowerCase().match(/\p{L}+/gu) || []).filter((w) => w.length >= 2 && !FYLDORD.has(w));
const sammeOrd = (a, b) => {
  const x = stamme(a), y = stamme(b);
  if (x === y) return true;
  const [k, l] = x.length <= y.length ? [x, y] : [y, x];
  return (k.length >= 4 && (l.startsWith(k) || l.endsWith(k))) || (k.length >= 6 && k.slice(0, 6) === l.slice(0, 6));
};
// Trinnene siger ofte "kødet", "løg" og "ris" om oksekød, rødløg og jasminris.
const KORTE = new Set(['kød', 'løg', 'ris', 'ost', 'mel', 'kål', 'fisk', 'nød', 'brød', 'olie']);
const naevner = (trinord, vare) => trinord.some((w) => vare.some((v) => sammeOrd(w, v) || (KORTE.has(stamme(w)) && stamme(v).endsWith(stamme(w)))));
// "Grøntsagerne" og "krydderierne" dækker alle varer af den slags.
const RE_SLAGS = [[/^grøn(t|tsag)/, 'Frugt og grønt'], [/^kryd/, 'Krydderier'], [/^(kød|fisk)/, 'Kød og fisk']];
const deler = (a, b) => a.some((x) => b.some((y) => sammeOrd(x, y)));

const ER_OVERSKRIFT = 'Er det en ingrediens? Hvis det er en overskrift, så fjern linjen.';

function grupper(raekker, erHoved = (x) => x.type === 'overskrift') {
  const ud = [{ titel: null, raekker: [] }];
  for (const x of raekker) {
    if (erHoved(x)) ud.push({ titel: x.tekst, hoved: x, raekker: [] });
    else ud[ud.length - 1].raekker.push(x);
  }
  return ud.filter((g) => g.titel !== null || g.raekker.length);
}

// Har en delret kun ingredienser eller kun fremgangsmåde, skæres den fra. Der sammenlignes hele delretter,
// for enkelte varer kan hedde noget forskelligt de to steder (tomatpuré og tomatkoncentrat).
// Bruges delrettens varer i andre trin, eller er noget andet uklart, bliver den.
function skaerTil(ingredienser, trin) {
  const saml = (G) => G.flatMap((g) => (g.hoved ? [g.hoved, ...g.raekker] : g.raekker));
  const passer = (a, b) => a.titel !== null && b.titel !== null && (ligner(a.titel, b.titel) || deler(ordI(a.titel), ordI(b.titel)));
  // En overskrift uden varer under sig er en rest. "SALT OG PEBER" er dog en vare.
  const medVarer = (g) => g.raekker.length || (harKendtOrd(g.titel) && !/(salat|sovs|sauce|brød|suppe|steg|mos|kage)$/i.test(g.titel)) || ordI(g.titel).every((w) => KENDTE_ORD.has(w) || BASIS.has(w));
  const alleT = grupper(trin), T = alleT.filter((g) => g.raekker.length);
  // "Ris" kan være både en vare og navnet på en delret. Her prøves den som navn.
  const I = grupper(ingredienser, (x) => x.type === 'overskrift' || (x.tvivl && x.tvivl.tekst === ER_OVERSKRIFT)).filter((g) => (g.hoved && g.hoved.type === 'vare') || medVarer(g));

  const faelles = (g) => g.titel === null || RE_FAELLES.test(g.titel);
  const fast = (g) => faelles(g) || RE_DEL.test(g.titel);
  const parI = I.filter((a) => T.some((b) => passer(a, b)));
  const parT = T.filter((b) => I.some((a) => passer(a, b)));
  const navneord = (g) => g.raekker.map((x) => ordI(laesVare(x.tekst).navn)).filter((o) => o.length);
  const saetninger = trin.flatMap((x) => x.tekst.split(/[.!?]\s+/));
  const trinord = saetninger.flatMap(ordI);
  // Hovedretten kan stå uden overskrift begge steder.
  const hoved = I.find((g) => g.titel === null);
  const udenNavn = !parI.length && !!hoved && T.some((g) => g.titel === null) && navneord(hoved).some((v) => deler(v, trinord));
  // Først når mindst én delret findes begge steder, er overskrifterne navne på delretter begge steder.
  if (!parI.length && !udenNavn) return [saml(I), trin];

  const varer = I.flatMap(navneord);
  const slags = (g) => new Set(g.raekker.map((x) => { const v = laesVare(x.tekst); return findAfdeling(v.navn, v.enhed, v.note); }));
  const alleSlags = new Set(I.flatMap((g) => [...slags(g)]));
  const slagsord = (w) => RE_SLAGS.find(([re]) => re.test(w));
  // Kan trinnene handle om en del af listen, der ikke er fundet et trin til, skal der mere til at skære dem fra.
  const ledig = I.some((g) => g.raekker.length && !parI.includes(g) && !RE_FAELLES.test(g.titel || ''));
  const fremmed = (g) => {
    const mad = [...new Set(g.raekker.flatMap((x) => ordI(x.tekst)).filter((w) => !BASIS.has(w) && (harMadord(w) || slagsord(w))))];
    const ukendte = mad.filter((w) => !varer.some((v) => naevner([w], v)) && !(slagsord(w) && alleSlags.has(slagsord(w)[1])));
    // "Kartofler" over trinnene er selv en vare, der mangler på listen.
    const navn = !RE_TILRET.test(g.titel) && ordI(g.titel).some((w) => harMadord(w) && !varer.some((v) => naevner([w], v)));
    const samler = g.raekker.some((x) => /\bdet hele\b/i.test(x.tekst));
    return ukendte.length >= (navn && !samler ? 0 : 2) && ukendte.length >= (ledig ? 0.75 : 0.5) * mad.length;
  };
  const beholdT = alleT.filter((g) => !g.raekker.length || parT.includes(g) || fast(g) || RE_HANDLING.test(g.titel) || !fremmed(g));
  // Et trin under et andet navn kan høre til en delret, der ikke er fundet et trin til.
  const uafklaret = beholdT.some((g) => g.raekker.length && !parT.includes(g) && !faelles(g));

  const kendte = I.filter((g) => parI.includes(g) || fast(g)).flatMap(navneord);
  const brugt = (g) => {
    const titel = ordI(g.titel);
    // "Hæld dressingen over" betyder, at delen bruges. "Server med rødkålssalat" gør ikke.
    const naevnt = (s) => ordI(s).some((w) => titel.some((o) => stamme(o) === stamme(w) || (w.length >= 5 && !harMadord(w) && w.slice(0, 5) === o.slice(0, 5)) || (RE_TILRET.test(w) && RE_TILRET.test(o) && sammeOrd(o, w))));
    // "Server med ris" er nok, når delen kun er risene selv.
    const raavare = navneord(g).every((v) => v.some((w) => BASIS.has(w)) || naevner(titel, v));
    const foerServering = (s) => (/serveres|tilbehør/i.test(s) ? '' : s.split(/server|servér|anret/i)[0]);
    if (saetninger.some((s) => naevnt(RE_TILRET.test(g.titel) || raavare ? s : foerServering(s)))) return true;
    if (navneord(g).every((v) => v.some((w) => BASIS.has(w) || w === 'sukker' || w === 'mel'))) return true;
    const kendteSlags = new Set(I.filter((o) => o !== g && (parI.includes(o) || fast(o))).flatMap((o) => [...slags(o)]));
    if (trinord.some((w) => slagsord(w) && slags(g).has(slagsord(w)[1]) && !kendteSlags.has(slagsord(w)[1]))) return true;
    const egne = navneord(g).filter((v) => !kendte.some((k) => deler(v, k)));
    if (!egne.length) return false;
    const ord = trinord.filter((w) => !titel.some((o) => sammeOrd(o, w) && w.length >= o.length) && !kendte.some((k) => deler([w], k)));
    return egne.filter((v) => naevner(ord, v)).length >= (udenNavn ? 1 : Math.max(1, 0.4 * egne.length));
  };
  const beholdI = I.filter((g) => parI.includes(g) || fast(g) || uafklaret || (g.hoved.type === 'vare' && g.raekker.length < 2 && !deler(ordI(g.titel), navneord(g).flat())) || brugt(g));
  // Et navn, der også står over trinnene, er en overskrift.
  for (const g of parI) if (g.hoved.type === 'vare') g.hoved = { ...g.hoved, type: 'overskrift', tvivl: undefined };
  return [saml(beholdI), saml(beholdT)];
}

/* ---------- Flere retter på billederne bliver til hver sin opskrift ---------- */

// Dele af en ret er ikke retter i sig selv. De følger med den ret, de står under.
const RE_RETDEL = /(dej|bund|bunde|fyld|creme|glasur|frosting|topping|ganache|^mousse|gelé|sirup|flødeskum|marengs|krymmel|spejl|remonce|panering|dressing|lage|crumble|drys|pynt|garniture|vinaigrette|fars|kødmasse|låg|croutoner)(en|et|n|erne|ne)?$/i;
const RE_SOVSNAVN = /(bearnaise|hollandaise|remoulade|tzatziki|mayo|mayonnaise|aioli|gravy|salsa|salsa verde|relish|raita|hummus|chimichurri|yoghurt|smør)$/i;
const RE_KRYDRING = /^(marinade|rub|krydderier|krydderiblanding|krydderblanding)n?$/i;
const RE_RAAVARE = /^(\p{L}*ris|pasta|spaghetti|nudler|kartofler|bulgur|couscous|quinoa|brød|grønt|grøntsager)$/iu;
const erRaavare = (t) => RE_RAAVARE.test(t) || (!/^(rødkål|salat)$/i.test(t) && KENDTE_ORD.has(t.toLowerCase()) && findAfdeling(t, null) === 'Frugt og grønt');
const renTitel = (t) => t.replace(/^til\s+/i, '').replace(/[:.]+$/, '').trim();
const somNavn = (t) => { const r = renTitel(t), n = r === r.toUpperCase() ? r.toLowerCase() : r; return n.charAt(0).toUpperCase() + n.slice(1); };

export function delRetter(k) {
  const I = grupper(k.ingredienser), T = grupper(k.trin);
  const erRet = (g) => g.titel !== null && g.raekker.length > 0 && !RE_FAELLES.test(g.titel) && (!RE_DEL.test(g.titel) || /^(kød|fisk)/i.test(g.titel)) && !RE_HANDLING.test(g.titel)
    && !RE_RETDEL.test(renTitel(g.titel)) && !RE_KRYDRING.test(renTitel(g.titel)) && !erRaavare(renTitel(g.titel));
  const ens = (a, b) => ligner(a, b) || deler(ordI(a), ordI(b));
  const findes = (G) => G.some((g) => g.raekker.length);
  if (!findes(I) && !findes(T)) return [k];
  // En ret skal have både ingredienser og fremgangsmåde, medmindre kun den ene del er på billederne.
  const [A, B] = findes(I) ? [I, T] : [T, I];
  const par = new Map();
  // Hovedretten kan stå først uden overskrift.
  const [a0, b0] = [A[0], B[0]];
  const uNavn = a0.titel === null && a0.raekker.length >= (A === I ? 2 : 1) && (!findes(B) || b0.titel === null);
  if (uNavn && findes(B)) par.set(a0, b0);
  for (const g of A) if (g.titel !== null) {
    const fri = B.filter((b) => b.titel !== null && b.raekker.length && ![...par.values()].includes(b));
    const m = fri.find((b) => ligner(b.titel, g.titel)) || fri.find((b) => ens(b.titel, g.titel));
    if (m) par.set(g, m);
  }
  // Er der kun én tilbage hver sted, hører de sammen, f.eks. "Culotte" og "Kød".
  const restA = A.filter((g) => erRet(g) && !par.has(g)), restB = B.filter((g) => erRet(g) && ![...par.values()].includes(g));
  if (restA.length === 1 && restB.length === 1) par.set(restA[0], restB[0]);
  const retter = A.filter((g) => (erRet(g) || (uNavn && g === a0)) && (!findes(B) || par.has(g))).map((g) => ({ g, m: par.get(g) }));
  // Begynder opskriften med en dej, en bund eller andet, der ikke er en ret, er det hele én ret.
  const foerst = A.indexOf(retter[0] && retter[0].g);
  if (foerst < 0 || A.slice(0, foerst).some((g) => g.titel !== null && !RE_FAELLES.test(g.titel) && !RE_KRYDRING.test(renTitel(g.titel)))) return [k];
  const navnPaa = ({ g, m }) => (g.titel === null ? k.navn : somNavn(m && g.titel === g.titel.toUpperCase() ? m.titel : g.titel));
  const uden = (G) => G.flatMap((g) => (g.hoved && !g.erNavn ? [g.hoved, ...g.raekker] : g.raekker));

  // Kommes den ene ret i den anden, f.eks. "Vend kødbollerne i sovsen", er de dele af samme ret. Det samme gælder,
  // når de samles til sidst. "Hæld sovsen over stegen" og "Mens stegen er i ovnen" tæller ikke.
  const navneord = (r) => (r.g.titel === null ? '' : ordI(renTitel(r.g.titel)).pop() || '');
  const er = (w, r) => stamme(w).length >= 3 && navneord(r) !== '' && [navneord(r), stamme(navneord(r))].some((o) => o.endsWith(stamme(w)));
  const naevnt = (t, r) => ordI(t).some((w) => (/(en|et|ne)$/.test(w) || w.length >= 7) && er(w, r));
  const trinGruppe = (r) => (A === T ? r.g : r.m);
  const samles = (t) => {
    const egen = retter.find((r) => trinGruppe(r) === t);
    const dele = t.raekker.flatMap((x) => x.tekst.split(/[.!?]\s+/)).filter((x) => !/server|servér|anret|tilbehør/i.test(x))
      .map((x) => x.replace(/\b(i?mens|når|til)\b[^,]*/gi, '').replace(/\bfra \p{L}+/giu, ''));
    if (!egen && t.titel !== null) return !/^(til )?(server|servér|anret|tilbehør)/i.test(t.titel) && retter.filter((r) => dele.some((x) => naevnt(x, r))).length > 1;
    return dele.some((x) => {
      const andre = retter.filter((r) => r !== egen);
      const nedI = [...x.matchAll(/(?<!\p{L})i (?:(?:den|det|de) )?(?:\p{L}+e )?(\p{L}+)/giu)].map((m) => m[1].toLowerCase());
      // "Vend kødet i sovsen" samler retterne. "Brug skyen i sovsen" gør ikke.
      const egneVarer = egen && I.filter((g) => g === egen.g || g === egen.m).flatMap((g) => g.raekker.map((v) => ordI(laesVare(v.tekst).navn).filter((w) => !BASIS.has(w))));
      const egetMed = () => !/(sky|skyen|fond|fonden|væde|væden|saft|saften|fedt|fedtet)(?!\p{L})/iu.test(x) && ordI(x).some((w) => er(w, egen) || egneVarer.some((v) => naevner([w], v)));
      if (egen && andre.some((r) => nedI.some((w) => er(w, r))) && egetMed()) return true;
      const egenNaevnt = !!egen && nedI.some((w) => er(w, egen));
      const tilSidst = /(?<!\p{L})(vend|læg|kom|rør|bland)(?!\p{L}).*(?<!\p{L})i(?=,|[.]?\s*$)/iu.test(x);
      return (egenNaevnt || tilSidst) && andre.some((r) => ordI(x).some((w) => er(w, r)));
    });
  };
  const sammen = retter.length > 1 && T.some(samles);
  if (retter.length === 1 || sammen) {
    if (k.navn || retter.length > 1 || retter[0].g.titel === null || RE_TILRET.test(retter[0].g.titel)) return [k];
    const [r] = retter;
    for (const g of [r.g, r.m]) if (g) g.erNavn = true;
    return [{ ...k, navn: navnPaa(r), ingredienser: uden(I), trin: uden(T) }];
  }

  // Alt andet følger med den ret, det står under. Står det før den første ret, hører det til den.
  // Kartofler og andet tilbehør hører ikke til en sovs, så den kan laves alene.
  const ejer = new Map();
  retter.forEach((r, i) => { for (const g of [r.g, r.m]) if (g) { ejer.set(g, i); g.erNavn = true; } });
  const sovs = (i) => retter[i].g.titel !== null && (RE_TILRET.test(renTitel(retter[i].g.titel)) || RE_SOVSNAVN.test(retter[i].g.titel));
  for (const G of [A, B]) {
    let nu = 0, udenSovs = 0;
    for (const g of G) {
      if (ejer.has(g)) { nu = ejer.get(g); if (!sovs(nu)) udenSovs = nu; continue; }
      const a = G === B ? A.find((x) => par.get(x) === g) : null;
      ejer.set(g, a ? ejer.get(a) : g.titel !== null && RE_RETDEL.test(renTitel(g.titel)) ? nu : udenSovs);
    }
  }
  return retter.map((r, i) => ({ ...k, navn: navnPaa(r), ingredienser: uden(I.filter((g) => ejer.get(g) === i)), trin: uden(T.filter((g) => ejer.get(g) === i)) }));
}

// billeder: [{ bredde, hoejde, linjer: [{ tekst, konf, x0, y0, y1, portioner? }] }]
export const lavKladde = (billeder) => samlDele(samlBilleder(billeder).map((d, i, alle) => tolkDel(d, i, alle)));

// Som lavKladde, men med én kladde for hver ret på billederne.
export function lavKladder(billeder) {
  const dele = samlBilleder(billeder).map((d, i, alle) => tolkDel(d, i, alle));
  // Har billederne hver sit navn og hver sine ingredienser og trin, er det hele opskrifter hver for sig.
  const hold = [];
  for (const d of dele.filter((x) => x.navn)) {
    // "Glasur" på sit eget billede følger med kagen. "Brownie med frosting" er en hel opskrift.
    const m = d.navn.match(RE_RETDEL);
    const h = hold.find((x) => ligner(x.navn, d.navn)) || (m && m.index === 0 ? hold[hold.length - 1] : null);
    if (h) h.dele.push(d); else hold.push({ navn: d.navn, dele: [d] });
  }
  const hele = hold.length > 1 && hold.every((h) => h.dele.some((d) => d.ingredienser.some((x) => x.type === 'vare')) && h.dele.some((d) => d.trin.some((x) => x.type === 'trin')));
  if (hele) for (const d of dele.filter((x) => !x.navn)) {
    // Et billede uden navn hører til den opskrift, hvor trinnenes numre fortsætter. Ellers spørges der.
    const nr = (d.trin.find((x) => x.nr) || {}).nr;
    const passer = hold.filter((h) => nr > 1 && Math.max(...h.dele.flatMap((o) => o.trin.map((x) => x.nr || 0))) === nr - 1);
    const h = passer.length === 1 ? passer[0] : hold[Math.max(0, hold.findLastIndex((o) => dele.indexOf(o.dele[0]) < dele.indexOf(d)))];
    if (passer.length !== 1) for (const x of [d.ingredienser[0], d.trin[0]]) if (x && !x.tvivl) x.tvivl = { slags: 'laest', tekst: 'Hører denne linje med i opskriften?' };
    h.dele.push(d);
  }
  return (hele ? hold.map((h) => h.dele) : [dele]).flatMap((x) => delRetter(samlDele(x)));
}

function samlDele(dele) {
  const p = dele.find((d) => d.portioner);
  const navn = (dele.find((d) => d.navn) || { navn: '' }).navn;
  const rens = ({ type, tekst, tvivl }) => (tvivl ? { type, tekst, tvivl } : { type, tekst });
  const [ingredienser, trin] = skaerTil(samlIngredienser(dele), samlTrin(dele));
  return {
    navn,
    portioner: p ? p.portioner : null,
    tjekPortioner: !!(p && p.tjekPortioner) || new Set(dele.map((d) => d.portioner).filter(Boolean)).size > 1,
    ingredienser: ingredienser.map(rens),
    trin: trin.map(rens),
  };
}

/* ---------- Backup ---------- */

const indhold = (o) => JSON.stringify([o.navn.replace(/ \(fra backup\)$/, ''), o.portioner, o.ingredienser.map((x) => [x.type, x.tekst]), o.trin.map((x) => [x.type, x.tekst])]);

// "nemlig" er de huskede valg af varer. Ældre backupfiler har dem ikke.
export function lavBackup(opskrifter, nemlig = {}, nu = new Date()) {
  return JSON.stringify({ app: 'mad-opskrifter', version: 1, gemt: nu.toISOString(), opskrifter, nemlig }, null, 1);
}

// Overskriver aldrig: findes opskriften i en anden udgave, kommer backuppens ind ved siden af.
export function laesBackup(tekst, eksisterende, nytId) {
  let d;
  try { d = JSON.parse(tekst); } catch { throw new Error('Filen kan ikke læses som en backup.'); }
  if (!d || d.app !== 'mad-opskrifter' || !Array.isArray(d.opskrifter)) throw new Error('Filen er ikke en backup fra denne app.');
  if (d.version !== 1) throw new Error('Backuppen er lavet af en nyere udgave af appen.');
  const raekker = (l, typer) => {
    if (!Array.isArray(l)) throw new Error('Backupfilen er beskadiget.');
    return l.map((x) => {
      if (!x || !typer.includes(x.type) || typeof x.tekst !== 'string') throw new Error('Backupfilen er beskadiget.');
      return { type: x.type, tekst: x.tekst };
    });
  };
  const alle = d.opskrifter.map((o) => {
    if (!o || typeof o.navn !== 'string' || !(o.portioner > 0)) throw new Error('Backupfilen er beskadiget.');
    return { id: typeof o.id === 'string' && o.id ? o.id : nytId(), navn: o.navn, portioner: +o.portioner, ingredienser: raekker(o.ingredienser, ['vare', 'overskrift']), trin: raekker(o.trin, ['trin', 'overskrift']) };
  });
  const nemlig = {};
  if (d.nemlig !== undefined) {
    if (!d.nemlig || typeof d.nemlig !== 'object' || Array.isArray(d.nemlig)) throw new Error('Backupfilen er beskadiget.');
    for (const [k, v] of Object.entries(d.nemlig)) {
      if (!v || typeof v.id !== 'string' || !/^\d+$/.test(v.id) || typeof v.navn !== 'string' || typeof v.str !== 'string') throw new Error('Backupfilen er beskadiget.');
      Object.defineProperty(nemlig, k, { value: { id: v.id, navn: v.navn, str: v.str }, enumerable: true, configurable: true, writable: true });
    }
  }
  const kendt = new Set(eksisterende.map(indhold)), ider = new Set(eksisterende.map((o) => o.id));
  const nye = [];
  for (const o of alle) {
    if (kendt.has(indhold(o))) continue;
    kendt.add(indhold(o));
    if (ider.has(o.id)) { o.id = nytId(); o.navn = o.navn.replace(/ \(fra backup\)$/, '') + ' (fra backup)'; }
    ider.add(o.id);
    nye.push(o);
  }
  return { nye, uaendrede: alle.length - nye.length, nemlig };
}
