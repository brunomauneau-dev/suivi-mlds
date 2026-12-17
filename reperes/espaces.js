/* REPÈRES · espaces FSE et Tous.
   FSE : une base à part (table Participants_FSE), saisie par d'autres personnes que le MLDS, reliée au volet MLDS par la clé du jeune
   (nom + prénom + date de naissance, même règle que le document de référence). Tous : les deux bases réunies, en consultation.
   S'appuie sur les outils d'app.js (T, IX, MOI, champ, lireForm, ecrire, aller, esc, fmt…). */
"use strict";

/* ====================================================================== démonstration : formules du volet FSE */
const PIECES_REQ = ["Fiche d'adhésion", "Attestation d'entrée", "Feuilles d'émargement"];
const PIECES_SORTIE = ["Attestation de sortie", "Questionnaire de sortie"];
function dossierFSE(p) {
  const recu = new Set(liste(p.Pieces));
  const manq = [...PIECES_REQ, ...(p.Date_sortie ? PIECES_SORTIE : [])].filter(x => !recu.has(x));
  if (manq.length) return "Pièces manquantes : " + manq.join(", ");
  if (p.Date_sortie && !p.Situation_6_mois && (auj() - p.Date_sortie) / 86400 >= 180) return "Suivi à 6 mois à faire";
  return "Complet";
}
function recalculerFSE(D) {
  const P = D.Participants_FSE, S = D.Saisie;
  const set = (c, i, v) => { if (!P[c]) P[c] = P.id.map(() => null); P[c][i] = v; };
  const clesMLDS = new Set(S.Cle_jeune || []);
  P.id.forEach((id, i) => {
    const g = c => P[c] ? P[c][i] : null;
    set("Cle_jeune", i, cleDemo(g("Nom"), g("Prenom"), g("Date_naissance"), g("INE"), "fse|" + id));
    set("Dossier", i, dossierFSE({ Pieces: g("Pieces"), Date_sortie: g("Date_sortie"), Situation_6_mois: g("Situation_6_mois") }));
    set("Aussi_MLDS", i, clesMLDS.has(P.Cle_jeune[i]));
  });
}

/* ====================================================================== outils communs */
let TOUS = [];                     // un élément par jeune : { cle, j (volet MLDS), p (participations FSE), id (identité) }
function regrouperTous() {
  const m = new Map();
  JEUNES.forEach(j => m.set(j.cle, { cle: j.cle, j, p: [] }));
  T.Participants_FSE.forEach(p => { const k = p.Cle_jeune || "p" + p.id; if (!m.has(k)) m.set(k, { cle: k, j: null, p: [] }); m.get(k).p.push(p); });
  TOUS = [...m.values()].map(x => {
    x.p.sort((a, b) => (b.Date_entree || 0) - (a.Date_entree || 0));
    x.id = x.j ? x.j.der : x.p[0];
    x.bef = x.id.BEF;
    x.der = Math.max(x.j ? x.j.der.Date_entretien || 0 : 0, ...x.p.map(p => Math.max(p.Date_entree || 0, p.Date_sortie || 0)));
    return x;
  });
}
const opLib = id => { const o = IX.op.get(id); return o ? `${o.Code || ""}${o.Intitule ? " · " + o.Intitule : ""}` : ""; };
const opCourt = id => (IX.op.get(id) || {}).Code || "";
const optSel = (v, l, cur) => `<option value="${esc(v)}" ${String(cur) === String(v) ? "selected" : ""}>${esc(l)}</option>`;
function tagDossier(d) {
  if (!d) return '<span class="tag t-gris">—</span>';
  if (d === "Complet") return '<span class="tag t-remob">complet</span>';
  if (d.startsWith("Suivi")) return '<span class="tag t-rep">suivi à 6 mois</span>';
  const n = d.split(":")[1] ? d.split(":")[1].split(",").length : 1;
  return `<span class="tag t-rep" title="${esc(d)}">${n} pièce${n > 1 ? "s" : ""} manquante${n > 1 ? "s" : ""}</span>`;
}
const befsDe = rows => [...new Set(rows.map(r => r.BEF).filter(Boolean))].map(b => IX.bef.get(b)).filter(Boolean).sort((a, b) => a.Nom.localeCompare(b.Nom));
function barres(titre, compte, total) {
  const ent = Object.entries(compte).sort((a, b) => b[1] - a[1]); const max = Math.max(1, ...ent.map(e => e[1]));
  return `<div class="carte"><h3>${esc(titre)} <small>${total} participant(s)</small></h3>${ent.map(([k, n]) => `<div class="barre"><span>${esc(k)}</span><i style="width:${n / max * 100}%"></i><b>${n}</b></div>`).join("") || '<p class="vide">Aucune donnée.</p>'}</div>`;
}
const compter = (rows, f) => rows.reduce((o, r) => { const k = f(r); if (k) o[k] = (o[k] || 0) + 1; return o; }, {});

