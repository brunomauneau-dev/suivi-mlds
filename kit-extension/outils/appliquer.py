#!/usr/bin/env python3
"""Met à jour UN document Grist avec le kit REPÈRES : tables manquantes, puis règles d'accès manquantes.

À lancer par le propriétaire du document, sur SON document (une copie d'abord). Rien n'est envoyé sans --appliquer.

    export GRIST_API_KEY=...          # clé API personnelle (Profil → Clé API) ; jamais en clair dans la commande
    python3 kit-extension/outils/appliquer.py --serveur https://grist.exemple.fr --doc <id-du-document>
    python3 kit-extension/outils/appliquer.py --serveur https://grist.exemple.fr --doc <id-du-document> --appliquer

Ce que fait le script, et rien d'autre :
  1. lit la liste des tables et des règles d'accès du document ;
  2. ajoute les tables du kit qui manquent (kit-extension/ajouter_tables.json) ;
  3. ajoute les règles d'accès (kit-extension/regles_acces.json) aux tables du kit qui n'en ont AUCUNE ;
     une table qui a déjà des règles n'est pas touchée ;
  4. avec --ligne-perso, ajoute la règle « chacun lit sa ligne » sur Autorisations_BEF si elle n'y est pas.
Il ne modifie ni ne supprime aucune table, colonne, donnée ni règle existante.
"""
import argparse, json, os, sys, urllib.parse, urllib.request

KIT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MODULES = {"1": "1_suivi_detaille", "2": "2_scolarite"}


class Grist:
    def __init__(self, serveur, doc, cle):
        self.base = serveur.rstrip("/") + "/api/docs/" + urllib.parse.quote(doc)
        self.cle = cle

    def _req(self, methode, chemin, corps=None, doux=False):
        data = json.dumps(corps).encode() if corps is not None else None
        r = urllib.request.Request(self.base + chemin, data=data, method=methode,
                                   headers={"Authorization": "Bearer " + self.cle, "Content-Type": "application/json"})
        try:
            with urllib.request.urlopen(r) as rep:
                return json.loads(rep.read().decode() or "null")
        except urllib.error.HTTPError as e:
            if doux:
                return None
            sys.exit(f"Erreur {e.code} sur {methode} {chemin} : {e.read().decode()[:300]}")

    def tables(self):
        return {t["id"] for t in self._req("GET", "/tables")["tables"]}

    def lignes(self, table):
        rep = self._req("GET", f"/tables/{table}/records", doux=True)
        if rep is not None:
            return [dict(r["fields"], id=r["id"]) for r in rep["records"]]
        # repli : point d'accès SQL (lecture seule) du document
        rep = self._req("GET", "/sql?q=" + urllib.parse.quote(f"select * from {table}"))
        return [r["fields"] for r in rep["records"]]

    def appliquer(self, actions):
        return self._req("POST", "/apply", actions)["retValues"]


