/* REPÈRES · MLDS Nouvelle-Aquitaine — widget Grist.
   Base : document Grist de référence et ses widgets (REPÈRES v2), repris tels quels (dossier modules/).
   Trois espaces : MLDS (fiches du document de référence), FSE (participants, dossiers, indicateurs) et Tous (les deux bases réunies, en consultation).
   Ce fichier porte l'espace MLDS (liste des fiches, fiche en onglets, scolarité N / N-1 / N-2, suivi des contacts REMÉDIATION),
   l'onglet Démissions (réservé à une personne) et l'administration ; espaces.js porte les espaces FSE et Tous.
   Hors de Grist, le widget tourne en démonstration sur des données fictives (demo-data.js). */
"use strict";

/* ====================================================================== accès aux données */
const DEMO = window.parent === window;
let API = null;                       // grist.docApi, ou son équivalent en mémoire en démonstration
let T = {};                           // tables : tableau d'objets ligne
let META = {};                        // META[table][colonne] = { type, label, choices, formule }
let MOI = { role: "", admin: false, titulaire: false, lecture: true, ligne: null };

const lignes = t => t.id.map((_, i) => Object.fromEntries(Object.keys(t).map(c => [c, t[c][i]])));
async function lire(nom) { try { return lignes(await API.fetchTable(nom)); } catch (e) { return null; } }

function apiDemo(D) {
  const nextId = t => Math.max(0, ...D[t].id) + 1;
  const ajouter = (t, rec) => { const id = nextId(t); const cols = new Set([...Object.keys(D[t]), ...Object.keys(rec)]);
    cols.forEach(c => { if (!D[t][c]) D[t][c] = D[t].id.map(() => null); });
    Object.keys(D[t]).forEach(c => D[t][c].push(c === "id" ? id : (c in rec ? rec[c] : null))); return id; };
  const modifier = (t, id, rec) => { const i = D[t].id.indexOf(id); if (i < 0) return;
    Object.entries(rec).forEach(([c, v]) => { if (!D[t][c]) D[t][c] = D[t].id.map(() => null); D[t][c][i] = v; }); };
  return {
    fetchTable: async t => { if (!D[t]) throw new Error("table inconnue : " + t); return JSON.parse(JSON.stringify(D[t])); },
    listTables: async () => Object.keys(D).filter(t => !t.startsWith("_grist")),
    applyUserActions: async actions => {
      const ret = [];
      for (const [op, t, a, b] of actions) {
        if (op === "AddRecord") ret.push(ajouter(t, b));
        else if (op === "BulkAddRecord") ret.push(a.map((_, i) => ajouter(t, Object.fromEntries(Object.entries(b).map(([c, v]) => [c, v[i]])))));
        else if (op === "UpdateRecord") modifier(t, a, b);
        else if (op === "BulkUpdateRecord") a.forEach((id, i) => modifier(t, id, Object.fromEntries(Object.entries(b).map(([c, v]) => [c, v[i]]))));
        else if (op === "RemoveRecord") { const i = D[t].id.indexOf(a); if (i >= 0) Object.values(D[t]).forEach(v => v.splice(i, 1)); }
        else if (op === "AddColumn" || op === "AddTable" || op === "ModifyColumn") { /* sans effet en démonstration */ }
        else throw new Error("action non gérée en démonstration : " + op);
      }
      recalculerDemo(D);
      return { retValues: ret };
    },
  };
}
// en démonstration, les colonnes calculées par Grist sont recalculées ici (mêmes règles que les formules du document)
function recalculerDemo(D) {
  const E = new Map(lignes(D.EPLE).map(e => [e.id, e])), B = new Map(lignes(D.BEF).map(b => [b.id, b])), DP = new Map(lignes(D.Departements).map(d => [d.id, d]));
  const S = D.Saisie, n = S.id.length;
  const set = (c, i, v) => { if (!S[c]) S[c] = S.id.map(() => null); S[c][i] = v; };
  for (let i = 0; i < n; i++) {
    const g = c => S[c] ? S[c][i] : null;
    const b = B.get(g("BEF")), e = E.get(g("EPLE"));
    set("BEF_Nom", i, b ? b.Nom : ""); set("Dept_Nom", i, b && DP.get(b.Departement) ? DP.get(b.Departement).Nom : "");
    set("EPLE_Nom_Texte", i, e ? e.Nom : null);
    set("EPLE_effectif", i, e && ["IEF", "PSAD", "Non scolarisé"].includes(e.Nom) && g("EPLE_rattachement") ? g("EPLE_rattachement") : g("EPLE"));
    set("Accepte_BEF2", i, !!(b && b.Accepte_BEF_secondaire));
    set("Cle_jeune", i, cleDemo(g("Nom"), g("Prenom"), g("Date_naissance"), g("INE"), "fiche|" + S.id[i]));
    const st = statutDGESCO(g("Accompagnement_Academique"), g("Niveau"));
    set("Statut_DGESCO", i, st); set("Si_statut_Hors_Dispositif_accompagnement", i, detailHors(st, g("Accompagnement_Academique"), g("Niveau")));
  }
  if (D.Participants_FSE) recalculerFSE(D, B, DP);
  const clesFSE = new Set(D.Participants_FSE ? D.Participants_FSE.Cle_jeune : []);
  for (let i = 0; i < n; i++) set("Aussi_FSE", i, clesFSE.has(S.Cle_jeune[i]));
  const F = lignes(S);
  ["Scolarite", "Suivi_contacts", "Parcours_OF"].forEach(t => {
    if (!D[t]) return; if (!D[t].Cle_jeune) D[t].Cle_jeune = D[t].id.map(() => null);
    D[t].id.forEach((_, i) => { const f = F.find(x => x.id === D[t].Fiche[i]); D[t].Cle_jeune[i] = f ? f.Cle_jeune : null; });
  });
  if (D.Demissions) {
    if (!D.Demissions.Fiche_trouvee) D.Demissions.Fiche_trouvee = D.Demissions.id.map(() => 0);
    D.Demissions.id.forEach((_, i) => {
      const g = c => D.Demissions[c] ? D.Demissions[c][i] : null;
      const f = g("Fiche") ? F.find(x => x.id === g("Fiche")) : F.find(x => (g("INE") && x.INE === g("INE")) ||
        (norm(x.Nom) === norm(g("Nom")) && norm(x.Prenom) === norm(g("Prenom")) && x.Date_naissance === g("Date_naissance")));
      D.Demissions.Fiche_trouvee[i] = f ? f.id : 0;
    });
  }
}

// même règle que la formule du document (nom + prénom + date de naissance, sinon INE)
function cleDemo(nom, prenom, naiss, ine, defaut) {
  if (!nom && !prenom) return ine ? "ine|" + norm(ine) : defaut;
  return "demo|" + [norm(nom), norm(prenom), naiss || ""].join("|");
}

/* ====================================================================== règles du document de référence (ses formules), utiles à l'écran */
const STATUT_LIB = { "Hors_dispositif_MLDS": ["Hors dispositif MLDS", "t-hors"], "MLDS_SAS_POsitionnement": ["SAS de positionnement", "t-sas"],
  "MLDS_Remobilisation_&_remise_à_niveau": ["Remobilisation & remise à niveau", "t-remob"], "MLDS_Repréparation_examen": ["Repréparation à l'examen", "t-rep"] };
function statutDGESCO(val, niveau) {
  if (["PAFI", "PPRE", "Tutorat", "Clauses sociales de formation", "Action ponctuelle FoQualE (AAP)", "AvenirPro+", "PAFI-TDO", "Prévention-suivi individuel"].includes(val)) return "Hors_dispositif_MLDS";
  if (val === "DIL") return niveau === "Non scolarisé" ? "MLDS_SAS_POsitionnement" : "Hors_dispositif_MLDS";
  if (val === "Élèves pris en charge dans les dispositifs relais") return "Hors_dispositif_MLDS";
  if (val === "Objectif réussite") return "MLDS_SAS_POsitionnement";
  if (val === "Pôle d'accueil et d'accompagnement") return "MLDS_Remobilisation_&_remise_à_niveau";
  if (val === "MOREA" || val === "MOREX") return "MLDS_Repréparation_examen";
  return null;
}
function detailHors(st, val, niveau) {
  if (st !== "Hors_dispositif_MLDS") return null;
  if (["PAFI", "PPRE", "Tutorat", "Clauses sociales de formation", "Action ponctuelle FoQualE (AAP)", "AvenirPro+", "PAFI-TDO"].includes(val) || (val === "DIL" && niveau !== "Non scolarisé"))
    return "Parcours personnalisés développés avec l'appui de la MLDS";
  return val;
}