/* ====================================================================== espace FSE · participants */
let FP = { q: "", op: "", dossier: "", bef: "", etat: "" };
function participantsFiltres() {
  const q = norm(FP.q);
  return T.Participants_FSE.filter(p => {
    if (q && !norm([p.Nom, p.Prenom, p.INE, opLib(p.Operation), (IX.eple.get(p.EPLE) || {}).Nom].join(" ")).includes(q)) return false;
    if (FP.op && String(p.Operation) !== FP.op) return false;
    if (FP.bef && String(p.BEF) !== FP.bef) return false;
    if (FP.dossier === "incomplet" && p.Dossier === "Complet") return false;
    if (FP.dossier === "complet" && p.Dossier !== "Complet") return false;
    if (FP.etat === "encours" && p.Date_sortie) return false;
    if (FP.etat === "sortis" && !p.Date_sortie) return false;
    if (FP.etat === "mlds" && !p.Aussi_MLDS) return false;
    return true;
  }).sort((a, b) => (b.Date_entree || 0) - (a.Date_entree || 0));
}
function vueParticipants() {
  const P = T.Participants_FSE, an = anneeScolaire(auj()), sel = participantsFiltres(), MAX = 300;
  const tuile = (n, l, cls = "", f = "") => `<div class="tuile ${cls} ${f ? "clic" : ""}" ${f}><b>${n}</b><span>${l}</span></div>`;
  return `<div class="tuiles">
    ${tuile(P.length, "participants FSE", "", 'data-fp="dossier=&etat="')}
    ${tuile(T.Operations_FSE.length, "opérations")}
    ${tuile(P.filter(p => p.Dossier && p.Dossier.startsWith("Pièces")).length, "dossiers incomplets", "alerte", 'data-fp="dossier=incomplet"')}
    ${tuile(P.filter(p => p.Dossier && p.Dossier.startsWith("Suivi")).length, "suivis à 6 mois à faire", "alerte", 'data-nav="dossiers"')}
    ${tuile(P.filter(p => p.Date_sortie && anneeScolaire(p.Date_sortie) === an).length, `sorties ${an}`, "", 'data-fp="etat=sortis"')}
    ${MOI.espaces.tous ? tuile(P.filter(p => p.Aussi_MLDS).length, "aussi suivis en MLDS", "mlds", 'data-fp="etat=mlds"') : ""}</div>
  <div class="bar">
    ${MOI.fseEcrit ? '<button class="btn" data-nouveau-participant="">+ Nouveau participant</button>' : ""}
    <input id="fp-q" placeholder="Nom, INE, opération, établissement…" value="${esc(FP.q)}" style="width:240px">
    <label>Opération <select id="fp-op">${optSel("", "Toutes", FP.op)}${T.Operations_FSE.map(o => optSel(o.id, o.Code + " · " + (o.Intitule || ""), FP.op)).join("")}</select></label>
    <label>BEF <select id="fp-bef">${optSel("", "Tous", FP.bef)}${befsDe(P).map(b => optSel(b.id, b.Nom, FP.bef)).join("")}</select></label>
    <label>Dossier <select id="fp-dossier">${optSel("", "Tous", FP.dossier)}${optSel("incomplet", "À compléter", FP.dossier)}${optSel("complet", "Complets", FP.dossier)}</select></label>
    <label>Parcours <select id="fp-etat">${optSel("", "Tous", FP.etat)}${optSel("encours", "En cours", FP.etat)}${optSel("sortis", "Sortis", FP.etat)}${MOI.espaces.tous ? optSel("mlds", "Aussi suivis en MLDS", FP.etat) : ""}</select></label>
    <button class="btn sec" data-export-fse>⬇ CSV</button>
  </div>
  <div class="carte defile" style="padding:0;max-height:70vh"><table class="t">
    <thead><tr><th>Participant</th><th>Né(e) le</th><th>Opération</th><th>Entrée</th><th>Situation à l'entrée</th><th>Sortie</th><th>Dossier</th></tr></thead>
    <tbody>${sel.slice(0, MAX).map(p => `<tr class="clic" data-participant="${p.id}"><td><b>${esc(nomJeune(p))}</b>${p.Aussi_MLDS && MOI.espaces.tous ? ' <span class="tag t-mlds">aussi MLDS</span>' : ""}
        <br><span class="note">${esc((IX.eple.get(p.EPLE) || {}).Nom || "")}</span></td>
      <td>${fmt(p.Date_naissance)}</td><td>${esc(opLib(p.Operation)) || '<span class="vide">—</span>'}</td><td>${fmt(p.Date_entree)}</td>
      <td>${esc(p.Situation_entree || "")}</td><td>${p.Date_sortie ? fmt(p.Date_sortie) : '<i class="vide">en cours</i>'}</td><td>${tagDossier(p.Dossier)}</td></tr>`).join("")
      || '<tr><td colspan="7" class="vide">Aucun participant ne correspond.</td></tr>'}</tbody></table></div>
  <p class="note">${sel.length} participant(s)${sel.length > MAX ? ` — ${MAX} premiers affichés` : ""}. Les champs FSE (situation à l'entrée, pièces, suivi à 6 mois) sont une première proposition, à caler sur la convention et le service gestionnaire du FSE.</p>`;
}

