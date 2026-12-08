/* Journal de terrain et bilans qualitatifs trimestriels.
   Dépend de app.js (D, esc, fmt, liste, toast, aujourdhui, anneeScolaire, modal, ecrire, nomJeune, AXE_COUL, AXES, agentParDefaut)
   et de rapports.js (bornesRapport pour les trimestres). */

/* ---------- état des vues ---------- */
let J_PERIODE = "30", J_TERR = "", J_AGENT = "", J_AXE = "", J_CR = true, J_RECH = "", J_MAX = 60;
let B_ANNEE = null, B_TRIM = null, B_TERR = "";

const RUBRIQUES = [
  ["Faits_marquants", "Faits marquants du trimestre", "Ce qui a compté : actions engagées, situations débloquées, évolutions sur le territoire."],
  ["Reussites", "Réussites", "Parcours aboutis, partenariats qui ont fonctionné, retours positifs des établissements ou des familles."],
  ["Difficultes", "Difficultés rencontrées", "Freins, situations sans solution, manque de places, délais, difficultés avec un partenaire."],
  ["Besoins", "Besoins et demandes", "Ce qu'il faudrait : formation, moyens, appui de la hiérarchie, places en dispositif."],
  ["Partenariats", "Partenariats et réseau", "Partenaires mobilisés ou nouveaux contacts, instances auxquelles l'agent a participé."],
];
const TRIMS = [["T1", "Trimestre 1 (sept.-déc.)"], ["T2", "Trimestre 2 (janv.-avr.)"], ["T3", "Trimestre 3 (mai-août)"]];

function trimestreDe(s) { const m = new Date(s * 1000).getUTCMonth() + 1; return m >= 9 ? "T1" : m <= 4 ? "T2" : "T3"; }

// appelé par preparer() dans app.js
function preparerBilans(d, b) {
  d.motifsAcc = new Map((b.Motifs_accompagnement || []).map(r => [r.id, r]));
  d.bilans = (b.Bilans || []).map(x => {
    const ag = d.agents.get(x.Agent) || {};
    x.depId = x.Departement || ag.Departement || 0;
    x.acaId = (d.dep.get(x.depId) || {}).Academie || ag.Academie_rattachement || 0;
    return x;
  });
  (d.parcours || []).forEach(p => { p.motifAcc = d.motifsAcc.get(p.Motif_accompagnement) || null; });
}

/* ---------- filtres de territoire (communs aux deux vues) ---------- */
function optionsTerritoire(cur) {
  const o = (v, l) => `<option value="${esc(v)}" ${String(v) === String(cur) ? "selected" : ""}>${esc(l)}</option>`;
  return [o("", "Toute la région"), ...[...D.aca.values()].map(a => o("aca:" + a.id, "Académie de " + a.Academie)),
    ...[...D.dep.values()].sort((a, b) => a.Code.localeCompare(b.Code)).map(d => o("dep:" + d.id, `${d.Departement} (${d.Code})`))].join("");
}
function dansTerr(terr, depId, acaId) {
  if (!terr) return true;
  const [niv, id] = terr.split(":");
  if (niv === "zap") return depId === ((D.zaps && D.zaps.get(Number(id))) || {}).Departement;
  return niv === "aca" ? acaId === Number(id) : depId === Number(id);
}
function nomAgent(id) { const a = D.agents.get(id); return a ? `${a.Prenom || ""} ${a.Nom || ""}`.trim() : "Agent inconnu"; }

