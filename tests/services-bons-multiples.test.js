// v1.5.0.0 : bons a plusieurs utilisations (abonnement, bon « montant ») dans les services, sur une
// fausse base (tests/aide-services.js). Donnees fictives.
const assert = require('node:assert/strict');
const test = require('node:test');
const { installerBase } = require('./aide-services.js');
const BS = globalThis.BusinessServices;

const client = { id: 'c1', prenom: 'Lou', nom: 'Martin' };
const donnees = () => ({ clients: [client], rdv: [], prestations: [], depenses: [], bonsCadeaux: [] });
const seance = (champs = {}) => ({
  id: '', date: '2026-11-10', heure: '10:00', clientId: 'c1', type: 'Massage', soinId: 's1',
  duree: 60, prix: 0, tips: 0, notes: '', adresseMassage: '', distanceKm: 0, fraisDeplacement: 0,
  moyenPaiement: 'Bon cadeau', bonCadeauId: 'ab', ...champs
});

test('v1.5.0.0 : abonnement de 3 seances : actif apres 2, utilise apres 3, une seance supprimee le rend actif', async () => {
  const appData = donnees();
  appData.bonsCadeaux.push({ id: 'ab', nature: 'abonnement', seances: 3, montant: 220, statut: 'actif', dateExpiration: '2027-09-01' });
  installerBase(appData);
  for (let i = 0; i < 2; i++) {
    const p = await BS.createPrestation(seance({ date: `2026-11-1${i}` }));
    await BS.utiliserBonCadeau('ab', p.id);
  }
  assert.equal(appData.bonsCadeaux[0].statut, 'actif');
  assert.equal(BonsCadeaux.resumeDuBon(appData.bonsCadeaux[0], appData.prestations), '2 séances sur 3');
  assert.equal(BS.getBonsCadeauxUtilisablesPourClient('c1').length, 1);

  const derniere = await BS.createPrestation(seance({ date: '2026-11-20' }));
  await BS.utiliserBonCadeau('ab', derniere.id);
  assert.equal(appData.bonsCadeaux[0].statut, 'utilise');
  assert.equal(BS.getBonsCadeauxUtilisablesPourClient('c1').length, 0);

  await BS.deletePrestationById(derniere.id);
  assert.equal(appData.bonsCadeaux[0].statut, 'actif');
  assert.equal(BonsCadeaux.resumeDuBon(appData.bonsCadeaux[0], appData.prestations), '2 séances sur 3');
});

test('v1.5.0.0 : bon montant de 200 : 150 puis 80 (50 bon + 30 CB) ; part et complement gardes a la base', async () => {
  const appData = donnees();
  appData.bonsCadeaux.push({ id: 'mt', nature: 'montant', montant: 200, statut: 'actif', dateExpiration: '2027-06-01' });
  const base = installerBase(appData);
  const p1 = await BS.createPrestation(seance({ bonCadeauId: 'mt', prix: 150, montantBon: 150 }));
  await BS.utiliserBonCadeau('mt', p1.id);
  assert.equal(appData.bonsCadeaux[0].statut, 'actif');
  assert.equal(BonsCadeaux.etatDuBon(appData.bonsCadeaux[0], appData.prestations).solde, 50);

  const r = BonsCadeaux.reglementAvecBon(appData.bonsCadeaux[0], appData.prestations, 80);
  const p2 = await BS.createPrestation(seance({ bonCadeauId: 'mt', prix: 80, montantBon: r.montantBon, moyenComplement: 'Carte bleue' }));
  await BS.utiliserBonCadeau('mt', p2.id);
  assert.equal(appData.bonsCadeaux[0].statut, 'utilise');
  const ligne = base.filter(e => e.table === 'prestations' && e.id === p2.id).pop().ligne;
  assert.equal(ligne.montant_bon, 50);
  assert.equal(ligne.moyen_complement, 'Carte bleue');
  assert.equal(Encaissements.encaissePrestation(p2), 30);

  // modifier la 1re prestation sans les champs du bon (formulaire de modification) : ils sont gardes
  DataManager.setEditingId(p1.id);
  const modifiee = await BS.createPrestation(seance({ id: p1.id, bonCadeauId: null, prix: 150, notes: 'ok' }));
  assert.equal(modifiee.bonCadeauId, 'mt');
  assert.equal(modifiee.montantBon, 150);
});

test('v1.5.0.0 : un bon d\'un soin se comporte comme avant (lien direct, utilise apres une seance)', async () => {
  const appData = donnees();
  appData.bonsCadeaux.push({ id: 'so', montant: 80, statut: 'actif', dateExpiration: '2027-06-01' });
  installerBase(appData);
  const p = await BS.createPrestation(seance({ bonCadeauId: 'so' }));
  await BS.utiliserBonCadeau('so', p.id);
  assert.equal(appData.bonsCadeaux[0].statut, 'utilise');
  assert.equal(appData.bonsCadeaux[0].prestationId, p.id);
  await BS.deletePrestationById(p.id);
  assert.equal(appData.bonsCadeaux[0].statut, 'actif');
  assert.equal(appData.bonsCadeaux[0].prestationId, null);
});