/* ---------- fiche participant */
const RUB_FSE = [
  ["Identité du jeune", ["Nom", "Prenom", "Sexe", "Date_naissance", "INE", "BEF", "EPLE"]],
  ["Entrée dans l'opération", ["Operation", "Date_entree", "Situation_entree", "Niveau_diplome"]],
  ["Sortie et suivi", ["Date_sortie", "Situation_sortie", "Date_suivi_6_mois", "Situation_6_mois"]],
  ["Dossier", ["Pieces", "Dossier", "Commentaire"]],
];
function champFSE(c, v, ro) {
  if (c === "Operation" && !ro && (META.Participants_FSE || {}).Operation)
    return `<label>Opération<select name="Operation"><option value=""></option>${T.Operations_FSE.map(o => optSel(o.id, o.Code + " · " + (o.Intitule || ""), v)).join("")}</select></label>`;
  if (c === "Operation") return `<label>Opération<span class="ro">${esc(opLib(v)) || '<span class="vide">—</span>'}</span></label>`;
  if (c === "Dossier") return `<label>État du dossier<span class="ro">${esc(v || "—")}</span></label>`;
  return champ("Participants_FSE", c, v, ro);
}
function vueParticipant() {
  const nouveau = FICHE === "nouveau";
  let p = nouveau ? { id: 0, BEF: MOI.bef || 0, Date_entree: auj() } : IX.pfse.get(FICHE);
  if (!p) return '<p class="vide">Participant introuvable. <button class="lien" data-nav="participants">Retour à la liste</button></p>';
  if (nouveau && CLE) {   // ouverture d'un suivi FSE pour un jeune déjà suivi en MLDS : on reprend son identité
    const x = TOUS.find(t => t.cle === CLE); if (x) ["Nom", "Prenom", "Sexe", "Date_naissance", "INE", "BEF", "EPLE"].forEach(c => { if (x.id[c] !== undefined) p[c] = x.id[c]; });
  }
  const ro = !MOI.fseEcrit;
  const x = !nouveau ? TOUS.find(t => t.cle === p.Cle_jeune) : null;
  const ini = initiales(p);
  const a = age(p.Date_naissance, p.Date_entree);
  const rubs = RUB_FSE.map(([titre, cols]) => { const h = cols.map(c => champFSE(c, p[c], ro || c === "Dossier")).join(""); return h ? `<div class="rub">${esc(titre)}</div>${h}` : ""; }).join("");
  return `<div class="bar"><button class="btn sec petit" data-retour>‹ Retour</button></div>
  <div class="tete"><div class="av">${esc(ini || "?")}</div><div><b>${esc(nouveau && !p.Nom ? "Nouveau participant" : nomJeune(p))}</b>
    ${p.Aussi_MLDS && MOI.espaces.tous ? `<button class="tag t-mlds lien-tag" data-voir-jeune="${esc(p.Cle_jeune)}">aussi suivi en MLDS ›</button>` : ""}
    <div class="meta">${[a !== null ? a + " ans à l'entrée" : "", p.INE ? "INE " + p.INE : "", IX.bef.get(p.BEF) ? "BEF " + IX.bef.get(p.BEF).Nom : "", opLib(p.Operation)].filter(Boolean).map(esc).join(" · ")}</div></div>
    ${nouveau ? "" : `<div class="act">${tagDossier(p.Dossier)}</div>`}</div>
  <div class="grille"><div class="carte"><form class="form" id="form-fse">${rubs}</form>
    ${ro ? '<p class="note">Lecture seule : vous ne saisissez pas en FSE.</p>' : `<div class="pied"><span class="msg" id="msg-fse"></span><button class="btn" data-enreg-participant>Enregistrer</button></div>`}</div>
  <div>${voletMLDSResume(x, p)}
    <div class="carte"><h3>Pièces attendues</h3><p class="note">À l'entrée : ${PIECES_REQ.join(", ")}.<br>À la sortie : ${PIECES_SORTIE.join(", ")}.<br>Puis le suivi à 6 mois après la sortie.</p>
    <p class="note">L'état du dossier est calculé par le document (colonne « Dossier »).</p></div></div></div>${listesSaisie()}`;
}
function voletMLDSResume(x, p) {
  if (!MOI.espaces.tous) return "";
  if (x && x.j) { const f = x.j.der;
    return `<div class="carte volet-mini"><h3>Volet MLDS <small>lecture</small></h3>
      <p>Accompagnement : <b>${esc(f.Accompagnement_Academique || f.Accompagnement_Reprepa_Exam || "—")}</b></p><p>Statut DGESCO : ${badgeStatut(f.Statut_DGESCO)}</p>
      <p>Dernier entretien : ${fmt(f.Date_entretien) || "—"} · ${x.j.fiches.length} entretien(s)</p>
      <p><button class="lien" data-voir-jeune="${esc(x.cle)}">Voir les deux suivis ›</button></p></div>`; }
  if (p && p.Aussi_MLDS) return '<div class="carte volet-mini"><h3>Volet MLDS</h3><p class="note">Ce jeune est aussi suivi en MLDS ; le détail ne vous est pas accessible.</p></div>';
  return "";
}
async function enregistrerParticipant() {
  const form = document.getElementById("form-fse"), msg = document.getElementById("msg-fse");
  const { rec, erreurs } = lireForm(form, "Participants_FSE");
  if (erreurs.length) { msg.textContent = erreurs.join(" "); return; }
  if (FICHE === "nouveau") {
    if (!rec.Nom || !rec.Prenom || !rec.Date_naissance) { msg.textContent = "Indiquez au moins le nom, le prénom et la date de naissance."; return; }
    if (!rec.BEF) { msg.textContent = "Indiquez le BEF."; return; }
    const r = await ecrire([["AddRecord", "Participants_FSE", null, rec]], "Participant créé");
    if (r) { const id = r.retValues ? r.retValues[0] : r[0]; aller("participant", { FICHE: id }); }
  } else {
    const p = IX.pfse.get(FICHE);
    const diff = Object.fromEntries(Object.entries(rec).filter(([c, v]) => JSON.stringify(v ?? null) !== JSON.stringify(p[c] ?? null) && !(v === 0 && !p[c])));
    if (!Object.keys(diff).length) { toast("Aucune modification"); return; }
    if (await ecrire([["UpdateRecord", "Participants_FSE", p.id, diff]], "Participant enregistré")) rendre();
  }
}

