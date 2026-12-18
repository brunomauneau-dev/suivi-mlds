# Proposition : une seule matrice BEF × niveau au lieu d'une table par département

Proposition facultative, à l'appréciation de l'auteur du document de référence. Rien n'est appliqué à son document.

## Constat

Le document de référence compte six tables du même type, une par département :
`Matrice_BEF_Niveau_Calvados`, `_Eure`, `_Manche`, `_SeineMaritime`, `Distribution_par_niveau_Manche` et `_Orne`.

- Leur formule contient les numéros des 19 BEF normands, écrits en dur (`ids = {"Bessin": 1, …}`). Un BEF ajouté ou
  renommé oblige à reprendre les six formules.
- Chaque table a ses trois règles d'accès (`user.UserBEF.Departement == "Calvados"`, etc.) : 18 règles pour une seule information.
- Aucun widget ne les lit : ce sont des tableaux de consultation, sur des pages 🛠️.

## Ce qui existe déjà dans le document de référence

Le widget « Tableaux de bord » du document de référence (repris tel quel dans REPÈRES) affiche
**« Effectif par BEF (lignes) et par niveau (colonnes) »**, avec un sélecteur de périmètre (académie ou département) et un export CSV.

Comme il lit `Saisie` à travers les règles d'accès, chacun n'y voit que son périmètre :
- un IEN-IO, son département ;
- un CMLDS ou un DCIO, son BEF.

C'est déjà une matrice unique, filtrée par département, sans table ni règle supplémentaire.

## Proposition

1. **Le plus simple** : s'appuyer sur ce tableau du widget, et retirer les six tables par département avec leurs pages et
   leurs 18 règles. À faire sur une copie d'abord, après avoir vérifié qu'aucune autre page ne les utilise.
2. **Si une table reste utile dans Grist** (pour la consulter ou l'exporter hors du widget), une seule table construite comme
   `Matrice_NiveauEntreeSortie`, qui suit déjà ce modèle dans le document :

   | Colonne | Type | Formule |
   |---|---|---|
   | `BEF` | Référence `BEF` | |
   | `Niveau` | Texte | |
   | `Effectif` | Numérique | `len(Saisie.lookupRecords(BEF=$BEF, Niveau=$Niveau))` |
   | `BEF_Nom` | Texte | `$BEF.Nom if $BEF else ''` |
   | `Dept_Nom` | Texte | `$BEF.Departement.Nom if $BEF and $BEF.Departement else ''` |
   | `Accepte_BEF2` | Booléen | `bool($BEF and $BEF.Accepte_BEF_secondaire)` |

   Une ligne par couple BEF × niveau. La référence `BEF` remplace les numéros écrits en dur.

   Règles d'accès : celles de `Matrice_NiveauEntreeSortie`, recopiées mot pour mot.

   | # | Condition | Droits |
   |---|---|---|
   | 1 | `user.Access in [OWNER]` | `+CRUD` |
   | 2 | `user.UserBEF.Role in ["Chef d'établissement", "RDS"] and not (rec.BEF_Nom and (rec.BEF_Nom == user.UserBEF.BEF_Texte or (rec.Accepte_BEF2 and rec.BEF_Nom == user.UserBEF.BEF_Texte_2)))` | `-CRUD` |
   | 3 | `rec.BEF_Nom and rec.BEF_Nom == user.UserBEF.BEF_Texte and user.UserBEF.Role not in ["RDS", "Chef d'établissement"]` | `+RU-CD` |
   | 4 | `rec.Dept_Nom and rec.Dept_Nom == user.UserBEF.Departement` | `+R-CUD` |
   | 5 | *(tout le reste)* | `-CRUD` |

   Avec la règle 4, chaque IEN-IO voit les lignes de son département : c'est le filtre par département, sans table à part.

## Dans le document Nouvelle-Aquitaine

Les tables par département, propres à la Normandie, ont été retirées. La matrice BEF × niveau est celle du widget
(Piloter › Tableaux de bord), avec le périmètre « Département ». Aucune table n'a été ajoutée.
