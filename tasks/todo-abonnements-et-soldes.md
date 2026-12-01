# Abonnements « Mon rendez-vous pour ralentir » + bons a seances et a solde (2026-12-01)

Demande d'Elise (via Jordan, retour site n°105) : ses abonnements (1 massage par mois, 3 / 6 / 9 mois) sur le
site et en carte cadeau. Reponses d'Elise du 2026-12-01 :
1. Validite d'un bon d'abonnement : **A** = 6 mois pour commencer + la duree de l'abonnement
   (9 mois achete le 01/12/2026 -> expire le 01/03/2028).
2. Un **compteur** dans le logiciel (« 2 seances sur 6 »), et le **meme principe pour les bons « montant »** :
   un bon de 200 EUR, la cliente utilise 150 EUR, il reste 50 EUR.
3. **Pas de domicile** pour les abonnements.

Les prix (Planity) : Signature 1 h : 3 mois 220 (240), 6 mois 430 (480), 9 mois 630 (720) ;
Epaules, dos & nuque 45 min : 3 mois 160 (180), 6 mois 310 (360), 9 mois 450 (540).

## Le modele (principe : l'utilisation se DEDUIT des prestations, rien n'est compte a la main)

- `bons_cadeaux.nature` : `soin` (une seance, comme aujourd'hui) | `montant` (un solde en euros) |
  `abonnement` ; `bons_cadeaux.seances` : 3, 6 ou 9 pour un abonnement.
  Reprise des bons existants : « Bon d'une valeur de ... » -> `montant`, le reste -> `soin`.
- Chaque prestation reglee avec un bon garde son lien (`bon_cadeau_id`, deja la). Un bon peut desormais
  avoir PLUSIEURS prestations : seances utilisees = nombre de prestations liees ; solde = montant du bon
  - somme des parts payees avec le bon.
- `prestations.montant_bon` : la part du prix payee avec un bon « montant » ; le reste
  (`prix - montant_bon`) est paye avec `prestations.moyen_complement` (CB, liquide...).
- Le bon passe « utilise » tout seul quand il n'y a plus de seance ou plus de solde ; il redevient actif
  si une prestation liee est supprimee (comme aujourd'hui).
- Encaissements (`js/core/encaissements.js`, LA regle) : le bon compte a sa vente (inchange) ; une
  prestation reglee par bon ne compte que son complement + ses tips (aujourd'hui : tips seuls).

## Etape 1 : vendre les abonnements (site + fonction + base), sans attendre le compteur

- [x] Migration additive `scripts/migration-bons-seances-solde.sql` : colonnes ci-dessus + reprise des
      bons existants ; copie de securite dans le schema `sauvegarde` avant ; `schema-supabase.sql` mis a jour
- [x] Site : famille « Abonnements » dans la carte des soins (textes d'Elise, prix barres, « a souscrire en
      cabine, par telephone ou par SMS », pas de domicile) ; groupe « Abonnements » dans la carte cadeau ;
      apercu : date de fin = achat + 6 mois + duree de l'abonnement
- [x] Fonction `carte-cadeau` (code + tests ; deploiement avec la mise en ligne du site) : un bon d'abonnement -> `nature = abonnement`, `seances`, fin = 6 + N mois ;
      un montant au choix -> `nature = montant` ; regles pures testees dans `js/core/carte-cadeau-commande.js`
- [x] Essai valide par Jordan ; bon d'abonnement = « Abonnement a commencer avant le ... » sous « Evadez-vous »
      (pas de « Expire le ») ; EN LIGNE le 2026-12-01 : fonction carte-cadeau v9, site a4c8b63, logiciel v1.4.3.0

## Etape 2 : le compteur et le solde dans le logiciel (v1.5.0.0)

- [ ] Regles pures testees (`js/core/bons-cadeaux.js`) : seances utilisees / restantes, solde, statut
- [ ] Bons cadeaux : « 2 seances sur 6 », « Reste 50 EUR » sur chaque bon ; fiche du bon : la liste des
      seances / utilisations (date, soin)
- [ ] Prestation reglee par bon : la liste ne propose que les bons utilisables, avec ce qu'il reste ;
      bon « montant » : part payee avec le bon (proposee = le plus petit du prix et du solde) + moyen du
      complement
- [ ] « Attribuer un RDV » et « Marquer utilise » : coherents avec plusieurs seances
- [ ] Encaissements, Gestion, Analytics : complement compte ; tests ; `tests/apercu-app.html`
- [ ] Bon a creer dans le logiciel (vente en cabine) : choix de la nature (soin / montant / abonnement)
- [ ] Version 1.5.0.0 (package.json, index.html x2, estampiller, sw.js, CLAUDE.md)