/* ---------- pièces justificatives */
function vueDossiers() {
  const rows = T.Participants_FSE.filter(p => p.Dossier !== "Complet").sort((a, b) => (a.Date_entree || 0) - (b.Date_entree || 0));
  const ro = !MOI.fseEcrit;
  const toutes = [...PIECES_REQ, ...PIECES_SORTIE];
  return `<div class="carte"><h3>Dossiers à compléter <small>${rows.length} participant(s)</small></h3>
    <p class="note">Cochez une pièce dès réception : l'état du dossier se met à jour. Les pièces de sortie ne sont demandées qu'après la date de sortie.</p>
    <div class="defile" style="max-height:72vh"><table class="t"><thead><tr><th>Participant</th><th>Opération</th><th>Entrée</th><th>Sortie</th>${toutes.map(x => `<th class="c">${esc(x)}</th>`).join("")}<th>État</th></tr></thead><tbody>
    ${rows.map(p => { const recu = new Set(liste(p.Pieces));
      return `<tr><td><button class="lien" data-participant="${p.id}">${esc(nomJeune(p))}</button></td><td>${esc(opCourt(p.Operation))}</td><td>${fmt(p.Date_entree)}</td><td>${fmt(p.Date_sortie)}</td>
      ${toutes.map(x => { const attendue = PIECES_REQ.includes(x) || p.Date_sortie;
        return `<td class="c">${attendue ? `<input type="checkbox" data-piece="${p.id}" value="${esc(x)}" ${recu.has(x) ? "checked" : ""} ${ro ? "disabled" : ""}>` : '<span class="vide">·</span>'}</td>`; }).join("")}
      <td>${tagDossier(p.Dossier)}</td></tr>`; }).join("") || `<tr><td colspan="${toutes.length + 5}" class="vide">Tous les dossiers sont complets.</td></tr>`}</tbody></table></div></div>`;
}