/* ====================================================================== outils */
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const norm = v => String(v ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
const fmt = s => (typeof s === "number" && s) ? new Date(s * 1000).toLocaleDateString("fr-FR", { timeZone: "UTC" }) : "";
const iso = s => (typeof s === "number" && s) ? new Date(s * 1000).toISOString().slice(0, 10) : "";
const versDate = v => v ? Date.parse(v + "T00:00:00Z") / 1000 : null;
const auj = () => Math.floor(Date.now() / 86400000) * 86400;
const anneeScolaire = s => { const d = new Date(s * 1000); const a = d.getUTCFullYear() - (d.getUTCMonth() < 8 ? 1 : 0); return `${a}-${a + 1}`; };
const age = (naiss, quand) => { if (!naiss) return null; const n = new Date(naiss * 1000), q = new Date((quand || auj()) * 1000);
  let a = q.getUTCFullYear() - n.getUTCFullYear(); if (q.getUTCMonth() < n.getUTCMonth() || (q.getUTCMonth() === n.getUTCMonth() && q.getUTCDate() < n.getUTCDate())) a--; return a; };
const liste = v => Array.isArray(v) && v[0] === "L" ? v.slice(1) : (Array.isArray(v) ? v : []);
const idx = arr => new Map((arr || []).map(r => [r.id, r]));
let IX = {};
function toast(m) { const t = document.createElement("div"); t.className = "toast"; t.textContent = m; document.body.appendChild(t); setTimeout(() => t.remove(), 2600); }
function modal(html) {
  const f = document.createElement("div"); f.className = "modal-fond"; f.innerHTML = `<div class="modal">${html}</div>`;
  f.addEventListener("click", e => { if (e.target === f || e.target.closest("[data-fermer]")) f.remove(); });
  document.body.appendChild(f); return f;
}
const libEtab = e => e ? `${e.Nom}${e.Commune ? " — " + e.Commune : ""}${e.UAI ? " (" + e.UAI + ")" : ""}${IX.bef.get(e.BEF) ? " · " + IX.bef.get(e.BEF).Nom : ""}` : "";
const initiales = f => ((f.Nom || "").slice(0, 1) + (f.Prenom || "").slice(0, 1)).toUpperCase() || "?";
const nomJeune = f => [f.Nom, f.Prenom].filter(Boolean).join(" ") || (("Nom" in f) ? "(sans nom)" : "Identité masquée");
function badgeStatut(st) { if (!st) return '<span class="tag t-gris">En attente</span>'; const [l, c] = STATUT_LIB[st] || [st, "t-gris"]; return `<span class="tag ${c}">${esc(l)}</span>`; }

/* ====================================================================== chargement */
const TABLES = ["Saisie", "EPLE", "BEF", "Departements", "Filieres", "Niveau", "Parcours_OF", "Scolarite", "Suivi_contacts", "Demissions", "Autorisations_BEF", "Titulaires_demissions", "Participants_FSE", "Operations_FSE",
  "Journal", "Referents", "Passations", "Motifs_jeune", "Suivi_jeune", "Dispositifs_hors", "Activites_agent", "Transmissions",   // suivi détaillé (suivi.js) : absent du document, il n'apparaît pas
  "Tous_EPLE", "Reglages"];   // document de référence : ses autorisations désignent les établissements dans Tous_EPLE
let PRESENT = new Set();   // tables effectivement présentes (et lisibles) dans le document ouvert
// clé « jeune » quand le document n'a pas de colonne Cle_jeune (document de référence) : même règle, calculée ici
const cleCalculee = f => (!f.Nom && !f.Prenom) ? (f.INE ? "ine|" + norm(f.INE) : "f" + f.id) : "nom|" + [norm(f.Nom), norm(f.Prenom), f.Date_naissance || ""].join("|");
// établissement d'une ligne d'autorisations : Ref:EPLE chez nous, Ref:Tous_EPLE dans le document de référence
const epleAut = id => !id ? null : /Tous_EPLE/.test(((META.Autorisations_BEF || {}).EPLE_Texte || {}).type || "") ? (T.Tous_EPLE || []).find(e => e.id === id) || null : IX.eple.get(id) || null;
const colonneExiste = (t, c) => !META[t] || !!META[t][c];
async function charger() {
  const res = await Promise.all(TABLES.map(lire));
  TABLES.forEach((t, i) => T[t] = res[i]);
  PRESENT = new Set(TABLES.filter((t, i) => res[i]));
  if (T.Saisie && !colonneExiste("Saisie", "Cle_jeune")) T.Saisie.forEach(f => { f.Cle_jeune = cleCalculee(f); });
  const fichesLisibles = !!T.Saisie;
  ["Saisie", "Parcours_OF", "Scolarite", "Suivi_contacts", "EPLE", "BEF", "Departements", "Filieres", "Niveau"].forEach(t => { if (!T[t]) T[t] = []; });
  IX = { eple: idx(T.EPLE), bef: idx(T.BEF), dep: idx(T.Departements), fil: idx(T.Filieres), niv: idx(T.Niveau), fiche: idx(T.Saisie) };
  // la personne connectée : sa ligne d'autorisations (chacun ne lit que la sienne ; l'administration les lit toutes)
  const aut = T.Autorisations_BEF || [];
  // administration : témoin du kit ; sans cette colonne (document de référence), qui lit toutes les lignes est propriétaire ou gestionnaire
  const admin = DEMO || (colonneExiste("Autorisations_BEF", "Temoin_admin") ? aut.some(a => a.Temoin_admin === true) : aut.length > 1);
  const ligne = !admin && aut.length === 1 ? aut[0] : null;
  const role = DEMO ? "Démonstration" : ligne ? ligne.Role : admin ? "Administration" : "";
  const roleFSE = ["Agent FSE", "Gestionnaire FSE"].includes(role);
  MOI = { role, admin, ligne, titulaire: !!T.Demissions, fiches: fichesLisibles, lecture: ["DRAIO", "CSAIO", "Gestionnaire", "IEN-IO"].includes(role),   // IEN-IO : lecture seule dans les règles du document de référence
          bef: ligne ? ligne.BEF : 0 };
  // espaces : MLDS pour les acteurs MLDS, FSE pour les acteurs FSE (et un agent MLDS qui saisit aussi en FSE), Tous pour qui lit les deux
  const fseLisible = !!T.Participants_FSE;
  MOI.fseEcrit = admin || role === "Agent FSE" || !!(ligne && ligne.Saisie_FSE && ["CMLDS", "DCIO"].includes(role));
  MOI.opsEcrit = admin || role === "Gestionnaire FSE";
  MOI.espaces = {
    mlds: fichesLisibles && !roleFSE,
    fse: fseLisible && (admin || roleFSE || MOI.fseEcrit || ["DRAIO", "CSAIO"].includes(role)),
    tous: (fichesLisibles && fseLisible) || MOI.titulaire || admin,
  };
  ["Participants_FSE", "Operations_FSE"].forEach(t => { if (!T[t]) T[t] = []; });
  IX.op = idx(T.Operations_FSE); IX.pfse = idx(T.Participants_FSE);
  // jeunes : fiches regroupées par la clé du document de référence (nom + prénom + date de naissance)
  const parCle = new Map();
  T.Saisie.forEach(f => { const k = f.Cle_jeune || "f" + f.id; if (!parCle.has(k)) parCle.set(k, []); parCle.get(k).push(f); });
  JEUNES = [...parCle.entries()].map(([cle, fs]) => {
    fs.sort((a, b) => (b.Date_entretien || 0) - (a.Date_entretien || 0) || b.id - a.id);
    const der = fs[0];
    const scol = (T.Scolarite || []).filter(s => fs.some(f => f.id === s.Fiche));
    return { cle, fiches: fs, der, of: fs.some(f => f.Jeune_OF === "Oui"), fse: fs.some(f => f.Aussi_FSE === true), etabs: new Set(scol.map(s => s.EPLE).filter(Boolean)).size };
  });
  if (typeof regrouperTous === "function") regrouperTous();
}
let JEUNES = [];
const etape2 = f => !!(f.Accompagnement_Academique || f.Accompagnement_Reprepa_Exam);
const etape3 = f => !!(f.Date_sortie_dispositif || f.Solution_DGESCO_Autres_onglets || f.Devenir_Reprep_Exam || f.Reussite_examen);
function chargerMeta(cols, tabs) {
  const nomT = new Map(tabs.map(t => [t.id, t.tableId])); META = {};
  cols.forEach(c => {
    const t = nomT.get(c.parentId); if (!t) return;
    let o = {}; try { o = JSON.parse(c.widgetOptions || "{}"); } catch (e) { /* options illisibles */ }
    (META[t] ||= {})[c.colId] = { type: c.type, label: c.label || c.colId, choices: o.choices || [], formule: !!c.isFormula };
  });
}

/* ====================================================================== navigation */
let VUE = "fiches", CLE = null, FICHE = null, ONGLET = "entretien", ESP = "mlds";
let F = { q: "", annee: "", bef: "", statut: "", etape: "", of: false, fse: "" };
const etat = () => ({ VUE, CLE, FICHE, ONGLET, ESP });
function aller(v, extra = {}) {
  VUE = v; CLE = extra.CLE ?? null; FICHE = extra.FICHE ?? null; ONGLET = extra.ONGLET ?? "entretien"; ESP = espaceDe(v);
  try { history.pushState(etat(), "", "#" + VUE); } catch (e) { /* historique indisponible */ }
  rendre(); window.scrollTo(0, 0);
}
window.addEventListener("popstate", e => { if (e.state) { ({ VUE, CLE, FICHE, ONGLET, ESP } = e.state); rendre(); } });

const ESPACES = [["mlds", "MLDS"], ["fse", "FSE"], ["tous", "Tous"]];
// chaque vue appartient à un espace ; les vues de détail se rattachent à l'onglet de leur liste
const VUE_ESP = { fiches: "mlds", fiche: "mlds", suivi: "mlds", saisie: "mlds", agents: "mlds", agent: "mlds", comptage: "mlds", tableaux: "mlds", synthese: "mlds", dgesco: "mlds", of: "mlds", import: "mlds",
  participants: "fse", participant: "fse", dossiers: "fse", indicateurs: "fse", operations: "fse",
  tous: "tous", jeune: "tous", ensemble: "tous", demissions: "tous", admin: "tous" };
const PARENT = { fiche: "fiches", participant: "participants", jeune: "tous", agent: "agents" };
const espaceDe = v => VUE_ESP[v] || "mlds";
// espace MLDS : les pages du quotidien, puis le pilotage regroupé dans un menu ; ["menu", libellé, [onglets]]
const ONGLETS_NAV = esp => esp === "mlds" ? [
    ["fiches", "Fiches"], ...(SUIVI_OK() ? [["suivi", MOI.lecture ? "Suivi des jeunes" : "Mon suivi"], ["saisie", "Saisie"], ["agents", "Agents" + (!MOI.lecture && sNonLus(moiAgent()) ? ` <span class="badge">${sNonLus(moiAgent())}</span>` : "")]] : []),
    ["menu", "Piloter", [...(SUIVI_OK() ? [["comptage", "Traces et motifs"]] : []), ["tableaux", "Tableaux de bord"], ["synthese", "Synthèse des accompagnements"],
    ["dgesco", "Enquête DGESCO"], ["of", "Enquête OF"]]], ["sep"], ...(MOI.admin || !MOI.lecture ? [["import", "Import CSV"]] : [])]
  : esp === "fse" ? [["participants", "Participants FSE"], ["dossiers", "Pièces justificatives"], ["indicateurs", "Indicateurs FSE"],
    ["sep"], ["operations", "Opérations"]]
  : [...(MOI.espaces.mlds || MOI.espaces.fse || MOI.admin ? [["tous", "Tous les jeunes"], ["ensemble", "Vue d'ensemble"]] : []),
    ...(MOI.titulaire ? [["demissions", "🔒 Démissions"]] : []), ["sep"], ...(MOI.admin ? [["admin", "Administration"]] : [])];
function rendre() {
  const ouverts = ESPACES.map(x => x[0]).filter(k => MOI.espaces[k]);
  if (!ouverts.length) { document.getElementById("nav").innerHTML = ""; document.getElementById("espaces").innerHTML = "";
    document.getElementById("vue").innerHTML = '<div class="carte ctrl"><h3>Aucun accès</h3><p>Votre adresse ne figure pas dans les autorisations de ce document. Adressez-vous au gestionnaire de l\'outil.</p></div>'; return; }
  ESP = espaceDe(VUE);
  if (!MOI.espaces[ESP]) { ESP = ouverts[0]; VUE = ""; }
  const plat = ONGLETS_NAV(ESP).flatMap(x => x[0] === "menu" ? x[2] : [x]);
  const permises = plat.map(x => x[0]).filter(v => v !== "sep");
  if (!permises.includes(PARENT[VUE] || VUE)) VUE = permises[0];
  document.body.className = "esp-" + ESP;
  document.getElementById("espaces").innerHTML = ESPACES.filter(([k]) => MOI.espaces[k] || k !== "fse" || PRESENT.has("Participants_FSE")).map(([k, l]) => MOI.espaces[k]
    ? `<button data-espace="${k}" class="${ESP === k ? "on" : ""}">${l}</button>`
    : `<button class="ferme" disabled title="Vous ne saisissez pas dans cet espace">${l} 🔒</button>`).join("");
  const actif = v => VUE === v || PARENT[VUE] === v;
  const onglet = ([v, l]) => `<button data-nav="${v}" class="${actif(v) ? "on" : ""}"${actif(v) ? ' aria-current="page"' : ""}>${l}</button>`;
  document.getElementById("nav").innerHTML = ONGLETS_NAV(ESP).map(x => x[0] === "sep" ? '<span class="sep"></span>'
    : x[0] === "menu" ? (o => `<details class="menu nav-menu"><summary class="${o ? "on" : ""}">${x[1]}${o ? " · " + x[2].find(y => actif(y[0]))[1] : ""} ▾</summary><div class="menu-l">${x[2].map(onglet).join("")}</div></details>`)(x[2].some(y => actif(y[0])))
    : onglet(x)).join("");
  const l = MOI.ligne;
  const moiTxt = DEMO ? "Mode démonstration · données fictives" :
    l ? `${l.Courriel} · ${l.Role}${l.BEF && IX.bef.get(l.BEF) ? " · BEF " + IX.bef.get(l.BEF).Nom : l.Academie_eff ? " · académie de " + l.Academie_eff : ""}` : MOI.role;
  // l'administrateur rejoint sa page d'un clic depuis l'en-tête (elle est aussi dans l'espace « Tous »)
  document.getElementById("moi").innerHTML = MOI.admin && !DEMO && VUE !== "admin"
    ? `<button class="moi-lien" data-nav="admin">${esc(moiTxt)} ›</button>` : esc(moiTxt);
  const v = document.getElementById("vue");
  const vuesEspaces = { participants: vueParticipants, participant: vueParticipant, dossiers: vueDossiers, indicateurs: vueIndicateurs,
    operations: vueOperations, tous: vueTous, jeune: vueJeune, ensemble: vueEnsemble, suivi: vueSuivi, comptage: vueComptageSuivi, saisie: vueSaisie, agents: vueAgents, agent: vueAgent };
  majSuivi();
  if (vuesEspaces[VUE]) v.innerHTML = vuesEspaces[VUE]();
  else if (VUE === "fiches") v.innerHTML = vueFiches();
  else if (VUE === "fiche") v.innerHTML = vueFiche();
  else if (VUE === "demissions") v.innerHTML = vueDemissions();
  else if (VUE === "admin") v.innerHTML = vueAdmin();
  else lancerModule(v, VUE);
}

/* ====================================================================== modules du document de référence */
function lancerModule(zone, k) {
  const M = window.REPERES_MODULES[k];
  if (!M) { zone.innerHTML = '<p class="vide">Module introuvable.</p>'; return; }
  if (!document.getElementById("css-" + k)) { const s = document.createElement("style"); s.id = "css-" + k; s.textContent = M.css; document.head.appendChild(s); }
  zone.innerHTML = `<div class="module mod-${k}">${M.html}</div>`;
  const racine = zone.firstElementChild;
  const doc = {   // le module ne voit que son cadre
    getElementById: id => racine.querySelector("#" + CSS.escape(id)), querySelector: s => racine.querySelector(s),
    querySelectorAll: s => racine.querySelectorAll(s), createElement: (a, b) => document.createElement(a, b),
    createElementNS: (a, b) => document.createElementNS(a, b), createTextNode: t => document.createTextNode(t), body: racine,
  };
  const g = { ready() {}, onRecords() {}, onRecord() {}, onOptions() {}, docApi: API };
  try { M.run(doc, g); } catch (e) { racine.insertAdjacentHTML("afterbegin", `<p class="msg">Erreur du module : ${esc(e.message)}</p>`); }
}

/* ====================================================================== 1. liste des fiches */
function jeunesFiltres() {
  const q = norm(F.q);
  return JEUNES.filter(j => {
    const f = j.der;
    if (q && !j.fiches.some(x => norm([x.Nom, x.Prenom, x.INE, x.EPLE_Nom_Texte, (IX.eple.get(x.EPLE) || {}).UAI, (IX.eple.get(x.EPLE) || {}).Commune].join(" ")).includes(q))) return false;
    if (F.annee && !j.fiches.some(x => x.Annee_scolaire === F.annee)) return false;
    if (F.bef && String(f.BEF) !== F.bef) return false;
    if (F.statut && (f.Statut_DGESCO || "attente") !== F.statut) return false;
    if (F.of && !j.of) return false;
    if (F.fse === "oui" && !j.fse) return false;
    if (F.fse === "non" && j.fse) return false;
    if (F.etape === "acc" && etape2(f)) return false;
    if (F.etape === "fin" && (!etape2(f) || etape3(f))) return false;
    if (F.etape === "afaire" && etape2(f) && etape3(f)) return false;
    return true;
  }).sort((a, b) => (b.der.Date_entretien || 0) - (a.der.Date_entretien || 0));
}
function vueFiches() {
  const annee = anneeScolaire(auj());
  const ent = T.Saisie.filter(f => f.Annee_scolaire === annee).length;
  const accA = JEUNES.filter(j => !etape2(j.der)).length, finA = JEUNES.filter(j => etape2(j.der) && !etape3(j.der)).length;
  const sel = jeunesFiltres(), MAX = 300;
  const annees = [...new Set(T.Saisie.map(f => f.Annee_scolaire).filter(Boolean))].sort().reverse();
  const befs = [...new Set(T.Saisie.map(f => f.BEF).filter(Boolean))].map(b => IX.bef.get(b)).filter(Boolean).sort((a, b) => a.Nom.localeCompare(b.Nom));
  const opt = (v, l, cur) => `<option value="${esc(v)}" ${String(cur) === String(v) ? "selected" : ""}>${esc(l)}</option>`;
  // tuiles : celles qui filtrent sont des boutons, l'active est marquée ; une tuile à zéro n'est pas affichée (sauf la première)
  const aucun = !F.etape && !F.of && !F.fse;
  const TU = [[JEUNES.length, "jeunes (fiches regroupées)", 'data-filtre-etape=""', aucun, ""], [ent, "entretiens " + annee, "", false, ""],
    [accA, "accompagnement à renseigner", 'data-filtre-etape="acc"', F.etape === "acc", "alerte"], [finA, "situation finale à renseigner", 'data-filtre-etape="fin"', F.etape === "fin", "alerte"],
    [JEUNES.filter(j => j.of).length, "jeunes OF (16-18 ans)", 'data-filtre-of="1"', F.of, ""], [JEUNES.filter(j => j.etabs > 1).length, "plusieurs établissements", "", false, ""],
    ...(MOI.espaces.tous && PRESENT.has("Participants_FSE") ? [[JEUNES.filter(j => j.fse).length, "aussi suivis en FSE", 'data-filtre-fse="oui"', F.fse === "oui", "fse"]] : [])];
  const actifT = TU.find((t, i) => i && t[3]);
  return `<div class="tuiles">${TU.filter((t, i) => !i || t[0]).map(([n, l, filtre, on, c]) => filtre
      ? `<button type="button" class="tuile clic ${c} ${on ? "on" : ""}" aria-pressed="${on}" ${filtre}><b>${n}</b><span>${l}</span></button>`
      : `<div class="tuile ${c}"><b>${n}</b><span>${l}</span></div>`).join("")}</div>
  <p class="note tuile-aide">${actifT ? `Liste filtrée : <b>${actifT[1]}</b> · <button class="lien" data-filtre-etape="">tout afficher</button>` : "Cliquez sur une tuile pour filtrer la liste ; un second clic retire le filtre."}</p>
  <div class="bar">
    ${MOI.lecture ? "" : '<button class="btn" data-nouvelle-fiche>+ Nouvelle fiche EDS/EDP</button>'}
    <input id="f-q" placeholder="Nom, INE, établissement, commune…" value="${esc(F.q)}" style="width:250px">
    <label>Année <select id="f-annee">${opt("", "Toutes", F.annee)}${annees.map(a => opt(a, a, F.annee)).join("")}</select></label>
    <label>BEF <select id="f-bef">${opt("", "Tous", F.bef)}${befs.map(b => opt(b.id, b.Nom, F.bef)).join("")}</select></label>
    <label>Statut DGESCO <select id="f-statut">${opt("", "Tous", F.statut)}${Object.entries(STATUT_LIB).map(([k, [l]]) => opt(k, l, F.statut)).join("")}${opt("attente", "En attente", F.statut)}</select></label>
    <label>Étape <select id="f-etape">${opt("", "Toutes", F.etape)}${opt("afaire", "À compléter", F.etape)}${opt("acc", "Accompagnement à renseigner", F.etape)}${opt("fin", "Situation finale à renseigner", F.etape)}</select></label>
    <label><input type="checkbox" id="f-of" ${F.of ? "checked" : ""}> OF</label>
    ${MOI.espaces.tous && PRESENT.has("Participants_FSE") ? `<label>FSE <select id="f-fse">${opt("", "Tous", F.fse)}${opt("oui", "Aussi suivis en FSE", F.fse)}${opt("non", "MLDS seulement", F.fse)}</select></label>` : ""}
    <button class="btn sec" data-export-liste>⬇ CSV</button>
    ${SUIVI_OK() && !MOI.lecture ? '<button class="lien" data-nav="suivi" style="margin-left:auto">Mes jeunes dans Mon suivi ›</button>' : ""}
  </div>
  <div class="carte defile" style="padding:0;max-height:70vh"><table class="t">
    <thead><tr><th>Jeune</th><th>Né(e) le</th><th>Établissement</th><th>Niveau</th><th>Dernier entretien</th><th>Accompagnement</th><th>Statut DGESCO</th><th>Étapes</th></tr></thead>
    <tbody>${sel.slice(0, MAX).map(j => { const f = j.der, e = IX.eple.get(f.EPLE), r = IX.eple.get(f.EPLE_rattachement);
      return `<tr class="clic" data-jeune="${esc(j.cle)}"><td><b>${esc(nomJeune(f))}</b> ${j.of ? '<span class="tag t-of">OF</span>' : ""}${j.fse ? ' <span class="tag t-fse">aussi FSE</span>' : ""}${j.fiches.length > 1 ? ` <span class="note">${j.fiches.length} fiches</span>` : ""}</td>
        <td>${fmt(f.Date_naissance)}</td>
        <td>${e ? esc(e.Nom) + (e.Commune ? ` — ${esc(e.Commune)}` : "") : '<span class="vide">—</span>'}${r && e && r.id !== e.id ? `<br><span class="note">rattaché : ${esc(r.Nom)}</span>` : ""}${j.etabs > 1 ? ` <span class="note">↺ ${j.etabs} étab.</span>` : ""}</td>
        <td>${esc(f.Niveau || "")}</td><td>${fmt(f.Date_entretien)}${f.Type_entretien ? `<br><span class="note">${esc(f.Type_entretien.replace("Entretien de ", ""))}</span>` : ""}</td>
        <td>${esc(f.Accompagnement_Academique || f.Accompagnement_Reprepa_Exam || "") || '<span class="vide">—</span>'}</td>
        <td>${badgeStatut(f.Statut_DGESCO)}</td>
        <td>${etapesTexte(f)}</td></tr>`; }).join("")
      || '<tr><td colspan="8" class="vide">Aucune fiche ne correspond.</td></tr>'}</tbody></table></div>
  <p class="note">${sel.length} jeune(s)${sel.length > MAX ? ` — ${MAX} premiers affichés, affinez la recherche` : ""}. Un jeune = nom + prénom + date de naissance (règle du document) : ses entretiens successifs et ses établissements sont regroupés dans sa fiche.</p>`;
}

// où en est la fiche, en toutes lettres : « 2/3 · situation finale » (ce qui reste à faire), « ✓ complète »
function etapesTexte(f) {
  const n = (f.Date_entretien ? 1 : 0) + (etape2(f) ? 1 : 0) + (etape2(f) && etape3(f) ? 1 : 0);
  if (n === 3) return '<span class="etape-t et-ok">✓ complète</span>';
  const reste = !f.Date_entretien ? "entretien" : !etape2(f) ? "accompagnement" : "situation finale";
  return `<span class="etape-t et-afaire" title="Reste à renseigner : ${reste}">${n}/3 · ${reste}</span>`;
}

/* ====================================================================== 2. fiche */
const RUBRIQUES = {
  entretien: [
    ["Identification du jeune", ["BEF", "INE", "Nom", "Prenom", "Sexe", "Date_naissance", "Diplome_Obtenu", "Allophone", "Jeune_OF", "Date_reperage_OF", "Statut_jeune", "Partenaire_reperage", "Reseau_referent", "EPLE_rattachement"]],
    ["Contact", ["Adresse", "Code_postal", "Commune", "Tel_eleve", "Tel_responsable_1", "Tel_responsable_2"]],
    ["Informations générales", ["Annee_scolaire", "Type_entretien", "Date_entretien", "Entretien_realise_par", "Entretien_mene_par"]],
    ["Scolarité actuelle", ["Type_etablissement", "EPLE", "Niveau", "Filiere", "GPDS_structure", "Referent_decrochage"]],
    ["Scolarité N-1 (résumé — l'historique complet est dans l'onglet Scolarité)", ["Type_EPLE_n_1", "EPLE_n_1", "Classe_n_1", "Filiere_n_1"]],
    ["Analyse de la situation du jeune / de l'élève", ["Resultats_scolaires", "Assiduite_absences_retard_", "Analyse_reflexive_eleve", "Analyse_du_CE_ou_de_son_representant", "Synthese_besoin", "Elements_complementaires", "Consentement"]],
  ],
  accompagnement: [
    ["Accompagnement", ["Accompagnement_Academique", "Accompagnement_Reprepa_Exam", "Date_entree_dispositif", "Diversification_Parcours", "Referent_identifie", "Traite_en", "Suivi_MLDS"]],
    ["Calculé par le document", ["Statut_DGESCO", "Si_statut_Hors_Dispositif_accompagnement", "Age_entree_accompagnement", "Alerte_BEF"]],
    ["Suivi de l'élève", ["Suivi_eleve"]],
  ],
  finale: [
    ["Sortie du dispositif", ["Date_sortie_dispositif", "Dispositif_suivant_le_SAS", "Solution_DGESCO_Autres_onglets", "Reussite_examen", "Devenir_Reprep_Exam"]],
    ["Orientation à la sortie", ["Type_EPLE_sortie", "EPLE_sortie", "Niveau_sortie", "Filiere_sortie"]],
    ["PAFI-TDO", ["PAFI_TDO_Devenir", "PAFI_TDO_Structure"]],
    ["Calculé par le document", ["Duree_prise_en_charge", "Sortie_Synthese"]],
  ],
};
const LONGS = new Set(["Resultats_scolaires", "Assiduite_absences_retard_", "Analyse_reflexive_eleve", "Analyse_du_CE_ou_de_son_representant", "Synthese_besoin", "Elements_complementaires", "Suivi_eleve", "Adresse", "Commentaire", "Precision", "Situation_constatee", "Projet_jeune"]);
const IDENTITE = ["BEF", "INE", "Nom", "Prenom", "Sexe", "Date_naissance", "Diplome_Obtenu", "Allophone", "Jeune_OF", "Date_reperage_OF", "Statut_jeune", "Partenaire_reperage", "Reseau_referent",
  "EPLE_rattachement", "Adresse", "Code_postal", "Commune", "Tel_eleve", "Tel_responsable_1", "Tel_responsable_2", "Type_etablissement", "EPLE", "Niveau", "Filiere"];

function valeurAffichee(t, c, v) {
  const m = (META[t] || {})[c] || {};
  if (v === null || v === undefined || v === "") return '<span class="vide">—</span>';
  if (m.type === "Date") return fmt(v);
  if (m.type === "Bool") return v ? "oui" : "non";
  if (/^Ref:EPLE/.test(m.type)) return esc(libEtab(IX.eple.get(v)));
  if (/^Ref:Filieres/.test(m.type)) return esc((IX.fil.get(v) || {}).Nom || "");
  if (/^Ref:Niveau/.test(m.type)) return esc((IX.niv.get(v) || {}).Nom || "");
  if (/^Ref:BEF/.test(m.type)) return esc((IX.bef.get(v) || {}).Nom || "");
  if (m.type === "ChoiceList") return liste(v).map(esc).join(", ");
  if (c === "Statut_DGESCO") return badgeStatut(v);
  return esc(Array.isArray(v) ? liste(v).join(", ") : v);
}
function champ(t, c, v, ro) {
  const m = (META[t] || {})[c];
  if (!m) return "";                                                         // colonne masquée par les règles d'accès
  const lab = esc(m.label.replace(/_/g, " "));
  const large = LONGS.has(c) || m.type === "ChoiceList" ? "large" : "";
  if (m.formule || ro) return `<label class="${large}">${lab}<span class="ro">${valeurAffichee(t, c, v)}</span></label>`;
  const nom = `name="${c}"`;
  let w;
  if (m.type === "Choice") w = `<select ${nom}><option value=""></option>${m.choices.map(x => `<option ${x === v ? "selected" : ""}>${esc(x)}</option>`).join("")}${v && !m.choices.includes(v) ? `<option selected>${esc(v)}</option>` : ""}</select>`;
  else if (m.type === "ChoiceList") w = `<span class="cases">${m.choices.map(x => `<label><input type="checkbox" name="${c}" value="${esc(x)}" ${liste(v).includes(x) ? "checked" : ""}>${esc(x)}</label>`).join("")}</span>`;
  else if (m.type === "Date") w = `<input type="date" ${nom} value="${iso(v)}">`;
  else if (m.type === "Bool") w = `<span class="cases"><label><input type="checkbox" ${nom} ${v ? "checked" : ""}> oui</label></span>`;
  else if (/^Ref:EPLE/.test(m.type)) w = `<input ${nom} list="dl-eple" autocomplete="off" value="${esc(libEtab(IX.eple.get(v)))}" placeholder="Nom, commune ou UAI">`;
  else if (/^Ref:Filieres/.test(m.type)) w = `<input ${nom} list="dl-fil" autocomplete="off" value="${esc(v && IX.fil.get(v) ? libFil(IX.fil.get(v)) : "")}" placeholder="Filière">`;
  else if (/^Ref:Niveau/.test(m.type)) w = `<select ${nom}><option value=""></option>${T.Niveau.map(n => `<option value="${n.id}" ${n.id === v ? "selected" : ""}>${esc(n.Nom)}</option>`).join("")}</select>`;
  else if (/^Ref:BEF/.test(m.type)) w = `<select ${nom}><option value=""></option>${T.BEF.map(b => `<option value="${b.id}" ${b.id === v ? "selected" : ""}>${esc(b.Nom)}</option>`).join("")}</select>`;
  else if (LONGS.has(c)) w = `<textarea ${nom}>${esc(v)}</textarea>`;
  else w = `<input ${nom} value="${esc(v)}">`;
  return `<label class="${large}">${lab}${w}</label>`;
}
const libFil = f => `${f.Nom}${IX.bef.get(f.BEF) ? " · " + IX.bef.get(f.BEF).Nom : ""}`;
function listesSaisie() {
  return `<datalist id="dl-eple">${T.EPLE.map(e => `<option value="${esc(libEtab(e))}"></option>`).join("")}</datalist>
    <datalist id="dl-fil">${T.Filieres.map(f => `<option value="${esc(libFil(f))}"></option>`).join("")}</datalist>`;
}
// lecture d'un formulaire : null = valeur non reconnue (établissement ou filière)
function lireForm(form, t) {
  const rec = {}, erreurs = [];
  const noms = new Set([...form.querySelectorAll("[name]")].map(x => x.name));
  noms.forEach(c => {
    const m = (META[t] || {})[c]; if (!m || m.formule) return;
    const els = [...form.querySelectorAll(`[name="${c}"]`)];
    if (m.type === "ChoiceList") { const l = els.filter(x => x.checked).map(x => x.value); rec[c] = l.length ? ["L", ...l] : null; return; }
    const el = els[0], v = el.type === "checkbox" ? el.checked : el.value.trim();
    if (m.type === "Bool") rec[c] = !!v;
    else if (m.type === "Date") rec[c] = versDate(v);
    else if (/^Ref:EPLE/.test(m.type)) { if (!v) rec[c] = 0; else { const e = T.EPLE.find(x => libEtab(x) === v) || T.EPLE.find(x => x.UAI && norm(x.UAI) === norm(v));
      if (e) rec[c] = e.id; else erreurs.push(`${m.label} : « ${v} » non reconnu, choisissez dans la liste.`); } }
    else if (/^Ref:Filieres/.test(m.type)) { if (!v) rec[c] = 0; else { const f = T.Filieres.find(x => libFil(x) === v);
      if (f) rec[c] = f.id; else erreurs.push(`${m.label} : « ${v} » non reconnue.`); } }
    else if (/^Ref:/.test(m.type)) rec[c] = Number(v) || 0;
    else rec[c] = v === "" ? null : v;
  });
  return { rec, erreurs };
}
async function ecrire(actions, quoi) {
  try { const r = await API.applyUserActions(actions); await charger(); if (quoi) toast(quoi); return r; }
  catch (e) { const m = String(e.message || e); alert("Enregistrement refusé : " + (m.includes("access rules") ? "vos droits ne le permettent pas (" + m + ")" : m)); return null; }
}

function jeuneCourant() { return JEUNES.find(j => j.cle === CLE); }
function vueFiche() {
  const j = jeuneCourant();
  const nouvelle = FICHE === "nouvelle";
  if (!j && !nouvelle) return '<p class="vide">Fiche introuvable. <button class="lien" data-nav="fiches">Retour à la liste</button></p>';
  const f = nouvelle ? ficheVierge(j) : (j.fiches.find(x => x.id === FICHE) || j.der);
  const base = j ? j.der : f;
  const a = age(base.Date_naissance);
  const ini = initiales(base);
  // trois onglets : le fil, les entretiens (choix de l'entretien et ses étapes ①②③, noms du document de référence), le parcours (OF, scolarité)
  const sousEnt = [["entretien", "① Entretien EDS/EDP"], ["accompagnement", "② Accompagnement"], ["finale", "③ Situation finale"]];
  const sousPar = [["of", "Parcours OF"], ...(PRESENT.has("Scolarite") ? [["scolarite", "Scolarité N / N-1 / N-2"]] : []),
    ...(PRESENT.has("Suivi_contacts") && !SUIVI_OK() ? [["suivi", "Suivi (contacts)"]] : [])];   // avec le journal, le suivi des contacts est dans le fil
  const dans = (xs, o) => xs.some(x => x[0] === o);
  const ongl = [...(SUIVI_OK() && j ? [["fil", "Fil du suivi", "fil"]] : []), ["ent", "Entretiens", dans(sousEnt, ONGLET) ? ONGLET : "entretien"], ["par", "Parcours", dans(sousPar, ONGLET) ? ONGLET : "of"]];
  const grp = dans(sousEnt, ONGLET) ? "ent" : dans(sousPar, ONGLET) ? "par" : "fil";
  const sous = (xs) => xs.length > 1 ? `<div class="sous-onglets" role="group">${xs.map(([k, l]) => `<button class="pilule ${ONGLET === k ? "on" : ""}" aria-pressed="${ONGLET === k}" data-onglet="${k}">${l}</button>`).join("")}</div>` : "";
  const ro = MOI.lecture;
  let corps;
  if (["entretien", "accompagnement", "finale"].includes(ONGLET)) corps = ongletForm(f, ONGLET, ro, nouvelle);
  else if (nouvelle) corps = '<p class="vide">Enregistrez d\'abord l\'entretien.</p>';
  else if (ONGLET === "scolarite") corps = ongletScolarite(j, ro);
  else if (ONGLET === "suivi") corps = ongletSuivi(j, ro);
  else if (ONGLET === "fil") corps = SUIVI_OK() ? ongletFil(j) : ongletSuivi(j, ro);
  else corps = ongletOF(j, ro);
  return `<div class="bar"><button class="btn sec petit" data-retour>‹ Retour</button></div>
  <div class="tete"><div class="av">${esc(ini || "?")}</div><div><b>${esc(nouvelle && !j ? "Nouvelle fiche" : nomJeune(base))}</b>
    ${j && j.of ? '<span class="tag t-of">Jeune OF</span>' : ""} ${j && j.fse ? `<button class="tag t-fse lien-tag" data-voir-jeune="${esc(j.cle)}">aussi suivi en FSE ›</button>` : ""} ${base.Statut_jeune ? `<span class="tag t-gris">${esc(base.Statut_jeune)}</span>` : ""}
    <div class="meta">${[a !== null ? a + " ans" : "", base.INE ? "INE " + base.INE : "", IX.bef.get(base.BEF) ? "BEF " + IX.bef.get(base.BEF).Nom : "",
      j ? j.fiches.length + " entretien(s)" : "", ].filter(Boolean).map(esc).join(" · ")}${j && SUIVI_OK() && referentDe(j) ? " · référent : " + sAg(referentDe(j)) : ""}</div>${j && SUIVI_OK() ? chipsMotifs(j) : ""}</div>
    <div class="act">${j && SUIVI_OK() && !MOI.lecture ? boutonsSuivi(j) : '<button class="btn sec" onclick="print()">Imprimer</button>'}</div></div>
  <div class="onglets">${ongl.map(([g, l, k]) => `<button data-onglet="${k}" class="${grp === g ? "on" : ""}"${grp === g ? ' aria-current="true"' : ""}>${l}</button>`).join("")}</div>
  <div class="carte cadre-onglet">${grp === "ent" ? `${j ? `<div class="pilules choix-ent"><span class="note">Entretien :</span>${j.fiches.map(x => `<button class="pilule ${!nouvelle && x.id === f.id ? "on" : ""}" aria-pressed="${!nouvelle && x.id === f.id}" data-choisir-fiche="${x.id}">${fmt(x.Date_entretien) || "sans date"}${x.Type_entretien ? " · " + esc(x.Type_entretien.replace("Entretien de ", "")) : ""}</button>`).join("")}
    ${ro ? "" : `<button class="pilule ${nouvelle ? "on" : ""}" data-nouvel-entretien>+ nouvel entretien</button>`}</div>` : ""}${sous(sousEnt)}` : grp === "par" ? sous(sousPar) : ""}${corps}</div>${listesSaisie()}`;
}
function ficheVierge(j) {
  const f = { id: 0, Annee_scolaire: anneeScolaire(auj()), Date_entretien: auj(), BEF: MOI.bef || 0 };
  if (j) IDENTITE.forEach(c => { if (j.der[c] !== undefined) f[c] = j.der[c]; });   // on reprend l'identité du dernier entretien
  return f;
}
function ongletForm(f, k, ro, nouvelle) {
  const calc = k === "entretien" ? `<div class="calc"><h4>Calculé automatiquement</h4>
      <p>Âge : <b>${age(f.Date_naissance) ?? "—"}</b>${f.Date_naissance ? ` · ${age(f.Date_naissance) >= 16 && age(f.Date_naissance) < 18 ? "16-17 ans : vérifier l'obligation de formation" : ""}` : ""}</p>
      <p>Statut DGESCO : ${badgeStatut(f.Statut_DGESCO)} <span class="note">(après l'onglet ②)</span></p>
      <p class="note">Les calculs sont ceux du document (formules du document de référence : statut DGESCO, catégorie de niveau, durée de prise en charge, alerte BEF).</p></div>` : "";
  const rubs = RUBRIQUES[k].map(([titre, cols]) => {
    const ch = cols.map(c => champ("Saisie", c, f[c], ro)).join("");
    return ch ? `<div class="rub">${esc(titre)}</div>${ch}` : "";
  }).join("");
  const pied = ro ? '<p class="note">Lecture seule pour votre rôle.</p>' : `<div class="pied"><span class="msg" id="msg"></span>
    ${k === "entretien" ? "" : `<span class="note">${nouvelle ? "Enregistrez d'abord l'entretien." : ""}</span>`}
    <button class="btn" data-enregistrer="${k}" ${!nouvelle || k === "entretien" ? "" : "disabled"}>Enregistrer</button></div>`;
  return `${k === "entretien" ? `<div class="grille"><div><form class="form" id="form">${rubs}</form>${pied}</div><div>${calc}</div></div>` : `<form class="form" id="form">${rubs}</form>${pied}`}`;
}
async function enregistrerFiche(k) {
  const form = document.getElementById("form"), msg = document.getElementById("msg");
  const { rec, erreurs } = lireForm(form, "Saisie");
  if (erreurs.length) { msg.textContent = erreurs.join(" "); return; }
  if (FICHE === "nouvelle") {
    if (!rec.Nom || !rec.Prenom || !rec.Date_naissance) { msg.textContent = "Indiquez au moins le nom, le prénom et la date de naissance."; return; }
    if (!rec.BEF) { msg.textContent = "Indiquez le BEF de la fiche."; return; }
    const r = await ecrire([["AddRecord", "Saisie", null, rec]], "Fiche créée");
    if (r) { const id = r.retValues ? r.retValues[0] : r[0]; const f = IX.fiche.get(id); aller("fiche", { CLE: f ? f.Cle_jeune : CLE, FICHE: id, ONGLET: "accompagnement" }); }
  } else {
    const j = jeuneCourant(), f = j.fiches.find(x => x.id === FICHE) || j.der;
    delete rec.BEF;                                                        // le BEF d'une fiche ne se change pas
    const diff = Object.fromEntries(Object.entries(rec).filter(([c, v]) => JSON.stringify(v ?? null) !== JSON.stringify(f[c] ?? null) && !(v === 0 && !f[c])));
    if (!Object.keys(diff).length) { toast("Aucune modification"); return; }
    if (await ecrire([["UpdateRecord", "Saisie", f.id, diff]], "Fiche enregistrée")) { const g = IX.fiche.get(f.id); CLE = g ? g.Cle_jeune : CLE; FICHE = f.id; rendre(); }
  }
}

/* ---------- scolarité N / N-1 / N-2 */
function ongletScolarite(j, ro) {
  const rows = (T.Scolarite || []).filter(s => j.fiches.some(f => f.id === s.Fiche)).sort((a, b) => (b.Du || 0) - (a.Du || 0));
  const ann = anneeScolaire(auj()), a0 = Number(ann.slice(0, 4));
  const rang = an => { const d = a0 - Number(String(an || "").slice(0, 4)); return d === 0 ? "N" : d > 0 ? "N-" + d : "N+" + -d; };
  const cou = ["#16537F", "#5b7fa3", "#8a9aa8", "#c0873a", "#6b46c1", "#1d7a46"];
  const chrono = [...rows].reverse(), tot = chrono.reduce((s, r) => s + Math.max(1, ((r.Au || auj()) - (r.Du || auj())) / 86400), 0);
  return `<h3 style="margin-top:0">Parcours scolaire ${ro ? "" : '<button class="btn sec petit" data-ajout-scol>+ Ajouter un établissement</button>'}</h3>
   <div class="defile"><table class="t"><thead><tr><th>Année</th><th>Du</th><th>Au</th><th>Type</th><th>Établissement</th><th>Département</th><th>Classe</th><th>Filière</th><th>Motif de fin</th>${ro ? "" : "<th></th>"}</tr></thead><tbody>
   ${rows.map(s => { const e = IX.eple.get(s.EPLE); return `<tr><td><b>${esc(rang(s.Annee))}</b> · ${esc(s.Annee || "")}</td><td>${fmt(s.Du)}</td><td>${s.Au ? fmt(s.Au) : '<i class="vide">en cours</i>'}</td>
     <td>${esc(s.Type || "")}</td><td>${e ? esc(e.Nom + (e.Commune ? " — " + e.Commune : "")) : '<span class="vide">—</span>'}</td><td>${esc(s.Dept_etab || "")}</td>
     <td>${esc((IX.niv.get(s.Classe) || {}).Nom || "")}</td><td>${esc((IX.fil.get(s.Filiere) || {}).Nom || "")}</td><td>${esc(s.Motif_fin || "")}</td>
     ${ro ? "" : `<td><button class="lien" data-modif-scol="${s.id}">modifier</button></td>`}</tr>`; }).join("") || `<tr><td colspan="10" class="vide">Aucun établissement enregistré.</td></tr>`}</tbody></table></div>
   ${chrono.length ? `<h3 style="margin-top:14px">Frise</h3><div class="frise">${chrono.map((s, i) => { const e = IX.eple.get(s.EPLE);
      const w = Math.max(1, ((s.Au || auj()) - (s.Du || auj())) / 86400) / tot * 100;
      return `<div style="width:${w}%;background:${cou[i % cou.length]}" title="${esc((s.Annee || "") + " · " + (e ? e.Nom : ""))}">${esc((s.Type || "") + (e && e.Commune ? " · " + e.Commune : ""))}</div>`; }).join("")}</div>` : ""}
   ${(() => { const deps = new Set(rows.filter(s => s.Annee === ann).map(s => s.Dept_etab).filter(Boolean));
      const ch = rows.filter(s => s.Annee === ann).length > 1;
      return ch || deps.size > 1 ? `<div class="carte ctrl" style="margin-top:12px"><h3>À vérifier</h3>${ch ? "<p>Plusieurs établissements cette année.</p>" : ""}${deps.size > 1 ? "<p>Changement de département en cours d'année : vérifier le BEF de rattachement de la fiche.</p>" : ""}</div>` : ""; })()}
   <p class="note">Les 4 colonnes « N-1 » de la fiche (onglet ①) restent disponibles pour l'enquête et les tableaux de bord.</p>`;
}
function formScol(s, j) {
  const fiches = j.fiches;
  return `<h3>${s.id ? "Modifier" : "Ajouter"} un établissement</h3><form class="form" id="fs">
    ${s.id ? "" : `<label>Rattaché à l'entretien<select name="__fiche">${fiches.map(f => `<option value="${f.id}">${fmt(f.Date_entretien) || "fiche " + f.id}</option>`).join("")}</select></label>`}
    ${["Annee", "Du", "Au", "Type", "EPLE", "Classe", "Filiere", "Motif_fin", "Commentaire"].map(c => champ("Scolarite", c, s[c], false)).join("")}</form>
    <div class="pied"><span class="msg" id="fs-msg"></span><button class="btn sec" data-fermer>Annuler</button><button class="btn" id="fs-ok">Enregistrer</button></div>${listesSaisie()}`;
}
function ouvrirScol(id) {
  const j = jeuneCourant(), s = id ? (T.Scolarite.find(x => x.id === id) || {}) : { Annee: anneeScolaire(auj()) };
  const fond = modal(formScol(s, j));
  fond.querySelector("#fs-ok").onclick = async () => {
    const form = fond.querySelector("#fs"), { rec, erreurs } = lireForm(form, "Scolarite");
    if (erreurs.length) { fond.querySelector("#fs-msg").textContent = erreurs.join(" "); return; }
    if (!rec.Annee) { fond.querySelector("#fs-msg").textContent = "Indiquez l'année scolaire."; return; }
    const act = id ? ["UpdateRecord", "Scolarite", id, rec] : ["AddRecord", "Scolarite", null, { ...rec, Fiche: Number(form.querySelector("[name=__fiche]").value) }];
    if (await ecrire([act], "Scolarité enregistrée")) { fond.remove(); rendre(); }
  };
}

/* ---------- suivi des contacts (REMÉDIATION) */
function ongletSuivi(j, ro) {
  const rows = (T.Suivi_contacts || []).filter(s => j.fiches.some(f => f.id === s.Fiche)).sort((a, b) => (b.Date || 0) - (a.Date || 0));
  return `<h3 style="margin-top:0">Prises de contact et entretiens ${ro ? "" : '<button class="btn sec petit" data-ajout-suivi>+ Ajouter</button>'}</h3>
  <div class="defile"><table class="t"><thead><tr><th>Date</th><th>Événement</th><th>Personne contactée</th><th>Mode</th><th>Situation constatée</th><th>Précisions</th><th>Prochain contact</th></tr></thead><tbody>
  ${rows.map(s => `<tr><td>${fmt(s.Date)}</td><td>${esc(s.Evenement || "")}</td><td>${esc(s.Personne_contactee || "")}</td><td>${esc(s.Mode_obtention || "")}</td>
    <td>${esc(s.Situation_constatee || "")}</td><td>${esc(s.Precision || "")}</td><td>${fmt(s.Prochaine_date)}</td></tr>`).join("") || '<tr><td colspan="7" class="vide">Aucun contact enregistré.</td></tr>'}</tbody></table></div>
  <p class="note">Champs repris du guide REMÉDIATION. Les listes « situation constatée » et « solutions » seront branchées dès réception des annexes (liste des états de suivi, liste des solutions).</p>`;
}
function ouvrirSuivi() {
  const j = jeuneCourant();
  const fond = modal(`<h3>Ajouter une prise de contact ou un entretien</h3><form class="form" id="fc">
    <label>Rattaché à l'entretien<select name="__fiche">${j.fiches.map(f => `<option value="${f.id}">${fmt(f.Date_entretien) || "fiche " + f.id}</option>`).join("")}</select></label>
    ${["Date", "Evenement", "Personne_contactee", "Mode_obtention", "Lieu", "Personnes_presentes", "Situation_constatee", "Precision", "Projet_jeune", "Prochaine_date", "Consentement_RGPD"].map(c => champ("Suivi_contacts", c, c === "Date" ? auj() : null, false)).join("")}</form>
    <div class="pied"><span class="msg" id="fc-msg"></span><button class="btn sec" data-fermer>Annuler</button><button class="btn" id="fc-ok">Enregistrer</button></div>`);
  fond.querySelector("#fc-ok").onclick = async () => {
    const form = fond.querySelector("#fc"), { rec } = lireForm(form, "Suivi_contacts");
    if (!rec.Date || !rec.Evenement) { fond.querySelector("#fc-msg").textContent = "Indiquez la date et l'événement."; return; }
    if (await ecrire([["AddRecord", "Suivi_contacts", null, { ...rec, Fiche: Number(form.querySelector("[name=__fiche]").value) }]], "Contact enregistré")) { fond.remove(); rendre(); }
  };
}

/* ---------- parcours OF (table du document de référence) */
function ongletOF(j, ro) {
  const rows = (T.Parcours_OF || []).filter(s => j.fiches.some(f => f.id === s.Fiche)).sort((a, b) => (b.Date_entree || 0) - (a.Date_entree || 0));
  return `<h3 style="margin-top:0">Entrées en dispositif ou en solution (obligation de formation) ${ro ? "" : '<button class="btn sec petit" data-ajout-of>+ Ajouter</button>'}</h3>
  ${j.of ? "" : '<p class="note">Ce jeune n\'est pas marqué « Jeune OF » (onglet ①, rubrique Identification).</p>'}
  <table class="t"><thead><tr><th>Date d'entrée</th><th>Dispositif ou solution</th><th>Précision</th></tr></thead><tbody>
  ${rows.map(r => `<tr><td>${fmt(r.Date_entree)}</td><td>${esc(r.Rubrique || "")}</td><td>${esc(r.Precision || "")}</td></tr>`).join("") || '<tr><td colspan="3" class="vide">Aucune entrée.</td></tr>'}</tbody></table>
  <p class="note">Ces entrées alimentent l'enquête OF (onglet 🕵️ Enquête OF).</p>`;
}
function ouvrirOF() {
  const j = jeuneCourant();
  const fond = modal(`<h3>Ajouter une entrée (obligation de formation)</h3><form class="form" id="fo">
    <label>Rattaché à l'entretien<select name="__fiche">${j.fiches.map(f => `<option value="${f.id}">${fmt(f.Date_entretien) || "fiche " + f.id}</option>`).join("")}</select></label>
    ${["Date_entree", "Rubrique", "Precision"].map(c => champ("Parcours_OF", c, c === "Date_entree" ? auj() : null, false)).join("")}</form>
    <div class="pied"><span class="msg" id="fo-msg"></span><button class="btn sec" data-fermer>Annuler</button><button class="btn" id="fo-ok">Enregistrer</button></div>`);
  fond.querySelector("#fo-ok").onclick = async () => {
    const form = fond.querySelector("#fo"), { rec } = lireForm(form, "Parcours_OF");
    if (!rec.Date_entree || !rec.Rubrique) { fond.querySelector("#fo-msg").textContent = "Indiquez la date et le dispositif."; return; }
    if (rec.Rubrique.includes("(préciser)") && !rec.Precision) { fond.querySelector("#fo-msg").textContent = "Précisez le dispositif."; return; }
    if (await ecrire([["AddRecord", "Parcours_OF", null, { ...rec, Fiche: Number(form.querySelector("[name=__fiche]").value) }]], "Entrée ajoutée")) { fond.remove(); rendre(); }
  };
}

/* ====================================================================== 3. démissions (réservé au titulaire) */
let FD = { q: "", etat: "apointer", etab: "" };
function infoRapprochement(d) {
  if (d.Fiche_trouvee) { const f = IX.fiche.get(d.Fiche_trouvee); return { k: "ok", f }; }
  const proches = T.Saisie.filter(f => norm(f.Nom) === norm(d.Nom) && norm(f.Prenom) === norm(d.Prenom) && d.Nom);
  return proches.length ? { k: "doublon", f: proches[0] } : { k: "aucune" };
}
function vueDemissions() {
  const D = T.Demissions || [];
  const q = norm(FD.q);
  const sel = D.filter(d => (!q || norm([d.Nom, d.Prenom, d.INE, (IX.eple.get(d.EPLE) || {}).Nom].join(" ")).includes(q))
    && (FD.etat === "" || (FD.etat === "apointer" ? !d.Pointe : FD.etat === "pointees" ? d.Pointe : FD.etat === "sanscontact" ? (!d.Pointe && d.Date_reception && auj() - d.Date_reception > 15 * 86400) : true))
    && (!FD.etab || String(d.EPLE) === FD.etab)).sort((a, b) => (b.Date_demission || 0) - (a.Date_demission || 0));
  const etabs = [...new Set(D.map(d => d.EPLE).filter(Boolean))].map(i => IX.eple.get(i)).filter(Boolean).sort((a, b) => a.Nom.localeCompare(b.Nom));
  const n = { tot: D.length, pt: D.filter(d => d.Pointe).length, conn: D.filter(d => d.Fiche_trouvee).length, cree: D.filter(d => d.Suite === "Fiche créée").length,
    sc: D.filter(d => !d.Pointe && d.Date_reception && auj() - d.Date_reception > 15 * 86400).length };
  const SUITES = ((META.Demissions || {}).Suite || {}).choices || [];
  const opt = (v, l, cur) => `<option value="${esc(v)}" ${String(cur) === String(v) ? "selected" : ""}>${esc(l)}</option>`;
  return `<div class="carte perso"><b>🔒 Onglet personnel.</b> Personne d'autre ne voit cet onglet ni ces données, même en ouvrant les tables Grist (règle d'accès sur votre adresse ; le titulaire est désigné dans la table « Titulaires_demissions »). Une fiche créée depuis une démission rejoint, elle, le suivi normal.</div>
  <div class="tuiles">
    <div class="tuile clic" data-fd-etat=""><b>${n.tot}</b><span>démissions reçues</span></div>
    <div class="tuile clic" data-fd-etat="pointees"><b>${n.pt}</b><span>pointées</span></div>
    <div class="tuile alerte clic" data-fd-etat="apointer"><b>${n.tot - n.pt}</b><span>à pointer</span></div>
    <div class="tuile"><b>${n.conn}</b><span>déjà connues (fiche existante)</span></div>
    <div class="tuile"><b>${n.cree}</b><span>fiche créée depuis la démission</span></div>
    <div class="tuile alerte clic" data-fd-etat="sanscontact"><b>${n.sc}</b><span>non pointées après 15 jours</span></div></div>
  <div class="bar"><button class="btn" data-ajout-dem>+ Démission</button><label class="btn sec" style="font-weight:600">⬇ Importer une liste (CSV)<input type="file" accept=".csv" id="dem-fichier" hidden></label>
    <input id="fd-q" placeholder="Nom, INE, établissement…" value="${esc(FD.q)}" style="width:220px">
    <label>Établissement <select id="fd-etab">${opt("", "Tous", FD.etab)}${etabs.map(e => opt(e.id, e.Nom, FD.etab)).join("")}</select></label>
    <label>État <select id="fd-etat">${opt("", "Toutes", FD.etat)}${opt("apointer", "À pointer", FD.etat)}${opt("pointees", "Pointées", FD.etat)}${opt("sanscontact", "Non pointées après 15 j", FD.etat)}</select></label>
    <button class="btn sec" data-export-dem>⬇ CSV</button></div>
  <div class="carte defile" style="padding:0;max-height:70vh"><table class="t"><thead><tr><th>✔</th><th>Jeune</th><th>Né(e) le</th><th>Établissement</th><th>Niveau</th><th>Démission</th><th>Motif</th><th>Rapprochement</th><th>Suite</th><th>Pointée le</th></tr></thead><tbody>
  ${sel.map(d => { const e = IX.eple.get(d.EPLE), r = infoRapprochement(d), a = age(d.Date_naissance, d.Date_demission);
    return `<tr><td><input type="checkbox" data-pointer="${d.id}" ${d.Pointe ? "checked" : ""} title="Pointer"></td>
      <td><b>${esc([d.Nom, d.Prenom].filter(Boolean).join(" "))}</b>${a !== null && a >= 16 && a < 18 ? ' <span class="tag t-of">OF</span>' : ""}${d.INE ? `<br><span class="note">${esc(d.INE)}</span>` : ""}</td>
      <td>${fmt(d.Date_naissance)}</td><td>${e ? esc(e.Nom + (e.Commune ? " — " + e.Commune : "")) : '<span class="vide">—</span>'}</td><td>${esc(d.Niveau || "")}</td>
      <td>${fmt(d.Date_demission)}</td><td>${esc(d.Motif || "")}</td>
      <td>${r.k === "ok" ? `<button class="lien" data-ouvrir-fiche="${r.f ? esc(r.f.Cle_jeune) : ""}" data-fid="${r.f ? r.f.id : ""}"><span class="tag t-remob">fiche existante ›</span></button>`
        : r.k === "doublon" ? `<span class="tag t-rep">même nom, autre date de naissance</span> <button class="btn sec petit" data-creer-fiche="${d.id}">Créer la fiche</button>`
        : `<span class="tag t-gris">aucune fiche</span> <button class="btn sec petit" data-creer-fiche="${d.id}">Créer la fiche</button>`}</td>
      <td><select data-suite="${d.id}">${opt("", "", d.Suite)}${SUITES.map(s => opt(s, s, d.Suite)).join("")}</select></td><td>${fmt(d.Date_pointage)}</td></tr>`; }).join("")
    || '<tr><td colspan="10" class="vide">Aucune démission.</td></tr>'}</tbody></table></div>
  <p class="note">Rapprochement automatique avec les fiches : INE, sinon nom + prénom + date de naissance. Démission à 16-17 ans : signalée « OF ».</p>`;
}
function ouvrirDemission() {
  const fond = modal(`<h3>Nouvelle démission</h3><form class="form" id="fdm">${["Nom", "Prenom", "Date_naissance", "INE", "Sexe", "EPLE", "Niveau", "Filiere", "Date_demission", "Motif", "Source", "Date_reception", "Commentaire"]
    .map(c => champ("Demissions", c, c === "Date_reception" ? auj() : null, false)).join("")}</form>
    <div class="pied"><span class="msg" id="fdm-msg"></span><button class="btn sec" data-fermer>Annuler</button><button class="btn" id="fdm-ok">Enregistrer</button></div>${listesSaisie()}`);
  fond.querySelector("#fdm-ok").onclick = async () => {
    const { rec, erreurs } = lireForm(fond.querySelector("#fdm"), "Demissions");
    if (erreurs.length) { fond.querySelector("#fdm-msg").textContent = erreurs.join(" "); return; }
    if (!rec.Nom || !rec.Date_demission) { fond.querySelector("#fdm-msg").textContent = "Indiquez au moins le nom et la date de démission."; return; }
    if (await ecrire([["AddRecord", "Demissions", null, { ...rec, Suite: "À contacter" }]], "Démission enregistrée")) { fond.remove(); rendre(); }
  };
}
async function creerFicheDepuisDemission(id) {
  const d = T.Demissions.find(x => x.id === id), e = IX.eple.get(d.EPLE);
  if (!e) { alert("Indiquez d'abord l'établissement de la démission : il donne le BEF de la fiche."); return; }
  const rec = { BEF: e.BEF, Nom: d.Nom, Prenom: d.Prenom, Date_naissance: d.Date_naissance, INE: d.INE, Sexe: d.Sexe, EPLE: d.EPLE, Type_etablissement: e.Type && (((META.Saisie || {}).Type_etablissement || {}).choices || []).includes(e.Type) ? e.Type : null,
    Niveau: d.Niveau, Filiere: d.Filiere || 0, Annee_scolaire: anneeScolaire(d.Date_demission || auj()),
    Jeune_OF: (() => { const a = age(d.Date_naissance, d.Date_demission); return a !== null && a >= 16 && a < 18 ? "Oui" : null; })() };
  const r = await ecrire([["AddRecord", "Saisie", null, rec]]);
  if (!r) return;
  const fid = r.retValues ? r.retValues[0] : r[0];
  await ecrire([["UpdateRecord", "Demissions", id, { Fiche: fid, Suite: "Fiche créée", Pointe: true, Date_pointage: auj() }]], "Fiche créée");
  const f = IX.fiche.get(fid); aller("fiche", { CLE: f ? f.Cle_jeune : null, FICHE: fid, ONGLET: "entretien" });
}
/* import d'une liste : colonnes reconnues par leur nom (fichier d'établissement ou extraction SIECLE) */
const COL_DEM = { Nom: ["nom", "nom de famille", "nom_famille"], Prenom: ["prenom", "prénom", "prenom 1", "premier prenom"], Date_naissance: ["date de naissance", "date_naissance", "ne le", "né le", "naissance"],
  INE: ["ine", "id national", "identifiant national"], Sexe: ["sexe", "genre"], EPLE: ["uai", "rne", "code uai", "etablissement", "établissement"], Niveau: ["niveau", "classe", "mef"],
  Date_demission: ["date de demission", "date de démission", "date_demission", "date de sortie", "date sortie"], Motif: ["motif", "motif de sortie"] };
function lireCSV(txt) {
  const sep = (txt.split("\n")[0].match(/;/g) || []).length >= (txt.split("\n")[0].match(/,/g) || []).length ? ";" : ",";
  const out = []; let l = [], c = "", g = false;
  for (let i = 0; i < txt.length; i++) { const ch = txt[i];
    if (g) { if (ch === '"' && txt[i + 1] === '"') { c += '"'; i++; } else if (ch === '"') g = false; else c += ch; }
    else if (ch === '"') g = true; else if (ch === sep) { l.push(c); c = ""; } else if (ch === "\n") { l.push(c.replace(/\r$/, "")); out.push(l); l = []; c = ""; } else c += ch; }
  if (c || l.length) { l.push(c); out.push(l); }
  return out.filter(r => r.some(x => x.trim()));
}
function dateFr(v) { v = String(v || "").trim(); let m = v.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/); if (m) return Date.UTC(+m[3], +m[2] - 1, +m[1]) / 1000;
  m = v.match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? Date.UTC(+m[1], +m[2] - 1, +m[3]) / 1000 : null; }
