#!/usr/bin/env python3
"""Règles d'accès proposées pour les tables du kit d'extension REPÈRES.

Lance : python3 kit-extension/outils/regles_kit.py
Écrit : kit-extension/regles_acces.json (liste des règles, dans l'ordre où Grist les évalue)
        et la partie « Formules exactes » de kit-extension/regles_acces.md (après le repère MARQUE)

Principe : reprendre les règles du document de référence, sans en inventer.
- Chaque table rattachée à une fiche recopie MOT POUR MOT les règles de `Parcours_OF`
  (propriétaire, Psy-EN sur les établissements de sa liste, BEF, lecture du département, refus par défaut).
- Les colonnes de texte libre reprennent la règle de `Saisie.Suivi_eleve`.
- Quelques restrictions propres au kit (motifs sensibles, transmissions, activités, réglages) sont ajoutées
  AVANT les règles recopiées ; elles ne font que restreindre, sauf là où le widget a besoin de supprimer.
"""
import json, os

ICI = os.path.dirname(os.path.abspath(__file__))
KIT = os.path.dirname(ICI)

# --- formules recopiées du document de référence (Parcours_OF, Saisie.Suivi_eleve) ---
PROPRIO = "user.Access in [OWNER]"
PSY = ('user.UserBEF.Role == "Psy-EN" and rec.BEF_Nom and (rec.BEF_Nom == user.UserBEF.BEF_Texte or (rec.Accepte_BEF2 and '
       'rec.BEF_Nom == user.UserBEF.BEF_Texte_2)) and ((rec.EPLE_Nom_Texte not in ["IEF", "PSAD", "Non scolarisé"] and '
       'rec.EPLE_Nom_Texte in user.UserBEF.EPLE_Liste_Noms) or (rec.EPLE_Nom_Texte in ["IEF", "PSAD", "Non scolarisé"] and '
       'rec.Rattachement_Nom not in ["IEF", "PSAD", "Non scolarisé"] and rec.Rattachement_Nom in user.UserBEF.EPLE_Liste_Noms))')
PSY_SINON = 'user.UserBEF.Role == "Psy-EN"'
BEF = 'rec.BEF_Nom and rec.BEF_Nom == user.UserBEF.BEF_Texte and user.UserBEF.Role not in ["RDS", "Chef d\'établissement"]'
DEPT = 'rec.Dept_Nom and rec.Dept_Nom == user.UserBEF.Departement and user.UserBEF.Role not in ["RDS", "Chef d\'établissement"]'
TEXTE_LIBRE = 'user.Access != OWNER and user.UserBEF.Role not in ["CMLDS", "DCIO", "Psy-EN"]'   # = Saisie.Suivi_eleve
MARQUE = "<!-- Formules exactes : partie produite par outils/regles_kit.py, ne pas modifier à la main -->"
MEMO_PSY = "Psy-EN : établissements de sa liste"

# motifs des familles « Santé et handicap » et « Situation familiale et sociale » (même liste que S_FAM dans reperes/suivi.js)
SENSIBLES = ["Santé (autre)", "Situation de handicap (MDPH)", "Addiction",
             "Difficultés familiales", "Prise en charge ASE", "Suivi PJJ", "Difficultés sociales et financières"]


def r(formule, droits, memo=""):
    return {"formule": formule, "droits": droits, "memo": memo}


def comme_parcours_of(ecrire="+CRU-D"):
    """Règles de Parcours_OF ; `ecrire` remplace +CRU-D quand le widget doit aussi supprimer (motifs)."""
    return [r(PROPRIO, "+CRUD"), r(PSY, ecrire, MEMO_PSY), r(PSY_SINON, "-CRUD", MEMO_PSY),
            r(BEF, ecrire), r(DEPT, "+R-CUD"), r("", "-CRUD")]


def liste(xs):
    return "[" + ", ".join(json.dumps(x, ensure_ascii=False) for x in xs) + "]"


REGLES = []
def table(t, regles, colonnes=None):
    REGLES.append({"table": t, "colonnes": colonnes or "*", "regles": regles})