/* ---------- indicateurs */
let FI = { annee: "", bef: "", op: "" };
function vueIndicateurs() {
  const P = T.Participants_FSE;
  const rows = P.filter(p => (!FI.annee || anneeScolaire(p.Date_entree || 0) === FI.annee) && (!FI.bef || String(p.BEF) === FI.bef) && (!FI.op || String(p.Operation) === FI.op));
  const annees = [...new Set(P.map(p => p.Date_entree && anneeScolaire(p.Date_entree)).filter(Boolean))].sort().reverse();
  const tr = p => { const a = age(p.Date_naissance, p.Date_entree); return a === null ? "Non renseigné" : a < 16 ? "Moins de 16 ans" : a < 18 ? "16-17 ans" : a < 21 ? "18-20 ans" : "21 ans et plus"; };
  const sortis = rows.filter(p => p.Date_sortie);
  return `<div class="bar"><label>Année d'entrée <select id="fi-annee">${optSel("", "Toutes", FI.annee)}${annees.map(a => optSel(a, a, FI.annee)).join("")}</select></label>
    <label>BEF <select id="fi-bef">${optSel("", "Tous", FI.bef)}${befsDe(P).map(b => optSel(b.id, b.Nom, FI.bef)).join("")}</select></label>
    <label>Opération <select id="fi-op">${optSel("", "Toutes", FI.op)}${T.Operations_FSE.map(o => optSel(o.id, o.Code, FI.op)).join("")}</select></label>
    <button class="btn sec" data-export-fse>⬇ Export pour le bilan (CSV)</button></div>
  <div class="tuiles"><div class="tuile"><b>${rows.length}</b><span>entrées</span></div><div class="tuile"><b>${rows.length - sortis.length}</b><span>en cours</span></div>
    <div class="tuile"><b>${sortis.length}</b><span>sorties</span></div><div class="tuile"><b>${rows.filter(p => p.Sexe === "FILLE").length} / ${rows.filter(p => p.Sexe === "GARCON").length}</b><span>filles / garçons</span></div>
    <div class="tuile alerte"><b>${rows.filter(p => p.Dossier !== "Complet").length}</b><span>dossiers à compléter</span></div></div>
  <div class="carte"><h3>Par opération</h3><table class="t"><thead><tr><th>Opération</th><th class="n">Entrées</th><th class="n">En cours</th><th class="n">Sorties</th><th class="n">Aussi suivis en MLDS</th><th class="n">Dossiers complets</th></tr></thead><tbody>
    ${T.Operations_FSE.map(o => { const r = rows.filter(p => p.Operation === o.id); return `<tr><td>${esc(o.Code + " · " + (o.Intitule || ""))}</td><td class="n">${r.length}</td><td class="n">${r.filter(p => !p.Date_sortie).length}</td><td class="n">${r.filter(p => p.Date_sortie).length}</td><td class="n">${r.filter(p => p.Aussi_MLDS).length}</td><td class="n">${r.filter(p => p.Dossier === "Complet").length}</td></tr>`; }).join("")}</tbody></table></div>
  <div class="grille3">${barres("Situation à l'entrée", compter(rows, p => p.Situation_entree || "Non renseignée"), rows.length)}
    ${barres("Niveau de diplôme à l'entrée", compter(rows, p => p.Niveau_diplome || "Non renseigné"), rows.length)}
    ${barres("Âge à l'entrée", compter(rows, tr), rows.length)}
    ${barres("Situation à la sortie", compter(sortis, p => p.Situation_sortie || "Non renseignée"), sortis.length)}
    ${barres("Situation à 6 mois", compter(sortis, p => p.Situation_6_mois || "Pas encore renseignée"), sortis.length)}
    ${barres("Par BEF", compter(rows, p => (IX.bef.get(p.BEF) || {}).Nom || "Sans BEF"), rows.length)}</div>
  <p class="note">Ces tableaux sont une base de travail. Les indicateurs exacts du bilan FSE (communs et spécifiques) restent à caler avec le service gestionnaire.</p>`;
}
function exporterFSE() {
  const rows = VUE === "indicateurs" ? T.Participants_FSE.filter(p => (!FI.annee || anneeScolaire(p.Date_entree || 0) === FI.annee) && (!FI.bef || String(p.BEF) === FI.bef) && (!FI.op || String(p.Operation) === FI.op)) : participantsFiltres();
  exporterCSV("participants_fse.csv", [["Nom", "Prénom", "Sexe", "Né(e) le", "INE", "BEF", "Établissement", "Opération", "Entrée", "Situation à l'entrée", "Niveau de diplôme",
    "Sortie", "Situation à la sortie", "Suivi à 6 mois", "Situation à 6 mois", "Pièces reçues", "Dossier", "Aussi suivi en MLDS"],
    ...rows.map(p => [p.Nom, p.Prenom, p.Sexe, fmt(p.Date_naissance), p.INE, (IX.bef.get(p.BEF) || {}).Nom, (IX.eple.get(p.EPLE) || {}).Nom, opLib(p.Operation), fmt(p.Date_entree),
      p.Situation_entree, p.Niveau_diplome, fmt(p.Date_sortie), p.Situation_sortie, fmt(p.Date_suivi_6_mois), p.Situation_6_mois, liste(p.Pieces).join(" ; "), p.Dossier, p.Aussi_MLDS ? "oui" : ""])]);
}

/* ---------- opérations */
function vueOperations() {
  const ed = MOI.opsEcrit;
  return `<div class="carte"><h3>Opérations FSE <small>table Operations_FSE</small>${ed ? '<button class="btn sec petit" data-op="0">+ Ajouter une opération</button>' : ""}</h3>
    <p class="note">${ed ? "Les opérations sont gérées par le gestionnaire FSE." : "Liste gérée par le gestionnaire FSE."}</p>
    <table class="t"><thead><tr><th>Code</th><th>Intitulé</th><th>Début</th><th>Fin</th><th class="n">Participants</th><th class="n">En cours</th>${ed ? "<th></th>" : ""}</tr></thead><tbody>
    ${T.Operations_FSE.map(o => { const r = T.Participants_FSE.filter(p => p.Operation === o.id);
      return `<tr><td><b>${esc(o.Code || "")}</b></td><td>${esc(o.Intitule || "")}</td><td>${fmt(o.Debut)}</td><td>${fmt(o.Fin)}</td><td class="n">${r.length}</td><td class="n">${r.filter(p => !p.Date_sortie).length}</td>
      ${ed ? `<td><button class="lien" data-op="${o.id}">modifier</button></td>` : ""}</tr>`; }).join("") || '<tr><td colspan="7" class="vide">Aucune opération.</td></tr>'}</tbody></table></div>`;
}
function ouvrirOperation(id) {
  const o = id ? IX.op.get(id) : {};
  const fond = modal(`<h3>${id ? "Modifier" : "Ajouter"} une opération</h3><form class="form" id="fop">${["Code", "Intitule", "Debut", "Fin"].map(c => champ("Operations_FSE", c, o[c], false)).join("")}</form>
    <div class="pied"><span class="msg" id="fop-msg"></span><button class="btn sec" data-fermer>Annuler</button><button class="btn" id="fop-ok">Enregistrer</button></div>`);
  fond.querySelector("#fop-ok").onclick = async () => {
    const { rec } = lireForm(fond.querySelector("#fop"), "Operations_FSE");
    if (!rec.Code) { fond.querySelector("#fop-msg").textContent = "Indiquez le code de l'opération."; return; }
    if (await ecrire([id ? ["UpdateRecord", "Operations_FSE", id, rec] : ["AddRecord", "Operations_FSE", null, rec]], "Opération enregistrée")) { fond.remove(); rendre(); }
  };
}

