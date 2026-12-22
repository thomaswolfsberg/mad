// Tekstlæsning på telefonen. Billederne forlader aldrig telefonen.
import { laesPortioner, harMaengde } from './kerne.js';

function hentMotor() {
  if (window.Tesseract) return Promise.resolve();
  return new Promise((ok, fejl) => {
    const s = document.createElement('script');
    s.src = 'vendor/tesseract.min.js';
    s.onload = ok;
    s.onerror = () => { s.remove(); fejl(new Error('Tekstlæseren kunne ikke hentes. Tjek din internetforbindelse, og prøv igen.')); };
    document.head.append(s);
  });
}

const TALHOEJDE = 45; // pixel; den højde, hvor enkelte cifre læses bedst

// Tegner ét udsnit på et stykke ensfarvet baggrund, så et enkelt ciffer kan læses for sig selv.
async function laesCifre(worker, kilde, b, baggrund) {
  const s = TALHOEJDE / (b.y1 - b.y0), kant = 40;
  const w = (b.x1 - b.x0) * s, h = TALHOEJDE;
  const c = document.createElement('canvas');
  c.width = Math.ceil(w + 2 * kant);
  c.height = h + 2 * kant;
  const g = c.getContext('2d');
  g.fillStyle = baggrund;
  g.fillRect(0, 0, c.width, c.height);
  g.drawImage(kilde, b.x0, b.y0, b.x1 - b.x0, b.y1 - b.y0, kant, kant, w, h);
  await worker.setParameters({ tessedit_pageseg_mode: '10', tessedit_char_whitelist: '0123456789' });
  const { data } = await worker.recognize(c);
  await worker.setParameters({ tessedit_pageseg_mode: '4', tessedit_char_whitelist: '' });
  const t = data.text.trim();
  return /^\d{1,2}$/.test(t) && data.confidence >= 70 ? t : null;
}

// Et tal i en runde knap ved siden af "Portioner" læses dårligt i linjen. Læs det igen for sig selv.
async function laesPortionstal(worker, billede, ord) {
  const fund = [];
  for (const w of ord) {
    const h = w.bbox.y1 - w.bbox.y0;
    if (/\p{L}{3}/u.test(w.text) || h <= 8) continue;
    const luft = Math.round(h * 0.1);
    const b = { x0: w.bbox.x0 - luft, x1: w.bbox.x1 + luft, y0: w.bbox.y0 - luft, y1: w.bbox.y1 + luft };
    const { baggrund } = figurer(billede, b);
    const t = await laesCifre(worker, billede, b, baggrund);
    if (t && +t > 0) fund.push(+t);
  }
  return fund.length === 1 ? fund[0] : null;
}

// Finder de sammenhængende figurer (cifre, streger) i et udsnit af billedet.
function figurer(billede, b) {
  const w = b.x1 - b.x0, h = b.y1 - b.y0;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(billede, b.x0, b.y0, w, h, 0, 0, w, h);
  const { data } = g.getImageData(0, 0, w, h);
  const lys = new Float32Array(w * h);
  let min = 255, max = 0;
  for (let i = 0; i < lys.length; i++) {
    lys[i] = 0.3 * data[4 * i] + 0.59 * data[4 * i + 1] + 0.11 * data[4 * i + 2];
    min = Math.min(min, lys[i]);
    max = Math.max(max, lys[i]);
  }
  const bund = lys[0];
  const blaek = (i) => Math.abs(lys[i] - bund) > 0.45 * (max - min);
  const set = new Uint8Array(w * h);
  const ud = [];
  for (let start = 0; start < lys.length; start++) {
    if (set[start] || !blaek(start)) continue;
    const f = { x0: w, x1: 0, y0: h, y1: 0 };
    const stak = [start];
    set[start] = 1;
    while (stak.length) {
      const i = stak.pop(), x = i % w, y = (i - x) / w;
      f.x0 = Math.min(f.x0, x); f.x1 = Math.max(f.x1, x + 1);
      f.y0 = Math.min(f.y0, y); f.y1 = Math.max(f.y1, y + 1);
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx, ny = y + dy, n = ny * w + nx;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h || set[n] || !blaek(n)) continue;
        set[n] = 1;
        stak.push(n);
      }
    }
    ud.push(f);
  }
  return { figurer: ud.sort((p, q) => p.x0 - q.x0), kilde: c, baggrund: `rgb(${data[0]},${data[1]},${data[2]})` };
}

