/* L'Espace boulanger : le commerçant change lui-même textes, prix, photos, disponibilités, horaires,
   couleurs, et prépare la carte à scanner. Chaque changement s'affiche tout de suite sur le site. */
(() => {
  'use strict';
  const { el, prix } = Site;
  const panneau = document.getElementById('gestion');
  const ONGLETS = ['Produits', 'À la une', 'Infos', 'Horaires', 'Style', 'Carte QR', 'Sauvegarde'];
  const JOURS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];
  const ETATS = { dispo: 'En vente', rupture: 'Rupture', masque: 'Masqué' };
  let onglet = 'Produits', deplie = null, retour = null, brouillon = null, minuterie = 0, redessin = false;

  const copie = (o) => JSON.parse(JSON.stringify(o));
  const lire = () => brouillon || Site.contenu;

  function valider() {
    clearTimeout(minuterie);
    if (!brouillon) return;
    const c = brouillon;
    brouillon = null;
    if (!Magasin.enregistrer(c)) Site.annoncer('Impossible d’enregistrer : le stockage de ce navigateur est plein ou bloqué.');
    Site.remplacer(c);
    if (redessin) { redessin = false; dessiner(); }
  }

  // fn modifie une copie des contenus ; attente : regroupe les frappes au clavier.
  function modifier(fn, { redessiner = false, attente = 0 } = {}) {
    brouillon ||= copie(Site.contenu);
    fn(brouillon);
    redessin ||= redessiner;
    clearTimeout(minuterie);
    if (attente) minuterie = setTimeout(valider, attente); else valider();
  }

  const surProduit = (id, cle, valeur, options) => modifier((c) => { const p = c.produits.find((x) => x.id === id); if (p) p[cle] = valeur; }, options);

  /* ---------- Champs ---------- */
  function champ(libelle, valeur, enregistrer, { zone = false, ...attributs } = {}) {
    const saisie = el(zone ? 'textarea' : 'input', { ...(zone ? { rows: 2 } : { type: 'text' }), ...attributs });
    saisie.value = valeur ?? '';
    saisie.addEventListener('input', () => enregistrer(saisie.value));
    saisie.addEventListener('change', valider);
    return el('label', {}, libelle, saisie);
  }
  const texte = (libelle, chemin, options = {}) => {
    const [a, b] = chemin.split('.');
    return champ(libelle, lire()[a][b], (v) => modifier((c) => { c[a][b] = v; }, { attente: 350 }), options);
  };
  function coche(libelle, valeur, enregistrer) {
    const saisie = el('input', { type: 'checkbox', checked: Boolean(valeur) });
    saisie.addEventListener('change', () => enregistrer(saisie.checked));
    return el('label', { class: 'coche' }, saisie, libelle);
  }
  function liste(libelle, valeur, options, enregistrer) {
    const saisie = el('select', {}, options.map(([v, t]) => el('option', { value: v }, t)));
    saisie.value = valeur;
    saisie.addEventListener('change', () => enregistrer(saisie.value));
    return el('label', {}, libelle, saisie);
  }
  const bouton = (libelle, action, genre = '') => el('button', { type: 'button', class: `gbouton ${genre}`, onclick: action }, libelle);
  function fichier(libelle, attributs, action, genre = '') {
    const saisie = el('input', { type: 'file', ...attributs });
    saisie.addEventListener('change', async () => { if (saisie.files[0]) await action(saisie.files[0]); saisie.value = ''; });
    return el('label', { class: `gbouton ${genre}` }, libelle, saisie);
  }

  /* ---------- Onglets ---------- */
  async function photo(id, f) {
    try {
      const ref = await Magasin.ajouterPhoto(f);
      surProduit(id, 'image', ref, { redessiner: true });
      Site.annoncer('Photo enregistrée');
    } catch { Site.annoncer('Cette image n’a pas pu être lue. Essayez une photo JPEG ou PNG.'); }
  }

  async function devanture(f) {
    try {
      const ref = await Magasin.ajouterPhoto(f);
      modifier((c) => { c.commerce.photo = ref; }, { redessiner: true });
      Site.annoncer('Photo enregistrée');
    } catch { Site.annoncer('Cette image n’a pas pu être lue. Essayez une photo JPEG ou PNG.'); }
  }

  function deplacer(id, sens) {
    modifier((c) => {
      const i = c.produits.findIndex((p) => p.id === id), j = i + sens;
      if (j >= 0 && j < c.produits.length) [c.produits[i], c.produits[j]] = [c.produits[j], c.produits[i]];
    }, { redessiner: true });
  }

  function ficheProduit(p) {
    const depart = window.CONTENU_DEFAUT.produits.find((x) => x.id === p.id);
    const details = el('details', { open: deplie === p.id },
      el('summary', {},
        el('span', { class: 'mini' }, Site.visuel(p, '', false)),
        el('span', {}, p.nom || 'Sans nom', el('br'), el('small', {}, prix(p.prix))),
        el('span', { class: `pastille ${p.etat}` }, ETATS[p.etat])),
      el('div', { class: 'fiche' },
        el('fieldset', { class: 'segments' }, el('legend', { class: 'visuellement-cache' }, `Disponibilité de ${p.nom}`),
          Object.entries(ETATS).map(([v, t]) => el('label', {},
            el('input', { type: 'radio', name: `etat-${p.id}`, value: v, checked: p.etat === v, onchange: () => surProduit(p.id, 'etat', v, { redessiner: true }) }),
            el('span', {}, t)))),
        champ('Nom', p.nom, (v) => surProduit(p.id, 'nom', v, { attente: 350 })),
        el('div', { class: 'deux' },
          champ('Prix (€)', p.prix, (v) => surProduit(p.id, 'prix', Math.max(0, parseFloat(String(v).replace(',', '.')) || 0), { attente: 350 }), { type: 'number', step: '0.05', min: '0', inputmode: 'decimal' }),
          liste('Rubrique', p.categorie, lire().categories.map((c) => [c, c]), (v) => surProduit(p.id, 'categorie', v))),
        champ('Description', p.description, (v) => surProduit(p.id, 'description', v, { attente: 350 }), { zone: true }),
        champ('Allergènes', p.allergenes, (v) => surProduit(p.id, 'allergenes', v, { attente: 350 })),
        coche('Sur commande (2 jours à l’avance)', p.commande, (v) => surProduit(p.id, 'commande', v)),
        coche('Marquer « Nouveau »', p.nouveau, (v) => surProduit(p.id, 'nouveau', v)),
        el('div', { class: 'rangee' },
          fichier('Prendre une photo', { accept: 'image/*', capture: 'environment' }, (f) => photo(p.id, f), 'fort'),
          fichier('Choisir une image', { accept: 'image/*' }, (f) => photo(p.id, f)),
          depart && depart.image !== p.image ? bouton('Image d’origine', () => surProduit(p.id, 'image', depart.image, { redessiner: true })) : null),
        el('div', { class: 'rangee' },
          bouton('Monter', () => deplacer(p.id, -1)), bouton('Descendre', () => deplacer(p.id, 1)),
          bouton('Supprimer', () => { if (confirm(`Supprimer « ${p.nom} » ?`)) modifier((c) => { c.produits = c.produits.filter((x) => x.id !== p.id); }, { redessiner: true }); }, 'danger'))));
    details.addEventListener('toggle', () => { if (details.open) deplie = p.id; else if (deplie === p.id) deplie = null; });
    return details;
  }

  function ajouterProduit() {
    const id = `produit-${Date.now().toString(36)}`;
    deplie = id;
    modifier((c) => { c.produits.unshift({ id, nom: 'Nouveau produit', categorie: c.categories[0], prix: 1, description: '', allergenes: '', image: 'images/photo-a-ajouter.svg', etat: 'masque', nouveau: true, commande: false }); }, { redessiner: true });
    Site.annoncer('Produit créé : complétez-le puis passez-le « En vente »');
  }

  const vues = {
    'Produits': () => [bouton('+ Ajouter un produit', ajouterProduit, 'fort'), ...lire().produits.map(ficheProduit)],
    'À la une': () => {
      const a = lire().alaune;
      const depart = window.CONTENU_DEFAUT.alaune.image;
      const grande = async (f) => {
        try {
          const ref = await Magasin.ajouterPhoto(f);
          modifier((c) => { c.alaune.image = ref; }, { redessiner: true });
          Site.annoncer('Photo enregistrée');
        } catch { Site.annoncer('Cette image n’a pas pu être lue. Essayez une photo JPEG ou PNG.'); }
      };
      return [
        coche('Afficher le grand bloc « À la une »', a.actif, (v) => modifier((c) => { c.alaune.actif = v; })),
        texte('Titre', 'alaune.titre'), texte('Texte', 'alaune.texte', { zone: true }),
        liste('Produit mis en avant', a.produit, [['', 'Aucun'], ...lire().produits.map((p) => [p.id, p.nom])], (v) => modifier((c) => { c.alaune.produit = v; })),
        el('div', { class: 'rangee' },
          fichier('Prendre une grande photo', { accept: 'image/*', capture: 'environment' }, grande, 'fort'),
          fichier('Choisir une image', { accept: 'image/*' }, grande),
          depart !== a.image ? bouton('Photo d’origine', () => modifier((c) => { c.alaune.image = depart; }, { redessiner: true })) : null)
      ];
    },
    'Infos': () => [
      texte('Nom du commerce', 'commerce.nom'), texte('Métier', 'commerce.type'), texte('Ville', 'commerce.ville'),
      texte('Phrase d’accroche (sous le grand nom)', 'commerce.accroche', { zone: true }),
      texte('La phrase de la maison (au milieu de la page)', 'commerce.manifeste', { zone: true, rows: 4 }),
      texte('Mots du ruban (séparés par ·)', 'commerce.devise'),
      texte('Présentation (pour les moteurs de recherche)', 'commerce.presentation', { zone: true }),
      texte('Adresse', 'commerce.adresse'), texte('Téléphone', 'commerce.telephone', { type: 'tel' }), texte('Numéro qui reçoit les réservations par SMS', 'commerce.sms', { type: 'tel' }),
      texte('Moyens de paiement', 'commerce.paiements'), texte('Accès', 'commerce.acces', { zone: true }),
      el('p', { class: 'intitule' }, 'Photo de la devanture (partie « Venir »)'),
      el('div', { class: 'rangee' },
        fichier('Prendre une photo', { accept: 'image/*', capture: 'environment' }, devanture, 'fort'),
        fichier('Choisir une image', { accept: 'image/*' }, devanture),
        lire().commerce.photo !== window.CONTENU_DEFAUT.commerce.photo ? bouton('Photo d’origine', () => modifier((c) => { c.commerce.photo = window.CONTENU_DEFAUT.commerce.photo; }, { redessiner: true })) : null),
      el('details', {}, el('summary', {}, el('span'), 'Textes du film de la nuit', el('span')),
        el('div', { class: 'fiche' }, texte('Titre', 'nuit.titre'),
          lire().nuit.chapitres.flatMap((ch, i) => [
            champ(`Moment ${i + 1} : heure`, ch.heure, (v) => { if (/^\d{2}:\d{2}$/.test(v)) modifier((c) => { c.nuit.chapitres[i].heure = v; }, { attente: 350 }); }, { type: 'time' }),
            champ(`Moment ${i + 1} : titre`, ch.titre, (v) => modifier((c) => { c.nuit.chapitres[i].titre = v; }, { attente: 350 })),
            champ(`Moment ${i + 1} : texte`, ch.texte, (v) => modifier((c) => { c.nuit.chapitres[i].texte = v; }, { attente: 350 }), { zone: true })
          ])))
    ],
    'Horaires': () => {
      const h = lire().horaires;
      const poser = (i, plages, redessiner = false) => modifier((c) => { c.horaires[i] = plages; }, { redessiner });
      const heure = (i, k, n, valeur) => {
        const saisie = el('input', { type: 'time', 'aria-label': `${JOURS[i]}, ${n ? 'fermeture' : 'ouverture'} ${k + 1}` });
        saisie.value = valeur;
        saisie.addEventListener('change', () => modifier((c) => { c.horaires[i][k][n] = saisie.value; }));
        return saisie;
      };
      const jours = JOURS.map((nom, i) => el('div', { class: 'un-jour' },
        el('div', { class: 'tete' }, el('span', {}, nom), coche('Fermé', !h[i].length, (v) => poser(i, v ? [] : [['07:00', '19:30']], true))),
        h[i].map((p, k) => el('div', { class: 'plage' }, heure(i, k, 0, p[0]), el('span', {}, 'à'), heure(i, k, 1, p[1]))),
        h[i].length === 1 ? bouton('+ Coupure le midi', () => poser(i, [[h[i][0][0], '13:00'], ['15:30', h[i][0][1]]], true))
          : h[i].length === 2 ? bouton('Journée continue', () => poser(i, [[h[i][0][0], h[i][1][1]]], true)) : null));
      const date = el('input', { type: 'date', 'aria-label': 'Date de fermeture exceptionnelle' });
      const fermetures = lire().fermetures.slice().sort();
      return [...jours,
        el('h3', {}, 'Fermetures exceptionnelles'),
        el('div', { class: 'rangee' }, date, bouton('Ajouter', () => { if (date.value) modifier((c) => { if (!c.fermetures.includes(date.value)) c.fermetures.push(date.value); }, { redessiner: true }); })),
        el('div', { class: 'rangee' }, fermetures.length ? fermetures.map((d) => bouton(`${new Date(`${d}T12:00`).toLocaleDateString('fr-FR')} ×`, () => modifier((c) => { c.fermetures = c.fermetures.filter((x) => x !== d); }, { redessiner: true }))) : el('p', {}, 'Aucune.'))];
    },
    'Style': () => {
      const s = lire().style;
      const choix = (titre, cle, options) => el('fieldset', { class: 'choix' }, el('legend', {}, titre),
        options.map(([v, nom, couleurs]) => el('label', {},
          el('input', { type: 'radio', name: cle, value: v, checked: s[cle] === v, onchange: () => modifier((c) => { c.style[cle] = v; if (cle === 'theme') c.style.accent = ''; }, { redessiner: true }) }),
          couleurs ? el('span', { class: 'nuancier', 'aria-hidden': 'true' }, couleurs.map((k) => el('i', { style: `background:${k}` }))) : null, nom)));
      const couleur = el('input', { type: 'color', 'aria-label': 'Couleur des boutons' });
      couleur.value = s.accent || getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#ee6a2c';
      couleur.addEventListener('change', () => modifier((c) => { c.style.accent = couleur.value; }, { redessiner: true }));
      return [
        choix('Ambiance de couleurs', 'theme', [['four', 'Four', ['#120b07', '#ee6a2c', '#f1e5d1']], ['beurre', 'Beurre', ['#17110a', '#f2b845', '#fbf0d2']], ['ardoise', 'Ardoise', ['#0f1215', '#8fd3c1', '#e8ebe6']], ['framboise', 'Framboise', ['#180a10', '#ff6a82', '#fbeae5']]]),
        choix('Style des titres', 'police', [['journal', 'Élégant'], ['affiche', 'Affiche']]),
        el('label', {}, 'Couleur des boutons', couleur),
        s.accent ? bouton('Revenir à la couleur de l’ambiance', () => modifier((c) => { c.style.accent = ''; }, { redessiner: true })) : null,
        coche('Montrer le film de la nuit', s.nuit, (v) => modifier((c) => { c.style.nuit = v; })),
        coche('Montrer la roue des produits', s.roue, (v) => modifier((c) => { c.style.roue = v; }))
      ];
    },
    'Carte QR': () => {
      const enLigne = location.protocol.startsWith('http');
      const defaut = enLigne ? `${location.origin}${location.pathname}#carte` : 'https://www.votre-boulangerie.fr/#carte';
      const zone = el('div', { class: 'qr' }, el('p', {}, 'Préparation du code…'));
      const dessinerQr = () => {
        const adresse = lire().carte.adresse.trim() || defaut;
        chargerQr().then(() => {
          const q = window.qrcode(0, 'M');
          q.addData(adresse);
          q.make();
          zone.innerHTML = q.createSvgTag({ cellSize: 4, margin: 8, scalable: true });
          zone.querySelector('svg').setAttribute('role', 'img');
          zone.querySelector('svg').setAttribute('aria-label', `Code QR vers ${adresse}`);
          zone.append(el('small', {}, adresse));
        }).catch(() => zone.replaceChildren(el('p', {}, 'Le code QR a besoin d’une connexion Internet pour se créer.')));
      };
      dessinerQr();
      return [
        el('p', {}, 'La carte à scanner reprend vos produits, prix, photos et ruptures. Posez le code sur le comptoir ou la vitrine.'),
        champ('Adresse de la carte (une fois le site en ligne)', lire().carte.adresse, (v) => { modifier((c) => { c.carte.adresse = v; }, { attente: 500 }); clearTimeout(zone.minuterie); zone.minuterie = setTimeout(() => { valider(); dessinerQr(); }, 600); }, { type: 'url', placeholder: defaut }),
        zone,
        el('div', { class: 'rangee' }, bouton('Voir la carte', () => { fermer(); location.hash = 'carte'; }, 'fort'), bouton('Imprimer le chevalet', imprimer))
      ];
    },
    'Sauvegarde': () => [
      el('p', {}, 'Gardez une copie de tout (textes, prix, photos), ou transférez-la sur un autre appareil.'),
      el('div', { class: 'rangee' },
        bouton('Exporter dans un fichier', () => Magasin.exporter(Site.contenu), 'fort'),
        fichier('Importer un fichier', { accept: '.json,application/json' }, async (f) => {
          try { Site.remplacer(await Magasin.importer(f)); dessiner(); Site.annoncer('Contenus importés'); }
          catch (erreur) { Site.annoncer(erreur.message || 'Fichier illisible.'); }
        })),
      bouton('Tout remettre comme au départ', async () => {
        if (!confirm('Effacer tous les changements et les photos de cet appareil ?')) return;
        Site.remplacer(await Magasin.reinitialiser());
        dessiner();
        Site.annoncer('Démonstration remise à zéro');
      }, 'danger')
    ]
  };

  function chargerQr() {
    if (window.qrcode) return Promise.resolve();
    return new Promise((ok, non) => {
      const s = document.createElement('script');
      s.src = 'https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.js';
      s.onload = ok;
      s.onerror = () => { s.remove(); non(new Error('hors ligne')); };
      document.head.append(s);
    });
  }

  function imprimer() {
    valider();
    chargerQr().then(() => {
      const c = Site.contenu;
      const adresse = c.carte.adresse.trim() || (location.protocol.startsWith('http') ? `${location.origin}${location.pathname}#carte` : 'https://www.votre-boulangerie.fr/#carte');
      const q = window.qrcode(0, 'M');
      q.addData(adresse);
      q.make();
      const cible = document.getElementById('impression');
      cible.innerHTML = q.createSvgTag({ cellSize: 4, margin: 4, scalable: true });
      cible.prepend(el('h1', {}, c.commerce.nom), el('p', {}, 'Scannez pour voir la carte, les prix et les produits du jour.'));
      cible.append(el('p', {}, c.commerce.adresse));
      print();
    }).catch(() => Site.annoncer('Connexion nécessaire pour créer le code QR.'));
  }
  addEventListener('afterprint', () => document.getElementById('impression').replaceChildren());

  /* ---------- Panneau ---------- */
  function dessiner() {
    const defilement = panneau.querySelector('.gestion-corps')?.scrollTop || 0;
    const focus = document.activeElement?.closest?.('#gestion') ? document.activeElement : null;
    const nomFocus = focus?.getAttribute('name') && `[name="${focus.getAttribute('name')}"][value="${focus.value}"]`;
    const onglets = el('div', { class: 'onglets', role: 'tablist', 'aria-label': 'Rubriques de l’espace boulanger' },
      ONGLETS.map((nom) => el('button', {
        type: 'button', role: 'tab', 'aria-selected': String(nom === onglet), tabindex: nom === onglet ? 0 : -1,
        onclick: () => { valider(); onglet = nom; dessiner(); panneau.querySelector('[role="tab"][aria-selected="true"]').focus(); }
      }, nom)));
    onglets.addEventListener('keydown', (e) => {
      const pas = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (!pas) return;
      valider();
      onglet = ONGLETS[(ONGLETS.indexOf(onglet) + pas + ONGLETS.length) % ONGLETS.length];
      dessiner();
      panneau.querySelector('[role="tab"][aria-selected="true"]').focus();
    });
    const corps = el('div', { class: 'gestion-corps', role: 'tabpanel', 'aria-label': onglet }, vues[onglet]());
    panneau.replaceChildren(
      el('div', { class: 'gestion-tete' }, el('h2', { tabindex: -1 }, 'Espace boulanger'), bouton('Fermer', fermer)),
      el('p', { class: 'gestion-note' }, 'Démonstration : les changements restent sur cet appareil. En ligne, ils seront visibles par tous les clients et protégés par un mot de passe.'),
      onglets, corps);
    corps.scrollTop = defilement;
    if (nomFocus) panneau.querySelector(nomFocus)?.focus();
  }

  function ouvrir() {
    if (!panneau.hidden) return;
    retour = document.activeElement;
    panneau.hidden = false;
    document.body.classList.add('gestion-ouverte');
    dessiner();
    panneau.querySelector('h2').focus();
    dispatchEvent(new Event('resize'));
  }

  function fermer() {
    valider();
    panneau.hidden = true;
    document.body.classList.remove('gestion-ouverte');
    if (location.hash === '#gestion') history.replaceState(null, '', location.pathname + location.search);
    retour?.focus?.();
    dispatchEvent(new Event('resize'));
  }

  document.querySelectorAll('[data-ouvrir-gestion]').forEach((b) => b.addEventListener('click', ouvrir));
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && !panneau.hidden && !document.querySelector('dialog[open]')) fermer(); });
  addEventListener('hashchange', () => { if (location.hash === '#gestion') ouvrir(); });
  if (location.hash === '#gestion') ouvrir();
})();