/* ====================================================================== espace Tous */
let FT = { q: "", aff: "", bef: "" };
const pastilleMLDS = j => { if (!j) return '<span class="pastille p-vide">—</span>'; const f = j.der;
  const acc = f.Accompagnement_Academique || f.Accompagnement_Reprepa_Exam;
  return `<span class="pastille p-mlds" title="${esc(acc || "")}">MLDS${acc ? " · " + esc(acc.length > 24 ? acc.slice(0, 22) + "…" : acc) : ""} · ${!etape2(f) ? "étape 1" : !etape3(f) ? "étape 2" : "sorti"}</span>`; };
const pastilleFSE = ps => { if (!ps.length) return '<span class="pastille p-vide">—</span>'; const p = ps[0];
  const d = !p.Dossier ? "" : p.Dossier === "Complet" ? (p.Date_sortie ? "sorti" : "complet") : p.Dossier.startsWith("Suivi") ? "6 mois" : "pièces";
  return `<span class="pastille p-fse">FSE · ${esc(opCourt(p.Operation) || "?")}${d ? " · " + d : ""}${ps.length > 1 ? " +" + (ps.length - 1) : ""}</span>`; };
function tousFiltres() {
  const q = norm(FT.q);
  return TOUS.filter(x => {
    if (FT.aff === "mlds" && !(x.j && !x.p.length)) return false;
    if (FT.aff === "fse" && !(x.p.length && !x.j)) return false;
    if (FT.aff === "deux" && !(x.j && x.p.length)) return false;
    if (FT.bef && String(x.bef) !== FT.bef) return false;
    if (q && !norm([x.id.Nom, x.id.Prenom, x.id.INE, (IX.eple.get(x.id.EPLE) || {}).Nom].join(" ")).includes(q)) return false;
    return true;
  }).sort((a, b) => b.der - a.der);
}
function venn() {
  const m = TOUS.filter(x => x.j && !x.p.length).length, f = TOUS.filter(x => x.p.length && !x.j).length, d = TOUS.filter(x => x.j && x.p.length).length;
  return `<div class="carte"><h3>Recouvrement des deux bases</h3>
    <div class="venn"><i class="va"></i><i class="vb"></i>
      <button class="vn" style="left:8%" data-ft-aff="mlds"><b>${m}</b><small>MLDS seul</small></button>
      <button class="vn" style="left:41%" data-ft-aff="deux"><b>${d}</b><small>les deux</small></button>
      <button class="vn" style="left:72%" data-ft-aff="fse"><b>${f}</b><small>FSE seul</small></button></div>
    <p class="note">${TOUS.length} jeunes distincts parmi ceux que vous pouvez voir. Un jeune est reconnu par la même clé dans les deux bases (nom + prénom + date de naissance) : pas de double compte.</p></div>`;
}
function vueTous() {
  if (!MOI.espaces.mlds && !MOI.espaces.fse && !MOI.admin) return '<p class="vide">Rien à afficher.</p>';
  const sel = tousFiltres(), MAX = 300;
  return `<div class="grille"><div>
    <div class="bar"><input id="ft-q" placeholder="Nom, INE, établissement…" value="${esc(FT.q)}" style="width:230px">
      <label>Afficher <select id="ft-aff">${optSel("", "Tous les jeunes", FT.aff)}${optSel("mlds", "MLDS seulement", FT.aff)}${optSel("fse", "FSE seulement", FT.aff)}${optSel("deux", "Suivis dans les deux", FT.aff)}</select></label>
      <label>BEF <select id="ft-bef">${optSel("", "Tous", FT.bef)}${befsDe(TOUS.map(x => ({ BEF: x.bef }))).map(b => optSel(b.id, b.Nom, FT.bef)).join("")}</select></label></div>
    <div class="carte defile" style="padding:0;max-height:72vh"><table class="t"><thead><tr><th>Jeune</th><th>Établissement</th><th>Suivi MLDS</th><th>Suivi FSE</th><th>Dernière action</th></tr></thead><tbody>
    ${sel.slice(0, MAX).map(x => `<tr class="clic" data-voir-jeune="${esc(x.cle)}"><td><b>${esc(nomJeune(x.id))}</b><br><span class="note">${fmt(x.id.Date_naissance)}</span></td>
      <td>${esc((IX.eple.get(x.id.EPLE) || {}).Nom || "")}</td><td>${pastilleMLDS(x.j)}</td><td>${pastilleFSE(x.p)}</td><td>${fmt(x.der)}</td></tr>`).join("")
      || '<tr><td colspan="5" class="vide">Aucun jeune ne correspond.</td></tr>'}</tbody></table></div>
    <p class="note">${sel.length} jeune(s). « Tous » est un espace de consultation : on n'y saisit rien, chaque suivi s'ouvre dans son espace.</p></div>
  <div>${venn()}</div></div>`;
}
function vueJeune() {
  const x = TOUS.find(t => t.cle === CLE);
  if (!x) return '<p class="vide">Jeune introuvable. <button class="lien" data-nav="tous">Retour</button></p>';
  const id = x.id, ini = initiales(id), a = age(id.Date_naissance);
  const e = IX.eple.get(id.EPLE);
  const vm = x.j ? (() => { const f = x.j.der; return `<div class="form">${[
      ["Accompagnement", esc(f.Accompagnement_Academique || f.Accompagnement_Reprepa_Exam || "—")], ["Statut DGESCO", badgeStatut(f.Statut_DGESCO)],
      ["Entrée dans le dispositif", fmt(f.Date_entree_dispositif) || "—"], ["Sortie du dispositif", fmt(f.Date_sortie_dispositif) || "—"],
      ["Dernier entretien", `${fmt(f.Date_entretien) || "—"} · ${x.j.fiches.length} entretien(s)`], ["Niveau", esc(f.Niveau || "—")]].map(([l, v]) => `<label>${l}<span class="ro">${v}</span></label>`).join("")}</div>
      <p class="note">Les champs sensibles (analyse, suivi de l'élève, coordonnées) restent dans l'espace MLDS.</p>
      ${MOI.espaces.mlds ? `<div class="pied"><button class="btn" data-ouvrir-mlds="${esc(x.cle)}">Ouvrir la fiche MLDS</button></div>` : ""}`; })()
    : `<p class="vide">Pas de suivi MLDS.</p>`;
  const vf = x.p.length ? x.p.map(p => `<div class="form">${[["Opération", esc(opLib(p.Operation)) || "—"], ["Entrée", fmt(p.Date_entree) || "—"], ["Situation à l'entrée", esc(p.Situation_entree || "—")],
      ["Sortie", p.Date_sortie ? fmt(p.Date_sortie) + (p.Situation_sortie ? " · " + esc(p.Situation_sortie) : "") : "en cours"], ["Dossier", tagDossier(p.Dossier)]].map(([l, v]) => `<label>${l}<span class="ro">${v}</span></label>`).join("")}</div>
      ${MOI.espaces.fse ? `<div class="pied"><button class="btn fse" data-participant="${p.id}">Ouvrir dans l'espace FSE</button></div>` : ""}`).join('<hr class="sep-volet">')
    : `<p class="vide">Pas de suivi FSE.</p>${MOI.fseEcrit && x.j ? `<div class="pied"><button class="btn fse" data-nouveau-participant="${esc(x.cle)}">+ Ouvrir un suivi FSE</button></div>` : ""}`;
  const ev = [];
  if (x.j) x.j.fiches.forEach(f => { if (f.Date_entretien) ev.push([f.Date_entretien, "MLDS", f.Type_entretien || "Entretien"]);
    if (f.Date_entree_dispositif) ev.push([f.Date_entree_dispositif, "MLDS", "Entrée : " + (f.Accompagnement_Academique || f.Accompagnement_Reprepa_Exam || "dispositif")]);
    if (f.Date_sortie_dispositif) ev.push([f.Date_sortie_dispositif, "MLDS", "Sortie du dispositif"]); });
  if (x.j) (T.Suivi_contacts || []).filter(s => x.j.fiches.some(f => f.id === s.Fiche)).forEach(s => ev.push([s.Date, "MLDS", `${s.Evenement || "Contact"}${s.Personne_contactee ? " — " + s.Personne_contactee : ""}`]));
  x.p.forEach(p => { if (p.Date_entree) ev.push([p.Date_entree, "FSE", "Entrée dans l'opération " + opCourt(p.Operation)]);
    if (p.Date_sortie) ev.push([p.Date_sortie, "FSE", "Sortie" + (p.Situation_sortie ? " : " + p.Situation_sortie : "")]);
    if (p.Date_suivi_6_mois) ev.push([p.Date_suivi_6_mois, "FSE", "Suivi à 6 mois" + (p.Situation_6_mois ? " : " + p.Situation_6_mois : "")]); });
  ev.sort((a, b) => b[0] - a[0]);
  return `<div class="bar"><button class="btn sec petit" data-retour>‹ Retour</button></div>
  <div class="tete"><div class="av">${esc(ini || "?")}</div><div><b>${esc(nomJeune(id))}</b> ${x.j ? '<span class="pastille p-mlds">MLDS</span>' : ""} ${x.p.length ? '<span class="pastille p-fse">FSE</span>' : ""}
    <div class="meta">${[a !== null ? a + " ans" : "", id.INE ? "INE " + id.INE : "", IX.bef.get(id.BEF) ? "BEF " + IX.bef.get(id.BEF).Nom : "", e ? e.Nom + (e.Commune ? " — " + e.Commune : "") : ""].filter(Boolean).map(esc).join(" · ")}</div></div>
    <span class="act note">Une identité, deux suivis : chacun se modifie dans son espace.</span></div>
  <div class="volets"><div class="volet"><div class="vt mlds">Suivi MLDS <small>${MOI.espaces.mlds ? "votre volet" : "lecture"}</small></div><div class="vc">${vm}</div></div>
    <div class="volet"><div class="vt fse">Suivi FSE <small>${MOI.fseEcrit ? "votre volet" : "lecture"}</small></div><div class="vc">${vf}</div></div></div>
  <div class="carte"><h3>Frise commune <small>les deux suivis dans l'ordre du temps</small></h3>
    <div class="frise2">${ev.map(([d, k, l]) => `<div><span>${fmt(d)}</span><span class="pastille ${k === "MLDS" ? "p-mlds" : "p-fse"}">${k}</span><span>${esc(l)}</span></div>`).join("") || '<p class="vide">Aucun événement daté.</p>'}</div></div>`;
}
function vueEnsemble() {
  const parBef = new Map();
  TOUS.forEach(x => { const b = (IX.bef.get(x.bef) || {}).Nom || "Sans BEF"; if (!parBef.has(b)) parBef.set(b, [0, 0, 0]);
    const r = parBef.get(b); if (x.j && x.p.length) r[2]++; else if (x.j) r[0]++; else r[1]++; });
  const lignesB = [...parBef.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  const tot = lignesB.reduce((t, [, r]) => t.map((v, i) => v + r[i]), [0, 0, 0]);
  const fse = T.Participants_FSE;
  return `<div class="grille2">${venn()}
    <div class="carte"><h3>Les deux bases en chiffres</h3><table class="t"><tbody>
      <tr><td>Jeunes suivis en MLDS</td><td class="n"><b>${JEUNES.length}</b></td></tr>
      <tr><td>Participants FSE</td><td class="n"><b>${fse.length}</b></td></tr>
      <tr><td>… dont aussi suivis en MLDS</td><td class="n">${fse.filter(p => p.Aussi_MLDS).length}</td></tr>
      <tr><td>Dossiers FSE à compléter</td><td class="n">${fse.filter(p => p.Dossier && p.Dossier !== "Complet").length}</td></tr>
      <tr><td>Jeunes distincts (les deux bases)</td><td class="n"><b>${TOUS.length}</b></td></tr></tbody></table></div></div>
  <div class="carte"><h3>Par BEF</h3><table class="t"><thead><tr><th>BEF</th><th class="n">MLDS seul</th><th class="n">FSE seul</th><th class="n">Les deux</th><th class="n">Total</th></tr></thead><tbody>
    ${lignesB.map(([b, r]) => `<tr><td>${esc(b)}</td>${r.map(v => `<td class="n">${v}</td>`).join("")}<td class="n"><b>${r[0] + r[1] + r[2]}</b></td></tr>`).join("")}
    <tr class="fort"><td>Total</td>${tot.map(v => `<td class="n">${v}</td>`).join("")}<td class="n">${tot[0] + tot[1] + tot[2]}</td></tr></tbody></table>
    <p class="note">Chaque personne ne voit que les jeunes de son périmètre ; un agent MLDS ne voit du FSE que ses propres jeunes, et inversement.</p></div>`;
}

/* ====================================================================== événements des espaces */
document.addEventListener("click", async e => {
  const t = e.target.closest("[data-participant],[data-nouveau-participant],[data-enreg-participant],[data-fp],[data-export-fse],[data-op],[data-ft-aff],[data-ouvrir-mlds]");
  if (!t || t.closest(".module")) return;
  const d = t.dataset;
  if (d.participant) return aller("participant", { FICHE: Number(d.participant) });
  if (d.nouveauParticipant !== undefined) return aller("participant", { FICHE: "nouveau", CLE: d.nouveauParticipant || null });
  if ("enregParticipant" in d) return enregistrerParticipant();
  if (d.fp !== undefined) { d.fp.split("&").forEach(kv => { const [k, v] = kv.split("="); if (k) FP[k] = v || ""; }); return rendre(); }
  if ("exportFse" in d) return exporterFSE();
  if (d.op !== undefined) return ouvrirOperation(Number(d.op));
  if (d.ftAff !== undefined) { FT.aff = d.ftAff; if (VUE !== "tous") return aller("tous"); return rendre(); }
  if (d.ouvrirMlds) { const j = JEUNES.find(x => x.cle === d.ouvrirMlds); if (j) return aller("fiche", { CLE: j.cle, FICHE: j.der.id }); }
});
document.addEventListener("change", async e => {
  const t = e.target; if (t.closest(".module")) return;
  const fp = { "fp-op": "op", "fp-bef": "bef", "fp-dossier": "dossier", "fp-etat": "etat" }, fi = { "fi-annee": "annee", "fi-bef": "bef", "fi-op": "op" }, ft = { "ft-aff": "aff", "ft-bef": "bef" };
  if (fp[t.id]) { FP[fp[t.id]] = t.value; return rendre(); }
  if (fi[t.id]) { FI[fi[t.id]] = t.value; return rendre(); }
  if (ft[t.id]) { FT[ft[t.id]] = t.value; return rendre(); }
  if (t.dataset.piece) {
    const p = IX.pfse.get(Number(t.dataset.piece)); const s = new Set(liste(p.Pieces)); if (t.checked) s.add(t.value); else s.delete(t.value);
    await ecrire([["UpdateRecord", "Participants_FSE", p.id, { Pieces: s.size ? ["L", ...s] : null }]], t.checked ? "Pièce reçue" : "Pièce retirée"); return rendre();
  }
});
let minuterieE = null;
document.addEventListener("input", e => {
  const t = e.target; if (t.id !== "fp-q" && t.id !== "ft-q") return;
  clearTimeout(minuterieE); minuterieE = setTimeout(() => {
    if (t.id === "fp-q") FP.q = t.value; else FT.q = t.value;
    const pos = t.selectionStart; rendre(); const n = document.getElementById(t.id); if (n) { n.focus(); n.setSelectionRange(pos, pos); }
  }, 250);
});
