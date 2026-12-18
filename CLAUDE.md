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
  - `majdoc.js` : mise à jour du document depuis Administration (tables et règles du kit, lues dans `../kit-extension/`).
  - `suivi.js` : suivi détaillé (fil, traces, motifs, PAFI, étape, référents et passations, dispositifs hors établissement,
    agents, transmissions, activités sans jeune). N'apparaît que si la table `Journal` existe (`SUIVI_OK()`).
  - `demo-data.js` : démo hors Grist, données entièrement fictives (`DEMO = window.parent === window`).
- `kit-extension/` : tables facultatives (suivi détaillé, scolarité) et règles d'accès proposées. Voir son `LISEZMOI.md`.
- **Une seule version** : `reperes/` sur GitHub Pages. Dans Grist, elle travaille sur le document ; ouverte seule dans un
  navigateur, elle affiche la démo fictive. Pas de copie de dev, pas de page de test à part. L'ancien widget « Suivi MLDS »
  (racine) est retiré (historique git).
- Pousser sur `main` met en ligne immédiatement : valider d'abord en local (voir « Méthode de test »).
- **Un seul document Grist de travail** : le document de démo fictive de l'utilisateur, qu'on fait évoluer (jamais celui du collègue).

## Compatibilité avec le document de référence

Le widget s'adapte à ce que contient le document, sans rien changer quand toutes les tables sont là :

- pas de `Saisie.Cle_jeune` → clé calculée (`cleCalculee` : `nom|nom|prénom|naissance`, sinon `ine|…`, sinon `f<id>`) ;
- `Autorisations_BEF.EPLE_Texte` en `Ref:Tous_EPLE` → établissements lus dans `Tous_EPLE` (`epleAut`), import CSV adapté
  (`BEF_Texte`, `BEF_Texte_2`, et seulement les colonnes existantes, `colonneExiste`) ;
- pas de `Temoin_admin` → est administrateur qui lit toutes les lignes d'autorisations ;
- onglets et espaces masqués si leur table manque (`PRESENT`) : FSE, démissions, scolarité, suivi des contacts, suivi détaillé.
- rôle lu sur la seule ligne d'`Autorisations_BEF` que l'agent peut lire ; sans elle (règles du document de référence),
  rôle vide et agent « administration ». D'où la règle facultative « chacun lit sa ligne » du kit.

## Règles d'accès

- Les tables du kit recopient mot pour mot les règles de `Parcours_OF`, et leur texte libre celle de `Saisie.Suivi_eleve`.
  Restrictions en plus : motifs sensibles, transmissions, activités, réglages. Source unique : `kit-extension/outils/regles_kit.py`
  (produit `regles_acces.json` et les formules de `regles_acces.md`).
- Mise à jour d'un document : carte « Mise à jour du document » d'Administration (`reperes/majdoc.js`, propriétaire seulement,
  « Vérifier » puis « Appliquer ») ou `kit-extension/outils/appliquer.py` ; même logique : tables puis règles manquantes,
  rien d'existant touché. C'est l'utilisateur qui clique ou lance, sur son document ; jamais nous, jamais sur celui du collègue.
- Le widget suit ces règles : IEN-IO en lecture (`MOI.lecture`) ; chefs d'établissement et RDS sans suivi détaillé (`SUIVI_HORS`).
- Une règle nouvelle se vérifie par simulation sur la démo fictive (avant / après, compte par compte), avant toute proposition.

## Méthode de test

- Serveur local à la racine du dépôt (le widget lit `../kit-extension/`) : `python3 -m http.server 8092`,
  page `http://localhost:8092/reperes/index.html`, puis Playwright (préinstallé).
- Banc d'essai « schéma de référence » : on remplace `fetchTable` / `applyUserActions` de la démo pour ne montrer que les
  tables et colonnes du document de référence (schéma seulement, données fictives) et refuser toute écriture vers une colonne
  absente. Vérifié : navigation complète, aucune écriture refusée, avec et sans le kit.
