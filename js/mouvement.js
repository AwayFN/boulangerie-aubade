/* Tout ce qui bouge : la porte (le nom géant rempli de vidéo, puis la plongée dedans), le film de la nuit
   (images réelles liées au défilement, transitions et poussière de farine), les rubans, la roue des
   produits, les apparitions, l'envol vers la réservation.
   « Réduire les animations » et ?calme figent tout ; le bouton pause arrête ce qui bouge tout seul. */
window.Mouvement = (() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const racine = document.documentElement;
  const calme = racine.classList.contains('calme');
  const pointeurFin = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const borne = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const lisse = (a, b, x) => { const t = borne((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  const sortie = (t) => 1 - (1 - borne(t)) ** 4;
  const accelere = (t) => { const x = borne(t); return x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2; };
  const melange = (a, b, k) => a + (b - a) * k;
  // La valeur affichée rejoint la cible en douceur, quelle que soit la fréquence de l'écran.
  const suivre = (courant, cible, dt, vitesse = 9) => {
    const x = courant + (cible - courant) * (1 - Math.exp(-dt * vitesse));
    return Math.abs(cible - x) < 0.0004 ? cible : x;
  };
  const avance = (s) => { const r = s.getBoundingClientRect(); return borne(-r.top / Math.max(1, r.height - innerHeight)); };
  const couleur = (nom, secours) => getComputedStyle(racine).getPropertyValue(nom).trim() || secours;
  let pause = false;

  /* ---------- Les images des films : chargées par étapes, la scène en cours d'abord ---------- */
  const N = 48;
  const ORDRE = [...new Set([0, N - 1, ...[12, 6, 3, 1].flatMap((pas) => Array.from({ length: Math.ceil(N / pas) }, (_, i) => i * pas))])].filter((i) => i < N);
  const bandes = new Map();
  const priorite = [];
  let enCours = 0;
  const variante = () => (innerHeight > innerWidth * 1.05 ? 'm' : 'd');

  function bande(clip, urgent = false) {
    const cle = `${variante()}/${clip}`;
    let b = bandes.get(cle);
    if (!b) {
      b = { images: new Array(N), attente: ORDRE.slice(), chemin: `images/film/${clip}/${variante()}` };
      bandes.set(cle, b);
      priorite.push(b);
    }
    if (urgent && priorite[0] !== b) { priorite.splice(priorite.indexOf(b), 1); priorite.unshift(b); }
    pomper();
    return b;
  }

  function pomper() {
    while (enCours < 6) {
      const b = priorite.find((x) => x.attente.length);
      if (!b) return;
      const i = b.attente.shift();
      enCours += 1;
      const img = new Image();
      img.src = `${b.chemin}${String(i).padStart(2, '0')}.webp`;
      img.decode().then(() => { b.images[i] = img; demander(); })
        .catch(() => {})
        .finally(() => { enCours -= 1; pomper(); });
    }
  }

  const proche = (b, i) => { for (let e = 0; e < N; e += 1) { const x = b.images[i - e] || b.images[i + e]; if (x) return x; } return null; };

  function couvrir(ctx, img, L, H, zoom = 1) {
    const k = Math.max(L / img.naturalWidth, H / img.naturalHeight) * zoom;
    const l = img.naturalWidth * k, h = img.naturalHeight * k;
    ctx.drawImage(img, (L - l) / 2, (H - h) / 2, l, h);
  }

  // L'image à la position f (nombre à virgule) : la suivante est fondue par-dessus, le mouvement reste souple.
  function vue(ctx, b, f, L, H, zoom = 1) {
    const x = borne(f, 0, N - 1), i = Math.floor(x), r = x - i;
    const a = proche(b, i);
    if (!a) return false;
    couvrir(ctx, a, L, H, zoom);
    const s = b.images[i + 1];
    if (r > 0.03 && s && b.images[i]) {
      const avant = ctx.globalAlpha;
      ctx.globalAlpha = avant * r;
      couvrir(ctx, s, L, H, zoom);
      ctx.globalAlpha = avant;
    }
    return true;
  }

  function ajuster(c) {
    const r = Math.min(devicePixelRatio || 1, 1.5);
    const l = Math.max(1, Math.round(c.clientWidth * r)), h = Math.max(1, Math.round(c.clientHeight * r));
    if (c.width === l && c.height === h) return false;
    c.width = l;
    c.height = h;
    return true;
  }

  /* ---------- Le nom écrit en très grand ---------- */
  const police = (px) => `900 ${px}px "Archivo Affiche", "Archivo", "Arial Black", sans-serif`;

  // Où poser chaque ligne : les accents des capitales (É, È, Ô) ne touchent jamais la ligne du dessus.
  function disposer(ctx, lignes, taille) {
    ctx.font = police(taille);
    ctx.textBaseline = 'alphabetic';
    const hauts = lignes.map((l) => ctx.measureText(l).actualBoundingBoxAscent || taille * 0.74);
    let y = 0;
    const bases = hauts.map((haut, j) => { y = j ? y + Math.max(taille * 0.86, haut + taille * 0.08) : haut; return y; });
    return { bases, hauts, hauteur: y + taille * 0.03 };
  }

  // Une à trois lignes, selon ce qui donne les plus grandes lettres dans la boîte (coupe aussi après un trait d'union).
  function composer(ctx, nom, l, h) {
    const m = String(nom).toUpperCase().match(/[^\s-]+-?|-/g) || [''];
    const ligne = (a, b) => m.slice(a, b).join(' ').replace(/- /g, '-');
    const essais = [[ligne(0)]];
    for (let k = 1; k < m.length; k += 1) {
      essais.push([ligne(0, k), ligne(k)]);
      for (let j = k + 1; j < m.length; j += 1) essais.push([ligne(0, k), ligne(k, j), ligne(j)]);
    }
    let meilleur = null;
    for (const lignes of essais) {
      const hauteur = disposer(ctx, lignes, 100).hauteur;
      const large = Math.max(1, ...lignes.map((x) => ctx.measureText(x).width));
      const taille = Math.min((100 * l) / large, (100 * h) / hauteur);
      if (!meilleur || taille > meilleur.taille) meilleur = { lignes, taille };
    }
    return meilleur;
  }

  // montee < 1 : les lettres arrivent l'une après l'autre.
  function ecrire(ctx, mot, boite, montee = 1) {
    const { lignes, taille } = mot;
    const { bases, hauts, hauteur } = disposer(ctx, lignes, taille);
    const haut = boite.y + (boite.h - hauteur) / 2;
    const total = Math.max(1, lignes.join('').length);
    let rang = 0;
    lignes.forEach((ligne, j) => {
      const large = ctx.measureText(ligne).width;
      const x = boite.x + (boite.l - large) / 2;
      const base = haut + bases[j];
      if (montee >= 1) { ctx.fillText(ligne, x, base); return; }
      ctx.save();
      ctx.beginPath();
      ctx.rect(x - taille, base - hauts[j] - taille * 0.03, large + taille * 2, hauts[j] + taille * 0.07);
      ctx.clip();
      [...ligne].forEach((c, i) => {
        const t = sortie(montee * 1.6 - (rang / total) * 0.6);
        rang += 1;
        ctx.fillText(c, x + ctx.measureText(ligne.slice(0, i)).width, base + (1 - t) * taille);
      });
      ctx.restore();
    });
  }

  // Les zones sombres du film sont relevées d'un ton chaud : le nom reste lisible en entier.
  function eclaircir(ctx, L, H, force) {
    if (force <= 0.01) return;
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = force;
    ctx.fillStyle = '#c65a22';
    ctx.fillRect(0, 0, L, H);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  /* ---------- La porte ---------- */
  const porte = (() => {
    const section = $('.porte'), toile = $('.porte-toile'), ctx = toile.getContext('2d');
    const masque = document.createElement('canvas'), mctx = masque.getContext('2d', { willReadFrequently: true });
    const boiteEl = $('.mot-boite'), bas = $('.porte-bas'), suite = $('.porte-suite');
    const MONTAGE = ['four', 'ouvert', 'croute', 'baguettes'];
    const PAR_SECONDE = 16, DUREE = N / PAR_SECONDE;
    let p = 0, temps = 0, entree = calme ? 1 : 0, pret = calme, mot = null, boite = null, cible = null, cle = '';

    // Le point visé par la plongée : au cœur du trait le plus épais près du centre.
    function viser() {
      mctx.setTransform(1, 0, 0, 1, 0, 0);
      mctx.clearRect(0, 0, masque.width, masque.height);
      mctx.fillStyle = '#000';
      ecrire(mctx, mot, boite, 1);
      const L = masque.width, H = masque.height;
      const pixels = mctx.getImageData(0, 0, L, H).data;
      const plein = (x, y) => x >= 0 && y >= 0 && x < L && y < H && pixels[(y * L + x) * 4 + 3] > 220;
      const mesure = (x, y, dx, dy) => { let n = 0; while (n < L && plein(x + dx * (n + 1), y + dy * (n + 1))) n += 1; return n; };
      const { bases, hauteur } = disposer(mctx, mot.lignes, mot.taille);
      const haut = boite.y + (boite.h - hauteur) / 2;
      let meilleur = null;
      const pas = Math.max(2, Math.round(mot.taille / 60));
      for (let j = 0; j < mot.lignes.length; j += 1) {
        for (const part of [0.14, 0.3, 0.46, 0.6]) {
          const y = Math.round(haut + bases[j] - mot.taille * part);
          for (let x = 0; x < L; x += pas) {
            if (!plein(x, y)) continue;
            const dl = Math.min(mesure(x, y, -1, 0), mesure(x, y, 1, 0)), dh = Math.min(mesure(x, y, 0, -1), mesure(x, y, 0, 1));
            if (dl < 2 || dh < 2) continue;
            // grossissement nécessaire pour que ce trait couvre tout l'écran, un peu pénalisé s'il est excentré
            const s = Math.max(L / (2 * dl), H / (2 * dh)) * 1.08;
            const note = s * (1 + Math.abs(x - L / 2) / L);
            if (!meilleur || note < meilleur.note) meilleur = { x, y, s, note };
          }
        }
      }
      return meilleur || { x: L / 2, y: H / 2, s: 40 };
    }

    function mettreEnPage() {
      ajuster(toile);
      masque.width = toile.width;
      masque.height = toile.height;
      const rs = toile.getBoundingClientRect(), rb = boiteEl.getBoundingClientRect();
      const k = toile.width / Math.max(1, rs.width);
      boite = { x: (rb.left - rs.left) * k, y: (rb.top - rs.top) * k, l: Math.max(10, rb.width * k), h: Math.max(10, rb.height * k) };
      mot = composer(mctx, Site.contenu.commerce.nom, boite.l, boite.h);
      cible = viser();
      cle = '';
    }

    function dessiner() {
      const L = toile.width, H = toile.height, fond = couleur('--nuit', '#120b07');
      const k = Math.floor(temps / DUREE) % MONTAGE.length, t = temps % DUREE, f = t * PAR_SECONDE;
      const courant = bande(MONTAGE[k], true);
      const fondu = lisse(DUREE - 0.5, DUREE, t);
      // la séquence suivante ne se charge qu'à l'approche de son tour : la page reste légère à l'arrivée
      const suivant = t > DUREE * 0.4 ? bande(MONTAGE[(k + 1) % MONTAGE.length]) : null;
      const filmer = (alpha) => {
        ctx.globalAlpha = alpha;
        if (!vue(ctx, courant, f, L, H, 1.08 - 0.05 * (t / DUREE))) {
          // en attendant les images, les lettres restent chaudes
          const g = ctx.createLinearGradient(0, 0, 0, H);
          g.addColorStop(0, '#f6c96a');
          g.addColorStop(1, '#a8461a');
          ctx.fillStyle = g;
          ctx.fillRect(0, 0, L, H);
        }
        if (fondu > 0 && suivant) { ctx.globalAlpha = alpha * fondu; vue(ctx, suivant, 0, L, H, 1.08); }
        ctx.globalAlpha = 1;
      };
      const e = accelere(lisse(0.03, 0.7, p));
      const plein = lisse(0.56, 0.72, p);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalCompositeOperation = 'source-over';
      ctx.clearRect(0, 0, L, H);
      if (plein < 1) {
        filmer(1);
        const nouvelle = `${e.toFixed(4)}:${entree.toFixed(3)}`;
        if (nouvelle !== cle) {
          cle = nouvelle;
          mctx.setTransform(1, 0, 0, 1, 0, 0);
          mctx.clearRect(0, 0, L, H);
          const s = Math.exp(e * Math.log(cible.s));
          const cx = melange(cible.x, L / 2, e), cy = melange(cible.y, H / 2, e);
          mctx.setTransform(s, 0, 0, s, cx - cible.x * s, cy - cible.y * s);
          mctx.fillStyle = '#000';
          ecrire(mctx, mot, boite, entree);
        }
        eclaircir(ctx, L, H, 0.5 * (1 - e));
        ctx.globalCompositeOperation = 'destination-in';
        ctx.drawImage(masque, 0, 0);
        // autour des lettres : le film à peine visible, puis la couleur de la nuit
        ctx.globalCompositeOperation = 'destination-over';
        const ombre = proche(courant, Math.round(f));
        if (ombre) { ctx.globalAlpha = 0.2; couvrir(ctx, ombre, L, H, 1.08); ctx.globalAlpha = 1; }
        ctx.fillStyle = fond;
        ctx.fillRect(0, 0, L, H);
        ctx.globalCompositeOperation = 'source-over';
      }
      if (plein > 0) filmer(plein);
      // la nuit tombe sur la première image du film : le passage à la partie suivante est invisible
      const nuit = lisse(0.74, 0.9, p);
      if (nuit > 0) {
        const farine = bande('farine');
        ctx.globalAlpha = nuit;
        if (!vue(ctx, farine, 0, L, H, 1.12)) { ctx.fillStyle = fond; ctx.fillRect(0, 0, L, H); }
        ctx.globalAlpha = nuit * 0.55;
        ctx.fillStyle = fond;
        ctx.fillRect(0, 0, L, H);
        ctx.globalAlpha = 1;
      }
      const parti = lisse(0, 0.14, p);
      bas.style.opacity = String(1 - parti);
      bas.style.transform = `translate3d(0, ${(-parti * 70).toFixed(1)}px, 0)`;
      bas.style.visibility = parti >= 1 ? 'hidden' : '';
      suite.style.opacity = String(lisse(0.82, 0.93, p));
      suite.style.transform = `translate3d(0, ${((1 - lisse(0.82, 0.96, p)) * 40).toFixed(1)}px, 0)`;
    }

    function image(dt) {
      if (!mot) return false;
      const c = calme ? 0 : avance(section);
      p = suivre(p, c, dt, 10);
      if (p > 0.2) bande('farine');
      const joue = !calme && !pause && p < 0.84;
      if (joue) temps += dt;
      if (pret && entree < 1) entree = Math.min(1, entree + dt / 1.5);
      dessiner();
      return joue || p !== c || (pret && entree < 1);
    }

    return { section, image, mettreEnPage, commencer: () => { pret = true; demander(); } };
  })();

  /* ---------- Le film de la nuit ---------- */
  const film = (() => {
    const section = $('.film'), toile = $('.film-toile'), ctx = toile.getContext('2d'), grain = $('.film-poussiere'), gctx = grain.getContext('2d');
    const horloge = $('.film-heure'), reperes = $('.film-reperes'), fil = $('.fil');
    const TRANSITIONS = ['grigne', 'voute'];
    const GENRES = { farine: 'farine', petrin: 'farine', four: 'braise', baguettes: 'vapeur', croute: 'miette' };
    let u = 0, actif = -1, affichee = -1, rouleaux = [], particules = [], genre = null;
    const chapitres = () => Site.contenu.nuit.chapitres;
    const lire = (h) => { const [a, b] = String(h).split(':'); return `${Number(a)} h${b && b !== '00' ? ` ${b}` : ''}`; };

    function construire() {
      rouleaux = [];
      horloge.replaceChildren(...['0', '0', ':', '0', '0'].map((c) => {
        if (c === ':') return Site.el('span', { class: 'deux-points' }, ':');
        const r = Site.el('span', { class: 'rouleau' }, [...'0123456789'].map((d) => Site.el('span', {}, d)));
        rouleaux.push(r);
        return Site.el('span', { class: 'chiffre' }, r);
      }));
      $$('button', reperes).forEach((b) => b.remove());
      reperes.append(...chapitres().map((c, i) => Site.el('button', { type: 'button', onclick: () => aller(i), title: c.titre, 'aria-label': `${lire(c.heure)} : ${c.titre}` }, lire(c.heure))));
      actif = -1;
      affichee = -1;
    }

    function aller(i) {
      const n = chapitres().length;
      const y = section.getBoundingClientRect().top + scrollY + (section.offsetHeight - innerHeight) * ((i + 0.3) / n);
      scrollTo({ top: y, behavior: calme ? 'auto' : 'smooth' });
    }

    function semer(g) {
      genre = g;
      const n = !g ? 0 : g === 'vapeur' ? 9 : innerWidth < 700 ? 45 : 95;
      particules = Array.from({ length: n }, () => ({ x: Math.random(), y: Math.random() * 1.1, z: 0.25 + Math.random() * 0.75, a: Math.random() * 6.28 }));
    }

    function poussiere(dt, t, vitesse) {
      const L = grain.width, H = grain.height, k = L / Math.max(1, grain.clientWidth);
      gctx.clearRect(0, 0, L, H);
      if (!genre) return;
      const entraine = borne(vitesse / innerHeight, -3, 3);
      for (const q of particules) {
        if (!pause) {
          if (genre === 'farine') { q.y += (0.025 + 0.05 * q.z) * dt; q.x += Math.sin(t * 0.7 + q.a) * 0.012 * dt; }
          else if (genre === 'braise') { q.y -= (0.07 + 0.2 * q.z) * dt; q.x += Math.sin(t * 2.2 + q.a) * 0.035 * dt; }
          else if (genre === 'vapeur') { q.y -= (0.04 + 0.05 * q.z) * dt; q.x += Math.sin(t * 0.5 + q.a) * 0.02 * dt; }
          else q.y += (0.09 + 0.15 * q.z) * dt;
        }
        q.y -= entraine * q.z * dt * 0.35;
        q.y = ((q.y % 1.1) + 1.1) % 1.1;
        q.x = ((q.x % 1) + 1) % 1;
        const x = q.x * L, y = (q.y - 0.05) * H;
        if (genre === 'vapeur') {
          const r = (70 + 150 * q.z) * k, g = gctx.createRadialGradient(x, y, 0, x, y, r);
          g.addColorStop(0, 'rgba(255,244,230,.11)');
          g.addColorStop(1, 'rgba(255,244,230,0)');
          gctx.fillStyle = g;
          gctx.fillRect(x - r, y - r, r * 2, r * 2);
          continue;
        }
        let r;
        if (genre === 'braise') {
          gctx.globalCompositeOperation = 'lighter';
          gctx.fillStyle = `rgba(255,${Math.round(120 + 100 * q.z)},40,${(0.3 + 0.6 * Math.abs(Math.sin(t * 4 + q.a))).toFixed(2)})`;
          r = 0.8 + 2.4 * q.z;
        } else if (genre === 'miette') {
          gctx.fillStyle = `rgba(228,172,100,${(0.3 + 0.45 * q.z).toFixed(2)})`;
          r = 1 + 2.4 * q.z;
        } else {
          gctx.fillStyle = `rgba(245,240,232,${(0.16 + 0.55 * q.z * q.z).toFixed(2)})`;
          r = 0.7 + 2.3 * q.z * q.z;
        }
        gctx.beginPath();
        gctx.arc(x, y, r * k, 0, 6.2832);
        gctx.fill();
      }
      gctx.globalCompositeOperation = 'source-over';
    }

    // Deux passages : le coup de lame (en biais) et la voûte du four (en arche).
    function forme(nom, L, H, t) {
      const e = accelere(t), zone = new Path2D(), bord = new Path2D();
      if (nom === 'grigne') {
        const pente = H * 0.42, x = melange(L + pente, -pente * 1.06, e);
        zone.moveTo(x + pente, -2); zone.lineTo(L + pente * 3, -2); zone.lineTo(L + pente * 3, H + 2); zone.lineTo(x - pente, H + 2); zone.closePath();
        bord.moveTo(x + pente, -2); bord.lineTo(x - pente, H + 2);
      } else {
        const l = melange(L * 0.08, L * 1.85, e), haut = melange(H * 1.02, -l / 2 - 4, e), cx = L / 2, r = l / 2;
        for (const c of [zone, bord]) { c.moveTo(cx - r, H + 8); c.lineTo(cx - r, haut + r); c.arc(cx, haut + r, r, Math.PI, Math.PI * 2); c.lineTo(cx + r, H + 8); }
        zone.closePath();
      }
      return { zone, bord };
    }

    function dessiner() {
      const ch = chapitres(), n = ch.length;
      if (!n) return;
      const pos = u * n, k = Math.min(n - 1, Math.floor(pos)), q = borne(pos - k);
      const L = toile.width, H = toile.height;
      ctx.fillStyle = couleur('--nuit', '#120b07');
      ctx.fillRect(0, 0, L, H);
      vue(ctx, bande(ch[k].clip, true), q * (N - 1), L, H, 1.12 - 0.12 * lisse(0, 1, q));
      if (k < n - 1) bande(ch[k + 1].clip);
      if (k < n - 2 && q > 0.4) bande(ch[k + 2].clip);
      const passage = k < n - 1 ? borne((q - 0.72) / 0.28) : 0;
      if (passage > 0) {
        const { zone, bord } = forme(TRANSITIONS[k % TRANSITIONS.length], L, H, passage);
        ctx.save();
        ctx.clip(zone);
        vue(ctx, bande(ch[k + 1].clip), 0, L, H, 1.12 + 0.14 * (1 - accelere(passage)));
        ctx.restore();
        ctx.globalAlpha = Math.sin(passage * Math.PI);
        ctx.strokeStyle = couleur('--beurre', '#f2b845');
        ctx.lineWidth = Math.max(3, L / 320);
        ctx.stroke(bord);
        ctx.globalAlpha = 1;
      }
      const montre = passage > 0.5 ? k + 1 : k;
      if (montre !== actif) {
        actif = montre;
        $$('.film-chapitres li').forEach((li, i) => li.classList.toggle('actif', i === montre));
        $$('button', reperes).forEach((b, i) => b.setAttribute('aria-current', i === montre ? 'step' : 'false'));
        const g = GENRES[ch[montre].clip] || null;
        if (g !== genre || !particules.length) semer(g);
      }
      const de = Site.minutes(ch[k].heure), vers = k < n - 1 ? Site.minutes(ch[k + 1].heure) : de;
      const heure = Math.round(melange(de, vers, lisse(0.25, 1, q)) / 5) * 5;
      if (heure !== affichee) {
        affichee = heure;
        const s = `${String(Math.floor(heure / 60) % 24).padStart(2, '0')}${String(heure % 60).padStart(2, '0')}`;
        rouleaux.forEach((r, i) => { r.style.transform = `translateY(${-Number(s[i])}em)`; });
      }
      fil.style.transform = `scaleX(${u.toFixed(4)})`;
    }

    function image(dt, t, vitesse) {
      if (calme) return false;
      const c = avance(section);
      u = suivre(u, c, dt, 8);
      ajuster(toile);
      ajuster(grain);
      dessiner();
      poussiere(dt, t, vitesse);
      return u !== c || (!pause && Boolean(genre));
    }

    return { section, image, construire };
  })();

  /* ---------- Les deux rubans ---------- */
  const rubans = (() => {
    const section = $('.rubans');
    let x = 0;
    function image(dt) {
      if (calme) return false;
      const r = section.getBoundingClientRect();
      const c = borne((innerHeight - r.top) / (innerHeight + r.height));
      x = suivre(x, c, dt, 6);
      const [a, b] = $$('.piste', section);
      a.style.transform = `translate3d(${(-x * 42 - 2).toFixed(3)}vw, 0, 0)`;
      b.style.transform = `translate3d(${(x * 42 - 46).toFixed(3)}vw, 0, 0)`;
      return x !== c;
    }
    return { section, image };
  })();

  /* ---------- La roue des produits ---------- */
  const roue = (() => {
    const section = $('.roue'), scene = $('.roue-scene'), disque = $('.disque');
    let d = 0, actif = -1;
    const nb = () => disque.children.length;
    // chaque produit s'arrête au centre, puis la roue passe au suivant
    function cible() {
      const n = nb(), x = avance(section) * (n - 1), i = Math.floor(x);
      return Math.max(0, Math.min(n - 1, i + accelere((x - i - 0.18) / 0.64)));
    }

    function placer() {
      const n = nb();
      if (!n) return;
      const L = scene.clientWidth, H = scene.clientHeight, etroit = innerWidth <= 860;
      const rayon = etroit ? H * 0.72 : H * 1.02, pas = etroit ? 25 : 27;
      const cx = etroit ? L * 0.5 : L * 0.69, cy = etroit ? H * 0.31 : H * 0.52;
      [...disque.children].forEach((v, i) => {
        const e = i - d, a = (e * pas * Math.PI) / 180, loin = Math.abs(e);
        const x = cx + rayon * Math.sin(a), y = cy + rayon * (1 - Math.cos(a));
        const s = 1 - 0.3 * Math.min(1, loin) - 0.1 * borne(loin - 1);
        v.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -50%) rotate(${(e * pas * 0.85).toFixed(2)}deg) scale(${s.toFixed(3)})`;
        // à gauche (sur grand écran), les produits déjà vus s'effacent vite : ils laissent la place au texte
        const opacite = !etroit && e < 0 ? 1 - borne(loin * 1.15) : 1 - 0.32 * Math.min(2, loin);
        v.style.opacity = String(Math.max(0, opacite));
        v.style.zIndex = String(100 - Math.round(loin * 10));
        v.style.visibility = opacite < 0.04 || loin > 2.4 ? 'hidden' : '';
        v.classList.toggle('centre', loin < 0.5);
      });
      const k = Math.max(0, Math.min(n - 1, Math.round(d)));
      if (k !== actif) {
        actif = k;
        scene.style.backgroundColor = disque.children[k].dataset.teinte;
        Site.ficheRoue(k);
      }
    }

    let visee = null, quand = 0;
    function aller(k) {
      const n = nb(), i = Math.max(0, Math.min(n - 1, k));
      visee = i;
      quand = performance.now();
      const y = section.getBoundingClientRect().top + scrollY + (section.offsetHeight - innerHeight) * (n > 1 ? i / (n - 1) : 0);
      scrollTo({ top: Math.ceil(y), behavior: calme ? 'auto' : 'smooth' });
    }
    // Deux appuis rapprochés avancent bien de deux produits.
    const avancer = (sens) => aller((visee !== null && performance.now() - quand < 900 ? visee : Math.round(cible())) + sens);

    $('.roue-prec').addEventListener('click', () => avancer(-1));
    $('.roue-suiv').addEventListener('click', () => avancer(1));
    $('.roue-nav').addEventListener('keydown', (e) => {
      if (e.key === 'ArrowLeft') { e.preventDefault(); avancer(-1); }
      if (e.key === 'ArrowRight') { e.preventDefault(); avancer(1); }
    });
    // Au doigt : glisser sur le côté fait aussi tourner la roue.
    let depart = null;
    scene.addEventListener('pointerdown', (e) => { depart = e.pointerType === 'mouse' ? null : { x: e.clientX, y: e.clientY }; });
    scene.addEventListener('pointerup', (e) => {
      if (!depart) return;
      const dx = e.clientX - depart.x, dy = e.clientY - depart.y;
      depart = null;
      if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.3) avancer(-Math.sign(dx));
    });

    function image(dt) {
      if (calme || !nb()) return false;
      const c = cible();
      d = suivre(d, c, dt, 7);
      placer();
      return d !== c;
    }
    return { section, image, aller, refaire: () => { actif = -1; d = Math.min(d, Math.max(0, nb() - 1)); if (!calme && !section.hidden) placer(); } };
  })();

  /* ---------- La phrase qui se remplit, le décor qui glisse, la porte qui s'ouvre ---------- */
  const manifeste = (() => {
    const section = $('.manifeste');
    let x = 0;
    function image(dt) {
      if (calme) return false;
      const r = section.getBoundingClientRect();
      const c = borne((innerHeight * 0.85 - r.top) / Math.max(1, r.height * 0.85));
      x = suivre(x, c, dt, 8);
      const mots = $$('.m', section), l = x * (mots.length + 2);
      mots.forEach((m, i) => { m.style.opacity = String(borne(l - i, 0.16, 1)); });
      return x !== c;
    }
    return { section, image };
  })();

  const saison = (() => {
    const section = $('.saison');
    let x = 0;
    function image(dt) {
      const img = $('.saison-fond img', section);
      if (calme || !img) return false;
      const r = section.getBoundingClientRect();
      const c = borne((innerHeight - r.top) / (innerHeight + r.height));
      x = suivre(x, c, dt, 8);
      img.style.transform = `translate3d(0, ${((x - 0.5) * 16).toFixed(2)}%, 0) scale(${(1.3 - 0.16 * x).toFixed(3)})`;
      return x !== c;
    }
    return { section, image };
  })();

  const venir = (() => {
    const section = $('.venir'), photo = $('.venir-photo');
    let x = 1;
    function image(dt) {
      if (calme) return false;
      const r = section.getBoundingClientRect();
      const c = 1 - sortie((innerHeight * 0.92 - r.top) / (innerHeight * 0.95));
      x = suivre(x, c, dt, 7);
      photo.style.setProperty('--ferme', x.toFixed(4));
      return x !== c;
    }
    return { section, image };
  })();

  /* ---------- Le nom filmé au bas de la page ---------- */
  const pied = (() => {
    const toile = $('.pied-mot'), ctx = toile.getContext('2d');
    const masque = document.createElement('canvas'), mctx = masque.getContext('2d');
    let temps = 0, pretA = false;
    function mettreEnPage() {
      ajuster(toile);
      masque.width = toile.width;
      masque.height = toile.height;
      const boite = { x: masque.width * 0.01, y: 0, l: masque.width * 0.98, h: masque.height };
      const mot = composer(mctx, Site.contenu.commerce.nom, boite.l, boite.h);
      mctx.clearRect(0, 0, masque.width, masque.height);
      mctx.fillStyle = '#000';
      ecrire(mctx, mot, boite, 1);
      pretA = true;
    }
    function image(dt) {
      if (!pretA) return false;
      if (!pause && !calme) temps += dt;
      const L = toile.width, H = toile.height;
      const aller = (N - 1) / 11, t = temps % (aller * 2), f = (t < aller ? t : aller * 2 - t) * 11;
      ctx.globalCompositeOperation = 'source-over';
      ctx.clearRect(0, 0, L, H);
      if (!vue(ctx, bande('ouvert'), f, L, H, 1)) { ctx.fillStyle = couleur('--accent', '#ee6a2c'); ctx.fillRect(0, 0, L, H); }
      eclaircir(ctx, L, H, 0.3);
      ctx.globalCompositeOperation = 'destination-in';
      ctx.drawImage(masque, 0, 0);
      ctx.globalCompositeOperation = 'source-over';
      return !pause && !calme;
    }
    return { section: toile, image, mettreEnPage };
  })();

  /* ---------- L'aperçu qui suit la souris dans la liste ---------- */
  const apercu = (() => {
    const boite = $('.apercu-souris'), img = $('img', boite), lignes = $('.lignes');
    let x = 0, y = 0, cx = 0, cy = 0;
    if (pointeurFin && !calme) {
      lignes.addEventListener('pointermove', (e) => {
        const li = e.target.closest('.ligne'), src = li && $('.vignette img', li)?.getAttribute('src');
        if (!src || e.target.closest('.ajout')) { boite.classList.remove('vu'); return; }
        if (img.getAttribute('src') !== src) img.setAttribute('src', src);
        // entre le nom et le prix : l'aperçu ne cache aucun texte
        cx = innerWidth * 0.57 + (e.clientX / innerWidth - 0.5) * 90;
        cy = e.clientY;
        if (!boite.classList.contains('vu')) { x = cx; y = cy; boite.classList.add('vu'); }
        demander();
      });
      lignes.addEventListener('pointerleave', () => boite.classList.remove('vu'));
      addEventListener('scroll', () => boite.classList.remove('vu'), { passive: true });
    }
    function image(dt) {
      if (!boite.classList.contains('vu')) return false;
      x = suivre(x, cx, dt, 12);
      y = suivre(y, cy, dt, 12);
      boite.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -50%) rotate(${borne((cx - x) * 0.09, -12, 12).toFixed(2)}deg)`;
      return x !== cx || y !== cy;
    }
    return { section: null, image };
  })();

  /* ---------- La boucle ---------- */
  const effets = [porte, film, rubans, roue, manifeste, saison, venir, pied, apercu];
  let demande = 0, avant = 0, dernierY = scrollY;
  function demander() { if (!demande) demande = requestAnimationFrame(boucle); }
  function boucle(instant) {
    demande = 0;
    const dt = avant ? Math.min(0.05, Math.max(0.001, (instant - avant) / 1000)) : 0.016;
    avant = instant;
    const vitesse = (scrollY - dernierY) / dt;
    dernierY = scrollY;
    let encore = false;
    for (const e of effets) if (!e.section || e.vu) encore = e.image(dt, instant / 1000, vitesse) || encore;
    if (encore) demander(); else avant = 0;
  }

  const observateur = new IntersectionObserver((entrees) => {
    for (const x of entrees) { const e = effets.find((f) => f.section === x.target); if (e) e.vu = x.isIntersecting; }
    demander();
  }, { rootMargin: '4% 0px' });
  effets.filter((e) => e.section).forEach((e) => observateur.observe(e.section));

  /* ---------- Apparitions ---------- */
  const guet = new IntersectionObserver((entrees) => {
    for (const x of entrees) if (x.isIntersecting) { x.target.classList.add('vu'); guet.unobserve(x.target); }
  }, { rootMargin: '0px 0px -8% 0px' });
  function apparitions() {
    $$('[data-revele], [data-mots], .venir-infos').forEach((n) => { if (calme) n.classList.add('vu'); else if (!n.classList.contains('vu')) guet.observe(n); });
  }

  /* ---------- L'envol vers « Réserver » ---------- */
  function envoler(src, de) {
    const cible = $$('.entete [data-ouvrir-reservation], .barre-mobile [data-ouvrir-reservation]').find((b) => b.offsetWidth > 0);
    if (!cible) return;
    const arrive = () => { cible.classList.remove('bond'); void cible.offsetWidth; cible.classList.add('bond'); };
    if (calme || !src) return;
    const a = { x: de.left + de.width / 2, y: de.top + de.height / 2 };
    const r = cible.getBoundingClientRect();
    const dx = r.left + r.width / 2 - a.x, dy = r.top + r.height / 2 - a.y;
    const v = Site.el('img', { src, alt: '', class: 'envol', style: `left:${a.x}px;top:${a.y}px` });
    document.body.append(v);
    v.animate([
      { transform: 'translate(-50%, -50%) scale(.35) rotate(0deg)', opacity: 0.2 },
      { transform: `translate(calc(-50% + ${dx * 0.3}px), calc(-50% + ${dy * 0.3 - 150}px)) scale(1.15) rotate(-14deg)`, opacity: 1, offset: 0.38 },
      { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(.16) rotate(20deg)`, opacity: 0.7 }
    ], { duration: 900, easing: 'cubic-bezier(.5, .05, .35, 1)' }).finished.then(() => { v.remove(); arrive(); }).catch(() => v.remove());
  }

  /* ---------- Boutons aimantés, en-tête, pause ---------- */
  if (pointeurFin && !calme) {
    let aimante = null;
    addEventListener('pointermove', (e) => {
      const b = e.target.closest?.('.bouton.principal:not(:disabled)');
      if (aimante && aimante !== b) aimante.style.translate = '';
      aimante = b;
      if (!b) return;
      const r = b.getBoundingClientRect();
      b.style.translate = `${((e.clientX - r.left - r.width / 2) * 0.14).toFixed(1)}px ${((e.clientY - r.top - r.height / 2) * 0.24).toFixed(1)}px`;
    }, { passive: true });
  }
  const entete = $('.entete');
  const majEntete = () => entete.classList.toggle('pleine', scrollY > 40 && !($('.porte').getBoundingClientRect().bottom > innerHeight * 0.5));
  const boutonPause = $('.pause');
  boutonPause.addEventListener('click', () => {
    pause = !pause;
    boutonPause.setAttribute('aria-pressed', String(pause));
    const libelle = pause ? 'Relancer les animations' : 'Figer les animations';
    boutonPause.setAttribute('aria-label', libelle);
    boutonPause.title = libelle;
    demander();
  });

  function remettreEnPage() {
    porte.mettreEnPage();
    pied.mettreEnPage();
    roue.refaire();
    demander();
  }
  function rafraichir() {
    film.construire();
    remettreEnPage();
    apparitions();
    majEntete();
  }

  addEventListener('scroll', () => { majEntete(); demander(); }, { passive: true });
  addEventListener('resize', () => { remettreEnPage(); majEntete(); });
  rafraichir();
  // La grande police doit être là avant de dessiner le nom ; au pire on commence sans l'attendre.
  const police900 = document.fonts?.load('900 100px "Archivo Affiche"') || Promise.resolve();
  Promise.race([police900, new Promise((ok) => setTimeout(ok, 1200))]).then(() => { remettreEnPage(); porte.commencer(); });
  document.fonts?.ready.then(remettreEnPage);

  return { calme, rafraichir, apparitions, envoler, allerRoue: (k) => roue.aller(k) };
})();