async function importerDemissions(fichier) {
  const oct = await fichier.arrayBuffer(); let txt;
  try { txt = new TextDecoder("utf-8", { fatal: true }).decode(oct); } catch (e) { txt = new TextDecoder("windows-1252").decode(oct); }
  const rows = lireCSV(txt.replace(/^﻿/, "")); if (rows.length < 2) { alert("Fichier vide."); return; }
  const tete = rows[0].map(norm), pos = {};
  Object.entries(COL_DEM).forEach(([c, noms]) => { const i = tete.findIndex(h => noms.map(norm).includes(h)); if (i >= 0) pos[c] = i; });
  if (pos.Nom === undefined) { alert("Colonne « Nom » introuvable. Colonnes reconnues : " + Object.values(COL_DEM).map(x => x[0]).join(", ")); return; }
  const MOTIFS = ((META.Demissions || {}).Motif || {}).choices || [], NIV = ((META.Demissions || {}).Niveau || {}).choices || [];
  const recs = [], alertes = [];
  rows.slice(1).forEach((r, k) => {
    const v = c => pos[c] !== undefined ? (r[pos[c]] || "").trim() : "";
    const et = v("EPLE"); const e = et ? (T.EPLE.find(x => x.UAI && norm(x.UAI) === norm(et)) || T.EPLE.find(x => norm(x.Nom) === norm(et))) : null;
    if (et && !e) alertes.push(`ligne ${k + 2} : établissement « ${et} » non reconnu`);
    const deja = (T.Demissions || []).some(d => norm(d.Nom) === norm(v("Nom")) && norm(d.Prenom) === norm(v("Prenom")) && d.Date_naissance === dateFr(v("Date_naissance")) && d.Date_demission === dateFr(v("Date_demission")));
    if (deja) { alertes.push(`ligne ${k + 2} : déjà enregistrée, ignorée`); return; }
    const sexe = norm(v("Sexe")); const mot = MOTIFS.find(m => norm(m) === norm(v("Motif")));
    recs.push({ Nom: v("Nom").toUpperCase(), Prenom: v("Prenom"), Date_naissance: dateFr(v("Date_naissance")), INE: v("INE"),
      Sexe: /^f/.test(sexe) ? "FILLE" : /^(g|m)/.test(sexe) ? "GARCON" : null, EPLE: e ? e.id : 0, Niveau: NIV.find(n => norm(n) === norm(v("Niveau"))) || null,
      Date_demission: dateFr(v("Date_demission")), Motif: mot || (v("Motif") ? "Autre" : "Non communiqué"), Source: "Établissement", Date_reception: auj(), Suite: "À contacter",
      Commentaire: mot || !v("Motif") ? "" : "Motif d'origine : " + v("Motif") });
  });
  if (!confirm(`${recs.length} démission(s) à ajouter.${alertes.length ? "\n\nÀ vérifier :\n" + alertes.slice(0, 15).join("\n") : ""}\n\nContinuer ?`)) return;
  if (recs.length) { const cols = Object.keys(recs[0]);
    await ecrire([["BulkAddRecord", "Demissions", recs.map(() => null), Object.fromEntries(cols.map(c => [c, recs.map(r => r[c])]))]], `${recs.length} démission(s) importée(s)`); rendre(); }
}