const BROEKER = { '1/2': '½', '1/4': '¼', '3/4': '¾', '1/3': '⅓', '2/3': '⅔', '1/8': '⅛' };

// Tekstlæseren kender ikke tegnene ½, ¼ og ¾ og gætter på noget andet, f.eks. 2½ -> 21.
// Derfor findes brøker på formen: et lille ciffer foroven, en skråstreg og et lille ciffer forneden.
async function findBroek(worker, billede, linje, ord) {
  const foran = [];
  for (const w of ord.slice(0, 4)) {
    if (/^\p{L}{2,}\.?$/u.test(w.text) && w.confidence >= 60) break;
    foran.push(w);
  }
  if (!foran.length) return;
  const b = { x0: Math.max(0, foran[0].bbox.x0 - 4), x1: Math.min(billede.width, foran[foran.length - 1].bbox.x1 + 4), y0: Math.max(0, linje.y0 - 4), y1: Math.min(billede.height, linje.y1 + 4) };
  if (b.x1 - b.x0 < 6 || b.y1 - b.y0 < 12) return;
  const { figurer: f, kilde, baggrund } = figurer(billede, b);
  if (!f.length) return;
  const hoej = (x) => x.y1 - x.y0;
  const H = Math.max(...f.map(hoej));
  const top = Math.min(...f.filter((x) => hoej(x) > 0.9 * H).map((x) => x.y0));
  const lille = (x) => hoej(x) >= 0.35 * H && hoej(x) <= 0.72 * H;
  let taeller = null, naevner = null;
  for (const o of f) {
    if (!lille(o) || o.y0 > top + 0.15 * H || o.y1 > top + 0.8 * H) continue;
    const n = f.find((x) => x !== o && lille(x) && x.y1 >= top + 0.85 * H && x.y0 >= top + 0.25 * H && x.x0 > o.x0 && x.x0 - o.x0 < 1.3 * H);
    if (n && f.some((x) => x !== o && x !== n && hoej(x) >= 0.7 * H && x.x0 < n.x1 && x.x1 > o.x0)) { taeller = o; naevner = n; break; }
  }
  const midt = (x) => (x.x0 + x.x1) / 2 + b.x0;
  if (!taeller) {
    // Cifre og skråstreg kan være vokset sammen til én bred figur. Et ciffer er aldrig så bredt.
    const bred = f.find((x) => hoej(x) > 0.85 * H && x.x1 - x.x0 > 0.85 * H);
    const w = bred && foran.find((o) => o.bbox.x0 <= midt(bred) && o.bbox.x1 >= midt(bred));
    if (w && !/\p{L}{2}/u.test(w.text)) linje.broek = 'ukendt';
    return;
  }
  linje.broek = 'ukendt';
  const nr = foran.findIndex((o) => o.bbox.x0 - 6 <= midt(taeller) && o.bbox.x1 + 6 >= midt(naevner));
  if (nr < 0 || /\p{L}{2}/u.test(foran[nr].text)) return;
  const t = await laesCifre(worker, kilde, taeller, baggrund);
  const n = await laesCifre(worker, kilde, naevner, baggrund);
  const tegn = BROEKER[`${t}/${n}`];
  if (!tegn) return;
  const hele = f.filter((x) => hoej(x) > 0.85 * H && x.x1 <= taeller.x0 + 1 && x.x0 + b.x0 >= foran[nr].bbox.x0 - 3);
  let tal = '';
  if (hele.length) {
    tal = await laesCifre(worker, kilde, { x0: hele[0].x0, x1: hele[hele.length - 1].x1, y0: Math.min(...hele.map((x) => x.y0)), y1: Math.max(...hele.map((x) => x.y1)) }, baggrund);
    if (!tal) return;
  }
  linje.tekst = [...ord.slice(0, nr).map((o) => o.text), tal + tegn, ...ord.slice(nr + 1).map((o) => o.text)].join(' ');
  linje.broek = 'laest';
}

