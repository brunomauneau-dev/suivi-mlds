# CLAUDE.md — REPÈRES (MLDS, région académique Nouvelle-Aquitaine)

Consignes de travail pour Claude sur ce dépôt. À relire au début de chaque session.

## Règles permanentes

- **Ne rien faire ni changer sans demande explicite.** Pas de republication, pas de commit, pas de push sans accord explicite,
  même si un rappel automatique le demande.
- **Ne jamais se connecter au document Grist de référence ni y écrire.** Tout ce qui le concerne prend la forme d'un
  **fichier proposé** (kit, notice) que son auteur applique lui-même s'il le souhaite.
- **Données de mineurs (RGPD).** Ne jamais nommer ni afficher un vrai jeune. Démos, tests et exemples : données fictives uniquement.
  Ne rien stocker de sensible : pas de copie d'un document réel dans le dépôt, ni dans l'espace de travail une fois l'analyse faite.
- Ne jamais divulguer d'adresse électronique personnelle.
- Répondre en français.

## Principes

- REPÈRES adapte à la Nouvelle-Aquitaine un **document Grist de référence** existant (tables, formulaire, widgets).
  Ce document fait référence sur les choix métier : en cas de doute, **s'aligner sur lui**.
- Nos ajouts restent **facultatifs**, discrets et relisibles. Le widget doit aussi fonctionner sur le document de référence tel quel.
- Outil léger : jamais de pointage ni de suivi de l'activité des agents.

## Dépôt

- `reperes/` : le widget REPÈRES (GitHub Pages : `https://brunomauneau-dev.github.io/suivi-mlds/reperes/`).
  - `app.js` : chargement, navigation, fiches, autorisations ; `espaces.js` : FSE et « Tous » ;
    `modules/` : modules repris du document de référence.
  - `suivi.js` : suivi détaillé (fil, traces, motifs, PAFI, étape, référents et passations, dispositifs hors établissement,
    agents, transmissions, activités sans jeune). N'apparaît que si la table `Journal` existe (`SUIVI_OK()`).
  - `demo-data.js` : démo hors Grist, données entièrement fictives (`DEMO = window.parent === window`).
- `kit-extension/` : tables facultatives (suivi détaillé, scolarité) et règles d'accès proposées. Voir son `LISEZMOI.md`.
- `apercus/test-suivi.html` : page de test du suivi (données fictives).
- Racine (`app.js`, `journal.js`, `rapports.js`, `demo.js`) : ancien widget « Suivi MLDS », distinct de REPÈRES.
- Pousser sur `main` met en ligne immédiatement (GitHub Pages) : valider d'abord sur la version de dev.

## Compatibilité avec le document de référence

Le widget s'adapte à ce que contient le document, sans rien changer quand toutes les tables sont là :

- pas de `Saisie.Cle_jeune` → clé calculée (`cleCalculee` : `nom|nom|prénom|naissance`, sinon `ine|…`, sinon `f<id>`) ;
- `Autorisations_BEF.EPLE_Texte` en `Ref:Tous_EPLE` → établissements lus dans `Tous_EPLE` (`epleAut`), import CSV adapté
  (`BEF_Texte`, `BEF_Texte_2`, et seulement les colonnes existantes, `colonneExiste`) ;
- pas de `Temoin_admin` → est administrateur qui lit toutes les lignes d'autorisations ;
- onglets et espaces masqués si leur table manque (`PRESENT`) : FSE, démissions, scolarité, suivi des contacts, suivi détaillé.

## Méthode de test

- Serveur local : `cd reperes && python3 -m http.server 8091`, puis Playwright (préinstallé).
- Banc d'essai « schéma de référence » : on remplace `fetchTable` / `applyUserActions` de la démo pour ne montrer que les
  tables et colonnes du document de référence (schéma seulement, données fictives) et refuser toute écriture vers une colonne
  absente. Vérifié : navigation complète, aucune écriture refusée, avec et sans le kit.
- Vérifier aussi : pas d'erreur console, pas de débordement à 1146 / 700 / 390 px.
  Connu, hors de notre code : « Enquête OF » déborde à 390 px (module repris tel quel).
- Version de dev (démo fictive, accès privé) : https://claude.ai/artifact/Ubvkqbs6FmYK1Zb8Fm4eZK — copie de `reperes/` avec
  `DEMO = true`, sans le script Grist et sans les `?v=`. Republier depuis la même copie pour garder l'adresse.

## Choix fonctionnels

- **PAFI** : jalon dans le fil du suivi, qui concrétise un travail souvent mené en amont. Formalisé en écrivant
  `Accompagnement_Academique` (PAFI / PAFI-TDO) et `Date_entree_dispositif` de la fiche.
- **Prévention** : les actions de prévention peu visibles peuvent être tracées (catégorie « trace » du journal).
- **Actions par jeune** : chaque trace porte son agent ; référents successifs et passations sont conservés.
- **Motifs d'accompagnement** : plusieurs motifs par jeune, dont un principal, en 6 familles. Les familles « Santé et handicap »
  et « Situation familiale et sociale » sont sensibles : masquées aux rôles en lecture, effectifs inférieurs à 5 affichés « < 5 ».
  On note des faits, jamais le contenu d'un soin. Les motifs ne figurent pas dans le document de référence (ajout facultatif).
  - Le motif « Santé psychique » est **retiré** ; ne pas le réintroduire (même choix que l'ancien widget, commit 7ae5265).
  - Le type de dispositif « Structure de soin (CMP, CMPP, hôpital de jour) » est **conservé**.
- Le « suivi des contacts » est fusionné dans le fil du suivi ; l'historique de scolarité reste un onglet.
- Formulaires de saisie : 1 fiche élève (existante), 2 dispositifs hors établissement, 3 à compléter.
- Fiches jeunes et fiches agents communiquent : transmissions entre agents, activités d'un agent rattachées à des jeunes.

## Pistes ouvertes

- Reprendre dans notre document les règles d'accès du document de référence.
- Remplacer les tables de matrice par département (`Matrice_BEF_Niveau_<dept>`) par une matrice unique filtrée par département.
- Partager le code des modules plutôt que de le recopier.