- Vérifier aussi : pas d'erreur console, pas de débordement à 1146 / 700 / 390 px.
  Connu, hors de notre code : « Enquête OF » déborde à 390 px (module repris tel quel).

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
- Le « suivi des contacts » est fusionné dans le fil du suivi ; l'historique de scolarité est dans l'onglet « Parcours ».
- Formulaires de saisie : 1 fiche élève (existante), 2 dispositifs hors établissement (pas de carte vide « à compléter »).
- Fiches jeunes et fiches agents communiquent : transmissions entre agents, activités d'un agent rattachées à des jeunes.

## Ergonomie (revue de décembre 2026, choix validés)

- **Navigation** : pages du quotidien (Fiches, Mon suivi, Saisie, Agents), puis menu « Piloter » (Traces et motifs, Tableaux de bord,
  Synthèse, Enquête DGESCO, Enquête OF). Pas d'emoji dans la navigation (sauf 🔒 Démissions). Pour les rôles en lecture,
  « Mon suivi » s'appelle « Suivi des jeunes ».
- **Un seul « + Trace »** : le bouton jaune de l'en-tête ; sur une fiche il porte le nom du jeune et le reprend. Pas de second
  bouton dans les pages ; sur les lignes de Mon suivi, « + trace » n'apparaît qu'au survol.
- **Fenêtre « + Trace »** : actions et interlocuteurs courants d'abord (`S_QUOI_FREQ`, `S_QUI_FREQ`), le reste dépliable.
  Ces listes sont **fixes** : jamais calculées sur l'usage d'un agent. Enregistrer reste visible en bas.
- **Fiche** : trois onglets, Fil du suivi · Entretiens (choix de l'entretien et étapes ①②③, noms et ordre du document de
  référence) · Parcours (OF, scolarité). En-tête : « Formaliser un PAFI », « Motifs », puis « Autres actions ».
- **Listes** : « Fiches » (administratif) et « Mon suivi » (quotidien) restent distinctes, reliées par un lien ; pas de fusion
  sans en parler à l'auteur du document de référence. Étapes en toutes lettres (« 2/3 · situation finale »).
  Tuiles-filtres : l'active est marquée, un second clic retire le filtre, tuiles à zéro masquées.
- **Mon suivi** : groupes « Sans nouvelles depuis plus de 4 semaines », « Prochaine étape dépassée », « À jour ».
  On parle toujours du jeune, jamais de l'agent ; aucun compteur par agent.
- **Couleurs** : rouge = alerte (retard, dépassée, abandon), orange = à faire, vert = fait, bleu = action. Une catégorie
  (OF, statut) n'est pas une alerte. Agents en bleu souligné. Texte de 14 px minimum. Les badges du statut DGESCO
  gardent leurs couleurs (catégories du document de référence).
- **Accessibilité** : état des pastilles annoncé (`aria-pressed`), focus visible, un mot ou un symbole en plus de la couleur.
- **Petit écran** : en-tête sur une ligne, rangées de pilules qui défilent sur le côté (`.defile-x`).
- **Seuil « sans nouvelles »** : 28 jours par défaut (`S_SEUIL_DEF`), réglable dans Administration si la table facultative
  `Reglages` (kit, module 1) existe ; une ligne `Cle = seuil_sans_nouvelles_jours`, entre 7 et 120 jours.

## Matrices par département

- Pas de table par département dans notre document. La matrice BEF × niveau est celle du module « Tableaux de bord »
  (périmètre « Département », export CSV), qui lit `Saisie` à travers les règles d'accès.
- Pour le document de référence : `kit-extension/proposition_matrice_unique.md` (retirer les six tables par département, ou une
  table unique sur le modèle de `Matrice_NiveauEntreeSortie`). Simple proposition.

## Pistes ouvertes

- Partager le code des modules plutôt que de le recopier.
