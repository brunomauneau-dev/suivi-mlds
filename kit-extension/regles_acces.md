# Règles d'accès proposées pour les tables du kit

**Principe : reprendre les règles du document de référence, pas en inventer.**

Sans règle propre, une table ajoutée tombe sous les règles par défaut du document. Elle est alors lisible en entier par
les CMLDS, DCIO, Psy-EN et IEN-IO, **toutes académies et tous BEF confondus**, et personne d'autre que le propriétaire ne
peut y écrire. Le widget ne peut donc pas enregistrer de trace, et chacun lit les motifs sensibles de toute la région.
Il faut donc poser ces règles **en même temps que les tables**.

## En bref

| Qui | Suivi détaillé (traces, référents, passations, motifs, étape, dispositifs, scolarité) |
|---|---|
| Propriétaire | tout |
| CMLDS, DCIO | lecture, ajout, modification sur les jeunes de **son BEF** (comme `Parcours_OF`) |
| Psy-EN | idem, sur les **établissements de sa liste** seulement (comme `Parcours_OF`) |
| IEN-IO | lecture sur **son département**, sans texte libre ni motif sensible |
| Chef d'établissement, RDS | aucun accès (comme `Parcours_OF`) ; le widget masque alors le suivi détaillé |
| Gestionnaire | aucun accès (il gère les autorisations, pas le suivi des jeunes) |

Pas de suppression, comme sur `Parcours_OF`. Seule exception : un motif décoché est supprimé par le widget (`Motifs_jeune`).

## D'où viennent les règles

- **Tables rattachées à une fiche** (`Journal`, `Referents`, `Passations`, `Motifs_jeune`, `Suivi_jeune`, `Dispositifs_hors`,
  `Scolarite`) : les 6 règles de `Parcours_OF`, **recopiées mot pour mot**. Elles marchent telles quelles, car ces tables
  portent les mêmes colonnes calculées (`BEF_Nom`, `Dept_Nom`, `EPLE_Nom_Texte`, `Rattachement_Nom`, `Accepte_BEF2`).
- **Texte libre** (`Journal.Texte`, `Situation`, `Projet` ; `Passations.Ou`, `En_cours`, `Contacts` ; `Dispositifs_hors.Commentaire`) :
  la règle de `Saisie.Suivi_eleve`, recopiée. Ces colonnes ne sont lues que par les CMLDS, DCIO et Psy-EN.
- **Restrictions propres au kit**, ajoutées **avant** les règles recopiées :

| Table | Règle | Pourquoi |
|---|---|---|
| `Motifs_jeune` | motifs « Santé et handicap » et « Situation familiale et sociale » refusés à tous sauf CMLDS, DCIO et Psy-EN | données sensibles |
| `Transmissions` | lues et modifiées par leurs deux agents seulement (`De`, `A`), pas de suppression | message d'un agent à un autre |
| `Activites_agent` | l'agent gère les siennes ; lecture par les CMLDS et DCIO du même BEF | l'activité appartient à l'agent qui la déclare |
| `Reglages` | lecture par tous ; ajout et modification par le propriétaire et le Gestionnaire | réglage commun, sans donnée personnelle |

## Une règle sur une table existante : `Autorisations_BEF`

Dans le document de référence, `Autorisations_BEF` n'est lisible que par le propriétaire et le Gestionnaire.
Le widget ne connaît donc pas le rôle ni l'adresse de l'agent connecté. Il fonctionne quand même, mais :

- il inscrit « administration » comme agent des traces, au lieu de l'adresse de l'agent ;
- la règle de `Transmissions` refuse alors l'envoi.

La règle proposée ne donne à chacun que **sa propre ligne** :

```
rec.Courriel == user.Email      →  +R-CUD      (juste avant la dernière règle, le refus par défaut)
```

C'est la seule modification d'une règle existante. Elle reste au choix du propriétaire.

## Comment les saisir