# colonnes de texte libre : fermées en lecture comme Saisie.Suivi_eleve (avant les règles de la table)
table("Journal", [r(TEXTE_LIBRE, "-RU", "Texte libre : comme Saisie.Suivi_eleve")], "Texte,Situation,Projet")
table("Journal", comme_parcours_of())
table("Referents", comme_parcours_of())
table("Passations", [r(TEXTE_LIBRE, "-RU", "Texte libre : comme Saisie.Suivi_eleve")], "Ou,En_cours,Contacts")
table("Passations", comme_parcours_of())
table("Motifs_jeune", [r(f"user.Access != OWNER and user.UserBEF.Role not in [\"CMLDS\", \"DCIO\", \"Psy-EN\"] and rec.Motif in {liste(SENSIBLES)}",
                         "-CRUD", "Motifs sensibles : CMLDS, DCIO et Psy-EN seulement")]
      + comme_parcours_of("+CRUD"))   # le widget supprime un motif quand on le décoche
table("Suivi_jeune", comme_parcours_of())
table("Dispositifs_hors", [r(TEXTE_LIBRE, "-RU", "Texte libre : comme Saisie.Suivi_eleve")], "Commentaire")
table("Dispositifs_hors", comme_parcours_of())
table("Transmissions", [r(PROPRIO, "+CRUD"),
                        r("user.Email in [rec.De, rec.A]", "+CRU-D", "Message d'un agent à un autre : ses deux agents seulement"),
                        r("", "-CRUD")])
table("Activites_agent", [r(PROPRIO, "+CRUD"),
                          r("rec.Agent == user.Email", "+CRUD", "L'activité appartient à l'agent qui la déclare"),
                          r('user.UserBEF.Role in ["CMLDS", "DCIO"] and rec.BEF_Agent and rec.BEF_Agent == user.UserBEF.BEF_Texte',
                            "+R-CUD", "Lecture par les CMLDS et DCIO du même BEF"),
                          r("", "-CRUD")])
table("Reglages", [r(PROPRIO, "+CRUD"),
                   r('user.UserBEF.Role == "Gestionnaire"', "+CRU-D", "Réglage commun, modifié depuis Administration"),
                   r("", "+R-CUD")])
table("Scolarite", comme_parcours_of())

# une seule règle sur une table existante : chacun lit SA ligne d'autorisations (le widget y trouve son rôle et son adresse,
# qu'il inscrit comme agent des traces et des transmissions). À placer juste avant la dernière règle (refus) d'Autorisations_BEF.
EXISTANTES = [{"table": "Autorisations_BEF", "colonnes": "*", "position": "avant la dernière règle (refus par défaut)",
               "regles": [r("rec.Courriel == user.Email", "+R-CUD", "Chacun lit sa propre ligne (rôle et adresse pour le widget)")]}]

if __name__ == "__main__":
    sortie = {"_lisezmoi": "Règles d'accès proposées pour les tables du kit, dans l'ordre d'évaluation. "
                           "Voir regles_acces.md. Les formules des tables rattachées à une fiche sont celles de Parcours_OF.",
              "tables": REGLES, "tables_existantes": EXISTANTES}
    json.dump(sortie, open(os.path.join(KIT, "regles_acces.json"), "w"), ensure_ascii=False, indent=1)
    md = os.path.join(KIT, "regles_acces.md")
    tete = open(md, encoding="utf-8").read().split(MARQUE)[0]
    out = [MARQUE, ""]
    for t in REGLES + EXISTANTES:
        cible = t["table"] + ("" if t["colonnes"] == "*" else " · colonnes " + ", ".join(f"`{c}`" for c in t["colonnes"].split(",")))
        out += [f"### {cible}" + (f" ({t['position']})" if "position" in t else ""), "", "| # | Condition | Droits | Note |", "|---|---|---|---|"]
        for i, g in enumerate(t["regles"], 1):
            f = g["formule"].replace("|", "\\|")
            out.append(f"| {i} | {'`' + f + '`' if f else '*(tout le reste)*'} | `{g['droits']}` | {g['memo']} |")
        out.append("")
    open(md, "w", encoding="utf-8").write(tete + "\n".join(out))
    print(sum(len(t["regles"]) for t in REGLES), "règles pour", len({t["table"] for t in REGLES}), "tables")
