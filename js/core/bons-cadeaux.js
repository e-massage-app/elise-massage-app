// ===== CARTES CADEAUX : REGLES PURES (v1.2.0.0) =====
// Fonctions sans DOM ni Supabase, testees sous Node (tests/bons-cadeaux.test.js).
// La date du jour se passe en parametre ('YYYY-MM-DD' local, jourLocal(new Date())).
//
// Avant : le statut « expire » etait ecrit dans le cache par l'onglet Bons
// (getStatistiquesBonsCadeaux) : le tableau de bord du demarrage comptait des
// cartes expirees, « Forcer utilisation » etait aussitot defait, et une carte
// prolongee restait « expire ». Desormais : UN calcul, jamais stocke par un getter.

(function (racine) {

const pad = n => String(n).padStart(2, '0');

/**
 * 'YYYY-MM-DD' + n mois, sur la chaine (pas de new Date() : fuseau et heure d'ete
 * decalaient d'un jour). Jour ramene au dernier du mois : 31 aout + 6 -> 28/29 fevrier.
 */
function ajouterMois(jour, n) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(jour || '');
  if (!m) return '';
  const index = Number(m[1]) * 12 + (Number(m[2]) - 1) + n;
  const annee = Math.floor(index / 12);
  const mois = index - annee * 12 + 1;
  const dernier = new Date(Date.UTC(annee, mois, 0)).getUTCDate();
  return `${annee}-${pad(mois)}-${pad(Math.min(Number(m[3]), dernier))}`;
}

/**
 * Statut reel d'une carte le jour donne : 'actif' | 'expire' | 'utilise' | 'rembourse'.
 * Utilisee et remboursee sont definitifs. Sinon la date de fin decide (valable
 * jusqu'a ce jour inclus), sauf si Elise a force l'utilisation d'une carte expiree.
 */
function statutEffectif(bon, aujourdhui) {
  if (!bon) return null;
  if (bon.statut === 'utilise' || bon.statut === 'rembourse') return bon.statut;
  if (bon.forceUtilise) return 'actif';
  const fin = typeof bon.dateExpiration === 'string' ? bon.dateExpiration.slice(0, 10) : '';
  return fin && fin < aujourdhui ? 'expire' : 'actif';
}

/**
 * Fiche dont « prenom nom » est exactement le nom saisi (casse, accents et espaces
 * ignores) ; null si aucune ou si plusieurs (homonymes : on ne devine pas).
 */
function ficheDuNom(clients, nom) {
  const norme = v => String(v || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/\s+/g, ' ').trim();
  const cherche = norme(nom);
  if (!cherche) return null;
  const trouvees = (clients || []).filter(c => norme(`${c.prenom || ''} ${c.nom || ''}`) === cherche);
  return trouvees.length === 1 ? trouvees[0] : null;
}

// ===== v1.5.0.0 : bons a seances (abonnements) et a solde (bons « montant ») =====
// Plan : tasks/todo-abonnements-et-soldes.md. L'utilisation d'un bon n'est JAMAIS comptee a la main :
// elle se deduit des prestations reglees avec lui (prestation.bonCadeauId). Supprimer une prestation
// rend donc sa seance (ou son argent) au bon, sans rien d'autre a faire.

const arrondi = n => Math.round(Number(n || 0) * 100) / 100;

/** Prestations reglees avec ce bon (lien porte par la prestation, ou par le bon avant la v1.1.0.0). */
function utilisationsDuBon(bon, prestations) {
  if (!bon) return [];
  return (prestations || [])
    .filter(p => p && (p.bonCadeauId === bon.id || (bon.prestationId && p.id === bon.prestationId)))
    .sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')));
}

/** Part du prix payee avec un bon « montant » : montantBon si renseigne, sinon tout le prix (avant v1.5). */
const partPayeeParBon = p => arrondi(p.montantBon != null && p.montantBon !== '' ? p.montantBon : p.prix);

/**
 * Ou en est un bon : { nature, seances, seancesUtilisees, seancesRestantes, montant, montantUtilise,
 * solde, epuise, utilisations }. Un bon d'un soin est une seance unique. Un bon deja marque « utilise »
 * sans prestation liee (marque a la main, ou avant la v1.5) est considere comme entierement utilise.
 */
function etatDuBon(bon, prestations) {
  const nature = (bon && bon.nature) || 'soin';
  const utilisations = utilisationsDuBon(bon, prestations);
  const marqueUtilise = bon && bon.statut === 'utilise' && utilisations.length === 0;
  const etat = { nature, utilisations, seances: null, seancesUtilisees: 0, seancesRestantes: 0,
    montant: arrondi(bon && bon.montant), montantUtilise: 0, solde: 0, epuise: false };
  if (nature === 'montant') {
    etat.montantUtilise = marqueUtilise ? etat.montant : arrondi(utilisations.reduce((s, p) => s + partPayeeParBon(p), 0));
    etat.solde = Math.max(0, arrondi(etat.montant - etat.montantUtilise));
    etat.epuise = etat.solde <= 0;
  } else {
    etat.seances = nature === 'abonnement' ? Math.max(1, Number(bon.seances) || 1) : 1;
    etat.seancesUtilisees = marqueUtilise ? etat.seances : Math.min(etat.seances, utilisations.length);
    etat.seancesRestantes = etat.seances - etat.seancesUtilisees;
    etat.epuise = etat.seancesRestantes <= 0;
  }
  return etat;
}

/**
 * Statut a enregistrer apres une utilisation (ou sa suppression) : 'utilise' si epuise, sinon 'actif'.
 * Recalcule depuis les prestations SEULES (on ignore le « utilise » enregistre, qui decrit l'etat d'avant).
 */
function statutApresUtilisation(bon, prestations) {
  if (!bon || bon.statut === 'rembourse') return bon && bon.statut;
  return etatDuBon({ ...bon, statut: 'actif' }, prestations).epuise ? 'utilise' : 'actif';
}

/**
 * Reglement d'une prestation de `prix` EUR avec ce bon : { montantBon, complement }.
 * Soin / abonnement : la seance est couverte (complement 0). Montant : le bon paie au plus son solde,
 * le reste (complement) se paie autrement. `prestationId` : la prestation en cours de modification
 * (sa propre part ne compte pas dans le solde deja utilise).
 */
function reglementAvecBon(bon, prestations, prix, prestationId) {
  const autres = (prestations || []).filter(p => p.id !== prestationId);
  const etat = etatDuBon(bon, autres);
  const total = arrondi(prix);
  if (etat.nature !== 'montant') return { montantBon: null, complement: 0 };
  const montantBon = Math.min(total, etat.solde);
  return { montantBon, complement: arrondi(total - montantBon) };
}

/** Ce que le bon vaut encore (« a honorer ») : solde, part des seances restantes, ou tout le soin. */
function valeurRestante(bon, prestations) {
  const e = etatDuBon(bon, prestations);
  if (e.nature === 'montant') return e.solde;
  return arrondi(e.montant * e.seancesRestantes / e.seances);
}

/** Texte court pour Elise : « 2 séances sur 6 », « Reste 50 € sur 200 € », « Utilisé ». */
function resumeDuBon(bon, prestations) {
  const e = etatDuBon(bon, prestations);
  const euros = n => `${Number.isInteger(n) ? n : n.toFixed(2).replace('.', ',')} €`;
  if (e.nature === 'montant') return e.epuise ? 'Solde utilisé' : `Reste ${euros(e.solde)} sur ${euros(e.montant)}`;
  if (e.nature === 'abonnement') return `${e.seancesUtilisees} séance${e.seancesUtilisees > 1 ? 's' : ''} sur ${e.seances}`;
  return e.epuise ? 'Utilisé' : 'Non utilisé';
}

const BonsCadeaux = { ajouterMois, statutEffectif, ficheDuNom,
  utilisationsDuBon, partPayeeParBon, etatDuBon, statutApresUtilisation, reglementAvecBon, resumeDuBon,
  valeurRestante };

racine.BonsCadeaux = BonsCadeaux;
if (typeof module !== 'undefined' && module.exports) module.exports = BonsCadeaux;

})(typeof window !== 'undefined' ? window : globalThis);
