/* Affichage du site à partir des contenus : textes, roue et liste des produits, « À la une »,
   horaires, réservation par SMS, carte à scanner. Les animations sont dans mouvement.js.
   L'Espace boulanger (gestion.js) modifie les contenus puis appelle Site.remplacer(). */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const racine = document.documentElement;
  const calme = racine.classList.contains('calme');
  const JOURS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];
  const TEINTES = ['#3d1d0c', '#2e1f0b', '#1c1a14', '#3c1510', '#241408', '#35230a', '#1d2016', '#2e1219'];
  const CLE_PANIER = 'boulangerie-panier-v2';
  const euros = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' });
  const prix = (n) => euros.format(Number(n) || 0);
  const inter = (t) => { const d = String(t).replace(/[^\d+]/g, ''); return d.startsWith('+') ? d : d.startsWith('0') ? `+33${d.slice(1)}` : d; };
  const mouvement = () => window.Mouvement;

  function el(balise, attributs = {}, ...enfants) {
    const n = document.createElement(balise);
    for (const [k, v] of Object.entries(attributs)) {
      if (v === false || v === null || v === undefined) continue;
      if (k === 'class') n.className = v;
      else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
      else if (k === 'style') n.style.cssText = v;
      else n.setAttribute(k, v === true ? '' : v);
    }
    n.append(...enfants.flat(3).filter((e) => e !== null && e !== undefined && e !== false && e !== ''));
    return n;
  }
  // Un titre découpé mot par mot, pour l'apparition ; le texte reste lisible tel quel.
  const mots = (texte) => String(texte).split(/\s+/).filter(Boolean)
    .map((m, i) => [i ? ' ' : '', el('span', { class: 'mot', style: `--i:${i}` }, el('span', {}, m))]);

  let C = Magasin.charger();
  let filtre = 'Tout';
  let panier = {};
  try { panier = JSON.parse(localStorage.getItem(CLE_PANIER) || '{}') || {}; } catch { panier = {}; }
  const produit = (id) => C.produits.find((p) => p.id === id);
  const visibles = () => C.produits.filter((p) => p.etat !== 'masque');
  const produitsRoue = () => visibles().slice(0, 8);

  /* ---------- Horaires ---------- */
  const minutes = (h) => { const [a, b] = String(h).split(':').map(Number); return a * 60 + (b || 0); };
  const heureFr = (h) => { const [a, b] = String(h).split(':'); return `${Number(a)} h${b && b !== '00' ? ` ${b}` : ''}`; };
  const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const depuisIso = (s) => new Date(`${s}T12:00:00`);
  const dateFr = (s) => depuisIso(s).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }).replace(/ 1 /, ' 1er ');
  const rang = (d) => (d.getDay() + 6) % 7;
  const plages = (d) => (C.fermetures.includes(iso(d)) ? [] : (C.horaires[rang(d)] || []).filter(([o, f]) => o && f));

  function etatBoutique(d = new Date()) {
    const m = d.getHours() * 60 + d.getMinutes();
    const aujourdhui = plages(d);
    for (const [o, f] of aujourdhui) {
      if (m >= minutes(o) && m < minutes(f)) {
        return { ouvert: true, bientot: minutes(f) - m <= 30, texte: `Ouvert · ferme à ${heureFr(f)}` };
      }
    }
    for (const [o] of aujourdhui) if (m < minutes(o)) return { ouvert: false, texte: `Fermé · ouvre à ${heureFr(o)}` };
    for (let k = 1; k <= 14; k++) {
      const j = new Date(d.getFullYear(), d.getMonth(), d.getDate() + k, 12);
      const p = plages(j);
      if (p.length) return { ouvert: false, texte: `Fermé · ouvre ${k === 1 ? 'demain' : JOURS[rang(j)]} à ${heureFr(p[0][0])}` };
    }
    return { ouvert: false, texte: 'Fermé pour le moment' };
  }

  // La journée dessinée : les heures d'ouverture et un repère « maintenant ».
  function journee() {
    const toutes = C.horaires.flat().filter(([o, f]) => o && f);
    const debut = (toutes.length ? Math.floor(Math.min(...toutes.map(([o]) => minutes(o))) / 60) : 7) * 60 - 60;
    const fin = (toutes.length ? Math.ceil(Math.max(...toutes.map(([, f]) => minutes(f))) / 60) : 19) * 60 + 60;
    const place = (m) => `${(((m - debut) / (fin - debut)) * 100).toFixed(2)}%`;
    const maintenant = new Date(), m = maintenant.getHours() * 60 + maintenant.getMinutes();
    $('.journee .barre').replaceChildren(
      ...plages(maintenant).map(([o, f]) => el('span', { class: 'plage-ouverte', style: `left:${place(minutes(o))};width:calc(${place(minutes(f))} - ${place(minutes(o))})` })),
      ...(m >= debut && m <= fin ? [el('span', { class: 'maintenant', style: `left:${place(m)}` })] : []));
    const milieu = Math.round((debut + fin) / 120) * 60;
    $('.journee .graduations').replaceChildren(...[debut, milieu, fin].map((x) => el('span', {}, `${x / 60} h`)));
  }

  function etats() {
    const e = etatBoutique();
    $$('[data-etat]').forEach((n) => {
      n.textContent = e.texte;
      n.classList.toggle('ouvert', e.ouvert);
      n.classList.toggle('bientot', Boolean(e.bientot));
    });
    journee();
  }

  /* ---------- Thème et textes ---------- */
  const luminance = (h) => {
    const c = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  };

  function theme() {
    racine.dataset.theme = C.style.theme;
    racine.dataset.police = C.style.police;
    if (/^#[0-9a-f]{6}$/i.test(C.style.accent)) {
      const l = luminance(C.style.accent);
      racine.style.setProperty('--accent', C.style.accent);
      racine.style.setProperty('--sur-accent', 1.05 / (l + 0.05) >= (l + 0.05) / 0.05 ? '#ffffff' : '#140a04');
    } else {
      racine.style.removeProperty('--accent');
      racine.style.removeProperty('--sur-accent');
    }
    $$('[data-section="nuit"]').forEach((n) => { n.hidden = !C.style.nuit; });
    const roue = C.style.roue && !calme && produitsRoue().length > 0;
    $('.roue').hidden = !roue;
    $$('[data-vers="pains"]').forEach((a) => { a.href = roue ? '#pains' : '#liste'; });
  }

  function textes() {
    const m = C.commerce;
    const valeurs = {
      nom: m.nom, metier: `${m.type} à ${m.ville}`, accroche: m.accroche,
      adresse: m.adresse, acces: m.acces, paiements: m.paiements, titreNuit: C.nuit.titre
    };
    for (const [k, v] of Object.entries(valeurs)) $$(`[data-champ="${k}"]`).forEach((n) => { n.textContent = v; });
    document.title = `${m.type} ${m.nom} à ${m.ville}`;
    $('meta[name="description"]').content = `${m.type} à ${m.ville} : ${m.presentation} Horaires, adresse et réservation.`;
    $$('[data-telephone]').forEach((a) => { a.textContent = m.telephone; a.href = `tel:${inter(m.telephone)}`; });
    $$('[data-appeler]').forEach((a) => { a.href = `tel:${inter(m.telephone)}`; });
    $$('[data-itineraire]').forEach((a) => { a.href = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${m.nom} ${m.adresse}`)}`; });
    $('.manifeste-texte').replaceChildren(...String(m.manifeste).split(/\s+/).filter(Boolean).flatMap((x) => [el('span', { class: 'm' }, x), ' ']));
    Magasin.adresseImage(m.photo).then((adresse) => { const img = $('.venir-photo img'); if (adresse && img.getAttribute('src') !== adresse) img.src = adresse; });
    fichePourLesMoteurs();
  }

  // Données lues par les moteurs de recherche : nom, adresse, téléphone, horaires.
  function fichePourLesMoteurs() {
    let fiche = $('#fiche-moteurs');
    if (!fiche) {
      fiche = el('script', { type: 'application/ld+json', id: 'fiche-moteurs' });
      document.head.append(fiche);
    }
    const m = C.commerce, anglais = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
    fiche.textContent = JSON.stringify({
      '@context': 'https://schema.org',
      '@type': /boulang/i.test(m.type) ? 'Bakery' : 'LocalBusiness',
      name: m.nom, address: m.adresse, telephone: inter(m.telephone),
      openingHoursSpecification: C.horaires.flatMap((plagesJour, i) => (plagesJour || []).filter(([o, f]) => o && f)
        .map(([o, f]) => ({ '@type': 'OpeningHoursSpecification', dayOfWeek: anglais[i], opens: o, closes: f })))
    });
  }

  /* ---------- Images ---------- */
  function visuel(p, alt, paresseux = true) {
    const img = el('img', { alt, decoding: 'async', loading: paresseux ? 'lazy' : null, draggable: 'false' });
    Magasin.adresseImage(p.image).then((adresse) => { img.src = adresse || 'images/photo-a-ajouter.svg'; });
    return img;
  }

  const etiquettes = (p) => [
    p.etat === 'rupture' ? el('span', { class: 'etiquette rupture' }, 'Rupture') : null,
    p.nouveau ? el('span', { class: 'etiquette nouveau' }, 'Nouveau') : null,
    p.commande ? el('span', { class: 'etiquette' }, 'Sur commande') : null
  ];

  /* ---------- Film, rubans ---------- */
  function nuit() {
    $('.film').classList.toggle('simple', calme);
    $('.film').style.setProperty('--n', Math.max(1, C.nuit.chapitres.length));
    $('.film-chapitres').replaceChildren(...C.nuit.chapitres.map((c, i) => el('li', { 'data-k': i },
      calme ? el('img', { class: 'vignette', src: `images/film/${c.clip}/d24.webp`, alt: '', width: 1600, height: 900, loading: 'lazy' }) : null,
      el('p', { class: 'heure' }, heureFr(c.heure)),
      el('h3', {}, mots(c.titre)),
      el('p', { class: 'texte' }, c.texte))));
  }

  function rubans() {
    const listes = {
      produits: visibles().map((p) => p.nom),
      devise: String(C.commerce.devise).split('·').map((x) => x.trim()).filter(Boolean)
    };
    $$('[data-ruban]').forEach((piste) => {
      const l = listes[piste.dataset.ruban];
      const fois = Math.max(3, Math.ceil(24 / Math.max(1, l.length)));
      piste.replaceChildren(...Array.from({ length: fois }, () => l.map((t) => [el('span', {}, t), el('i')])).flat(3));
    });
  }

  /* ---------- La roue ---------- */
  function roue() {
    const liste = produitsRoue();
    $('.roue').style.setProperty('--n', Math.max(1, liste.length));
    $('.disque').replaceChildren(...liste.map((p, i) => el('button', {
      type: 'button', class: `voute${p.etat === 'rupture' ? ' rupture' : ''}`, tabindex: -1, 'data-teinte': TEINTES[i % TEINTES.length],
      'aria-label': `Voir ${p.nom}`, onclick: () => mouvement()?.allerRoue(i)
    }, visuel(p, '', false))));
  }

  function ficheRoue(k) {
    const liste = produitsRoue(), p = liste[k];
    if (!p) return;
    const rupture = p.etat === 'rupture';
    $('.fiche-roue').replaceChildren(el('div', { class: 'fiche-contenu' },
      el('p', { class: 'etiquettes' }, etiquettes(p)),
      el('h3', {}, mots(p.nom)),
      el('p', { class: 'prix' }, prix(p.prix)),
      el('p', { class: 'description' }, p.description),
      p.allergenes ? el('p', { class: 'allergenes' }, `Allergènes : ${p.allergenes}`) : null,
      el('button', { type: 'button', class: 'bouton principal', disabled: rupture, onclick: (e) => ajouter(p.id, e.currentTarget) },
        rupture ? 'De retour bientôt' : 'Ajouter à ma réservation', rupture ? null : el('span', { class: 'fleche', 'aria-hidden': 'true' }, '+'))));
    $('.roue-compte').replaceChildren(el('strong', {}, String(k + 1).padStart(2, '0')), ` / ${String(liste.length).padStart(2, '0')}`, el('span', { class: 'visuellement-cache' }, ` : ${p.nom}`));
    $('.roue-prec').disabled = k <= 0;
    $('.roue-suiv').disabled = k >= liste.length - 1;
  }

  /* ---------- Toute la vitrine ---------- */
  function liste() {
    const tous = visibles();
    const categories = ['Tout', ...C.categories.filter((c) => tous.some((p) => p.categorie === c))];
    if (!categories.includes(filtre)) filtre = 'Tout';
    $('.filtres').replaceChildren(...categories.map((c) => el('button', {
      type: 'button', 'aria-pressed': String(c === filtre),
      onclick: () => { filtre = c; liste(); mouvement()?.apparitions(); $$('.filtres button').find((b) => b.textContent === c)?.focus(); }
    }, c)));
    const choisis = tous.filter((p) => filtre === 'Tout' || p.categorie === filtre);
    $('.lignes').replaceChildren(...(choisis.length ? choisis.map((p, i) => {
      const rupture = p.etat === 'rupture';
      return el('li', { class: `ligne${rupture ? ' rupture' : ''}`, style: `--i:${i}`, 'data-revele': true },
        el('div', { class: 'vignette' }, visuel(p, '')),
        el('div', { class: 'quoi' },
          el('h3', {}, el('span', { class: 'nom' }, p.nom), etiquettes(p)),
          el('p', {}, p.description),
          p.allergenes ? el('p', { class: 'allergenes' }, `Allergènes : ${p.allergenes}`) : null),
        el('p', { class: 'prix' }, prix(p.prix)),
        el('button', { type: 'button', class: 'ajout', disabled: rupture, onclick: (e) => ajouter(p.id, e.currentTarget), 'aria-label': rupture ? `${p.nom} : en rupture` : `Ajouter ${p.nom} à ma réservation` },
          rupture ? 'Rupture' : 'Ajouter'));
    }) : [el('li', { class: 'vide' }, 'Rien à montrer pour le moment.')]));
  }

  /* ---------- À la une ---------- */
  function saison() {
    const section = $('#saison'), a = C.alaune;
    section.hidden = !a.actif;
    if (!a.actif) return;
    const p = visibles().find((x) => x.id === a.produit);
    const rupture = p?.etat === 'rupture';
    section.replaceChildren(
      el('div', { class: 'saison-fond' }, visuel({ image: a.image || p?.image || 'images/produits/buche-large.webp' }, '')),
      el('div', { class: 'saison-texte' },
        el('h2', { id: 'titre-saison', 'data-mots': true }, mots(a.titre)),
        el('p', {}, a.texte),
        p ? el('button', { type: 'button', class: 'bouton principal', disabled: rupture, onclick: (e) => ajouter(p.id, e.currentTarget) },
          rupture ? 'Complet pour le moment' : `Réserver · ${prix(p.prix)}`) : null));
  }

  /* ---------- Horaires et accès ---------- */
  function infos() {
    const auj = rang(new Date());
    $('.horaires tbody').replaceChildren(...JOURS.map((nom, i) => {
      const p = (C.horaires[i] || []).filter(([o, f]) => o && f);
      return el('tr', { class: i === auj ? 'aujourdhui' : null },
        el('th', { scope: 'row' }, nom, i === auj ? el('span', { class: 'visuellement-cache' }, ' (aujourd’hui)') : null),
        el('td', {}, p.length ? p.map(([o, f]) => `${heureFr(o)} – ${heureFr(f)}`).join(' et ') : 'Fermé'));
    }));
    const limite = iso(new Date(Date.now() + 45 * 864e5));
    const futures = C.fermetures.filter((d) => d >= iso(new Date()) && d <= limite).sort();
    $('.fermetures').textContent = futures.length ? `Fermeture exceptionnelle : ${futures.map(dateFr).join(', ')}.` : '';
  }

  /* ---------- Réservation par SMS ---------- */
  const formulaire = $('.retrait');
  const dialogue = $('#reservation');
  const enregistrerPanier = () => { try { localStorage.setItem(CLE_PANIER, JSON.stringify(panier)); } catch { /* sans stockage, le panier vit le temps de la visite */ } };
  let minuterie = 0;
  function annoncer(texte) {
    const a = $('.annonce');
    a.textContent = texte;
    a.classList.add('vue');
    clearTimeout(minuterie);
    minuterie = setTimeout(() => a.classList.remove('vue'), 2400);
  }

  function ajouter(id, depuis) {
    const p = produit(id);
    if (!p || p.etat !== 'dispo') return;
    panier[id] = Math.min(30, (panier[id] || 0) + 1);
    enregistrerPanier();
    panierMaj();
    annoncer(`Ajouté : ${p.nom}`);
    if (depuis) {
      const de = depuis.getBoundingClientRect();
      Magasin.adresseImage(p.image).then((adresse) => mouvement()?.envoler(adresse, de));
    }
  }

  function changer(id, delta) {
    panier[id] = Math.min(30, (panier[id] || 0) + delta);
    if (panier[id] <= 0) delete panier[id];
    enregistrerPanier();
    panierMaj();
    dates();
    $(`.panier [data-id="${id}"] button[data-delta="${delta}"]`)?.focus();
  }

  const total = () => Object.entries(panier).reduce((s, [id, q]) => s + (produit(id)?.prix || 0) * q, 0);

  function panierMaj() {
    for (const id of Object.keys(panier)) if (produit(id)?.etat !== 'dispo') delete panier[id];
    const n = Object.values(panier).reduce((s, q) => s + q, 0);
    $$('[data-compte]').forEach((s) => { s.hidden = !n; s.textContent = n; });
    $('.panier').replaceChildren(...Object.entries(panier).map(([id, q]) => {
      const p = produit(id);
      return el('li', { 'data-id': id }, el('span', {}, p.nom),
        el('span', { class: 'quantite' },
          el('button', { type: 'button', 'data-delta': -1, 'aria-label': `Un ${p.nom} de moins`, onclick: () => changer(id, -1) }, '−'),
          el('output', {}, String(q)),
          el('button', { type: 'button', 'data-delta': 1, 'aria-label': `Un ${p.nom} de plus`, onclick: () => changer(id, 1) }, '+')),
        el('span', { class: 'prix' }, prix(p.prix * q)));
    }));
    $('.panier-vide').hidden = n > 0;
    $('.panier-total').textContent = n ? `Total estimé : ${prix(total())}` : '';
    apercu();
  }

  function creneaux(jourIso) {
    if (!jourIso) return [];
    const d = depuisIso(jourIso), maintenant = new Date(), l = [];
    const aujourdhui = jourIso === iso(maintenant);
    for (const [o, f] of plages(d)) {
      for (let m = minutes(o); m <= minutes(f) - 15; m += 30) {
        if (!aujourdhui || m >= maintenant.getHours() * 60 + maintenant.getMinutes() + 30) {
          l.push(`${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`);
        }
      }
    }
    return l;
  }

  // Un produit sur commande demande deux jours d'avance.
  const delai = () => (Object.keys(panier).some((id) => produit(id)?.commande) ? 2 : 0);

  function premierJour() {
    const d = new Date();
    d.setDate(d.getDate() + delai());
    for (let k = 0; k < 40; k++) {
      if (creneaux(iso(d)).length) return iso(d);
      d.setDate(d.getDate() + 1);
    }
    return '';
  }

  function dates() {
    const champ = formulaire.elements.jour, minimum = premierJour();
    champ.min = minimum;
    if (!champ.value || champ.value < minimum) champ.value = minimum;
    heures();
  }

  function heures() {
    const champ = formulaire.elements.heure, garde = champ.value;
    const l = creneaux(formulaire.elements.jour.value);
    champ.replaceChildren(...(l.length ? l.map((h) => el('option', { value: h }, heureFr(h))) : [el('option', { value: '' }, 'Fermé ce jour-là')]));
    if (l.includes(garde)) champ.value = garde;
    apercu();
  }

  function message() {
    const f = formulaire.elements;
    const lignes = [`Bonjour ${C.commerce.nom}, je souhaite réserver :`,
      ...Object.entries(panier).map(([id, q]) => `- ${q} × ${produit(id).nom}`),
      `Retrait : ${f.jour.value ? dateFr(f.jour.value) : '…'} à ${f.heure.value ? heureFr(f.heure.value) : '…'}`,
      `Nom : ${f.nom.value.trim() || '…'}`];
    if (f.note.value.trim()) lignes.push(`Précision : ${f.note.value.trim()}`);
    lignes.push(`Total estimé : ${prix(total())}`, 'Merci !');
    return lignes.join('\n');
  }

  function apercu() {
    const a = $('.apercu');
    const montrer = Object.keys(panier).length > 0;
    a.hidden = !montrer;
    if (montrer) a.textContent = message();
  }

  function verifier() {
    const f = formulaire.elements, erreur = $('.erreur');
    for (const c of [f.jour, f.heure, f.nom]) c.removeAttribute('aria-invalid');
    let texte = '', champ = null;
    if (!Object.keys(panier).length) texte = 'Ajoutez au moins un produit depuis la vitrine.';
    else if (!f.jour.value || f.jour.value < f.jour.min) { champ = f.jour; texte = delai() ? 'Un produit sur commande demande deux jours : choisissez une date plus tardive.' : 'Choisissez un jour à partir d’aujourd’hui.'; }
    else if (!f.heure.value) { champ = f.jour; texte = 'La boulangerie est fermée ce jour-là : choisissez un autre jour.'; }
    else if (!f.nom.value.trim()) { champ = f.nom; texte = 'Indiquez votre nom pour que la boulangerie vous retrouve.'; }
    erreur.textContent = texte;
    erreur.hidden = !texte;
    if (champ) { champ.setAttribute('aria-invalid', 'true'); champ.focus(); }
    return !texte;
  }

  formulaire.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!verifier()) return;
    location.href = `sms:${inter(C.commerce.sms)}?&body=${encodeURIComponent(message())}`;
    annoncer('Ouverture de vos SMS… Sinon, copiez le message.');
  });
  formulaire.addEventListener('input', (e) => {
    e.target.removeAttribute('aria-invalid');
    if (e.target.name === 'jour') heures(); else apercu();
    $('.erreur').hidden = true;
  });
  $('[data-copier]').addEventListener('click', async () => {
    if (!verifier()) return;
    try { await navigator.clipboard.writeText(message()); }
    catch {
      const zone = el('textarea', {}, message());
      dialogue.append(zone);
      zone.select();
      document.execCommand('copy');
      zone.remove();
    }
    annoncer('Message copié');
  });

  function ouvrirReservation() {
    panierMaj();
    dates();
    $('.erreur').hidden = true;
    dialogue.showModal();
  }
  $$('[data-ouvrir-reservation]').forEach((b) => b.addEventListener('click', ouvrirReservation));
  $('[data-ouvrir-mentions]').addEventListener('click', () => $('#mentions').showModal());
  $$('dialog').forEach((d) => d.addEventListener('click', (e) => { if (e.target === d || e.target.closest('[data-fermer]')) d.close(); }));

  /* ---------- Carte à scanner ---------- */
  function carte() {
    const vue = $('#vue-carte'), actif = location.hash === '#carte';
    vue.hidden = !actif;
    document.body.classList.toggle('mode-carte', actif);
    if (!actif) return;
    const tous = visibles();
    const categories = C.categories.filter((c) => tous.some((p) => p.categorie === c));
    const une = C.alaune.actif ? el('div', { class: 'une' }, el('strong', {}, C.alaune.titre), el('p', {}, C.alaune.texte)) : null;
    let i = 0;
    vue.replaceChildren(
      el('header', {}, el('h1', {}, C.commerce.nom), el('p', { class: 'doux' }, `${C.commerce.type} · ${C.commerce.ville}`), el('p', { class: 'etat', 'data-etat': '' })),
      une,
      el('div', { class: 'categories', role: 'group', 'aria-label': 'Aller à une rubrique' }, categories.map((c, k) => el('button', { type: 'button', onclick: () => document.getElementById(`rubrique-${k}`).scrollIntoView({ behavior: calme ? 'auto' : 'smooth' }) }, c))),
      ...categories.map((c, k) => el('section', { 'aria-labelledby': `rubrique-${k}` }, el('h2', { id: `rubrique-${k}` }, c),
        el('ul', {}, tous.filter((p) => p.categorie === c).map((p) => el('li', { class: p.etat === 'rupture' ? 'rupture' : null, style: `--i:${i++}` },
          el('div', { class: 'vue-produit' }, visuel(p, '')),
          el('div', {}, el('h3', {}, p.nom, etiquettes(p)),
            el('p', {}, p.description), p.allergenes ? el('p', {}, `Allergènes : ${p.allergenes}`) : null),
          el('span', { class: 'prix' }, prix(p.prix))))))),
      el('p', { class: 'retour' }, el('a', { class: 'bouton principal', href: '#haut' }, 'Voir le site, les horaires et l’adresse')));
    etats();
  }

  /* ---------- Tout appliquer ---------- */
  function appliquer() {
    theme();
    textes();
    nuit();
    rubans();
    roue();
    liste();
    saison();
    infos();
    panierMaj();
    carte();
    etats();
    mouvement()?.rafraichir();
  }

  $$('[data-mots]').forEach((h) => { if (!h.querySelector('.mot')) h.replaceChildren(...mots(h.textContent).flat()); });
  appliquer();
  addEventListener('hashchange', () => { carte(); if (location.hash === '#carte') scrollTo(0, 0); mouvement()?.rafraichir(); });
  addEventListener('storage', (e) => { if (e.key === Magasin.CLE) { C = Magasin.charger(); appliquer(); } });
  setInterval(etats, 30000);

  window.Site = {
    get contenu() { return C; },
    remplacer(nouveau) { C = nouveau; appliquer(); },
    el, visuel, prix, annoncer, inter, ficheRoue, produitsRoue, minutes
  };
})();
