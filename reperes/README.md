# REPÈRES · Nouvelle-Aquitaine (MLDS et FSE)

Widget personnalisé Grist, construit à partir d'un document Grist de référence et de ses widgets (REPÈRES v2).

## Les trois espaces

Un sélecteur en tête permet de passer d'un espace à l'autre. Chaque espace a sa couleur.

- **MLDS** (bleu) : les fiches EDS/EDP du document de référence (table `Saisie`), présentées en formulaire.
  - Étapes ① entretien, ② accompagnement, ③ situation finale.
  - Scolarité N, N-1 et N-2 (plusieurs établissements par an), suivi des contacts (guide REMÉDIATION), parcours OF.
  - Les cinq modules du document de référence : tableaux de bord, synthèse, enquête DGESCO, enquête OF, import CSV.
- **FSE** (vert) : une base à part (table `Participants_FSE`), saisie par d'autres personnes.
  - Participants, pièces justificatives, indicateurs avec export CSV, opérations (`Operations_FSE`).
- **Tous** (graphite) : les deux bases réunies, en consultation.
  - Un jeune par ligne, avec ses deux suivis et une frise commune.
  - Le même jeune est reconnu dans les deux bases par la même clé que le document de référence : nom, prénom et date de naissance.
  - On y trouve aussi l'onglet 🔒 Démissions, réservé au titulaire, et l'Administration.

Un espace auquel la personne n'a pas droit apparaît grisé (🔒).

## Droits

Les droits sont appliqués par les règles d'accès du document, pas par le widget.

| Profil | MLDS | FSE | Tous |
|---|---|---|---|
| CMLDS, DCIO | saisie (son BEF) | lecture du volet FSE de ses propres jeunes | lecture |
| CMLDS ou DCIO avec « Saisit aussi en FSE » | saisie | saisie (son BEF) | lecture |
| Agent FSE | lecture du volet MLDS de ses participants, sans les champs sensibles | saisie (son BEF) | lecture |
| Gestionnaire FSE | — | lecture (région), gestion des opérations | — |
| IEN-IO | lecture (son département), sans texte libre ni motif sensible | — | lecture |
| Psy-EN | saisie (leurs EPLE), suivi détaillé compris | — | — |
| Chef d'établissement, RDS | fiches de leurs EPLE, sans suivi détaillé | — | — |
| CSAIO | lecture (académie, sans les noms) | lecture (académie, sans les noms) | lecture |
| DRAIO | lecture (région) | lecture (région) | lecture |

Les champs sensibles du MLDS restent invisibles côté FSE : analyse de la situation, suivi de l'élève, coordonnées.

Le fichier d'autorisations du kit accepte une colonne facultative `Espaces` : la valeur `MLDS+FSE` coche « Saisit aussi en FSE ».

## Fichiers

- `index.html` : la page.
- `app.js` : l'espace MLDS, les démissions et l'administration.
- `espaces.js` : les espaces FSE et Tous.
- `modules/` : le code des widgets du document de référence, repris tel quel dans un cadre isolé.
- `demo-data.js` : des données **entièrement fictives**. Hors de Grist, la page tourne en démonstration.

## Installation dans Grist

Le document `REPERES_MLDS-FSE_Nouvelle-Aquitaine.grist` contient déjà la page « 🧭 REPÈRES », qui pointe vers ce dossier publié sur GitHub Pages. Il faut ensuite :
1. ouvrir le document et vérifier que le widget a l'accès complet (« Full document access ») ;
2. inscrire le titulaire des démissions dans la table `Titulaires_demissions` ;
3. remplacer les autorisations et les données fictives par les vraies.

## À valider

- La liste des champs FSE : situation à l'entrée et à la sortie, pièces, suivi à 6 mois. C'est une première proposition, à caler sur la convention et le service gestionnaire.
- Les annexes REMÉDIATION (liste des états de suivi, liste des solutions).