def main():
    ap = argparse.ArgumentParser(description="Ajoute à un document Grist les tables et règles d'accès du kit REPÈRES.")
    ap.add_argument("--serveur", required=True, help="adresse du serveur Grist, ex. https://grist.exemple.fr")
    ap.add_argument("--doc", required=True, help="identifiant du document (dans son adresse)")
    ap.add_argument("--modules", default="1,2", help="modules du kit : 1 (suivi détaillé), 2 (scolarité) ; défaut 1,2")
    ap.add_argument("--ligne-perso", action="store_true", help="ajouter aussi « chacun lit sa ligne » sur Autorisations_BEF")
    ap.add_argument("--appliquer", action="store_true", help="envoyer les modifications (sans cette option : simple lecture)")
    a = ap.parse_args()
    cle = os.environ.get("GRIST_API_KEY")
    if not cle:
        sys.exit("Indiquez la clé API dans la variable GRIST_API_KEY (export GRIST_API_KEY=...).")
    g = Grist(a.serveur, a.doc, cle)
    kit_tables = json.load(open(os.path.join(KIT, "ajouter_tables.json"), encoding="utf-8"))
    regles = json.load(open(os.path.join(KIT, "regles_acces.json"), encoding="utf-8"))
    mods = [MODULES[m.strip()] for m in a.modules.split(",") if m.strip()]
    voulues = {act[1]: act for m in mods for act in kit_tables[m]}

    # 1. état du document
    presentes = g.tables()
    if "Saisie" not in presentes:
        sys.exit("Ce document n'a pas de table Saisie : ce n'est pas un document REPÈRES. Rien n'est fait.")
    ressources = g.lignes("_grist_ACLResources")
    regles_doc = g.lignes("_grist_ACLRules")
    avec_regles = {r["tableId"] for r in ressources}
    pos_max = max([r.get("rulePos") or 0 for r in regles_doc if r.get("resource") in
                   {x["id"] for x in ressources if x["tableId"] != "*"}] or [0])

    # 2. tables manquantes
    a_creer = [act for t, act in voulues.items() if t not in presentes]
    # 3. règles : tables du kit (présentes ou créées) sans aucune règle
    futures = presentes | {act[1] for act in a_creer}
    blocs = [b for b in regles["tables"] if b["table"] in voulues and b["table"] in futures and b["table"] not in avec_regles]
    # 4. règle « chacun lit sa ligne »
    perso = []
    if a.ligne_perso:
        for b in regles.get("tables_existantes", []):
            res = next((r for r in ressources if r["tableId"] == b["table"] and r["colIds"] == b["colonnes"]), None)
            if not res:
                print(f"- {b['table']} : pas de règles dans ce document, règle « chacun lit sa ligne » non ajoutée.")
                continue
            siennes = sorted((r for r in regles_doc if r["resource"] == res["id"]), key=lambda r: r["rulePos"])
            for rg in b["regles"]:
                if any(r.get("aclFormula") == rg["formule"] for r in siennes):
                    continue
                if not siennes or siennes[-1].get("aclFormula"):
                    print(f"- {b['table']} : la dernière règle n'est pas un refus par défaut ; ajoutez la règle à la main.")
                    continue
                pos = (siennes[-2]["rulePos"] + siennes[-1]["rulePos"]) / 2 if len(siennes) > 1 else siennes[-1]["rulePos"] - 0.5
                perso.append((res["id"], rg, pos))

    print("Tables à ajouter :", ", ".join(act[1] for act in a_creer) or "aucune")
    print("Tables recevant leurs règles d'accès :", ", ".join(sorted({b["table"] for b in blocs})) or "aucune")
    deja = sorted(t for t in voulues if t in avec_regles)
    if deja:
        print("Tables qui ont déjà des règles (non touchées) :", ", ".join(deja))
    print("Règle « chacun lit sa ligne » :", "à ajouter" if perso else ("déjà là ou non demandée"))
    if not (a_creer or blocs or perso):
        print("Rien à faire.")
        return
    if not a.appliquer:
        print("\nSimple lecture : rien n'a été envoyé. Relancez avec --appliquer pour faire ces ajouts.")
        return

    if a_creer:
        g.appliquer(a_creer)
        print(f"✓ {len(a_creer)} table(s) ajoutée(s)")
    if blocs:
        ids = g.appliquer([["BulkAddRecord", "_grist_ACLResources", [None] * len(blocs),
                            {"tableId": [b["table"] for b in blocs], "colIds": [b["colonnes"] for b in blocs]}]])[0]
        res, formules, droits, pos, memos = [], [], [], [], []
        for rid, b in zip(ids, blocs):
            for rg in b["regles"]:
                pos_max += 1
                res.append(rid); formules.append(rg["formule"]); droits.append(rg["droits"]); pos.append(pos_max); memos.append(rg["memo"])
        # Grist met lui-même la formule en forme (aclFormulaParsed) à l'enregistrement
        g.appliquer([["BulkAddRecord", "_grist_ACLRules", [None] * len(res),
                      {"resource": res, "aclFormula": formules, "permissionsText": droits, "rulePos": pos, "memo": memos}]])
        print(f"✓ {len(res)} règle(s) d'accès ajoutée(s) sur {len({b['table'] for b in blocs})} table(s)")
    if perso:
        g.appliquer([["BulkAddRecord", "_grist_ACLRules", [None] * len(perso),
                      {"resource": [p[0] for p in perso], "aclFormula": [p[1]["formule"] for p in perso],
                       "permissionsText": [p[1]["droits"] for p in perso], "rulePos": [p[2] for p in perso],
                       "memo": [p[1]["memo"] for p in perso]}]])
        print("✓ règle « chacun lit sa ligne » ajoutée sur Autorisations_BEF")
    print("\nÀ faire maintenant : « Règles d'accès » dans Grist pour relire, puis « Voir en tant que » pour chaque rôle.")


if __name__ == "__main__":
    main()