/* ---------- journal de terrain ---------- */
function actionsJournal() {
  const t = aujourdhui(), q = J_RECH.trim().toLowerCase();
  const depuis = J_PERIODE === "trim" ? (() => { const d = new Date(t * 1000); const y = d.getUTCFullYear(), m = d.getUTCMonth() + 1;
    const deb = m >= 9 ? Date.UTC(y, 8, 1) : m <= 4 ? Date.UTC(y, 0, 1) : Date.UTC(y, 4, 1); return deb / 1000; })() : t - Number(J_PERIODE) * 86400;
  return D.acts.filter(a => a.Date && a.Date >= depuis && a.Date <= t
    && dansTerr(J_TERR, a.depId, a.acaId) && (!J_AGENT || String(a.Agent) === J_AGENT) && (!J_AXE || a.axe === J_AXE)
    && (!J_CR || a.Compte_rendu || a.Suite_a_donner)
    && (!q || [a.Intitule, a.Compte_rendu, a.Suite_a_donner, a.type.Libelle, (D.etab.get(a.etabEff) || {}).Nom, a.Public].join(" ").toLowerCase().includes(q)))
    .sort((x, y) => (y.Date - x.Date) || String(y.Heure_debut || "").localeCompare(String(x.Heure_debut || "")));
}
function vueJournal() {
  const acts = actionsJournal();
  const agents = [...D.agents.values()].filter(a => D.acts.some(x => x.Agent === a.id)).sort((a, b) => (a.Nom || "").localeCompare(b.Nom || ""));
  const o = (v, l, cur) => `<option value="${esc(v)}" ${String(v) === String(cur) ? "selected" : ""}>${esc(l)}</option>`;
  const parJour = new Map();
  acts.slice(0, J_MAX).forEach(a => { if (!parJour.has(a.Date)) parJour.set(a.Date, []); parJour.get(a.Date).push(a); });
  const heures = acts.reduce((s, a) => s + (a.Duree_h || 0), 0);
  const parAxe = AXES.map(x => [x, acts.filter(a => a.axe === x).length]).filter(x => x[1]);
  const jour = s => new Date(s * 1000).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  return `<div class="bar">
      <select id="j-periode">${o("7", "7 derniers jours", J_PERIODE)}${o("30", "30 derniers jours", J_PERIODE)}${o("90", "3 derniers mois", J_PERIODE)}${o("trim", "Trimestre en cours", J_PERIODE)}</select>
      <select id="j-terr">${optionsTerritoire(J_TERR)}</select>
      <select id="j-agent">${o("", "Tous les agents", J_AGENT)}${agents.map(a => o(a.id, `${a.Prenom} ${a.Nom}`, J_AGENT)).join("")}</select>
      <select id="j-axe">${o("", "Toutes les activités", J_AXE)}${AXES.map(x => o(x, x, J_AXE)).join("")}</select>
      <input type="search" id="j-q" placeholder="Rechercher dans les comptes rendus…" value="${esc(J_RECH)}">
      <label class="vide"><input type="checkbox" id="j-cr" ${J_CR ? "checked" : ""}> Seulement les actions avec un compte rendu</label>
    </div>
    <div class="card"><b>${acts.length}</b> action(s) · ${Math.round(heures)} h
      ${parAxe.map(([x, n]) => `<span class="tag" style="background:color-mix(in srgb, ${AXE_COUL[x]} 14%, white);color:${AXE_COUL[x]}">${esc(x)} : ${n}</span>`).join("")}</div>
    ${[...parJour.entries()].map(([d, arr]) => `<div class="jour"><h3>${esc(jour(d))}</h3>${arr.map(entreeJournal).join("")}</div>`).join("")
      || `<p class="vide">Aucune action sur cette période avec ces filtres.</p>`}
    ${acts.length > J_MAX ? `<button class="btn sec" id="j-plus">Afficher ${Math.min(60, acts.length - J_MAX)} actions de plus (${acts.length - J_MAX} restantes)</button>` : ""}`;
}
function entreeJournal(a) {
  const j = a.Jeune ? D.jeunes.find(x => x.id === a.Jeune) : null, e = D.etab.get(a.etabEff);
  const chiffres = [a.Duree_h ? `${String(a.Duree_h).replace(".", ",")} h` : "", a.Nb_participants ? `${a.Nb_participants} participant(s)` : "",
    a.Nb_situations_examinees ? `${a.Nb_situations_examinees} situation(s) examinée(s)` : ""].filter(Boolean).join(" · ");
  const parts = liste(a.Partenaires);
  return `<article class="entree" style="border-left-color:${AXE_COUL[a.axe] || "var(--grey)"}">
    <div class="entree-tete"><b>${esc(a.type.Libelle || "Action")}</b><span>${esc(a.Heure_debut || "")} · ${esc(nomAgent(a.Agent))}</span></div>
    <div class="entree-lieu">${[e ? esc(e.Nom) : "", j ? `<button class="btn-lien" data-jeune="${j.id}">${esc(j.Identifiant)}</button>` : "", a.Intitule && a.Intitule !== a.type.Libelle ? esc(a.Intitule) : ""].filter(Boolean).join(" · ")}${chiffres ? ` <span class="vide">· ${esc(chiffres)}</span>` : ""}</div>
    ${a.Compte_rendu ? `<p class="cr">${esc(a.Compte_rendu)}</p>` : ""}
    ${a.Suite_a_donner ? `<p class="suite">Suite à donner : ${esc(a.Suite_a_donner)}</p>` : ""}
    ${parts.length ? `<div>${parts.map(p => `<span class="tag wait">${esc(p)}</span>`).join("")}</div>` : ""}
  </article>`;
}

