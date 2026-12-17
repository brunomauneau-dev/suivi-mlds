#!/usr/bin/env python3
"""Fabrique les fichiers d'actions Grist du kit d'extension REPÈRES.

Lance : python3 kit-extension/outils/fabriquer_actions.py
Écrit : kit-extension/ajouter_tables.json et kit-extension/retirer_tables.json

Le kit n'ajoute que des tables NOUVELLES. Il ne modifie ni ne supprime aucune table,
colonne, règle ou donnée existante du document qui le reçoit.
"""
import json, os

ICI = os.path.dirname(os.path.abspath(__file__))
KIT = os.path.dirname(ICI)

# Colonnes calculées identiques à celles de la table Parcours_OF du document de référence,
# pour que les règles d'accès existantes (rec.BEF_Nom, rec.EPLE_Nom_Texte, rec.Dept_Nom…) s'appliquent telles quelles.
def rattachement():
    return [
        dict(id="BEF_Nom", type="Text", isFormula=True, formula="$Fiche.BEF_Nom if $Fiche else ''"),
        dict(id="Dept_Nom", type="Text", isFormula=True, formula="$Fiche.Dept_Nom if $Fiche else ''"),
        dict(id="EPLE_Nom_Texte", type="Text", isFormula=True, formula="$Fiche.EPLE_Nom_Texte if $Fiche else ''"),
        dict(id="Rattachement_Nom", type="Text", isFormula=True, formula="$Fiche.Rattachement_Nom if $Fiche else ''"),
        dict(id="Accepte_BEF2", type="Bool", isFormula=True, formula="bool($Fiche and $Fiche.Accepte_BEF2)"),
    ]

def col(i, t="Text", **kw):
    d = dict(id=i, type=t, isFormula=False, formula="")
    if "choices" in kw:
        d["widgetOptions"] = json.dumps({"choices": kw["choices"]}, ensure_ascii=False)
    if "label" in kw:
        d["label"] = kw["label"]
    return d

JEUNE = [col("Cle_jeune", label="Clé jeune (écrite par le widget)"), col("Fiche", "Ref:Saisie")]

ANNEES = ["2024-2025", "2025-2026", "2026-2027", "2027-2028", "2028-2029", "2029-2030", "2030-2031"]

# module 1 : suivi détaillé (le widget n'affiche ce module que si la table Journal existe)
SUIVI = {
    "Journal": JEUNE + [col("Date", "Date"), col("Quoi"), col("Qui", "ChoiceList"), col("Comment"), col("Lieu"),
        col("Presents", "ChoiceList"), col("Texte"), col("Situation"), col("Projet"), col("RGPD"), col("Agent"),
        col("Groupe"), col("Source")] + rattachement(),
    "Referents": JEUNE + [col("Agent"), col("Du", "Date")] + rattachement(),
    "Passations": JEUNE + [col("Date", "Date"), col("De"), col("A"), col("Ou"), col("En_cours"), col("Contacts")] + rattachement(),
    "Motifs_jeune": JEUNE + [col("Motif"), col("Date", "Date"), col("Agent"), col("Principal", "Bool")] + rattachement(),
    "Suivi_jeune": JEUNE + [col("Etape"), col("Etape_date", "Date"), col("Pafi_type"), col("Pafi_structure")] + rattachement(),
    "Dispositifs_hors": JEUNE + [col("Dispositif"), col("Structure"), col("Commune"), col("Contact"), col("Oriente_par"),
        col("Du", "Date"), col("Au", "Date"), col("Rythme"), col("Inscrit"), col("Motif"), col("Objectif"), col("Statut"),
        col("Devenir"), col("Commentaire"), col("Agent")] + rattachement(),
    "Transmissions": JEUNE + [col("Date", "Date"), col("De"), col("A"), col("Texte"), col("Lu", "Bool")] + rattachement(),
    # activité d'un agent sans jeune, ou pour plusieurs jeunes : pas de fiche, le périmètre vient de l'agent
    "Activites_agent": [col("Agent"), col("Date", "Date"), col("Type"), col("Duree"), col("Jeunes", "ChoiceList"), col("Texte"),
        dict(id="BEF_Agent", type="Text", isFormula=True,
             formula="a = Autorisations_BEF.lookupOne(Courriel=$Agent)\nreturn a.BEF_Texte if a else ''")],
    # réglages communs du suivi (une ligne par réglage), modifiables depuis la page Administration du widget
    "Reglages": [col("Cle", label="Clé (écrite par le widget)"), col("Valeur"), col("Libelle", label="Libellé")],
}

# module 2 (facultatif) : historique de scolarité N / N-1 / N-2
SCOLARITE = {
    "Scolarite": [col("Fiche", "Ref:Saisie"), col("Annee", "Choice", choices=ANNEES), col("Du", "Date"), col("Au", "Date"),
        col("Type", "Choice", choices=["CLG", "EREA", "LP", "LPO", "LGT", "MFR", "Ecole de production", "Etablissement médico-social",
                                        "Non scolarisé", "Hors BEF", "MLDS", "CFA Apprentissage", "IEF", "PSAD"]),
        col("EPLE", "Ref:EPLE"), col("Classe", "Ref:Niveau"), col("Filiere", "Ref:Filieres"),
        col("Motif_fin", "Choice", choices=["Fin d'année scolaire", "Démission", "Déménagement", "Réorientation", "Rupture de contrat", "Exclusion", "Autre"]),
        col("Commentaire"),
        dict(id="Dept_etab", type="Text", isFormula=True, formula="$EPLE.Dept_Nom if $EPLE else ''")] + rattachement(),
}

def ajouter(tables):
    return [["AddTable", t, cols] for t, cols in tables.items()]

modules = {"1_suivi_detaille": SUIVI, "2_scolarite": SCOLARITE}
sortie = {"_lisezmoi": "Actions Grist du kit d'extension REPÈRES. Chaque module s'applique seul. Voir LISEZMOI.md.",
          **{m: ajouter(t) for m, t in modules.items()}}
retrait = {"_lisezmoi": "Retire les tables ajoutées par le kit (et leurs données). À n'utiliser que pour revenir en arrière.",
           **{m: [["RemoveTable", t] for t in tables] for m, tables in modules.items()}}
json.dump(sortie, open(os.path.join(KIT, "ajouter_tables.json"), "w"), ensure_ascii=False, indent=1)
json.dump(retrait, open(os.path.join(KIT, "retirer_tables.json"), "w"), ensure_ascii=False, indent=1)
print("tables :", ", ".join(t for m in modules.values() for t in m))
