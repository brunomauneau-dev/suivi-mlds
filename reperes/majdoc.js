/* REPÈRES · mise à jour du document (page Administration, propriétaire seulement).
   Ajoute ce qui manque pour le widget, à partir des fichiers du kit publiés avec lui (../kit-extension/) :
   1. les tables du kit absentes ; 2. les règles d'accès des tables du kit qui n'en ont AUCUNE ;
   3. si on le coche, la règle « chacun lit sa ligne » sur Autorisations_BEF.
   Ne modifie ni ne supprime aucune table, colonne, donnée ni règle existante. Rien ne part sans le bouton « Appliquer ».
   Même logique que kit-extension/outils/appliquer.py. */
let MAJ = { plan: null, bilan: "", scol: true, perso: true };
const MAJ_KIT = "../kit-extension/";

async function majKit(f) {
  const r = await fetch(MAJ_KIT + f, { cache: "no-store" });
  if (!r.ok) throw new Error(`fichier du kit introuvable (${f})`);
  return r.json();
}

async function majPlanifier() {
  const [kt, kr] = await Promise.all([majKit("ajouter_tables.json"), majKit("regles_acces.json")]);
  const tables = new Set(lignes(await API.fetchTable("_grist_Tables")).map(t => t.tableId));
  if (!tables.has("Saisie")) throw new Error("ce document n'a pas de table Saisie : rien n'est fait.");
  let res, rg;
  try { res = lignes(await API.fetchTable("_grist_ACLResources")); rg = lignes(await API.fetchTable("_grist_ACLRules")); }
  catch (e) { throw new Error(DEMO ? "non disponible en démonstration (il faut un vrai document Grist)." : "lecture des règles d'accès impossible."); }
  // un document a toujours au moins sa règle par défaut : une liste vide veut dire qu'on n'est pas propriétaire
  if (!res.length) throw new Error("seul le propriétaire du document peut lire et ajouter des règles d'accès.");
  const mods = ["1_suivi_detaille", ...(MAJ.scol ? ["2_scolarite"] : [])];
  const voulues = new Map(mods.flatMap(m => kt[m]).map(a => [a[1], a]));
  const avecRegles = new Set(res.map(r => r.tableId));
  const nonDefaut = new Set(res.filter(r => r.tableId !== "*").map(r => r.id));
  const posMax = Math.max(0, ...rg.filter(r => nonDefaut.has(r.resource)).map(r => r.rulePos || 0));
  const tablesAjout = [...voulues.values()].filter(a => !tables.has(a[1]));
  const futures = new Set([...tables, ...tablesAjout.map(a => a[1])]);
  const blocs = kr.tables.filter(b => voulues.has(b.table) && futures.has(b.table) && !avecRegles.has(b.table));
  const perso = [], notes = [];
  if (MAJ.perso) for (const b of kr.tables_existantes || []) {
    const r0 = res.find(r => r.tableId === b.table && r.colIds === b.colonnes);
    if (!r0) { notes.push(`${b.table} n'a pas de règles dans ce document : règle « chacun lit sa ligne » inutile.`); continue; }
    const siennes = rg.filter(r => r.resource === r0.id).sort((a, b2) => a.rulePos - b2.rulePos);
    for (const g of b.regles) {
      if (siennes.some(r => r.aclFormula === g.formule)) continue;
      if (!siennes.length || siennes[siennes.length - 1].aclFormula) { notes.push(`${b.table} : la dernière règle n'est pas un refus par défaut, ajoutez « chacun lit sa ligne » à la main.`); continue; }
      const n = siennes.length, pos = n > 1 ? (siennes[n - 2].rulePos + siennes[n - 1].rulePos) / 2 : siennes[n - 1].rulePos - 0.5;
      perso.push({ resource: r0.id, regle: g, pos });
    }
  }
  const deja = [...voulues.keys()].filter(t => avecRegles.has(t));
  return { tablesAjout, blocs, perso, posMax, deja, notes, vide: !tablesAjout.length && !blocs.length && !perso.length };
}

function majBilan(p) {
  const nb = p.blocs.reduce((s, b) => s + b.regles.length, 0), tb = [...new Set(p.blocs.map(b => b.table))];
  return [`Tables à ajouter : ${p.tablesAjout.map(a => a[1]).join(", ") || "aucune"}`,
    `Règles d'accès à ajouter : ${nb ? `${nb} règles sur ${tb.length} table(s) (${tb.join(", ")})` : "aucune"}`,
    ...(p.deja.length ? [`Déjà protégées, non touchées : ${p.deja.join(", ")}`] : []),
    `Règle « chacun lit sa ligne » : ${p.perso.length ? "à ajouter" : MAJ.perso ? "déjà là" : "non demandée"}`,
    ...p.notes, "", p.vide ? "✅ Le document est à jour : rien à faire." : "Rien n'a été modifié. « Appliquer » fait ces ajouts, et seulement eux."].join("\n");
}