/* ====================================================================== 4. administration (autorisations du kit) */
let K = { texte: "", pret: null, bilan: "" };
function vueAdmin() {
  const A = (T.Autorisations_BEF || []).slice().sort((a, b) => (a.Role || "").localeCompare(b.Role || "") || (a.Courriel || "").localeCompare(b.Courriel || ""));
  const perim = a => a.Role === "DRAIO" ? "Région, lecture" : a.Role === "CSAIO" ? `Académie de ${a.Academie_eff || "?"}, lecture` : a.Role === "IEN-IO" ? `Département ${(IX.dep.get(a.Dept) || {}).Nom || a.Departement || "?"}`
    : a.Role === "Gestionnaire" ? "Autorisations" : a.Role === "Gestionnaire FSE" ? "Région, FSE (lecture), opérations" : a.Role === "Chef d'établissement" ? (epleAut(a.EPLE_Texte) || {}).Nom || "EPLE ?" : ["RDS", "Psy-EN"].includes(a.Role) ? `${liste(a.EPLE_Liste).length + (a.EPLE_Texte ? 1 : 0)} EPLE` :
    `BEF ${(IX.bef.get(a.BEF) || {}).Nom || "?"}${a.BEF_2 ? " + " + (IX.bef.get(a.BEF_2) || {}).Nom : ""}`;
  // document de référence : ni accès nominatif ni espace FSE, ces colonnes n'ont pas de sens
  const nomi = colonneExiste("Autorisations_BEF", "Acces_nominatif"), espa = PRESENT.has("Participants_FSE");
  return `<div class="carte"><h3>Autorisations <small>table Autorisations_BEF · ${A.length} personne(s)</small></h3>
    <p class="note">Fichier « 4_autorisations » du kit (Courriel;Role;BEF;Departement;BEF_secondaire;EPLE;Academie;Espaces). « Espaces » est facultatif : « MLDS+FSE » pour un CMLDS ou un DCIO qui saisit aussi en FSE ; les rôles Agent FSE et Gestionnaire FSE sont rattachés au FSE d'office. L'import ajoute et met à jour, il ne supprime jamais. Ensuite, partagez le document Grist avec les nouvelles adresses.</p>
    <div class="bar"><label class="btn sec" style="font-weight:600">Choisir le fichier<input type="file" accept=".csv" id="kit-fichier" hidden></label>
      <button class="btn sec" id="kit-verif" ${K.texte ? "" : "disabled"}>Vérifier (ne modifie rien)</button><button class="btn" id="kit-appliquer" ${K.pret ? "" : "disabled"}>Appliquer</button></div>
    ${K.bilan ? `<pre class="bilan">${esc(K.bilan)}</pre>` : ""}
    <div class="defile" style="max-height:60vh"><table class="t"><thead><tr><th>Courriel</th><th>Rôle</th><th>Périmètre</th>${nomi ? "<th>Accès nominatif</th>" : ""}${espa ? "<th>Espaces</th>" : ""}</tr></thead><tbody>
    ${A.map(a => `<tr><td>${esc(a.Courriel || "")}</td><td><span class="tag ${["CMLDS", "DCIO", "IEN-IO", "Psy-EN", "RDS", "Chef d'établissement"].includes(a.Role) ? "t-hors" : "t-gris"}">${esc(a.Role || "aucun")}</span></td>
      <td>${esc(perim(a))}</td>${nomi ? `<td>${a.Acces_nominatif ? "oui" : '<span class="msg">non</span>'}</td>` : ""}${espa ? `<td>${esc(espacesDe(a))}</td>` : ""}</tr>`).join("")}</tbody></table></div></div>
  ${!SUIVI_OK() ? "" : `<div class="carte"><h3>Réglages du suivi</h3>${PRESENT.has("Reglages")
    ? `<div class="bar"><label>Alerte « sans nouvelles » au-delà de <input type="number" id="reg-seuil" min="7" max="120" step="1" value="${sSeuil()}" style="width:80px"> jours</label>
      <button class="btn" id="reg-seuil-ok">Enregistrer</button><span class="note">Entre 7 et 120 jours ; ${S_SEUIL_DEF} par défaut. Vaut pour tous les agents.</span></div>`
    : `<p class="note">L'alerte « sans nouvelles » de Mon suivi se déclenche au-delà de ${S_SEUIL_DEF} jours. Pour la régler, ajoutez la table <b>Reglages</b> avec « Mise à jour du document » ci-dessous.</p>`}</div>`}
  ${MOI.admin ? carteMaj() : ""}
  ${!PRESENT.has("Demissions") ? "" : `<div class="carte"><h3>Onglet Démissions</h3><p>Le titulaire est l'adresse inscrite dans la table <b>Titulaires_demissions</b>, modifiable par le propriétaire du document seulement (page 🔒 « Titulaire des démissions »).</p></div>`}`;
}
function espacesDe(a) {
  if (["Agent FSE", "Gestionnaire FSE"].includes(a.Role)) return "FSE";
  if (["DRAIO", "CSAIO"].includes(a.Role)) return "MLDS + FSE (lecture)";
  if (a.Role === "Gestionnaire") return "—";
  return a.Saisie_FSE ? "MLDS + FSE" : "MLDS";
}
function preparerAutorisations(txt) {
  const rows = lireCSV(txt.replace(/^﻿/, "")); const tete = rows[0].map(norm);
  const c = n => tete.indexOf(norm(n)); const erreurs = [], lignesOk = [];
  if (c("Courriel") < 0 || c("Role") < 0) return { erreurs: ["Colonnes « Courriel » et « Role » attendues."], lignes: [] };
  const ROLES = ((META.Autorisations_BEF || {}).Role || {}).choices || [];
  const kbef = v => norm(v).replace(/^bef\s+((de la|de l'|du|des|de|d')\s*)?/, "");
  const bef = v => v ? T.BEF.find(b => kbef(b.Nom) === kbef(v)) : null;
  const ref = /Tous_EPLE/.test(((META.Autorisations_BEF || {}).EPLE_Texte || {}).type || "") ? (T.Tous_EPLE || []) : T.EPLE;
  const etab = v => v ? (ref.find(e => (e.UAI || e.Code_Etablissement) && norm(e.UAI || e.Code_Etablissement) === norm(v)) || ref.find(e => norm(e.Nom) === norm(v))) : null;
  const exist = new Map((T.Autorisations_BEF || []).map(a => [norm(a.Courriel), a]));
  rows.slice(1).forEach((r, k) => {
    const v = n => c(n) >= 0 ? (r[c(n)] || "").trim() : ""; const ou = `ligne ${k + 2}`;
    const mail = v("Courriel").toLowerCase(), role = ROLES.find(x => norm(x) === norm(v("Role")));
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(mail)) return erreurs.push(`${ou} : adresse invalide`);
    if (!role) return erreurs.push(`${ou} : rôle inconnu « ${v("Role")} »`);
    const b = bef(v("BEF")), b2 = bef(v("BEF_secondaire"));
    if (v("BEF") && !b) return erreurs.push(`${ou} : BEF inconnu « ${v("BEF")} »`);
    const ep = v("EPLE").split(/[,|]/).map(x => x.trim()).filter(Boolean).map(x => [x, etab(x)]);
    const inconnus = ep.filter(x => !x[1]); if (inconnus.length) return erreurs.push(`${ou} : établissement inconnu « ${inconnus[0][0]} »`);
    const rec = { Courriel: mail, Role: role, BEF: b ? b.id : 0, BEF_2: b2 ? b2.id : 0, Departement: v("Departement"), Academie: v("Academie") || null,
      Acces_nominatif: role !== "CSAIO", Saisie_FSE: /fse/i.test(v("Espaces")) && ["CMLDS", "DCIO"].includes(role) };
    if (role === "Chef d'établissement") rec.EPLE_Texte = ep[0] ? ep[0][1].id : 0; else rec.EPLE_Liste = ep.length ? ["L", ...ep.map(x => x[1].id)] : null;
    // document de référence : BEF en texte (BEF_Texte, BEF_Texte_2) ; on n'écrit que les colonnes qui existent
    if (colonneExiste("Autorisations_BEF", "BEF_Texte")) rec.BEF_Texte = b ? b.Nom : "";
    if (!colonneExiste("Autorisations_BEF", "BEF_2") && colonneExiste("Autorisations_BEF", "BEF_Texte_2")) rec.BEF_Texte_2 = b2 ? b2.Nom : "";
    Object.keys(rec).forEach(k => { if (!colonneExiste("Autorisations_BEF", k)) delete rec[k]; });
    lignesOk.push({ rec, existant: exist.get(norm(mail)) });
  });
  return { erreurs, lignes: lignesOk };
}