/* ---------- bilans qualitatifs trimestriels ---------- */
function bilanPeriode() {
  const t = aujourdhui(); if (B_ANNEE == null) B_ANNEE = anneeScolaire(t); if (B_TRIM == null) B_TRIM = trimestreDe(t);
  return [B_ANNEE, B_TRIM, `${B_ANNEE}-${B_ANNEE + 1}`];
}
function chiffresAgent(agentId, y, trim) {
  const B = { T1: [Date.UTC(y, 8, 1), Date.UTC(y, 11, 31)], T2: [Date.UTC(y + 1, 0, 1), Date.UTC(y + 1, 3, 30)], T3: [Date.UTC(y + 1, 4, 1), Date.UTC(y + 1, 7, 31)] }[trim];
  const deb = B[0] / 1000, fin = B[1] / 1000;
  const acts = D.acts.filter(a => a.Agent === agentId && a.Date >= deb && a.Date <= fin);
  const jeunes = new Set(acts.filter(a => a.Jeune).map(a => a.Jeune));
  return { actions: acts.length, heures: Math.round(acts.reduce((s, a) => s + (a.Duree_h || 0), 0)), jeunes: jeunes.size,
    commissions: acts.filter(a => ["IF_GPDS", "IF_COMM", "IF_PSAD", "IF_AFFECT"].includes(a.type.Code)).length,
    formations: acts.filter(a => a.axe === "Formation dispensée").length };
}
function vueBilans() {
  const [y, trim, an] = bilanPeriode(), a0 = anneeScolaire(aujourdhui());
  const o = (v, l, cur) => `<option value="${esc(v)}" ${String(v) === String(cur) ? "selected" : ""}>${esc(l)}</option>`;
  const agents = [...D.agents.values()].filter(a => a.Role_Grist === "Agent" && dansTerr(B_TERR, a.Departement, (D.dep.get(a.Departement) || {}).Academie))
    .sort((a, b) => ((D.dep.get(a.Departement) || {}).Code || "").localeCompare((D.dep.get(b.Departement) || {}).Code || "") || (a.Nom || "").localeCompare(b.Nom || ""));
  const bilans = D.bilans.filter(b => b.Annee_scolaire === an && b.Trimestre === trim);
  const deAgent = id => bilans.find(b => b.Agent === id);
  const transmis = agents.filter(a => (deAgent(a.id) || {}).Statut === "Transmis").length;
  return `<div class="bar">
      <select id="b-annee">${[a0, a0 - 1].map(v => o(v, `${v}-${v + 1}`, y)).join("")}</select>
      <select id="b-trim">${TRIMS.map(([k, l]) => o(k, l, trim)).join("")}</select>
      <select id="b-terr">${optionsTerritoire(B_TERR)}</select>
      <button class="btn" id="b-rediger">Rédiger mon bilan</button>
      <button class="btn sec" id="b-export">⤓ Exporter les bilans (Excel)</button></div>
    <div class="card"><b>${transmis}</b> bilan(s) transmis sur ${agents.length} agent(s) · ${agents.length - transmis} non transmis
      <p class="vide" style="margin-top:6px">Chaque agent rédige un bilan court par trimestre. Il accompagne les chiffres dans les rapports et donne la lecture de terrain que les tableaux ne montrent pas. Ne pas y nommer de jeunes.
      Un brouillon n'est lu que par son auteur : les responsables ne voient un bilan qu'une fois transmis.</p></div>
    ${agents.map(a => carteBilan(a, deAgent(a.id), y, trim)).join("") || `<p class="vide">Aucun agent sur ce territoire.</p>`}`;
}
function carteBilan(a, b, y, trim) {
  const dep = D.dep.get(a.Departement) || {}, c = chiffresAgent(a.id, y, trim);
  const statut = !b ? `<span class="tag wait">Non transmis</span>` : b.Statut === "Transmis" ? `<span class="tag ok">Transmis${b.Date_maj ? " le " + fmt(b.Date_maj) : ""}</span>` : `<span class="tag warn">Brouillon (visible par son auteur seulement)</span>`;
  return `<div class="card bilan">
    <div class="bilan-tete"><div><b>${esc(`${a.Prenom || ""} ${a.Nom || ""}`)}</b> <span class="vide">${esc(dep.Departement || "")}</span></div>${statut}
      <button class="btn-lien" data-bilan-agent="${a.id}">${b ? "Modifier" : "Rédiger"}</button></div>
    <div class="vide chiffres">${c.actions} actions · ${c.heures} h · ${c.jeunes} jeunes rencontrés · ${c.commissions} commissions · ${c.formations} formations dispensées</div>
    ${b && b.Statut === "Transmis" ? `<dl class="rubriques">${RUBRIQUES.filter(([k]) => b[k]).map(([k, l]) => `<dt>${esc(l)}</dt><dd>${esc(b[k])}</dd>`).join("")}</dl>` : ""}
  </div>`;
}
function ouvrirBilan(agentId) {
  const [y, trim, an] = bilanPeriode();
  const agents = [...D.agents.values()].filter(a => a.Role_Grist === "Agent");
  const choisi = agentId || agentParDefaut() || (agents[0] || {}).id;
  const b0 = D.bilans.find(b => b.Agent === choisi && b.Annee_scolaire === an && b.Trimestre === trim) || {};
  const c = chiffresAgent(choisi, y, trim);
  const bg = modal(`<h3>Bilan qualitatif · ${esc(an)} · ${esc(TRIMS.find(t => t[0] === trim)[1])}</h3>
    <form class="fm" id="fb">
      <label class="full">Agent<select name="agent">${agents.map(a => `<option value="${a.id}" ${a.id === choisi ? "selected" : ""}>${esc(`${a.Prenom} ${a.Nom}`)}</option>`).join("")}</select></label>
      <p class="full vide" id="fb-chiffres">Pour mémoire, ce trimestre : ${c.actions} actions, ${c.heures} h, ${c.jeunes} jeunes rencontrés, ${c.commissions} commissions, ${c.formations} formations dispensées.</p>
      ${RUBRIQUES.map(([k, l, aide]) => `<label class="full">${esc(l)}<textarea name="${k}" rows="3" placeholder="${esc(aide)}">${esc(b0[k] || "")}</textarea></label>`).join("")}
      <p class="full vide">Ne citez pas de jeune par son nom : ce bilan est lu par la hiérarchie et joint aux rapports.</p>
    </form><div class="msg" id="fb-msg"></div>
    <div class="foot"><button class="btn sec" data-close>Annuler</button><button class="btn sec" id="fb-brouillon">Enregistrer le brouillon</button><button class="btn" id="fb-ok">Transmettre le bilan</button></div>`);
  const f = bg.querySelector("#fb");
  f.agent.addEventListener("change", () => { bg.remove(); ouvrirBilan(Number(f.agent.value)); });
  bg.querySelector("[data-close]").onclick = () => bg.remove();
  const enregistrer = async statut => {
    const ag = D.agents.get(Number(f.agent.value)) || {};
    const champs = { Agent: ag.id, Departement: ag.Departement || 0, Annee_scolaire: an, Trimestre: trim, Statut: statut, Date_maj: aujourdhui() };
    RUBRIQUES.forEach(([k]) => { champs[k] = f[k].value.trim(); });
    if (statut === "Transmis" && !RUBRIQUES.some(([k]) => champs[k])) { bg.querySelector("#fb-msg").textContent = "Remplissez au moins une rubrique avant de transmettre."; return; }
    const exist = D.bilans.find(b => b.Agent === ag.id && b.Annee_scolaire === an && b.Trimestre === trim);
    const action = exist ? ["UpdateRecord", "Bilans", exist.id, champs] : ["AddRecord", "Bilans", null, champs];
    try {
      await ecrire([action], () => { if (exist) Object.assign(exist, champs); else D.bilans.push({ id: Date.now(), ...champs }); });
      bg.remove(); toast(statut === "Transmis" ? "Bilan transmis" : "Brouillon enregistré");
    } catch (e) { bg.querySelector("#fb-msg").textContent = "Enregistrement refusé : " + e.message; }
  };
  bg.querySelector("#fb-brouillon").onclick = () => enregistrer("Brouillon");
  bg.querySelector("#fb-ok").onclick = () => enregistrer("Transmis");
}
// bilans d'une période et d'un territoire, pour les rapports
function bilansPour(annee, trims, terr) {
  const an = `${annee}-${annee + 1}`;
  return D.bilans.filter(b => b.Annee_scolaire === an && trims.includes(b.Trimestre) && b.Statut === "Transmis" && dansTerr(terr, b.depId, b.acaId))
    .sort((a, b) => ((D.dep.get(a.depId) || {}).Code || "").localeCompare((D.dep.get(b.depId) || {}).Code || ""));
}
function lignesBilans(bs) {
  return bs.map(b => [nomAgent(b.Agent), (D.dep.get(b.depId) || {}).Departement || "", b.Trimestre, ...RUBRIQUES.map(([k]) => b[k] || "")]);
}
const TETE_BILANS = ["Agent", "Département", "Trimestre", ...RUBRIQUES.map(r => r[1])];
function exporterBilans() {
  if (!window.XLSX) { toast("Export indisponible"); return; }
  const [y, trim, an] = bilanPeriode();
  const bs = D.bilans.filter(b => b.Annee_scolaire === an && b.Trimestre === trim && b.Statut === "Transmis" && dansTerr(B_TERR, b.depId, b.acaId));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([[`Bilans qualitatifs · ${an} · ${trim}`], [], [...TETE_BILANS, "Statut"],
    ...bs.map(b => [...lignesBilans([b])[0], b.Statut || ""])]), "Bilans");
  XLSX.writeFile(wb, `bilans-qualitatifs-${an}-${trim}.xlsx`);
}

