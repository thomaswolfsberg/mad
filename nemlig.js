// Finder varer i det gemte katalog fra nemlig.com og laver linket, der lægger én pakke i kurven dér.
import { soegeord, laesVare, vareNoegle, noteNoegle, harMadord, stamme, findAfdeling } from './kerne.js';

export const kurvLink = (id) => `https://www.nemlig.com/basket?topup=external&skus=${encodeURIComponent(id)}-1`;

// Krydderurter købes friske i bundt eller potte, eller tørrede i krydderiglas.
const URTER = /^(?:persille|basilikum|koriander|dild|mynte|purløg|timian|oregano|rosmarin|merian|salvie|estragon)$/;
const OFTEST_FRISKE = /^(?:persille|basilikum|koriander|dild|mynte|purløg)$/;
function urt(navn, maengde, note) {
  const n = navn.toLowerCase().replace(/^(?:frisk|friske|tørret|hakket)\s+/, '');
  if (!URTER.test(n)) return '';
  const t = `${navn} ${maengde} ${note}`.toLowerCase();
  if (/tørre/.test(t)) return 'tørret';
  if (/frisk|stæng|stilk|bundt|bdt|kvist|blad|håndfuld|potte|\sg(?:\s|$)/.test(t)) return 'frisk';
  if (/tsk/.test(t)) return 'tørret';
  return OFTEST_FRISKE.test(n) ? 'frisk' : 'tørret';
}

// "salt og peber" er to varer og får hver sin knap.
export function dele(vare) {
  const navn = soegeord(vare.navn);
  const maengde = vare.egen ? vare.navn : vare.maengde || '';
  const note = (vare.egen ? laesVare(vare.navn).note : vare.note || '').split(', ').filter((n) => !/^(evt\.|ikke ganget op|tallet i teksten er ikke omregnet)$/.test(n)).join(', ');
  const to = navn.match(/^(\p{L}+)\s+(?:og|&)\s+(\p{L}+)$/iu);
  const flere = to && harMadord(to[1].toLowerCase()) && harMadord(to[2].toLowerCase()) ? [to[1], to[2]] : [navn.replace(/^(?:store?|stort|små|lille|mellemstore?|mellemstort)\s+(?=\p{L})/iu, '')];
  return flere.map((n) => {
    const slags = urt(n, maengde, note);
    const ekstra = noteNoegle(note, findAfdeling(n) === 'Frugt og grønt').replace(/,/g, ' ').split(' ').filter((w) => w && !(slags && /^(?:frisk|tørre)/.test(w))).join(' ');
    return { navn: n, ekstra, urt: slags, noegle: [vareNoegle(n), ekstra, slags].filter(Boolean).join('|') };
  });
}

const rens = (t) => t.toLowerCase().replace(/é|è|ê/g, 'e').replace(/î/g, 'i');
const ordI = (t) => rens(t).match(/\p{L}+/gu) || [];
const SMAA = /^(?:i|på|og|til|t|m|med|u|uden|af|fra|el|eller|a|à|en|et|øko|økologisk|økologiske|ca|stk|str|dansk|danske|god|gode|frisk|friske)$/;
// "i tern" og "i vand" siger, hvilken udgave af varen det er.
const UDGAVE = /\si\s(tern|skiver|strimler|vand|olie)(?!\p{L})/iu;