/* ====================================================================== événements */
document.addEventListener("click", async e => {
  const t = e.target.closest("[data-nav],[data-jeune],[data-retour],[data-onglet],[data-choisir-fiche],[data-nouvel-entretien],[data-nouvelle-fiche],[data-enregistrer],[data-ajout-scol],[data-modif-scol],[data-ajout-suivi],[data-ajout-of],[data-filtre-etape],[data-filtre-of],[data-filtre-fse],[data-export-liste],[data-espace],[data-voir-jeune],[data-ajout-dem],[data-creer-fiche],[data-ouvrir-fiche],[data-fd-etat],[data-export-dem],#kit-verif,#kit-appliquer,#reg-seuil-ok,#maj-verif,#maj-appliquer");
  if (!t || t.closest(".module")) return;
  const d = t.dataset;
  if (d.espace) return aller(ONGLETS_NAV(d.espace).find(x => x[0] !== "sep" && x[0] !== "menu")[0]);
  if (d.voirJeune) return aller("jeune", { CLE: d.voirJeune });
  if (d.nav) return aller(d.nav);
  if (d.jeune) return aller("fiche", { CLE: d.jeune, FICHE: (JEUNES.find(j => j.cle === d.jeune) || {}).der?.id, ONGLET: SUIVI_OK() ? "fil" : "entretien" });
  if ("retour" in d) { if (history.state) history.back(); else aller("fiches"); return; }
  if (d.onglet) { ONGLET = d.onglet; try { history.replaceState(etat(), ""); } catch (err) { /* */ } return rendre(); }
  if (d.choisirFiche) { FICHE = Number(d.choisirFiche); try { history.replaceState(etat(), ""); } catch (err) { /* */ } return rendre(); }
  if ("nouvelEntretien" in d) { FICHE = "nouvelle"; ONGLET = "entretien"; return rendre(); }
  if ("nouvelleFiche" in d) return aller("fiche", { CLE: null, FICHE: "nouvelle" });
  if (d.enregistrer) return enregistrerFiche(d.enregistrer);
  if ("ajoutScol" in d) return ouvrirScol(0);
  if (d.modifScol) return ouvrirScol(Number(d.modifScol));
  if ("ajoutSuivi" in d) return ouvrirSuivi();
  if ("ajoutOf" in d) return ouvrirOF();
  // tuiles-filtres : un seul filtre de tuile à la fois, un second clic le retire
  if (d.filtreEtape !== undefined) { F.etape = F.etape === d.filtreEtape ? "" : d.filtreEtape; F.of = false; F.fse = ""; return rendre(); }
  if (d.filtreOf) { F.of = !F.of; F.etape = ""; F.fse = ""; return rendre(); }
  if (d.filtreFse) { F.fse = F.fse === d.filtreFse ? "" : d.filtreFse; F.etape = ""; F.of = false; return rendre(); }
  if ("exportListe" in d) return exporterCSV("fiches.csv", [["Nom", "Prénom", "Né(e) le", "BEF", "Établissement", "Niveau", "Dernier entretien", "Accompagnement", "Statut DGESCO", "OF", "Aussi suivi en FSE"],
    ...jeunesFiltres().map(j => { const f = j.der; return [f.Nom, f.Prenom, fmt(f.Date_naissance), f.BEF_Nom, f.EPLE_Nom_Texte, f.Niveau, fmt(f.Date_entretien), f.Accompagnement_Academique || f.Accompagnement_Reprepa_Exam, (STATUT_LIB[f.Statut_DGESCO] || ["En attente"])[0], j.of ? "oui" : "", j.fse ? "oui" : ""]; })]);
  if ("ajoutDem" in d) return ouvrirDemission();
  if (d.creerFiche) return creerFicheDepuisDemission(Number(d.creerFiche));
  if (d.ouvrirFiche !== undefined) return aller("fiche", { CLE: d.ouvrirFiche, FICHE: Number(d.fid) });
  if (d.fdEtat !== undefined) { FD.etat = d.fdEtat; return rendre(); }
  if ("exportDem" in d) return exporterCSV("demissions.csv", [["Nom", "Prénom", "Né(e) le", "INE", "Établissement", "Niveau", "Date de démission", "Motif", "Pointée", "Pointée le", "Suite"],
    ...(T.Demissions || []).map(x => [x.Nom, x.Prenom, fmt(x.Date_naissance), x.INE, (IX.eple.get(x.EPLE) || {}).Nom, x.Niveau, fmt(x.Date_demission), x.Motif, x.Pointe ? "oui" : "non", fmt(x.Date_pointage), x.Suite])]);
  if (t.id === "maj-verif" || t.id === "maj-appliquer") return majClic(t.id);
  if (t.id === "reg-seuil-ok") { const n = parseInt(document.getElementById("reg-seuil").value, 10);
    if (!(n >= 7 && n <= 120)) return toast("Choisissez un nombre de jours entre 7 et 120");
    const r = (T.Reglages || []).find(x => x.Cle === S_SEUIL_CLE);
    return ecrire([r ? ["UpdateRecord", "Reglages", r.id, { Valeur: String(n) }]
      : ["AddRecord", "Reglages", null, { Cle: S_SEUIL_CLE, Valeur: String(n), Libelle: "Alerte « sans nouvelles » de Mon suivi (jours)" }]], "Seuil enregistré : " + n + " jours").then(() => rendre()); }
  if (t.id === "kit-verif") { const p = preparerAutorisations(K.texte); const nv = p.lignes.filter(l => !l.existant).length;
    K.bilan = `${p.lignes.length} ligne(s) valable(s) : ${nv} nouvelle(s) personne(s), ${p.lignes.length - nv} mise(s) à jour.` + (p.erreurs.length ? `\n\n❌ ${p.erreurs.length} erreur(s) à corriger :\n` + p.erreurs.slice(0, 40).join("\n") : "\n\n✅ Aucune erreur : vous pouvez appliquer.");
    K.pret = p.erreurs.length ? null : p; return rendre(); }
  if (t.id === "kit-appliquer" && K.pret) {
    const acts = K.pret.lignes.map(l => l.existant ? ["UpdateRecord", "Autorisations_BEF", l.existant.id, l.rec] : ["AddRecord", "Autorisations_BEF", null, l.rec]);
    if (await ecrire(acts, "Autorisations appliquées")) { K = { texte: "", pret: null, bilan: `✅ ${acts.length} ligne(s) appliquée(s). Partagez maintenant le document avec les nouvelles adresses.` }; rendre(); }
  }
});
document.addEventListener("change", async e => {
  const t = e.target; if (t.closest(".module")) return;
  const filtres = { "f-annee": "annee", "f-bef": "bef", "f-statut": "statut", "f-etape": "etape", "f-fse": "fse" };
  if (filtres[t.id]) { F[filtres[t.id]] = t.value; return rendre(); }
  if (t.id === "f-of") { F.of = t.checked; return rendre(); }
  if (t.id === "fd-etat") { FD.etat = t.value; return rendre(); }
  if (t.id === "fd-etab") { FD.etab = t.value; return rendre(); }
  if (t.dataset.pointer) { const id = Number(t.dataset.pointer); await ecrire([["UpdateRecord", "Demissions", id, { Pointe: t.checked, Date_pointage: t.checked ? auj() : null }]], t.checked ? "Pointée" : "Pointage retiré"); return rendre(); }
  if (t.dataset.suite) { await ecrire([["UpdateRecord", "Demissions", Number(t.dataset.suite), { Suite: t.value || null }]], "Suite enregistrée"); return rendre(); }
  if (t.id === "dem-fichier" && t.files[0]) return importerDemissions(t.files[0]);
  if (t.id === "kit-fichier" && t.files[0]) { const oct = await t.files[0].arrayBuffer();
    try { K.texte = new TextDecoder("utf-8", { fatal: true }).decode(oct); } catch (err) { K.texte = new TextDecoder("windows-1252").decode(oct); }
    K.pret = null; K.bilan = `Fichier « ${t.files[0].name} » chargé : cliquez sur « Vérifier ».`; return rendre(); }
});
let minuterie = null;
document.addEventListener("input", e => {
  const t = e.target; if (t.closest(".module")) return;
  if (t.id === "f-q" || t.id === "fd-q") { clearTimeout(minuterie); minuterie = setTimeout(() => {
    if (t.id === "f-q") F.q = t.value; else FD.q = t.value; const pos = t.selectionStart; rendre();
    const n = document.getElementById(t.id); if (n) { n.focus(); n.setSelectionRange(pos, pos); } }, 250); }
});
function exporterCSV(nom, rows) {
  const txt = rows.map(r => r.map(v => { const s = String(v ?? ""); return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; }).join(";")).join("\r\n");
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["﻿" + txt], { type: "text/csv" })); a.download = nom; a.click();
}

