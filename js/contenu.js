/* Contenu de départ du site : une boulangerie FICTIVE pour la démonstration.
   Tout se modifie depuis « Espace boulanger » (en bas du site), sans toucher à ce fichier.
   Pour un nouveau client : changer ces valeurs, ou les saisir dans l'Espace boulanger puis exporter. */
window.CONTENU_DEFAUT = {
  commerce: {
    nom: 'Aubade',
    type: 'Boulangerie artisanale',
    ville: 'Tours',
    accroche: 'Le pain est prêt avant que la ville se lève.',
    presentation: 'Pains au levain, viennoiseries au beurre et gâteaux faits sur place, chaque nuit.',
    manifeste: 'Ici, le pain se fait sur place. La pâte repose pendant que la rue dort, le four chauffe avant l’aube, et la première fournée sort quand la ville se réveille.',
    devise: 'Fait sur place · Au levain · Au beurre · Chaque nuit',
    adresse: '12 rue de l’Exemple, 37000 Tours',
    telephone: '02 61 91 04 12',
    sms: '06 39 98 12 34',
    paiements: 'Espèces, carte bancaire, titres-restaurant',
    acces: 'Entrée de plain-pied, accessible en fauteuil roulant. Arrêt de tramway à deux minutes.',
    // la photo de la devanture, dans la partie « Venir »
    photo: 'images/produits/boutique.webp'
  },
  // Du lundi au dimanche : des plages [ouverture, fermeture] ; liste vide = fermé.
  horaires: [
    [],
    [['07:00', '19:30']],
    [['07:00', '19:30']],
    [['07:00', '19:30']],
    [['07:00', '19:30']],
    [['07:00', '19:30']],
    [['07:30', '13:00']]
  ],
  fermetures: ['2026-12-25'],
  alaune: {
    actif: true,
    titre: 'Les bûches de Noël se réservent maintenant',
    texte: 'Biscuit roulé et ganache au chocolat noir. Réservez avant le 20 décembre, retirez le 24.',
    produit: 'buche',
    image: 'images/produits/buche-large.webp'
  },
  categories: ['Pains', 'Viennoiseries', 'Gourmandises', 'Salé'],
  // Les 8 premiers produits visibles tournent sur la roue, dans cet ordre.
  produits: [
    { id: 'croissant', nom: 'Croissant au beurre', categorie: 'Viennoiseries', prix: 1.2, description: 'Pâte feuilletée au beurre, dorée à l’œuf.', allergenes: 'Gluten, lait, œuf', image: 'images/produits/croissant.webp', etat: 'dispo', nouveau: false, commande: false },
    { id: 'baguette', nom: 'Baguette tradition', categorie: 'Pains', prix: 1.3, description: 'Levain et longue fermentation : une croûte qui craque, une mie crème.', allergenes: 'Gluten (blé)', image: 'images/produits/baguette.webp', etat: 'dispo', nouveau: false, commande: false },
    { id: 'boule', nom: 'Pain au levain, 800 g', categorie: 'Pains', prix: 4.8, description: 'Mie alvéolée, goût légèrement acidulé. Se garde trois jours.', allergenes: 'Gluten (blé, seigle)', image: 'images/produits/boule.webp', etat: 'dispo', nouveau: false, commande: false },
    { id: 'pain-chocolat', nom: 'Pain au chocolat', categorie: 'Viennoiseries', prix: 1.4, description: 'Deux barres de chocolat noir dans un feuilletage croustillant.', allergenes: 'Gluten, lait, œuf, soja', image: 'images/produits/pain-chocolat.webp', etat: 'dispo', nouveau: false, commande: false },
    { id: 'buche', nom: 'Bûche au chocolat, 6 parts', categorie: 'Gourmandises', prix: 28, description: 'Biscuit roulé, ganache au chocolat noir.', allergenes: 'Gluten, lait, œuf, soja', image: 'images/produits/buche.webp', etat: 'dispo', nouveau: true, commande: true },
    { id: 'brioche', nom: 'Brioche pur beurre', categorie: 'Gourmandises', prix: 5.5, description: 'Moelleuse, au beurre et aux œufs frais. Pour le petit-déjeuner du dimanche.', allergenes: 'Gluten, lait, œuf', image: 'images/produits/brioche.webp', etat: 'rupture', nouveau: false, commande: false },
    { id: 'sandwich', nom: 'Sandwich jambon-fromage', categorie: 'Salé', prix: 4.6, description: 'Baguette du matin, jambon cuit et fromage.', allergenes: 'Gluten, lait', image: 'images/produits/sandwich.webp', etat: 'dispo', nouveau: false, commande: false }
  ],
  // Le film au défilement : « clip » désigne un dossier d'images dans site/images/film/.
  nuit: {
    titre: 'La nuit au fournil',
    chapitres: [
      { heure: '02:00', clip: 'farine', titre: 'La farine', texte: 'La ville dort. Au fournil, la farine, l’eau, le sel et le levain se rencontrent.' },
      { heure: '03:15', clip: 'petrin', titre: 'Le pétrin', texte: 'On travaille la pâte jusqu’à ce qu’elle devienne souple et vivante.' },
      { heure: '04:30', clip: 'four', titre: 'Le feu', texte: 'Le four monte en température. La pâte, elle, a pris son temps.' },
      { heure: '05:40', clip: 'baguettes', titre: 'La fournée', texte: 'Les baguettes sortent. Ça craque, et toute la rue le sent.' },
      { heure: '06:30', clip: 'croute', titre: 'La croûte', texte: 'On coupe la première miche : croûte épaisse, mie crème.' },
      { heure: '07:00', clip: 'ouvert', titre: 'On ouvre', texte: 'Le comptoir est plein. Il ne manque que vous.' }
    ]
  },
  style: { theme: 'four', police: 'journal', accent: '', nuit: true, roue: true },
  carte: { adresse: '' }
};
