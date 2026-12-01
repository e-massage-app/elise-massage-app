// Tests des regles des cartes cadeaux (node --test tests/bons-cadeaux.test.js).
// Donnees fictives : aucun chiffre reel d'Elise ici (le depot est public).
const assert = require('node:assert/strict');
const test = require('node:test');
const B = require('../js/core/bons-cadeaux.js');

test('ajouterMois : jour garde, ramene au dernier jour du mois', () => {
  assert.equal(B.ajouterMois('2026-03-10', 6), '2026-09-10');
  assert.equal(B.ajouterMois('2026-08-31', 6), '2027-02-28');   // et non 3 mars
  assert.equal(B.ajouterMois('2027-08-31', 6), '2028-02-29');   // annee bissextile
  assert.equal(B.ajouterMois('2026-01-31', 1), '2026-02-28');
  assert.equal(B.ajouterMois('2026-10-31', 1), '2026-11-30');
  assert.equal(B.ajouterMois('2026-12-15', 1), '2027-01-15');
  assert.equal(B.ajouterMois('2028-02-29', 12), '2029-02-28');
  assert.equal(B.ajouterMois('2026-03-31', -1), '2026-02-28');
});

test('ajouterMois : pas de decalage d\'un jour l\'hiver (heure d\'ete / UTC)', () => {
  // new Date('2026-11-15') + setMonth + toISOString donnait le 14 mai en France
  assert.equal(B.ajouterMois('2026-11-15', 6), '2027-05-15');
  assert.equal(B.ajouterMois('2026-12-01', 6), '2027-06-01');
});

test('ajouterMois : date vide ou invalide -> chaine vide', () => {
  assert.equal(B.ajouterMois('', 6), '');
  assert.equal(B.ajouterMois(undefined, 6), '');
  assert.equal(B.ajouterMois('15/11/2026', 6), '');
});

test('statutEffectif : la date de fin decide, jour de fin inclus', () => {
  const auj = '2026-11-02';
  assert.equal(B.statutEffectif({ statut: 'actif', dateExpiration: '2026-11-02' }, auj), 'actif');
  assert.equal(B.statutEffectif({ statut: 'actif', dateExpiration: '2026-11-01' }, auj), 'expire');
  assert.equal(B.statutEffectif({ statut: 'actif', dateExpiration: '' }, auj), 'actif');
});

test('statutEffectif : une carte prolongee redevient active, meme stockee « expire »', () => {
  assert.equal(B.statutEffectif({ statut: 'expire', dateExpiration: '2027-05-01' }, '2026-11-02'), 'actif');
  assert.equal(B.statutEffectif({ statut: 'expire', dateExpiration: '2026-10-01' }, '2026-11-02'), 'expire');
});

test('statutEffectif : utilisation forcee d\'une carte expiree = active', () => {
  assert.equal(B.statutEffectif({ statut: 'actif', forceUtilise: true, dateExpiration: '2026-01-01' }, '2026-11-02'), 'actif');
  assert.equal(B.statutEffectif({ statut: 'expire', forceUtilise: true, dateExpiration: '2026-01-01' }, '2026-11-02'), 'actif');
});

test('statutEffectif : utilisee et remboursee sont definitifs', () => {
  assert.equal(B.statutEffectif({ statut: 'utilise', dateExpiration: '2030-01-01' }, '2026-11-02'), 'utilise');
  assert.equal(B.statutEffectif({ statut: 'rembourse', dateExpiration: '2020-01-01' }, '2026-11-02'), 'rembourse');
  assert.equal(B.statutEffectif(null, '2026-11-02'), null);
});

test('statutEffectif ne modifie jamais la carte', () => {
  const bon = { statut: 'actif', dateExpiration: '2026-01-01' };
  B.statutEffectif(bon, '2026-11-02');
  assert.deepEqual(bon, { statut: 'actif', dateExpiration: '2026-01-01' });
});

test('ficheDuNom : nom exact d\'une seule fiche (casse, accents, espaces ignores)', () => {
  const clients = [
    { id: 'c1', prenom: 'Léa', nom: 'Fictive' },
    { id: 'c2', prenom: 'Zoé', nom: 'Exemple' },
    { id: 'c3', prenom: 'Zoé', nom: 'Exemple' }
  ];
  assert.equal(B.ficheDuNom(clients, '  lea   FICTIVE ').id, 'c1');
  assert.equal(B.ficheDuNom(clients, 'Léa'), null);            // nom partiel : pas devine
  assert.equal(B.ficheDuNom(clients, 'Zoé Exemple'), null);    // homonymes : pas devine
  assert.equal(B.ficheDuNom(clients, ''), null);
});