/* ====================================================================== démarrage */
async function demarrer() {
  try {
    if (DEMO) {
      await new Promise((ok, ko) => { const s = document.createElement("script"); s.src = "demo-data.js?v=3"; s.onload = ok; s.onerror = () => ko(new Error("données de démonstration introuvables")); document.head.appendChild(s); });
      API = apiDemo(window.REPERES_DEMO); recalculerDemo(window.REPERES_DEMO); semerSuivi(window.REPERES_DEMO);
      document.getElementById("bandeau").textContent = "Démonstration hors de Grist : données entièrement fictives, rien n'est enregistré durablement.";
    } else {
      grist.ready({ requiredAccess: "full" }); API = grist.docApi;
    }
    chargerMeta(lignes(await API.fetchTable("_grist_Tables_column")), lignes(await API.fetchTable("_grist_Tables")));
    await charger();
    const v = (location.hash || "").slice(1); if (VUE_ESP[v] && !PARENT[v]) VUE = v;
    try { history.replaceState(etat(), "", "#" + VUE); } catch (e) { /* */ }
    rendre();
  } catch (e) {
    document.getElementById("vue").innerHTML = `<div class="carte ctrl"><h3>Lecture du document impossible</h3><p>${esc(e.message)}</p></div>`;
  }
}
document.addEventListener("DOMContentLoaded", demarrer);   // après espaces.js et les modules
