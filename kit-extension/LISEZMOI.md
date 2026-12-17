# Kit d'extension REPÈRES — à proposer, jamais à imposer

Ce kit permet d'utiliser le widget REPÈRES (suivi détaillé des jeunes, scolarité) **sur le document Grist de référence tel qu'il est**.
Ce document reste la référence. Le kit ne fait **qu'ajouter des tables nouvelles** : il ne modifie, ne renomme et ne supprime
aucune table, colonne, règle d'accès, page ni donnée existante.

> Seul le propriétaire du document décide de l'appliquer. Rien dans ce dépôt ne se connecte à un document Grist.

## Ce que le widget fait déjà sans le kit

Le widget (`reperes/`) s'adapte seul au document de référence :

- il regroupe les fiches par jeune même sans colonne `Cle_jeune` (clé calculée : nom + prénom + date de naissance, sinon INE) ;
- il lit les autorisations du document (`EPLE_Texte` / `EPLE_Liste` vers `Tous_EPLE`, `BEF_Texte`, `BEF_Texte_2`) et n'écrit que dans les colonnes existantes ;
- il masque ce qui n'existe pas dans le document : espace FSE, démissions, scolarité, suivi détaillé.

Sans le kit, on retrouve donc les fiches, tableaux de bord, enquêtes, parcours OF et import CSV du document, avec l'interface du widget.

## Ce que le kit ajoute

| Module | Tables ajoutées | Ce que ça ouvre dans le widget |
|---|---|---|
| 1 · suivi détaillé | `Journal`, `Referents`, `Passations`, `Motifs_jeune`, `Suivi_jeune`, `Dispositifs_hors`, `Transmissions`, `Activites_agent`, `Reglages` | Fil du suivi, traces, motifs d'accompagnement, prochaine étape, PAFI comme jalon, dispositifs hors établissement, fiches agents, transmissions, comptages ; `Reglages` permet de régler le seuil d'alerte « sans nouvelles » (28 jours par défaut) |
| 2 · scolarité (facultatif) | `Scolarite` | Scolarité N / N-1 / N-2 avec frise, dans l'onglet « Parcours » de la fiche |

Chaque table rattachée à un jeune porte, comme la table `Parcours_OF`, les colonnes calculées
`BEF_Nom`, `Dept_Nom`, `EPLE_Nom_Texte`, `Rattachement_Nom`, `Accepte_BEF2` (lues sur `$Fiche`).
Les règles d'accès existantes s'y recopient donc sans réécriture (voir `regles_acces.md`).

## Fichiers

- `ajouter_tables.json` : les actions Grist (`AddTable`), par module.
- `retirer_tables.json` : le retour arrière (`RemoveTable` des seules tables du kit, données comprises).
- `regles_acces.md` : les règles d'accès proposées, dans le style des siennes.
- `outils/fabriquer_actions.py` : le script qui produit les deux JSON (à relire plutôt que le JSON).

## Comment l'essayer sans risque

1. Dans Grist, **dupliquer** le document (« Enregistrer une copie », de préférence **sans les données**), et travailler sur la copie.
2. Appliquer un module sur la copie, avec l'API Grist (clé API personnelle du propriétaire) :

   ```bash
   python3 -c "import json;print(json.dumps(json.load(open('kit-extension/ajouter_tables.json'))['1_suivi_detaille']))" > module1.json
   ```

   ```bash
   curl -X POST "https://<serveur-grist>/api/docs/<id-de-la-COPIE>/apply" -H "Authorization: Bearer <clé>" -H "Content-Type: application/json" --data @module1.json
   ```

   On peut aussi créer les tables à la main dans Grist en suivant `outils/fabriquer_actions.py`.
3. Ajouter le widget REPÈRES sur une page de la copie (widget personnalisé, accès complet), saisir des données **fictives**, vérifier.
4. Recopier les règles d'accès de `regles_acces.md`, puis tester avec « Voir en tant que » pour chaque rôle.
5. Seulement ensuite, et si le propriétaire le souhaite, refaire l'opération sur le document de référence.

Pour revenir en arrière : `retirer_tables.json` (même commande), qui ne touche qu'aux tables du kit.

## Points d'attention

- **Clé jeune.** Sans colonne `Cle_jeune` dans `Saisie`, le widget calcule la clé à l'affichage et l'écrit dans les tables du kit.
  Si on corrige ensuite le nom, le prénom ou la date de naissance d'un jeune, ses traces restent attachées à l'ancienne clé
  (elles restent aussi liées par `Fiche`). Remède facultatif, à la décision du propriétaire, car il touche la table `Saisie` :
  ajouter une colonne **formule** `Cle_jeune` (Texte), qui produit exactement la même clé que le widget :

  ```python
  import unicodedata, re, calendar
  def n(v):
    s = unicodedata.normalize("NFD", "" if v is None else str(v))
    s = "".join(c for c in s if not ("\u0300" <= c <= "\u036f"))
    return re.sub(r"\s+", " ", s.lower()).strip()
  if not $Nom and not $Prenom:
    return "ine|" + n($INE) if $INE else "f%d" % $id
  d = str(calendar.timegm($Date_naissance.timetuple())) if $Date_naissance else ""
  return "nom|" + "|".join([n($Nom), n($Prenom), d])
  ```

- **Données sensibles.** Les motifs « Santé et handicap » et « Situation familiale et sociale » sont des données sensibles :
  le widget les masque aux rôles en lecture et affiche « < 5 » sous 5 jeunes. Les règles d'accès doivent aussi les fermer
  (voir `regles_acces.md`). On note des faits, jamais le contenu d'un soin.
- **Ce que le kit ne contient pas.** FSE, démissions et rôles régionaux (CSAIO, DRAIO) sont propres à la Nouvelle-Aquitaine
  et restent hors du kit.

## Vérification faite

Sur un banc d'essai local (sans aucune donnée réelle), le widget a tourné avec **le schéma du document de référence + ce kit** et
des données fictives : navigation complète, et toutes les écritures (traces, motifs, étape, transmission, dispositif,
activité sans jeune, scolarité) acceptées, sans colonne ni table manquante. Le kit n'a **pas** été essayé dans un vrai Grist.