// ===== v1.5.0.0 : abonnements (seances) et bons « montant » (solde) =====
const presta = (id, bonId, prix, montantBon, date = '2026-12-10') => ({ id, bonCadeauId: bonId, prix, montantBon, date });

test('v1.5.0.0 : abonnement de 6 seances, le compteur se deduit des prestations liees', () => {
  const bon = { id: 'b1', nature: 'abonnement', seances: 6, montant: 430, statut: 'actif' };
  const ps = [presta('p1', 'b1', 80), presta('p2', 'b1', 80), presta('p3', 'autre', 80)];
  const e = B.etatDuBon(bon, ps);
  assert.equal(e.seancesUtilisees, 2);
  assert.equal(e.seancesRestantes, 4);
  assert.equal(e.epuise, false);
  assert.equal(B.resumeDuBon(bon, ps), '2 séances sur 6');
  assert.equal(B.statutApresUtilisation(bon, ps), 'actif');
  const six = [1, 2, 3, 4, 5, 6].map(i => presta(`p${i}`, 'b1', 80));
  assert.equal(B.statutApresUtilisation(bon, six), 'utilise');
  assert.deepEqual(B.reglementAvecBon(bon, ps, 80), { montantBon: null, complement: 0 });
});

test('v1.5.0.0 : bon montant de 200 EUR, 150 utilises, il reste 50 ; un massage a 80 -> 50 bon + 30 complement', () => {
  const bon = { id: 'b2', nature: 'montant', montant: 200, statut: 'actif' };
  const ps = [presta('p1', 'b2', 150, 150)];
  assert.equal(B.etatDuBon(bon, ps).solde, 50);
  assert.equal(B.resumeDuBon(bon, ps), 'Reste 50\u00a0€ sur 200\u00a0€');
  assert.deepEqual(B.reglementAvecBon(bon, ps, 80), { montantBon: 50, complement: 30 });
  assert.deepEqual(B.reglementAvecBon(bon, ps, 30), { montantBon: 30, complement: 0 });
  // modifier la prestation p1 : sa propre part ne compte pas
  assert.deepEqual(B.reglementAvecBon(bon, ps, 120, 'p1'), { montantBon: 120, complement: 0 });
  const tout = [...ps, presta('p2', 'b2', 80, 50)];
  assert.equal(B.etatDuBon(bon, tout).solde, 0);
  assert.equal(B.statutApresUtilisation(bon, tout), 'utilise');
  assert.equal(B.resumeDuBon(bon, tout), 'Solde utilisé');
});

test('v1.5.0.0 : anciens bons (soin, ou marques utilises a la main) inchanges', () => {
  const soin = { id: 'b3', statut: 'actif', montant: 80 };
  assert.equal(B.etatDuBon(soin, []).seancesRestantes, 1);
  assert.equal(B.statutApresUtilisation(soin, [presta('p1', 'b3', 80)]), 'utilise');
  const main = { id: 'b4', nature: 'montant', montant: 200, statut: 'utilise' };
  assert.equal(B.etatDuBon(main, []).solde, 0);
  const vieux = { id: 'b5', nature: 'montant', montant: 100, statut: 'utilise', prestationId: 'p9' };
  assert.equal(B.etatDuBon(vieux, [{ id: 'p9', prix: 100 }]).solde, 0); // lien porte par le bon, sans montantBon
  assert.equal(B.statutApresUtilisation({ ...main, statut: 'rembourse' }, []), 'rembourse');
});

test('v1.5.0.0 : valeur restante a honorer (solde, part des seances restantes, soin entier)', () => {
  assert.equal(B.valeurRestante({ id: 'a', nature: 'abonnement', seances: 6, montant: 430 }, [presta('p', 'a', 0), presta('q', 'a', 0)]), 286.67);
  assert.equal(B.valeurRestante({ id: 'm', nature: 'montant', montant: 200 }, [presta('p', 'm', 150, 150)]), 50);
  assert.equal(B.valeurRestante({ id: 's', montant: 80, statut: 'actif' }, []), 80);
});