À la main, dans « Règles d'accès » : pour chaque table, ajouter les règles dans l'ordre indiqué ci-dessous.
Les formules se collent telles quelles, et les règles recopiées sont identiques à celles de `Parcours_OF`.
Les colonnes de texte libre forment un groupe de règles à part (« Ajouter une règle de colonne »), placé avant celles de la table.

`regles_acces.json` contient les mêmes règles, à relire ou à traiter par programme.

## Vérification faite

Sans Grist réel. Une simulation des règles (même ordre d'évaluation que Grist) a tourné sur le document de démonstration
fictif, compte par compte. Les formules ont été mises sous la forme que Grist enregistre, et cette mise en forme reproduit
à l'identique les 63 formules déjà présentes dans le document.

| Compte fictif | Avant (sans règles) | Après |
|---|---|---|
| CMLDS Charente | lit les 2 158 traces de la région, ne peut pas en écrire | lit et écrit les 241 traces de son BEF |
| Psy-EN Dordogne | lit tout, n'écrit rien | 64 traces, de ses 3 établissements |
| IEN-IO Charente | lit tout, dont 81 motifs sensibles | 241 traces en lecture, sans texte libre, 0 motif sensible |
| Chef d'établissement, RDS, Gestionnaire | aucun accès | aucun accès (Gestionnaire : `Reglages` en écriture) |

## À tester avant toute mise en service

Dans une copie du document, utiliser « Voir en tant que » avec un compte de chaque rôle :

- le widget ne montre que le périmètre attendu, et une trace s'enregistre (CMLDS, DCIO, Psy-EN) ;
- un IEN-IO ne voit ni texte libre ni motif sensible, et le widget est en lecture seule ;
- un chef d'établissement ne voit pas le suivi détaillé ;
- une transmission n'est lisible que par ses deux agents.

## Formules exactes

<!-- Formules exactes : partie produite par outils/regles_kit.py, ne pas modifier à la main -->

### Journal · colonnes `Texte`, `Situation`, `Projet`

| # | Condition | Droits | Note |
|---|---|---|---|
| 1 | `user.Access != OWNER and user.UserBEF.Role not in ["CMLDS", "DCIO", "Psy-EN"]` | `-RU` | Texte libre : comme Saisie.Suivi_eleve |

### Journal

| # | Condition | Droits | Note |
|---|---|---|---|
| 1 | `user.Access in [OWNER]` | `+CRUD` |  |
| 2 | `user.UserBEF.Role == "Psy-EN" and rec.BEF_Nom and (rec.BEF_Nom == user.UserBEF.BEF_Texte or (rec.Accepte_BEF2 and rec.BEF_Nom == user.UserBEF.BEF_Texte_2)) and ((rec.EPLE_Nom_Texte not in ["IEF", "PSAD", "Non scolarisé"] and rec.EPLE_Nom_Texte in user.UserBEF.EPLE_Liste_Noms) or (rec.EPLE_Nom_Texte in ["IEF", "PSAD", "Non scolarisé"] and rec.Rattachement_Nom not in ["IEF", "PSAD", "Non scolarisé"] and rec.Rattachement_Nom in user.UserBEF.EPLE_Liste_Noms))` | `+CRU-D` | Psy-EN : établissements de sa liste |
| 3 | `user.UserBEF.Role == "Psy-EN"` | `-CRUD` | Psy-EN : établissements de sa liste |
| 4 | `rec.BEF_Nom and rec.BEF_Nom == user.UserBEF.BEF_Texte and user.UserBEF.Role not in ["RDS", "Chef d'établissement"]` | `+CRU-D` |  |
| 5 | `rec.Dept_Nom and rec.Dept_Nom == user.UserBEF.Departement and user.UserBEF.Role not in ["RDS", "Chef d'établissement"]` | `+R-CUD` |  |
| 6 | *(tout le reste)* | `-CRUD` |  |

### Referents

| # | Condition | Droits | Note |
|---|---|---|---|
| 1 | `user.Access in [OWNER]` | `+CRUD` |  |
| 2 | `user.UserBEF.Role == "Psy-EN" and rec.BEF_Nom and (rec.BEF_Nom == user.UserBEF.BEF_Texte or (rec.Accepte_BEF2 and rec.BEF_Nom == user.UserBEF.BEF_Texte_2)) and ((rec.EPLE_Nom_Texte not in ["IEF", "PSAD", "Non scolarisé"] and rec.EPLE_Nom_Texte in user.UserBEF.EPLE_Liste_Noms) or (rec.EPLE_Nom_Texte in ["IEF", "PSAD", "Non scolarisé"] and rec.Rattachement_Nom not in ["IEF", "PSAD", "Non scolarisé"] and rec.Rattachement_Nom in user.UserBEF.EPLE_Liste_Noms))` | `+CRU-D` | Psy-EN : établissements de sa liste |
| 3 | `user.UserBEF.Role == "Psy-EN"` | `-CRUD` | Psy-EN : établissements de sa liste |
| 4 | `rec.BEF_Nom and rec.BEF_Nom == user.UserBEF.BEF_Texte and user.UserBEF.Role not in ["RDS", "Chef d'établissement"]` | `+CRU-D` |  |
| 5 | `rec.Dept_Nom and rec.Dept_Nom == user.UserBEF.Departement and user.UserBEF.Role not in ["RDS", "Chef d'établissement"]` | `+R-CUD` |  |
| 6 | *(tout le reste)* | `-CRUD` |  |

### Passations · colonnes `Ou`, `En_cours`, `Contacts`

| # | Condition | Droits | Note |
|---|---|---|---|
| 1 | `user.Access != OWNER and user.UserBEF.Role not in ["CMLDS", "DCIO", "Psy-EN"]` | `-RU` | Texte libre : comme Saisie.Suivi_eleve |

### Passations

| # | Condition | Droits | Note |
|---|---|---|---|
| 1 | `user.Access in [OWNER]` | `+CRUD` |  |
| 2 | `user.UserBEF.Role == "Psy-EN" and rec.BEF_Nom and (rec.BEF_Nom == user.UserBEF.BEF_Texte or (rec.Accepte_BEF2 and rec.BEF_Nom == user.UserBEF.BEF_Texte_2)) and ((rec.EPLE_Nom_Texte not in ["IEF", "PSAD", "Non scolarisé"] and rec.EPLE_Nom_Texte in user.UserBEF.EPLE_Liste_Noms) or (rec.EPLE_Nom_Texte in ["IEF", "PSAD", "Non scolarisé"] and rec.Rattachement_Nom not in ["IEF", "PSAD", "Non scolarisé"] and rec.Rattachement_Nom in user.UserBEF.EPLE_Liste_Noms))` | `+CRU-D` | Psy-EN : établissements de sa liste |
| 3 | `user.UserBEF.Role == "Psy-EN"` | `-CRUD` | Psy-EN : établissements de sa liste |
| 4 | `rec.BEF_Nom and rec.BEF_Nom == user.UserBEF.BEF_Texte and user.UserBEF.Role not in ["RDS", "Chef d'établissement"]` | `+CRU-D` |  |
| 5 | `rec.Dept_Nom and rec.Dept_Nom == user.UserBEF.Departement and user.UserBEF.Role not in ["RDS", "Chef d'établissement"]` | `+R-CUD` |  |
| 6 | *(tout le reste)* | `-CRUD` |  |

### Motifs_jeune

| # | Condition | Droits | Note |
|---|---|---|---|
| 1 | `user.Access != OWNER and user.UserBEF.Role not in ["CMLDS", "DCIO", "Psy-EN"] and rec.Motif in ["Santé (autre)", "Situation de handicap (MDPH)", "Addiction", "Difficultés familiales", "Prise en charge ASE", "Suivi PJJ", "Difficultés sociales et financières"]` | `-CRUD` | Motifs sensibles : CMLDS, DCIO et Psy-EN seulement |
| 2 | `user.Access in [OWNER]` | `+CRUD` |  |
| 3 | `user.UserBEF.Role == "Psy-EN" and rec.BEF_Nom and (rec.BEF_Nom == user.UserBEF.BEF_Texte or (rec.Accepte_BEF2 and rec.BEF_Nom == user.UserBEF.BEF_Texte_2)) and ((rec.EPLE_Nom_Texte not in ["IEF", "PSAD", "Non scolarisé"] and rec.EPLE_Nom_Texte in user.UserBEF.EPLE_Liste_Noms) or (rec.EPLE_Nom_Texte in ["IEF", "PSAD", "Non scolarisé"] and rec.Rattachement_Nom not in ["IEF", "PSAD", "Non scolarisé"] and rec.Rattachement_Nom in user.UserBEF.EPLE_Liste_Noms))` | `+CRUD` | Psy-EN : établissements de sa liste |
| 4 | `user.UserBEF.Role == "Psy-EN"` | `-CRUD` | Psy-EN : établissements de sa liste |
| 5 | `rec.BEF_Nom and rec.BEF_Nom == user.UserBEF.BEF_Texte and user.UserBEF.Role not in ["RDS", "Chef d'établissement"]` | `+CRUD` |  |
| 6 | `rec.Dept_Nom and rec.Dept_Nom == user.UserBEF.Departement and user.UserBEF.Role not in ["RDS", "Chef d'établissement"]` | `+R-CUD` |  |
| 7 | *(tout le reste)* | `-CRUD` |  |

### Suivi_jeune

| # | Condition | Droits | Note |
|---|---|---|---|
| 1 | `user.Access in [OWNER]` | `+CRUD` |  |
| 2 | `user.UserBEF.Role == "Psy-EN" and rec.BEF_Nom and (rec.BEF_Nom == user.UserBEF.BEF_Texte or (rec.Accepte_BEF2 and rec.BEF_Nom == user.UserBEF.BEF_Texte_2)) and ((rec.EPLE_Nom_Texte not in ["IEF", "PSAD", "Non scolarisé"] and rec.EPLE_Nom_Texte in user.UserBEF.EPLE_Liste_Noms) or (rec.EPLE_Nom_Texte in ["IEF", "PSAD", "Non scolarisé"] and rec.Rattachement_Nom not in ["IEF", "PSAD", "Non scolarisé"] and rec.Rattachement_Nom in user.UserBEF.EPLE_Liste_Noms))` | `+CRU-D` | Psy-EN : établissements de sa liste |
| 3 | `user.UserBEF.Role == "Psy-EN"` | `-CRUD` | Psy-EN : établissements de sa liste |
| 4 | `rec.BEF_Nom and rec.BEF_Nom == user.UserBEF.BEF_Texte and user.UserBEF.Role not in ["RDS", "Chef d'établissement"]` | `+CRU-D` |  |
| 5 | `rec.Dept_Nom and rec.Dept_Nom == user.UserBEF.Departement and user.UserBEF.Role not in ["RDS", "Chef d'établissement"]` | `+R-CUD` |  |
| 6 | *(tout le reste)* | `-CRUD` |  |

### Dispositifs_hors · colonnes `Commentaire`

| # | Condition | Droits | Note |
|---|---|---|---|
| 1 | `user.Access != OWNER and user.UserBEF.Role not in ["CMLDS", "DCIO", "Psy-EN"]` | `-RU` | Texte libre : comme Saisie.Suivi_eleve |

### Dispositifs_hors

| # | Condition | Droits | Note |
|---|---|---|---|
| 1 | `user.Access in [OWNER]` | `+CRUD` |  |
| 2 | `user.UserBEF.Role == "Psy-EN" and rec.BEF_Nom and (rec.BEF_Nom == user.UserBEF.BEF_Texte or (rec.Accepte_BEF2 and rec.BEF_Nom == user.UserBEF.BEF_Texte_2)) and ((rec.EPLE_Nom_Texte not in ["IEF", "PSAD", "Non scolarisé"] and rec.EPLE_Nom_Texte in user.UserBEF.EPLE_Liste_Noms) or (rec.EPLE_Nom_Texte in ["IEF", "PSAD", "Non scolarisé"] and rec.Rattachement_Nom not in ["IEF", "PSAD", "Non scolarisé"] and rec.Rattachement_Nom in user.UserBEF.EPLE_Liste_Noms))` | `+CRU-D` | Psy-EN : établissements de sa liste |
| 3 | `user.UserBEF.Role == "Psy-EN"` | `-CRUD` | Psy-EN : établissements de sa liste |
| 4 | `rec.BEF_Nom and rec.BEF_Nom == user.UserBEF.BEF_Texte and user.UserBEF.Role not in ["RDS", "Chef d'établissement"]` | `+CRU-D` |  |
| 5 | `rec.Dept_Nom and rec.Dept_Nom == user.UserBEF.Departement and user.UserBEF.Role not in ["RDS", "Chef d'établissement"]` | `+R-CUD` |  |
| 6 | *(tout le reste)* | `-CRUD` |  |

### Transmissions

| # | Condition | Droits | Note |
|---|---|---|---|
| 1 | `user.Access in [OWNER]` | `+CRUD` |  |
| 2 | `user.Email in [rec.De, rec.A]` | `+CRU-D` | Message d'un agent à un autre : ses deux agents seulement |
| 3 | *(tout le reste)* | `-CRUD` |  |

### Activites_agent

| # | Condition | Droits | Note |
|---|---|---|---|
| 1 | `user.Access in [OWNER]` | `+CRUD` |  |
| 2 | `rec.Agent == user.Email` | `+CRUD` | L'activité appartient à l'agent qui la déclare |
| 3 | `user.UserBEF.Role in ["CMLDS", "DCIO"] and rec.BEF_Agent and rec.BEF_Agent == user.UserBEF.BEF_Texte` | `+R-CUD` | Lecture par les CMLDS et DCIO du même BEF |
| 4 | *(tout le reste)* | `-CRUD` |  |

### Reglages

| # | Condition | Droits | Note |
|---|---|---|---|
| 1 | `user.Access in [OWNER]` | `+CRUD` |  |
| 2 | `user.UserBEF.Role == "Gestionnaire"` | `+CRU-D` | Réglage commun, modifié depuis Administration |
| 3 | *(tout le reste)* | `+R-CUD` |  |

### Scolarite

| # | Condition | Droits | Note |
|---|---|---|---|
| 1 | `user.Access in [OWNER]` | `+CRUD` |  |
| 2 | `user.UserBEF.Role == "Psy-EN" and rec.BEF_Nom and (rec.BEF_Nom == user.UserBEF.BEF_Texte or (rec.Accepte_BEF2 and rec.BEF_Nom == user.UserBEF.BEF_Texte_2)) and ((rec.EPLE_Nom_Texte not in ["IEF", "PSAD", "Non scolarisé"] and rec.EPLE_Nom_Texte in user.UserBEF.EPLE_Liste_Noms) or (rec.EPLE_Nom_Texte in ["IEF", "PSAD", "Non scolarisé"] and rec.Rattachement_Nom not in ["IEF", "PSAD", "Non scolarisé"] and rec.Rattachement_Nom in user.UserBEF.EPLE_Liste_Noms))` | `+CRU-D` | Psy-EN : établissements de sa liste |
| 3 | `user.UserBEF.Role == "Psy-EN"` | `-CRUD` | Psy-EN : établissements de sa liste |
| 4 | `rec.BEF_Nom and rec.BEF_Nom == user.UserBEF.BEF_Texte and user.UserBEF.Role not in ["RDS", "Chef d'établissement"]` | `+CRU-D` |  |
| 5 | `rec.Dept_Nom and rec.Dept_Nom == user.UserBEF.Departement and user.UserBEF.Role not in ["RDS", "Chef d'établissement"]` | `+R-CUD` |  |
| 6 | *(tout le reste)* | `-CRUD` |  |

### Autorisations_BEF (avant la dernière règle (refus par défaut))

| # | Condition | Droits | Note |
|---|---|---|---|
| 1 | `rec.Courriel == user.Email` | `+R-CUD` | Chacun lit sa propre ligne (rôle et adresse pour le widget) |
