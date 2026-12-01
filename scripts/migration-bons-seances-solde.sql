-- Bons a seances (abonnements) et a solde (bons « montant ») : tasks/todo-abonnements-et-soldes.md
-- Appliquee le 2026-12-01 (etape 1). Idempotente, additive : aucune colonne existante ne change.
--
-- bons_cadeaux.nature   : 'soin' (une seance, comme avant) | 'montant' (un solde en euros) | 'abonnement'
-- bons_cadeaux.seances  : nombre de seances d'un abonnement (3, 6 ou 9)
-- prestations.montant_bon      : part du prix payee avec un bon « montant » (etape 2, v1.5.0.0)
-- prestations.moyen_complement : moyen de paiement du reste (etape 2)

-- Copie de securite avant de toucher aux tables (schema prive, non expose par l'API)
create schema if not exists sauvegarde;
create table if not exists sauvegarde.bons_cadeaux_20261201 as table public.bons_cadeaux;
create table if not exists sauvegarde.prestations_20261201 as table public.prestations;

alter table public.bons_cadeaux add column if not exists nature text not null default 'soin';
alter table public.bons_cadeaux add column if not exists seances integer;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'bons_cadeaux_nature_check') then
    alter table public.bons_cadeaux add constraint bons_cadeaux_nature_check
      check (nature in ('soin', 'montant', 'abonnement'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'bons_cadeaux_seances_check') then
    alter table public.bons_cadeaux add constraint bons_cadeaux_seances_check
      check (seances is null or seances between 1 and 24);
  end if;
end $$;

alter table public.prestations add column if not exists montant_bon numeric;
alter table public.prestations add column if not exists moyen_complement text;

-- Reprise : un bon « Bon d'une valeur de ... » (montant au choix, logiciel ou site) est un bon montant
update public.bons_cadeaux set nature = 'montant'
where nature = 'soin' and description ~* '^\s*(\[ESSAI\]\s*)?bon d.une valeur de';
