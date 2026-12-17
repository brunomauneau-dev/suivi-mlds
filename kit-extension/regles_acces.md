# Règles d'accès proposées pour les tables du kit

Principe : **reprendre les règles existantes, pas en inventer**. Les tables du kit portent les mêmes colonnes calculées que la table
`Parcours_OF` (`BEF_Nom`, `Dept_Nom`, `EPLE_Nom_Texte`, `Rattachement_Nom`, `Accepte_BEF2`). Pour chacune, on recopie donc
les règles de `Parcours_OF`, puis on ajoute les restrictions ci-dessous.

Les formules supposent l'attribut utilisateur `UserBEF` (ligne de `Autorisations_BEF` dont `Courriel` = `user.Email`).
Les noms exacts (attribut, colonnes de rôle, BEF secondaire) sont **à aligner sur le document** avant de les saisir.

## Périmètre commun (copié de Parcours_OF)

| Rôle | Accès |
|---|---|
| CMLDS, DCIO | lecture, ajout, modification sur `rec.BEF_Nom == user.UserBEF.BEF_Texte` (ou son BEF secondaire si `rec.Accepte_BEF2`) |
| Psy-EN, Chef d'établissement, RDS | comme sur `Parcours_OF` : établissements de `EPLE_Liste` / `EPLE_Texte` (`rec.EPLE_Nom_Texte in user.UserBEF.EPLE_Liste_Noms`) |
| IEN-IO | lecture sur `rec.Dept_Nom == user.UserBEF.Departement` |
| Gestionnaire | aucun accès (il gère `Autorisations_BEF`, pas le suivi des jeunes) |
| Tout le reste | aucun accès |

## Restrictions propres au kit

| Table | Règle ajoutée | Pourquoi |
|---|---|---|
| `Motifs_jeune` | lecture **réservée** aux CMLDS, DCIO et Psy-EN de leur périmètre ; refusée aux Chefs d'établissement, RDS et IEN-IO | motifs de santé et de situation familiale : données sensibles |
| `Transmissions` | lecture et modification seulement si `user.Email in [rec.De, rec.A]` ; pas de suppression | message d'un agent à un autre |
| `Activites_agent` | ajout et modification si `rec.Agent == user.Email` ; lecture par les CMLDS et DCIO si `rec.BEF_Agent == user.UserBEF.BEF_Texte` | l'activité appartient à l'agent qui la déclare |
| `Passations`, `Referents` | modification réservée aux CMLDS et DCIO du périmètre | le changement de référent engage le BEF |
| `Journal` | suppression réservée à l'auteur (`rec.Agent == user.Email`) et au propriétaire | une trace ne disparaît pas par erreur |
| `Reglages` | lecture par tous ; ajout et modification réservés au propriétaire et au rôle Gestionnaire ; pas de suppression | réglage commun à tous les agents, sans donnée personnelle |

Colonnes : `Journal.Texte`, `Passations.Ou`, `Passations.En_cours`, `Passations.Contacts` et `Transmissions.Texte` sont du texte libre.
On peut, comme pour `Suivi_eleve` dans le document de référence, les fermer en lecture aux Chefs d'établissement et RDS.

## À tester avant toute mise en service

Dans la copie du document, « Voir en tant que » pour un compte de chaque rôle :

- le widget ne montre que le périmètre attendu ;
- un Chef d'établissement ne voit aucun motif ;
- une transmission n'est lisible que par ses deux agents.