// To varer i hver sin kolonne læses som én linje. De kendes på et stort mellemrum før et nyt tal.
function delKolonner(l) {
  const h = l.bbox.y1 - l.bbox.y0;
  const nr = l.words.findIndex((w, i) => i > 0 && w.bbox.x0 - l.words[i - 1].bbox.x1 > 1.5 * h && /^[\d½¼¾]/.test(w.text) && harMaengde(l.words.slice(0, i).map((x) => x.text).join(' ')));
  if (nr < 0) return [l];
  const del = (words) => ({ ...l, words, bbox: { ...l.bbox, x0: words[0].bbox.x0, x1: words[words.length - 1].bbox.x1 } });
  return [del(l.words.slice(0, nr)), ...delKolonner(del(l.words.slice(nr)))];
}

export async function laesBilleder(filer, vis) {
  vis(0, 0);
  await hentMotor();
  let nr = 0;
  const vendor = new URL('vendor', location.href).href;
  const start = window.Tesseract.createWorker('dan', 1, {
    workerPath: `${vendor}/worker.min.js`,
    corePath: vendor,
    langPath: vendor,
    workerBlobURL: false,
    cacheMethod: 'none', // ellers bruges et fælles lager, som andre apps på adressen også kan bruge
    logger: (m) => { if (m.status === 'recognizing text' && nr) vis(nr, m.progress); },
    errorHandler: () => {},
  });
  const worker = await start.catch(() => { throw new Error('Tekstlæseren kunne ikke hentes. Tjek din internetforbindelse, og prøv igen.'); });
  try {
    const ud = [];
    for (const fil of filer) {
      let billede;
      try { billede = await createImageBitmap(fil); } catch { throw new Error(`"${fil.name}" kan ikke åbnes som billede.`); }
      await worker.setParameters({ tessedit_pageseg_mode: '4' });
      nr = ud.length + 1;
      vis(nr, 0);
      const { data } = await worker.recognize(fil, {}, { text: true, blocks: true });
      nr = 0;
      const linjer = [];
      for (const blok of data.blocks || []) for (const p of blok.paragraphs) for (const l of p.lines.flatMap(delKolonner)) {
        const { x0, y0, y1 } = l.bbox;
        let ord = l.words;
        // Et punkttegn foran varen læses ofte som et bogstav. Det kendes på, at det er lille.
        const p0 = ord[0] && ord[0].bbox, ph = p0 ? p0.y1 - p0.y0 : 0;
        if (ord.length > 1 && ord[0].text.length <= 2 && ph < 0.55 * (y1 - y0) && Math.abs(p0.x1 - p0.x0 - ph) < 0.5 * ph) ord = ord.slice(1);
        const linje = { tekst: ord.map((w) => w.text).join(' '), konf: l.confidence, x0: ord === l.words || !ord.length ? x0 : ord[0].bbox.x0, y0, y1 };
        // Punkterne i en menu står spredt ud over linjen.
        linje.spredt = ord.filter((w, i) => i > 0 && w.bbox.x0 - ord[i - 1].bbox.x1 > 1.5 * (y1 - y0)).length >= 2;
        if (/portioner|personer/i.test(linje.tekst) && linje.tekst.length < 40) {
          if (!laesPortioner(linje.tekst)) linje.portioner = await laesPortionstal(worker, billede, ord);
        } else if (linje.tekst.length < 70) await findBroek(worker, billede, linje, ord);
        linjer.push(linje);
      }
      ud.push({ bredde: billede.width, hoejde: billede.height, linjer });
      billede.close();
    }
    return ud;
  } finally {
    await worker.terminate();
  }
}