async function majAppliquer(p) {
  if (p.tablesAjout.length) await API.applyUserActions(p.tablesAjout);
  let n = 0;
  if (p.blocs.length) {
    const r = await API.applyUserActions([["BulkAddRecord", "_grist_ACLResources", p.blocs.map(() => null),
      { tableId: p.blocs.map(b => b.table), colIds: p.blocs.map(b => b.colonnes) }]]);
    const ids = r.retValues[0], c = { resource: [], aclFormula: [], permissionsText: [], rulePos: [], memo: [] };
    let pos = p.posMax;
    p.blocs.forEach((b, i) => b.regles.forEach(g => {
      c.resource.push(ids[i]); c.aclFormula.push(g.formule); c.permissionsText.push(g.droits); c.rulePos.push(++pos); c.memo.push(g.memo);
    }));
    // Grist met lui-même la formule en forme (aclFormulaParsed) à l'enregistrement
    await API.applyUserActions([["BulkAddRecord", "_grist_ACLRules", c.resource.map(() => null), c]]);
    n = c.resource.length;
  }
  if (p.perso.length) await API.applyUserActions([["BulkAddRecord", "_grist_ACLRules", p.perso.map(() => null), {
    resource: p.perso.map(x => x.resource), aclFormula: p.perso.map(x => x.regle.formule), permissionsText: p.perso.map(x => x.regle.droits),
    rulePos: p.perso.map(x => x.pos), memo: p.perso.map(x => x.regle.memo) }]]);
  return [`✅ ${p.tablesAjout.length} table(s) ajoutée(s), ${n} règle(s) d'accès ajoutée(s)` + (p.perso.length ? ", règle « chacun lit sa ligne » ajoutée." : "."),
    "", "À faire maintenant dans Grist : relire « Règles d'accès », puis « Voir en tant que » avec un compte de chaque rôle."].join("\n");
}

function carteMaj() {
  return `<div class="carte"><h3>Mise à jour du document <small>propriétaire seulement</small></h3>
    <p class="note">Ajoute à ce document ce qui manque pour REPÈRES : les tables du suivi détaillé (et de la scolarité) et leurs règles d'accès,
      reprises de celles de <b>Parcours_OF</b>. Ne modifie ni ne supprime rien d'existant ; une table qui a déjà des règles n'est pas touchée.</p>
    <div class="bar"><label><input type="checkbox" id="maj-scol" ${MAJ.scol ? "checked" : ""}> Scolarité N / N-1 / N-2 (facultatif)</label>
      <label><input type="checkbox" id="maj-perso" ${MAJ.perso ? "checked" : ""}> Chacun lit sa propre ligne d'autorisations (le widget y trouve le rôle de l'agent)</label></div>
    <div class="bar"><button class="btn sec" id="maj-verif">Vérifier (ne modifie rien)</button>
      <button class="btn" id="maj-appliquer" ${MAJ.plan && !MAJ.plan.vide ? "" : "disabled"}>Appliquer</button></div>
    ${MAJ.bilan ? `<pre class="bilan">${esc(MAJ.bilan)}</pre>` : ""}</div>`;
}

async function majClic(id) {
  if (id === "maj-verif") {
    try { MAJ.plan = await majPlanifier(); MAJ.bilan = majBilan(MAJ.plan); }
    catch (e) { MAJ.plan = null; MAJ.bilan = "❌ " + e.message; }
    return rendre();
  }
  if (id === "maj-appliquer" && MAJ.plan && !MAJ.plan.vide) {
    const p = MAJ.plan; MAJ.plan = null;
    try { MAJ.bilan = await majAppliquer(p); }
    catch (e) { MAJ.bilan = "❌ Arrêt : " + (e.message || e) + "\nCe qui précède cette étape a pu être ajouté : « Vérifier » montre ce qui manque encore."; }
    try { chargerMeta(lignes(await API.fetchTable("_grist_Tables_column")), lignes(await API.fetchTable("_grist_Tables"))); await charger(); } catch (e) { /* */ }
    rendre();
  }
}
document.addEventListener("change", e => {
  if (e.target.id === "maj-scol" || e.target.id === "maj-perso") {
    MAJ[e.target.id === "maj-scol" ? "scol" : "perso"] = e.target.checked; MAJ.plan = null; MAJ.bilan = ""; rendre();
  }
});
