// Data ligger kun i telefonens browser. Navnet er appens eget, så andre apps på samme adresse ikke berøres.
const NAVN = 'mad-opskrifter-data';
let db;

function aaben() {
  db ||= new Promise((ok, fejl) => {
    const r = indexedDB.open(NAVN, 1);
    r.onupgradeneeded = () => {
      r.result.createObjectStore('opskrifter', { keyPath: 'id' });
      r.result.createObjectStore('andet');
    };
    r.onsuccess = () => ok(r.result);
    r.onerror = () => fejl(r.error);
  });
  db.catch(() => { db = null; });
  return db;
}

async function koer(lager, art, gør) {
  const d = await aaben();
  return new Promise((ok, fejl) => {
    const t = d.transaction(lager, art);
    const r = gør(t.objectStore(lager));
    t.oncomplete = () => ok(r && r.result);
    t.onerror = t.onabort = () => fejl(t.error || new Error('Kunne ikke gemme.'));
  });
}

export const hentOpskrifter = () => koer('opskrifter', 'readonly', (s) => s.getAll());
export const gemOpskrifter = (liste) => koer('opskrifter', 'readwrite', (s) => { for (const o of liste) s.put(o); });
export const sletOpskrift = (id) => koer('opskrifter', 'readwrite', (s) => s.delete(id));
export const hent = (navn) => koer('andet', 'readonly', (s) => s.get(navn));
export const gem = (navn, vaerdi) => koer('andet', 'readwrite', (s) => (vaerdi === null ? s.delete(navn) : s.put(vaerdi, navn)));