/* ---------- événements propres à ces vues ---------- */
function brancherJournal() {
  const vue = document.getElementById("vue");
  vue.addEventListener("click", e => {
    if (e.target.closest("#j-plus")) { J_MAX += 60; rendre(); return; }
    if (e.target.closest("#b-rediger")) { ouvrirBilan(); return; }
    if (e.target.closest("#b-export")) { exporterBilans(); return; }
    const ba = e.target.closest("[data-bilan-agent]"); if (ba) { ouvrirBilan(Number(ba.dataset.bilanAgent)); }
  });
  vue.addEventListener("change", e => {
    const f = { "j-periode": v => J_PERIODE = v, "j-terr": v => J_TERR = v, "j-agent": v => J_AGENT = v, "j-axe": v => J_AXE = v,
      "b-annee": v => B_ANNEE = Number(v), "b-trim": v => B_TRIM = v, "b-terr": v => B_TERR = v }[e.target.id];
    if (f) { f(e.target.value); J_MAX = 60; rendre(); }
    if (e.target.id === "j-cr") { J_CR = e.target.checked; J_MAX = 60; rendre(); }
  });
  let tempo = null;
  vue.addEventListener("input", e => {
    if (e.target.id !== "j-q") return;
    clearTimeout(tempo);
    tempo = setTimeout(() => { J_RECH = e.target.value; J_MAX = 60; const pos = e.target.selectionStart; rendre(); const q = document.getElementById("j-q"); if (q) { q.focus(); q.setSelectionRange(pos, pos); } }, 250);
  });
}
window.addEventListener("DOMContentLoaded", brancherJournal);
