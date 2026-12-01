/* Enregistrement des contenus sur cet appareil (localStorage) et des photos (IndexedDB).
   En ligne, ce fichier sera remplacé par un petit stockage partagé pour que tous les clients voient
   les changements du commerçant. */
window.Magasin = (() => {
  const CLE = 'boulangerie-contenu-v2';
  const BASE = 'boulangerie-photos';
  const adresses = new Map();
  let base = null;

  const copie = (o) => JSON.parse(JSON.stringify(o));
  const estObjet = (o) => o !== null && typeof o === 'object' && !Array.isArray(o);

  // Les valeurs enregistrées l'emportent ; les nouveaux champs prennent la valeur de départ.
  function fusion(depart, sauve) {
    if (sauve === undefined) return depart;
    if (!estObjet(depart) || !estObjet(sauve)) return sauve;
    const r = {};
    for (const k of new Set([...Object.keys(depart), ...Object.keys(sauve)])) r[k] = fusion(depart[k], sauve[k]);
    return r;
  }

  function charger() {
    let sauve;
    try { sauve = JSON.parse(localStorage.getItem(CLE) || 'null') ?? undefined; } catch { sauve = undefined; }
    return fusion(copie(window.CONTENU_DEFAUT), sauve);
  }

  function enregistrer(contenu) {
    try { localStorage.setItem(CLE, JSON.stringify(contenu)); return true; } catch { return false; }
  }

  function ouvrir() {
    if (base) return base;
    base = new Promise((ok) => {
      try {
        const demande = indexedDB.open(BASE, 1);
        demande.onupgradeneeded = () => demande.result.createObjectStore('photos');
        demande.onsuccess = () => ok(demande.result);
        demande.onerror = () => ok(null);
      } catch { ok(null); }
    });
    return base;
  }

  async function transaction(mode, action) {
    const db = await ouvrir();
    if (!db) return null;
    return new Promise((ok) => {
      const t = db.transaction('photos', mode);
      const demande = action(t.objectStore('photos'));
      t.oncomplete = () => ok(demande?.result ?? true);
      t.onerror = t.onabort = () => ok(null);
    });
  }

  const enAdresse = (fichier) => new Promise((ok, non) => {
    const lecteur = new FileReader();
    lecteur.onload = () => ok(lecteur.result);
    lecteur.onerror = () => non(lecteur.error);
    lecteur.readAsDataURL(fichier);
  });

  // Réduit une photo de téléphone (plus légère) et la range ; renvoie la référence à garder.
  async function ajouterPhoto(fichier) {
    const image = await createImageBitmap(fichier, { imageOrientation: 'from-image' });
    const k = Math.min(1, 1280 / Math.max(image.width, image.height));
    const toile = document.createElement('canvas');
    toile.width = Math.round(image.width * k);
    toile.height = Math.round(image.height * k);
    toile.getContext('2d').drawImage(image, 0, 0, toile.width, toile.height);
    const petit = await new Promise((ok) => toile.toBlob(ok, 'image/webp', 0.84));
    const id = `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    const rangee = await transaction('readwrite', (s) => s.put(petit, id));
    return rangee ? `photo:${id}` : enAdresse(petit);
  }

  async function adresseImage(ref) {
    if (!ref || !ref.startsWith('photo:')) return ref;
    if (adresses.has(ref)) return adresses.get(ref);
    const fichier = await transaction('readonly', (s) => s.get(ref.slice(6)));
    if (!(fichier instanceof Blob)) return '';
    const adresse = URL.createObjectURL(fichier);
    adresses.set(ref, adresse);
    return adresse;
  }

  // Un seul fichier contenant les textes et les photos, pour passer d'un appareil à l'autre.
  // Tout ce qui porte une photo : les produits, le bloc « À la une » et la devanture.
  const porteurs = (c) => [...c.produits.map((p) => [p, 'image']), [c.alaune, 'image'], [c.commerce, 'photo']].filter(([o]) => o);

  async function exporter(contenu) {
    const c = copie(contenu);
    for (const [o, cle] of porteurs(c)) {
      if (o[cle]?.startsWith('photo:')) {
        const fichier = await transaction('readonly', (s) => s.get(o[cle].slice(6)));
        if (fichier instanceof Blob) o[cle] = await enAdresse(fichier);
      }
    }
    const lien = document.createElement('a');
    lien.href = URL.createObjectURL(new Blob([JSON.stringify(c, null, 2)], { type: 'application/json' }));
    lien.download = `contenu-${c.commerce.nom.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'boutique'}.json`;
    lien.click();
    setTimeout(() => URL.revokeObjectURL(lien.href), 4000);
  }

  async function importer(fichier) {
    const c = JSON.parse(await fichier.text());
    if (!c?.commerce || !Array.isArray(c.produits)) throw new Error('Ce fichier ne contient pas les contenus d’un site.');
    for (const [o, cle] of porteurs(c)) {
      if (o[cle]?.startsWith('data:')) o[cle] = await ajouterPhoto(await (await fetch(o[cle])).blob());
    }
    const complet = fusion(copie(window.CONTENU_DEFAUT), c);
    enregistrer(complet);
    return complet;
  }

  async function reinitialiser() {
    try { localStorage.removeItem(CLE); } catch { /* stockage refusé : rien à effacer */ }
    await transaction('readwrite', (s) => s.clear());
    return charger();
  }

  return { CLE, charger, enregistrer, ajouterPhoto, adresseImage, exporter, importer, reinitialiser };
})();