// Samme vare under et andet navn i butikken.
const ANDRE_NAVNE = {
  bladselleri: 'blegselleri', tomatkoncentrat: 'tomatpuré', maizena: 'majsstivelse', courgette: 'squash', zucchini: 'squash', soja: 'sojasauce', soya: 'sojasauce', soyasauce: 'sojasauce',
  balsamicoeddike: 'balsamico', gærterninger: 'gær', parmesan: 'parmigiano', svinekød: 'grisekød', vindruer: 'druer', persillerod: 'persillerødder', kyllingefilet: 'kyllingebrystfilet', kyllingebryst: 'kyllingebrystfilet', kyllingebryster: 'kyllingebrystfilet', bouillonterning: 'bouillon', bouillonterninger: 'bouillon', frosne: 'frost', frossen: 'frost', frossent: 'frost',
  valnøddekerner: 'valnødder', hasselnøddekerner: 'hasselnødder',
};
// Det, der normalt menes, når listen kun siger det brede ord.
const NORMALT = {
  salt: /^(?:salt m\. jod|fint bordsalt)/, olie: /^(?:rapsolie|solsikkeolie)/, løg: /^løg zittauer/, mel: /^hvedemel(?! (?:tipo|manitoba))/, peber: /^sort peber/, mælk: /^(?:letmælk|sødmælk|minimælk|skummetmælk).* 1 l/, fløde: /^piskefløde/, sukker: /^sukker(?! sticks)/, æg: /^æg /,
  chili: /^chili rød(?! øko\. .*tørret)/, kanel: /^kanel \(stødt/, eddike: /^lagereddike/, squash: /^courgette/, pasta: /^(?:penne|fusilli)(?! rigatoni)/, ris: /^(?:jasminris|basmatiris|parboiled ris|løse ris)/, svinemørbrad: /^mørbrad af gris/, kyllingebrystfilet: /^kyllingebrystfilet(?! i tern)/,
  feta: /^(?:fetaost|salatost i (?:tern|blok))/, torsk: /^torske(?:filet|loins)/, laks: /^(?:laksefilet m|lakseportioner)/, tun: /^tun i vand/, æble: /^æbler? (?!nektar)/, toastbrød: /^(?:hvede|fuldkorns)toast/, svampe: /^(?:svampemix|champignon )/, rødvin: /\/ rødvin$/, hvidvin: /\/ hvidvin$/, øl: /pilsner/,
  sødkartofler: /^søde kartofler/, bladpersille: /^persille bredbladet/, 'grønne bønner': /haricots verts/, skyr: /^skyr naturel/, yoghurt: /^yoghurt naturel/, mango: /^mango formodnet/, rejer: /^(?:grønlandske|koldt?vands|vann?amei ?)rejer/,
};
// Ord i butikkens navn, der gør varen til noget andet, når listen ikke nævner dem.
const ANDEN_VARE = /^(?:revet|revne|skiver|tern|pulver|granulat|stødt|tørret|tørrede|soltørrede|frosne?|frossen|syltede?|marinerede?|røget|røgede|snack|glaze|chips|mix|kryddermix|krydderimix|krydderi|blanding|sauce|dressing|dip|suppe|salat|juice|spray|smag|mindre|laktosefri|vegansk|thai|ketjap|manis|kuvert|mini|stænger|blommer|hvider|mos|creme|spread|dessert|drik|is|kiks|puré|pesto|marinade)$/;

// De varer i kataloget, der bedst svarer til varen på listen. "taet" er falsk, når et ord på listen ikke passer.
export function forslag(del, varer) {
  const uden = rens(del.navn).split(/\s(?:i|på|til|med|m\.|uden|fra)\s/)[0];
  const byt = (w) => rens(Object.hasOwn(ANDRE_NAVNE, w) ? ANDRE_NAVNE[w] : w);
  let soegt = ordI(uden).filter((w) => !SMAA.test(w)).map(byt);
  if (!soegt.length) soegt = ordI(del.navn).map(byt);
  if (!soegt.length) return { taet: false, varer: [] };
  // Selve varen er normalt det sidste ord: "hakkede tomater", "mørk sirup".
  const hoved = [...soegt].reverse().find((w) => harMadord(w)) || soegt[soegt.length - 1];
  const udgave = rens(del.navn).match(UDGAVE);
  const andre = [...soegt.filter((w) => w !== hoved), ...(udgave ? [udgave[1]] : []), ...ordI(del.ekstra).filter((w) => !SMAA.test(w))];
  const ens = (a, b) => a === b || stamme(a) === stamme(b);
  const vane = NORMALT[Object.keys(NORMALT).find((n) => n === soegt.join(' ') || (soegt.length === 1 && ens(n, hoved)))];
  const point = [];
  varer.forEach((v, nr) => {
    const [, navn, str] = v;
    // Det efter "m." og "i" er tilbehør: "Kålsalat m. gulerødder" er ikke gulerødder.
    const kerne = ordI(rens(navn).split(/\s(?:[mtu]\.\s?|(?:m|i|på|til|med|uden|fra)\s)(?=\S)/)[0]).filter((w) => !SMAA.test(w));
    const alle = ordI(`${navn} ${str}`.replace(/grøn balance/i, ''));
    if (!kerne.length) return;
    const normalt = vane && vane.test(rens(`${navn} / ${str}`));
    // Butikken deler nogle ord: "Iceberg salat", "Jasmin Ris".
    const samlet = kerne.some((w, i) => i && ens(kerne[i - 1] + w, hoved));
    let p;
    if (samlet || normalt || kerne.some((w) => ens(w, hoved))) p = 100;
    else if (kerne.some((w) => hoved.length >= 3 && w.length >= hoved.length + 3 && w.endsWith(hoved)) && !/ (?:rødvin|hvidvin)$/.test(str)) p = 62;
    else return;
    let mangler = 0;
    for (const w of andre) {
      if (normalt && soegt.includes(w)) continue;
      if (alle.some((x) => ens(x, w) || (w.length >= 5 && x.startsWith(w.slice(0, 5))))) p += 15;
      else mangler++;
    }
    p -= mangler * 20;
    if (!samlet) for (const w of ordI(navn)) if (!SMAA.test(w) && !ens(w, hoved) && !soegt.some((s) => ens(s, w) || w.endsWith(s))) p -= ANDEN_VARE.test(w) && !andre.some((x) => ens(x, w)) ? 25 : harMadord(w) ? 18 : 5;
    if (normalt) p = 120;
    // Friske urter står uden mærke ("50 g", "1 bdt.") eller som potte ("10,5 cm pt.").
    if (del.urt) p += (/pt\.?$|bdt|^\d+ g$/.test(str) ? 'frisk' : 'tørret') === del.urt ? 10 : -30;
    if (/spray|kværn/i.test(str)) p -= 8;
    if (/frost/i.test(str) && !soegt.includes('frost')) p -= 8;
    if (/øko/i.test(navn)) p -= 2;
    point.push({ v, p, mangler, nr });
  });
  const gode = point.filter((x) => x.p >= 40).sort((a, b) => b.p - a.p || a.nr - b.nr);
  const taet = gode.filter((x) => !x.mangler);
  // Findes varen ikke skåret ud, er den hele vare det rigtige: "sødkartofler i tern".
  if (!taet.length && udgave && /tern|skiver|strimler/.test(udgave[1])) return forslag({ ...del, navn: rens(del.navn).replace(UDGAVE, '') }, varer);
  return { taet: taet.length > 0, varer: (taet.length ? [...taet, ...gode.filter((x) => x.mangler)] : gode).slice(0, 8).map((x) => x.v) };
}
