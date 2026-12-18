/* REPÈRES · suivi détaillé des jeunes (espace MLDS).
   Journal des traces (qui fait quoi, avec qui, comment), référents successifs et passations, motifs d'accompagnement,
   prochaine étape, PAFI comme jalon du fil, dispositifs hors établissement, fiches agents et transmissions.
   Tables : Journal, Referents, Passations, Motifs_jeune, Suivi_jeune (+ Dispositifs_hors, Activites_agent, Transmissions).
   Tout est facultatif : si la table Journal est absente du document, rien de ce module n'apparaît.
   Règles : on note des faits, jamais le contenu d'un soin ; les motifs « santé » et « situation familiale » sont des données
   sensibles, masquées aux lecteurs (pilotes) ; tout effectif inférieur à 5 s'affiche « < 5 » dans les comptages. */

/* ====================================================================== référentiels */
// [groupe, catégorie, types] : la catégorie sert aux filtres et aux comptages
const S_QUOI = [
  ["Prévention, suivi", "trace", ["Échange", "Prise de rendez-vous", "Rendez-vous", "Réunion", "Démarche", "Relance"]],
  ["Entretiens", "ent", ["Entretien de situation", "Entretien de suivi"]],
  ["Actions d'accompagnement", "act", ["Stage / immersion", "Mini-stage LP ou CFA", "Tutorat", "Remise à niveau", "Aménagement d'emploi du temps", "Orientation vers un partenaire", "Bilan"]],
  ["Obligation de formation", "of", ["Prise de contact OF", "Changement de réseau référent", "Exemption OF"]]];
const S_CAT = {}; S_QUOI.forEach(([, c, xs]) => xs.forEach(x => S_CAT[x] = c));
const S_CATLIB = { trace: "Traces de prévention", ent: "Entretiens", act: "Actions d'accompagnement", of: "Obligation de formation" };
const S_QUI = ["Jeune", "Mère", "Père", "Tuteur", "Établissement", "CIO", "Psy-EN", "Autre agent MLDS", "Éducateur (ASE, PJJ, prévention)", "Soin", "Mission locale", "Partenaire PSAD", "Entreprise", "Autre"];
const S_COMM = ["Téléphone", "Courriel", "SMS", "Courrier", "Présentiel", "Visioconférence", "Information partenaire"];
// fenêtre « + Trace » : les choix les plus courants d'abord (liste fixe, la même pour tous ; jamais calculée sur l'usage d'un agent)
const S_QUOI_FREQ = ["Échange", "Prise de rendez-vous", "Rendez-vous", "Relance", "Entretien de suivi", "Stage / immersion"];
const S_QUI_FREQ = ["Jeune", "Mère", "Père", "Établissement", "Psy-EN", "Mission locale"];
const S_LIEUX = ["Établissement", "CIO", "Mission locale", "Domicile", "Distanciel", "Autre"];
const S_PRESENTS = ["Élève lui-même", "Représentant légal", "CPE", "Professeur principal", "Psy-EN", "Assistant social", "Partenaire"];
const S_FAM = [["Scolarité", 0, ["Absentéisme", "Démotivation, désintérêt", "Difficultés scolaires", "Difficultés d'adaptation", "Comportement", "Exclusion, conseil de discipline"]],
  ["Orientation et parcours", 0, ["Orientation subie, projet à construire", "Rupture de contrat (CFA, apprentissage)", "Changement d'établissement, déménagement"]],
  ["Bien-être", 0, ["Estime de soi", "Harcèlement"]], ["Langue", 0, ["Allophone, maîtrise du français"]],
  ["Santé et handicap", 1, ["Santé (autre)", "Situation de handicap (MDPH)", "Addiction"]],
  ["Situation familiale et sociale", 1, ["Difficultés familiales", "Prise en charge ASE", "Suivi PJJ", "Difficultés sociales et financières"]]];
const S_SENS = new Set(S_FAM.filter(f => f[1]).flatMap(f => f[2]));
const S_MOTIFS = S_FAM.flatMap(f => f[2]);
// jours sans nouvelles avant l'alerte : 28 par défaut, réglable par l'administrateur si la table Reglages (kit) existe
const S_SEUIL_DEF = 28, S_SEUIL_CLE = "seuil_sans_nouvelles_jours";
const sSeuil = () => { const r = (T.Reglages || []).find(x => x.Cle === S_SEUIL_CLE), n = r ? parseInt(r.Valeur, 10) : NaN;
  return n >= 7 && n <= 120 ? n : S_SEUIL_DEF; };
const sSeuilLib = () => { const n = sSeuil(); return n % 7 ? n + " jours" : n / 7 === 1 ? "1 semaine" : n / 7 + " semaines"; };
const PAFI_VAL = ["PAFI", "PAFI-TDO"];

/* ====================================================================== outils */
// le suivi détaillé suit les règles de Parcours_OF (kit, regles_acces.md) : pas d'accès pour les chefs d'établissement et RDS
const SUIVI_HORS = ["Chef d'établissement", "RDS"];
const SUIVI_OK = () => !!T.Journal && !SUIVI_HORS.includes(MOI.role);
let S_AGENT_DEMO = null;
const moiAgent = () => DEMO ? S_AGENT_DEMO : (MOI.ligne && MOI.ligne.Courriel) || "administration";
const agentC = a => String(a || "").replace(/@.*/, "");
const court = s => s ? new Date(s * 1000).toLocaleDateString("fr-FR", { timeZone: "UTC", day: "2-digit", month: "2-digit" }) : "";
const sJours = s => Math.round((auj() - s) / 86400);
const masque = () => MOI.lecture;                    // pilotes : ni commentaires, ni détails, ni motifs sensibles
const ll = v => liste(v);
const enListe = a => a && a.length ? ["L", ...a] : null;
let SX = { ref: null };                                // index par jeune, reconstruit à chaque relecture des tables
function sx() {
  if (SX.ref === T.Journal) return SX;
  const par = (rows, k = "Cle_jeune") => { const m = new Map(); (rows || []).forEach(r => { if (!m.has(r[k])) m.set(r[k], []); m.get(r[k]).push(r); }); return m; };
  SX = { ref: T.Journal, jr: par(T.Journal), ref_: par(T.Referents), pas: par(T.Passations), mot: par(T.Motifs_jeune), sj: new Map((T.Suivi_jeune || []).map(r => [r.Cle_jeune, r])) };
  SX.ref_.forEach(l => l.sort((a, b) => a.Du - b.Du));
  return SX;
}
const journalDe = j => (sx().jr.get(j.cle) || []).slice().sort((a, b) => b.Date - a.Date || b.id - a.id);
const referentsDe = j => sx().ref_.get(j.cle) || [];
const referentDe = j => { const r = referentsDe(j); return r.length ? r[r.length - 1].Agent : ""; };
const motifsDe = j => sx().mot.get(j.cle) || [];
const principalDe = j => (motifsDe(j).find(m => m.Principal) || {}).Motif || "";
const sjDe = j => sx().sj.get(j.cle) || null;
const pafiDe = j => { const f = j.fiches.find(x => PAFI_VAL.includes(x.Accompagnement_Academique)); if (!f) return null; const s = sjDe(j) || {};
  return { debut: f.Date_entree_dispositif || f.Date_entretien, val: f.Accompagnement_Academique, type: s.Pafi_type || "", structure: s.Pafi_structure || "" }; };
const legere = j => j.fiches.every(f => !f.Date_entretien);
const actif = j => !etape3(j.der) && j.der.Annee_scolaire === anneeScolaire(auj());   // en cours : entretien de l'année, pas de sortie
const sDerniere = j => { const e = journalDe(j)[0]; return Math.max(e ? e.Date : 0, ...j.fiches.map(f => f.Date_entretien || 0)) || 0; };
const pilule = (x, on) => `<button type="button" class="pilule ${on ? "on" : ""}" aria-pressed="${on ? "true" : "false"}" data-val="${esc(x)}">${esc(x)}</button>`;
function pills(g, xs, on, multi, label) {
  return `<div class="pilules pil-s" role="group"${label ? ` aria-label="${esc(label)}"` : ""} data-sgroup="${g}" data-multi="${multi ? 1 : 0}">` + xs.map(x => pilule(x, on.includes(x))).join("") + "</div>";
}
// les choix courants, puis « Toutes les… » qui déplie le reste (groupé ou non) ; un choix déplié reste visible
function pillsFreq(g, freq, groupes, multi, label, plus) {
  const reste = groupes.map(([t, xs]) => [t, xs.filter(x => !freq.includes(x))]).filter(([, xs]) => xs.length);
  return `<div class="pilules pil-s" role="group" aria-label="${esc(label)}" data-sgroup="${g}" data-multi="${multi ? 1 : 0}">${freq.map(x => pilule(x, false)).join("")}
    <button type="button" class="lien plus-b" data-plus aria-expanded="false">${plus} ▾</button>
    <div class="plus-z" hidden>${reste.map(([t, xs]) => (t ? `<div class="sous">${esc(t)}</div>` : "") + xs.map(x => pilule(x, false)).join("")).join("")}</div></div>`;
}
const lirePills = (r, g) => [...r.querySelectorAll(`[data-sgroup="${g}"] .pilule.on`)].map(b => b.dataset.val);
function sBarres(L, petits) {
  const mx = Math.max(1, ...L.map(x => x[1]));
  return L.map(([a, n]) => { const s = S_SENS.has(a), m = petits && n < 5;
    return `<div class="compte ${s ? "s" : ""}"><span>${s ? "🔒 " : ""}${esc(a)}</span><span class="b" style="width:${(m ? 2 : n) / mx * 100}%"></span><span class="n">${m ? "&lt; 5" : n}</span></div>`; }).join("") || '<p class="vide">—</p>';
}
const compterPar = (rows, f) => { const o = {}; rows.forEach(r => [].concat(f(r)).filter(Boolean).forEach(k => o[k] = (o[k] || 0) + 1)); return Object.entries(o).sort((a, b) => b[1] - a[1]); };

/* ====================================================================== en-tête, navigation */
function majSuivi() {
  const b = document.getElementById("btn-trace");
  if (!b) return;
  b.hidden = !(SUIVI_OK() && ESP === "mlds" && !MOI.lecture);
  const j = VUE === "fiche" && CLE ? JEUNES.find(x => x.cle === CLE) : null;   // sur une fiche, la trace est pour ce jeune
  b.textContent = j ? "+ Trace · " + nomJeune(j.der) : "+ Trace";
  b.title = j ? "Nouvelle trace pour " + nomJeune(j.der) : "Nouvelle trace (choisir le ou les jeunes)";
}
function chipsMotifs(j) {
  const ms = motifsDe(j), pr = principalDe(j), nbS = ms.filter(m => S_SENS.has(m.Motif)).length;
  const c = ms.filter(m => !(masque() && S_SENS.has(m.Motif))).sort((a, b) => (b.Motif === pr) - (a.Motif === pr))
    .map(m => `<span class="mchip ${m.Motif === pr ? "pr" : S_SENS.has(m.Motif) ? "s" : ""}">${m.Motif === pr ? "★ " : S_SENS.has(m.Motif) ? "🔒 " : ""}${esc(m.Motif)}</span>`);
  if (masque() && nbS) c.push(`<span class="mchip m">🔒 ${nbS} motif(s) sensible(s), masqué(s)</span>`);
  const p = pafiDe(j);
  return `<div class="mchips">${p ? `<span class="tag t-hors">${esc(p.val)} depuis le ${court(p.debut)}</span>` : legere(j) ? '<span class="tag t-leg">fiche légère</span>' : ""}${c.join("")}</div>`;
}
function boutonsSuivi(j) {
  if (MOI.lecture) return "";
  const p = pafiDe(j), acc = j.der.Accompagnement_Academique;
  // « + Trace » est le bouton jaune de l'en-tête, qui reprend ce jeune ; ici, le jalon PAFI, les motifs et le reste dans un menu
  return `${p ? "" : `<button class="btn" data-s-pafi ${acc ? `disabled title="L'entretien en cours a déjà un accompagnement (${esc(acc)}) : saisir un nouvel entretien"` : ""}>Formaliser un PAFI</button>`}
    <button class="btn sec" data-s-motifs>Motifs</button>
    <details class="menu"><summary class="btn sec">Autres actions ▾</summary><div class="menu-l">
      <button type="button" data-s-dispo="${esc(j.cle)}">+ Dispositif hors établissement</button><button type="button" data-s-transmettre>Transmettre à un agent</button>
      <button type="button" data-s-passation>Changer de référent</button><button type="button" onclick="print()">Imprimer la fiche</button></div></details>`;
}

/* ====================================================================== fil du suivi (onglet de la fiche) */
let S_FILTRE = "tout";
function evJournal(e) {
  const c = S_CAT[e.Quoi] || "trace", m = masque(), qui = ll(e.Qui), pres = ll(e.Presents);
  const det = !m && (e.Lieu || pres.length || e.Situation || e.Projet || e.RGPD) ? `<div class="c">${[e.Lieu && "Lieu : " + esc(e.Lieu), pres.length && "Présents : " + pres.map(esc).join(", "),
    e.Situation && "Situation : " + esc(e.Situation), e.Projet && "Projet : " + esc(e.Projet), e.RGPD && "Consentement RGPD : " + esc(e.RGPD)].filter(Boolean).join(" · ")}</div>` : "";
  const nb = e.Groupe ? (T.Journal || []).filter(x => x.Groupe === e.Groupe).length : 1;
  return { d: e.Date, f: c, h: `<div class="ev ${c === "of" ? "trace" : c}"><div class="h">${court(e.Date)} · ${sAg(e.Agent)}${e.Source ? ' · <span title="repris du suivi des contacts">suivi des contacts</span>' : ""}</div>
    <b>${esc(e.Quoi)}</b>${c === "of" ? ' <span class="tag t-ofc">OF</span>' : ""}${nb > 1 ? ` <span class="tag t-gris">${nb} jeunes</span>` : ""}<span class="note">${qui.length ? " · " + qui.map(esc).join(", ") : ""}${e.Comment ? " · " + esc(e.Comment).toLowerCase() : ""}</span>
    ${e.Texte && !m ? `<div class="c">${esc(e.Texte)}</div>` : ""}${det}</div>` };
}
function itemsFil(j) {
  const it = journalDe(j).map(evJournal);
  j.fiches.filter(f => f.Date_entretien).forEach(f => it.push({ d: f.Date_entretien, f: "ent", h: `<div class="ev ent"><div class="h">${court(f.Date_entretien)} · ${esc(f.Entretien_realise_par || "")} · fiche EDS/EDP</div>
    <b>① ${esc(f.Type_entretien || "Entretien EDS/EDP")}</b><span class="note">${f.Accompagnement_Academique ? " · accompagnement : " + esc(f.Accompagnement_Academique) : ""}</span>
    <div class="c"><button class="lien" data-choisir-fiche="${f.id}" data-s-ouvrir-entretien>ouvrir la fiche de cet entretien</button></div></div>` }));
  (T.Scolarite || []).filter(s => j.fiches.some(f => f.id === s.Fiche) && s.Du).forEach(s => { const e = IX.eple.get(s.EPLE);
    it.push({ d: s.Du, f: "scol", h: `<div class="ev scol"><div class="h">${court(s.Du)} · scolarité</div><b>🏫 ${esc(s.Type || "Établissement")}${e ? " · " + esc(e.Nom) : ""}</b><span class="note">${(IX.niv.get(s.Classe) || {}).Nom ? " · " + esc(IX.niv.get(s.Classe).Nom) : ""}${s.Au ? " · jusqu'au " + fmt(s.Au) : " · en cours"}</span></div>` }); });
  (T.Parcours_OF || []).filter(s => j.fiches.some(f => f.id === s.Fiche) && s.Date_entree).forEach(s =>
    it.push({ d: s.Date_entree, f: "of", h: `<div class="ev trace"><div class="h">${court(s.Date_entree)} · parcours OF</div><b>Entrée : ${esc(s.Rubrique || "")}</b> <span class="tag t-ofc">OF</span>${s.Precision ? `<div class="c">${esc(s.Precision)}</div>` : ""}</div>` }));
  dispositifsDe(j).forEach(d => it.push({ d: d.Du, f: "dispo", h: dispoHTML(d) }));
  (T.Activites_agent || []).filter(x => ll(x.Jeunes).includes(j.cle)).forEach(x => it.push({ d: x.Date, f: "act", h: `<div class="ev hors"><div class="h">${court(x.Date)} · ${sAg(x.Agent)}</div><b>📌 ${esc(x.Type)}</b><span class="note"> · activité de l'agent rattachée à ce jeune</span></div>` }));
  transDe(j).forEach(x => it.push({ d: x.Date, f: "msg", h: `<div class="ev transm"><div class="h">${court(x.Date)} · ${sAg(x.De)} → ${sAg(x.A)}</div><b>✉ Transmission</b>${x.Lu ? "" : ' <span class="tag t-of">non lue</span>'}${masque() ? "" : `<div class="c">${esc(x.Texte || "")}</div>`}</div>` }));
  const p = pafiDe(j); if (p) it.push({ d: p.debut, f: "*", k: 2, h: `<div class="jalon">● ${esc(p.val)} formalisé le ${fmt(p.debut)}${p.type ? " · " + esc(p.type) : ""}${p.structure ? " · " + esc(p.structure) : ""}</div>` });
  if (j.der.Date_sortie_dispositif) it.push({ d: j.der.Date_sortie_dispositif, f: "*", k: 2, h: `<div class="jalon sortie">● Sortie du dispositif le ${fmt(j.der.Date_sortie_dispositif)}</div>` });
  return it;
}
function ongletFil(j) {
  const refs = referentsDe(j).slice().reverse(), m = masque();
  const tout = itemsFil(j), it = tout.filter(x => S_FILTRE === "tout" || x.f === S_FILTRE || x.f === "*");
  const pas = sx().pas.get(j.cle) || [];
  let fil = "";
  const bloc = (lo, hi) => { const l = it.filter(x => x.d >= lo && x.d < hi);
    pas.filter(p => p.Date >= lo && p.Date < hi).forEach(p => l.push({ d: p.Date, k: 0, h: `<div class="passnote"><b>Note de passation · ${fmt(p.Date)} · de ${sAg(p.De)} à ${sAg(p.A)}</b>${m ? "" :
      `<br>${esc(p.Ou || "")}${p.En_cours ? " En cours : " + esc(p.En_cours) : ""}${p.Contacts ? " Contacts : " + esc(p.Contacts) : ""}`}</div>` }));
    l.sort((a, b) => b.d - a.d || (b.k ?? 1) - (a.k ?? 1)); return l.map(x => x.h).join("") || '<p class="note">Rien sur cette période.</p>'; };
  if (!refs.length) fil = bloc(-Infinity, Infinity);
  refs.forEach((r, i) => {
    fil += `<div class="periode ${i ? "anc" : ""}"><span class="rond">${esc(agentC(r.Agent).slice(0, 2).toUpperCase())}</span><span>${i ? "Référent précédent" : "Référent actuel"} : ${sAg(r.Agent)} · ${i ? `${court(r.Du)} → ${court(refs[i - 1].Du)}` : "depuis le " + fmt(r.Du)}</span></div>`;
    fil += bloc(i === refs.length - 1 ? -Infinity : r.Du, i === 0 ? Infinity : refs[i - 1].Du);
  });
  const jr = journalDe(j), nb = c => jr.filter(e => (S_CAT[e.Quoi] || "trace") === c).length, p = pafiDe(j);
  const amont = p ? jr.filter(e => e.Date < p.debut).length : 0;
  const s = sjDe(j) || {}, ms = motifsDe(j), pr = principalDe(j), nbS = ms.filter(x => S_SENS.has(x.Motif)).length;
  const qui = compterPar(jr, e => ll(e.Qui)), mx = qui.length ? qui[0][1] : 1;
  const filtres = [["tout", "Tout"], ["trace", "Traces"], ["ent", "Entretiens"], ["act", "Actions"], ["of", "OF"], ["dispo", "Hors établissement"], ["msg", "Transmissions"], ["scol", "Scolarité"]];
  return `<div class="grille"><div>
    <div class="bar defile-x">${filtres.map(([k, l]) => `<button class="pilule ${S_FILTRE === k ? "on" : ""}" aria-pressed="${S_FILTRE === k}" data-s-filtre="${k}">${l}</button>`).join("")}<span class="note" style="margin-left:auto">${tout.length} éléments, du plus récent au plus ancien</span></div>
    ${m ? '<p class="avert">Lecture : commentaires, détails d\'entretien et motifs sensibles masqués.</p>' : ""}
    <div class="fil">${fil}</div>
    <p class="note" style="margin-top:12px">Le fil reprend le journal, les entretiens EDS/EDP, la scolarité et le parcours OF. Le détail de la scolarité est dans l'onglet « Parcours ».</p></div>
  <div>
    <div class="carte etape"><h3>Prochaine étape ${MOI.lecture ? "" : '<button class="lien" data-s-etape>modifier</button>'}</h3>${s.Etape ? `<b>${esc(s.Etape)}</b><div class="note">prévue le ${fmt(s.Etape_date)}${s.Etape_date && s.Etape_date < auj() ? ' · <span class="tag t-retard">⚠ dépassée</span>' : ""}</div>` : '<span class="vide">Aucune</span>'}</div>
    <div class="carte"><h3>Le suivi en chiffres</h3><div class="mini"><div><b>${nb("trace")}</b><span>traces de prévention</span></div><div><b>${nb("ent") + j.fiches.filter(f => f.Date_entretien).length}</b><span>entretiens</span></div>
      <div><b>${nb("act")}</b><span>actions d'accompagnement</span></div><div><b>${nb("of")}</b><span>événements OF</span></div></div>
      ${p ? `<p class="note">${amont} élément(s) avant le PAFI (travail amont) · ${jr.length - amont} depuis</p>` : ""}</div>
    <div class="carte"><h3>Motifs d'accompagnement ${MOI.lecture ? "" : '<button class="lien" data-s-motifs>modifier</button>'}</h3>${ms.length ? ms.slice().sort((a, b) => a.Date - b.Date).map(x => m && S_SENS.has(x.Motif) ? "" :
      `<div class="mhist"><b>${x.Motif === pr ? "★ " : ""}${S_SENS.has(x.Motif) ? "🔒 " : ""}${esc(x.Motif)}</b><span>${court(x.Date)} · ${esc(agentC(x.Agent))}</span></div>`).join("") +
      (m && nbS ? `<div class="mhist"><b style="color:var(--gris)">🔒 ${nbS} motif(s) sensible(s)</b><span>référent seulement</span></div>` : "") : '<span class="vide">Aucun</span>'}</div>
    ${dispositifsDe(j).length ? `<div class="carte"><h3>Hors établissement ${MOI.lecture ? "" : `<button class="lien" data-s-dispo="${esc(j.cle)}">ajouter</button>`}</h3>${dispositifsDe(j).map(d => `<div class="mhist"><b>${esc(d.Dispositif)}</b><span>${esc(d.Structure || "")} · ${court(d.Du)}${d.Au ? " → " + court(d.Au) : ""} · ${esc(d.Statut || "")}</span></div>`).join("")}</div>` : ""}
    <div class="carte"><h3>Agents intervenus</h3>${compterPar(jr, e => e.Agent).map(([a, n]) => `<div class="ref"><b>${sAg(a)}</b><span>${n} élément${n > 1 ? "s" : ""}${a === referentDe(j) ? " · référent" : ""}</span></div>`).join("") || '<span class="vide">—</span>'}</div>
    <div class="carte"><h3>Référents successifs</h3>${refs.map((r, i) => `<div class="ref"><b>${sAg(r.Agent)}</b><span>${i ? `${court(r.Du)} → ${court(refs[i - 1].Du)}` : "depuis le " + fmt(r.Du)}</span></div>`).join("") || '<span class="vide">Non désigné</span>'}</div>
    <div class="carte"><h3>Avec qui</h3>${qui.map(([q, n]) => `<div class="compte"><span>${esc(q)}</span><span class="b" style="width:${n / mx * 100}%"></span><span class="n">${n}</span></div>`).join("") || '<span class="vide">—</span>'}</div>
  </div></div>`;
}

/* ====================================================================== suivi des jeunes (liste avec alertes) */
let SF = { perim: "mes", bef: "", sortis: false, q: "" };
function vueSuivi() {
  const moi = moiAgent(), q = norm(SF.q);
  const sel = JEUNES.filter(j => (SF.sortis || actif(j)) && (SF.perim === "tous" || referentDe(j) === moi) && (!SF.bef || String(j.der.BEF) === SF.bef)
      && (!q || norm(nomJeune(j.der) + " " + (j.der.EPLE_Nom_Texte || "")).includes(q)))
    .map(j => ({ j, d: sDerniere(j) })).sort((a, b) => a.d - b.d);
  const S_SEUIL = sSeuil();
  const sans = sel.filter(x => actif(x.j) && (!x.d || sJours(x.d) > S_SEUIL)).length;
  const dep = sel.filter(x => { const s = sjDe(x.j); return s && s.Etape && s.Etape_date && s.Etape_date < auj(); }).length;
  const t90 = sel.reduce((n, x) => n + journalDe(x.j).filter(e => sJours(e.Date) <= 90).length, 0);
  const befs = [...IX.bef.values()].sort((a, b) => a.Nom.localeCompare(b.Nom)), MAX = 300;
  return `<div class="bar"><span class="pilules" style="margin:0">${[["mes", `Mes jeunes${DEMO ? " (" + agentC(moi) + ")" : ""}`], ["tous", "Tous"]].map(([k, l]) => `<button class="pilule ${SF.perim === k ? "on" : ""}" aria-pressed="${SF.perim === k}" data-s-perim="${k}">${esc(l)}</button>`).join("")}</span>
    <input id="s-q" placeholder="Nom, établissement…" value="${esc(SF.q)}" style="width:200px">
    <label>BEF <select id="s-bef"><option value="">Tous</option>${befs.map(b => `<option value="${b.id}" ${SF.bef === String(b.id) ? "selected" : ""}>${esc(b.Nom)}</option>`).join("")}</select></label>
    <label><input type="checkbox" id="s-sortis" ${SF.sortis ? "checked" : ""}> avec les jeunes sortis</label>
    ${MOI.lecture ? "" : '<span style="margin-left:auto;display:flex;gap:8px;flex-wrap:wrap"><button class="btn sec" data-s-legere>+ Jeune sans fiche</button></span>'}</div>
  <div class="tuiles"><div class="tuile"><b>${sel.length}</b><span>jeunes${SF.sortis ? "" : " en cours de suivi"}</span></div>
    <div class="tuile ${sans ? "alerte" : ""}"><b>${sans}</b><span>sans nouvelles depuis plus de ${sSeuilLib()}</span></div>
    <div class="tuile ${dep ? "alerte" : ""}"><b>${dep}</b><span>prochaine étape dépassée</span></div><div class="tuile"><b>${t90}</b><span>traces sur 90 jours</span></div></div>
  <div class="carte defile" style="padding:0;max-height:70vh"><table class="t"><thead><tr><th>Jeune</th><th>BEF</th><th>Référent</th><th>Dispositif</th><th>Dernière trace</th><th class="n">Depuis</th><th>Prochaine étape</th>${MOI.lecture ? "" : "<th></th>"}</tr></thead><tbody>
  ${(() => {   // trois groupes : sans nouvelles depuis longtemps, étape dépassée, à jour ; on parle du jeune, jamais de l'agent
    const lignes = sel.slice(0, MAX).map(x => { const n = x.d ? sJours(x.d) : null, s = sjDe(x.j);
      return { ...x, n, al: actif(x.j) && (n === null || n > S_SEUIL), ed: !!(s && s.Etape && s.Etape_date && s.Etape_date < auj()) }; });
    const G = [["Sans nouvelles depuis plus de " + sSeuilLib(), lignes.filter(x => x.al)], ["Prochaine étape dépassée", lignes.filter(x => !x.al && x.ed)], ["À jour", lignes.filter(x => !x.al && !x.ed)]];
    return G.filter(([, xs]) => xs.length).map(([t, xs], i) => `<tr class="grp-t ${i < 2 && t !== "À jour" ? "alerte" : ""}"><th colspan="8">${t} · ${xs.length}</th></tr>` + xs.map(({ j, d, n, al, ed }) => { const s = sjDe(j), p = pafiDe(j);
    return `<tr class="clic${al || ed ? " a-relancer" : ""}" data-jeune="${esc(j.cle)}"><td style="white-space:nowrap"><b>${esc(nomJeune(j.der))}</b>${actif(j) ? "" : ' <span class="tag t-gris">sorti</span>'}</td><td>${esc(j.der.BEF_Nom || "")}</td><td>${esc(agentC(referentDe(j))) || '<span class="vide">—</span>'}</td>
      <td>${p ? `<span class="tag t-hors">${esc(p.val)}</span>` : legere(j) ? '<span class="tag t-leg">fiche légère</span>' : j.der.Accompagnement_Academique ? `<span class="tag t-gris">${esc(j.der.Accompagnement_Academique)}</span>` : '<span class="tag t-gris">suivi</span>'}</td>
      <td>${d ? fmt(d) : "—"}</td><td class="n">${n === null ? "—" : al ? `<span class="tag t-retard">${n} j</span>` : n + " j"}</td>
      <td>${s && s.Etape ? `${esc(s.Etape)} · ${court(s.Etape_date)}${ed ? ' <span class="tag t-retard">⚠ dépassée</span>' : ""}` : '<span class="vide">—</span>'}</td>
      ${MOI.lecture ? "" : `<td><button class="btn petit sec survol" data-s-trace="${esc(j.cle)}" aria-label="+ trace pour ${esc(nomJeune(j.der))}">+ trace</button></td>`}</tr>`; }).join("")).join(""); })() || '<tr><td colspan="8" class="vide">Aucun jeune.</td></tr>'}</tbody></table></div>
  <p class="note">Dans chaque groupe, les jeunes sans nouvelles depuis le plus longtemps en premier. Alerte au-delà de ${S_SEUIL} jours${PRESENT.has("Reglages") ? " (réglable par l'administrateur)" : ""}. ${sel.length > MAX ? `${MAX} premiers affichés.` : ""}
    <button class="lien" data-nav="fiches">Toutes les fiches ›</button></p>`;
}

/* ====================================================================== comptage : traces et motifs */

let SC = { bef: "", annee: "" };
function vueComptageSuivi() {
  const an = SC.annee || anneeScolaire(auj()), parCle = new Map(JEUNES.map(j => [j.cle, j]));
  const dansPerim = c => { const j = parCle.get(c); return j && (!SC.bef || String(j.der.BEF) === SC.bef); };
  const ev = (T.Journal || []).filter(e => anneeScolaire(e.Date) === an && dansPerim(e.Cle_jeune));
  const jeunes = JEUNES.filter(j => (!SC.bef || String(j.der.BEF) === SC.bef) && (ev.some(e => e.Cle_jeune === j.cle) || j.fiches.some(f => f.Annee_scolaire === an)));
  const avec = jeunes.filter(j => motifsDe(j).length), pc = n => avec.length ? Math.round(n / avec.length * 100) : 0;
  const dist = [1, 2, 3, 4].map(k => avec.filter(j => k < 4 ? motifsDe(j).length === k : motifsDe(j).length >= 4).length);
  const pafis = jeunes.map(j => ({ j, p: pafiDe(j) })).filter(x => x.p), amont = pafis.map(x => journalDe(x.j).filter(e => e.Date < x.p.debut).length);
  const annees = [...new Set([anneeScolaire(auj()), ...(T.Journal || []).map(e => anneeScolaire(e.Date))])].sort().reverse();
  const befs = [...IX.bef.values()].sort((a, b) => a.Nom.localeCompare(b.Nom)), cols = ["#8fb6e0", "#4f8fd0", "#2a6db5", "#16537F"];
  return `<div class="bar"><label>Année <select id="sc-annee">${annees.map(a => `<option ${a === an ? "selected" : ""}>${a}</option>`).join("")}</select></label>
    <label>BEF <select id="sc-bef"><option value="">Tous</option>${befs.map(b => `<option value="${b.id}" ${SC.bef === String(b.id) ? "selected" : ""}>${esc(b.Nom)}</option>`).join("")}</select></label>
    <button class="btn sec" data-s-export style="margin-left:auto">⤓ Exporter les traces (CSV)</button></div>
  <div class="tuiles"><div class="tuile"><b>${ev.length}</b><span>éléments pointés</span></div><div class="tuile"><b>${jeunes.length}</b><span>jeunes</span></div>
    <div class="tuile"><b>${jeunes.length ? (ev.length / jeunes.length).toFixed(1).replace(".", ",") : "—"}</b><span>éléments par jeune en moyenne</span></div>
    <div class="tuile"><b>${amont.length ? (amont.reduce((a, b) => a + b, 0) / amont.length).toFixed(1).replace(".", ",") : "—"}</b><span>éléments avant un PAFI, en moyenne (${amont.length} PAFI)</span></div>
    <div class="tuile"><b>${pc(dist[2] + dist[3])} %</b><span>cumulent 3 motifs ou plus</span></div></div>
  <div class="carte"><h3>Cumul des difficultés <small>nombre de motifs par jeune</small></h3><div class="dist">${dist.map((n, i) => n ? `<div style="width:${pc(n)}%;background:${cols[i]}">${i < 3 ? i + 1 : "4+"} · ${pc(n)} %</div>` : "").join("") || '<span class="vide">—</span>'}</div></div>
  <div class="grille2"><div class="carte"><h3>Par catégorie</h3>${sBarres(Object.keys(S_CATLIB).map(c => [S_CATLIB[c], ev.filter(e => (S_CAT[e.Quoi] || "trace") === c).length]))}</div>
    <div class="carte"><h3>Avec qui <small>un élément à deux interlocuteurs compte pour chacun</small></h3>${sBarres(compterPar(ev, e => ll(e.Qui)))}</div>
    <div class="carte"><h3>Par type</h3>${sBarres(compterPar(ev, e => e.Quoi))}</div>
    <div class="carte"><h3>Par agent</h3>${sBarres(compterPar(ev, e => agentC(e.Agent)))}</div>
    <div class="carte"><h3>Motif principal <small>chaque jeune compté une fois</small></h3>${sBarres(compterPar(avec, j => principalDe(j)), true)}</div>
    <div class="carte"><h3>Tous les motifs cochés <small>un jeune compte pour chacun de ses motifs</small></h3>${sBarres(compterPar(avec, j => motifsDe(j).map(m => m.Motif)), true)}</div></div>
  <p class="note">Tout effectif de motifs inférieur à 5 s'affiche « &lt; 5 » pour qu'on ne puisse pas reconnaître un jeune.</p>`;
}

/* ====================================================================== fenêtres de saisie */
function ouvrirTrace(cle) {
  let choisis = cle ? [cle] : (VUE === "fiche" && CLE ? [CLE] : []);
  const fond = modal(`<h3>+ Trace</h3><p class="note" style="margin:-6px 0 12px">Trois clics : quoi, avec qui, comment. Le texte est facultatif.</p>
    <div class="lbl">Jeune(s) concerné(s)</div><div class="srch" id="t-chips"></div><div class="sugg" id="t-sugg" hidden></div>
    <div class="grp"><span>Quoi</span>${pillsFreq("quoi", S_QUOI_FREQ, S_QUOI.map(([g, , xs]) => [g, xs]), 0, "Quoi", "Toutes les actions")}</div>
    <div class="grp"><span>Avec qui</span>${pillsFreq("qui", S_QUI_FREQ, [["", S_QUI]], 1, "Avec qui", "Autres interlocuteurs")}</div>
    <div class="grp"><span>Comment</span>${pills("comm", S_COMM, [], 0, "Comment")}</div>
    <div class="ligne-form"><label>Date<input type="date" id="t-date" value="${iso(auj())}"></label><label style="flex:1;min-width:200px">Commentaire (facultatif, factuel)<input id="t-txt"></label></div>
    <details class="det" id="t-det"><summary>Détails de l'entretien (lieu, présents, situation, projet…)</summary><div class="form" style="margin-top:10px">
      <label>Lieu<select id="t-lieu"><option></option>${S_LIEUX.map(x => `<option>${x}</option>`).join("")}</select></label>
      <label class="large">Personnes présentes${pills("pres", S_PRESENTS, [], 1, "Personnes présentes")}</label><label class="large">Situation constatée<textarea id="t-sit"></textarea></label>
      <label class="large">Projet du jeune<textarea id="t-proj"></textarea></label><label>Consentement RGPD recueilli<select id="t-rgpd"><option></option><option>Oui</option><option>Non</option></select></label></div></details>
    <div class="avert" style="margin-top:12px">« Soin » et « Exemption OF » : on note seulement le fait, jamais le contenu ni la nature du soin.</div>
    <div class="pied"><span class="msg" id="t-msg"></span><button class="btn sec" data-fermer>Annuler</button><button class="btn" id="t-ok">Enregistrer</button></div>`);
  const chips = () => { fond.querySelector("#t-chips").innerHTML = choisis.map(c => { const j = JEUNES.find(x => x.cle === c); return `<span class="chip">${esc(j ? nomJeune(j.der) : "?")} <button type="button" class="lien" data-retire="${esc(c)}">✕</button></span>`; }).join("") + '<input id="t-q" placeholder="nom du jeune…" autocomplete="off">';
    fond.querySelector("#t-ok").textContent = choisis.length > 1 ? `Enregistrer pour ${choisis.length} jeunes` : "Enregistrer"; fond.querySelector("#t-q").focus(); };
  chips();
  fond.addEventListener("input", e => { if (e.target.id !== "t-q") return; const q = norm(e.target.value), s = fond.querySelector("#t-sugg");
    const r = q.length < 2 ? [] : JEUNES.filter(j => !choisis.includes(j.cle) && norm(nomJeune(j.der)).includes(q)).slice(0, 8);
    s.hidden = !r.length; s.innerHTML = r.map(j => `<div data-ajoute="${esc(j.cle)}">${esc(nomJeune(j.der))} · ${esc(j.der.BEF_Nom || "")} · ${esc(j.der.EPLE_Nom_Texte || "")}</div>`).join(""); });
  fond.addEventListener("click", e => { const a = e.target.closest("[data-ajoute]"), r = e.target.closest("[data-retire]");
    if (a) { choisis.push(a.dataset.ajoute); fond.querySelector("#t-sugg").hidden = true; chips(); }
    if (r) { choisis = choisis.filter(x => x !== r.dataset.retire); chips(); }
    const p = e.target.closest('[data-sgroup="quoi"] .pilule'); if (p) setTimeout(() => fond.querySelector("#t-det").open = S_CAT[p.dataset.val] === "ent" && p.classList.contains("on")); });
  fond.querySelector("#t-ok").onclick = async () => {
    const quoi = lirePills(fond, "quoi")[0], msg = fond.querySelector("#t-msg"), g = id => fond.querySelector(id).value.trim();
    if (!choisis.length) return msg.textContent = "Choisissez au moins un jeune.";
    if (!quoi) return msg.textContent = "Choisissez « quoi ».";
    const det = fond.querySelector("#t-det").open, groupe = choisis.length > 1 ? "g" + Date.now() : null;
    const acts = choisis.map(c => { const j = JEUNES.find(x => x.cle === c); return ["AddRecord", "Journal", null, { Cle_jeune: c, Fiche: j ? j.der.id : 0, Groupe: groupe,
      Date: versDate(g("#t-date")) || auj(), Quoi: quoi, Qui: enListe(lirePills(fond, "qui")), Comment: lirePills(fond, "comm")[0] || null, Texte: g("#t-txt") || null,
      Lieu: det ? g("#t-lieu") || null : null, Presents: det ? enListe(lirePills(fond, "pres")) : null, Situation: det ? g("#t-sit") || null : null,
      Projet: det ? g("#t-proj") || null : null, RGPD: det ? g("#t-rgpd") || null : null, Agent: moiAgent() }]; });
    if (await ecrire(acts, `Trace enregistrée${choisis.length > 1 ? ` pour ${choisis.length} jeunes` : ""}`)) { fond.remove(); rendre(); }
  };
}
function formMotifs(j) {
  const on = motifsDe(j).map(m => m.Motif), pr = principalDe(j);
  return S_FAM.map(([fam, s, xs]) => `<div class="fam ${s ? "sens" : ""}"><h5>${fam}${s ? ' <span class="cad">🔒 donnée sensible</span>' : ""}</h5>${pills("mot", xs, on, 1)}</div>`).join("") +
    `<div class="ligne-form"><label>Motif principal ★<select id="m-pr"><option></option>${S_MOTIFS.map(m => `<option ${pr === m ? "selected" : ""}>${m}</option>`).join("")}</select></label><span class="note" style="flex:1">Pas de texte libre sur les motifs.</span></div>`;
}
function actionsMotifs(fond, j, msg) {
  const ms = [...new Set(lirePills(fond, "mot"))], pr = fond.querySelector("#m-pr").value || ms[0];
  if (ms.length && !ms.includes(pr)) { msg.textContent = "Le motif principal doit faire partie des motifs cochés."; return null; }
  const anc = motifsDe(j), a = [];
  anc.filter(m => !ms.includes(m.Motif)).forEach(m => a.push(["RemoveRecord", "Motifs_jeune", m.id]));
  anc.filter(m => ms.includes(m.Motif) && !!m.Principal !== (m.Motif === pr)).forEach(m => a.push(["UpdateRecord", "Motifs_jeune", m.id, { Principal: m.Motif === pr }]));
  ms.filter(m => !anc.some(x => x.Motif === m)).forEach(m => a.push(["AddRecord", "Motifs_jeune", null, { Cle_jeune: j.cle, Fiche: j.der.id, Motif: m, Date: auj(), Agent: moiAgent(), Principal: m === pr }]));
  return a;
}
function upsertSJ(j, rec) { const s = sjDe(j); return s ? ["UpdateRecord", "Suivi_jeune", s.id, rec] : ["AddRecord", "Suivi_jeune", null, { Cle_jeune: j.cle, Fiche: j.der.id, ...rec }]; }
function ouvrirMotifs() {
  const j = jeuneCourant();
  const fond = modal(`<h3>Motifs d'accompagnement · ${esc(nomJeune(j.der))}</h3><p class="note" style="margin:-6px 0 12px">Un motif garde sa date d'ajout : on voit ce qui est apparu en cours de suivi. Les motifs 🔒 ne sont visibles que des référents.</p>
    ${formMotifs(j)}<div class="pied"><span class="msg" id="m-msg"></span><button class="btn sec" data-fermer>Annuler</button><button class="btn" id="m-ok">Enregistrer</button></div>`);
  fond.querySelector("#m-ok").onclick = async () => { const a = actionsMotifs(fond, j, fond.querySelector("#m-msg")); if (!a) return;
    if (!a.length) return fond.remove();
    if (await ecrire(a, "Motifs enregistrés")) { fond.remove(); rendre(); } };
}
function ouvrirPafi() {
  const j = jeuneCourant(), n = journalDe(j).length;
  const fond = modal(`<h3>Formaliser un PAFI · ${esc(nomJeune(j.der))}</h3><p class="note" style="margin:-6px 0 12px">Les ${n} élément(s) déjà pointé(s) deviennent le travail amont de ce PAFI. L'accompagnement « PAFI » et la date d'entrée sont inscrits sur la fiche de l'entretien en cours.</p>
    <div class="form"><label>Début du PAFI<input type="date" id="p-d" value="${iso(auj())}"></label><label>Accompagnement<select id="p-v">${PAFI_VAL.map(v => `<option>${v}</option>`).join("")}</select></label>
      <label>Type<select id="p-t"><option>Pôle</option><option>Coordination</option></select></label><label>Structure porteuse<input id="p-s" value="Pôle de ${esc(j.der.BEF_Nom || "")}"></label></div>
    <div class="lbl" style="margin-top:14px">Motifs d'accompagnement</div>${formMotifs(j)}
    <div class="pied"><span class="msg" id="m-msg"></span><button class="btn sec" data-fermer>Annuler</button><button class="btn" id="p-ok">Formaliser le PAFI</button></div>`);
  fond.querySelector("#p-ok").onclick = async () => { const g = id => fond.querySelector(id).value.trim(), msg = fond.querySelector("#m-msg");
    const a = actionsMotifs(fond, j, msg); if (!a) return;
    if (!lirePills(fond, "mot").length) return msg.textContent = "Cochez au moins un motif.";
    a.push(["UpdateRecord", "Saisie", j.der.id, { Accompagnement_Academique: g("#p-v"), Date_entree_dispositif: versDate(g("#p-d")) || auj() }], upsertSJ(j, { Pafi_type: g("#p-t"), Pafi_structure: g("#p-s") || null }));
    if (await ecrire(a, "PAFI formalisé")) { fond.remove(); rendre(); } };
}
function agentsConnus() { return [...new Set([...(T.Autorisations_BEF || []).filter(a => ["CMLDS", "DCIO", "IEN-IO"].includes(a.Role)).map(a => a.Courriel), ...(T.Referents || []).map(r => r.Agent)].filter(Boolean))].sort(); }
function ouvrirPassation() {
  const j = jeuneCourant(), act = referentDe(j), r = referentsDe(j), du = r.length ? r[r.length - 1].Du : 0;
  const evs = journalDe(j).filter(e => e.Date >= du), qui = compterPar(evs, e => ll(e.Qui));
  const fond = modal(`<h3>Changer de référent · ${esc(nomJeune(j.der))}</h3><p class="note" style="margin:-6px 0 12px">Le nouveau référent voit tout le fil du suivi ; la note de passation s'affiche dans le fil à la date du changement.</p>
    <div class="form"><label>Nouveau référent<input id="r-a" list="r-agents" placeholder="adresse de l'agent"><datalist id="r-agents">${agentsConnus().filter(a => a !== act).map(a => `<option value="${esc(a)}">`).join("")}</datalist></label>
      <label>À partir du<input type="date" id="r-d" value="${iso(auj())}"></label></div>
    <div class="calc" style="margin-top:12px"><h4>Résumé automatique du suivi de ${esc(agentC(act) || "—")}</h4><p>${du ? "Depuis le " + fmt(du) + " · " : ""}${evs.length} élément(s) · dernier : ${evs[0] ? esc(evs[0].Quoi) + " le " + fmt(evs[0].Date) : "—"}</p><p>Avec qui : ${qui.map(([q, n]) => esc(q) + " " + n).join(", ") || "—"}</p></div>
    <div class="form"><label class="large">Où en est le jeune ?<textarea id="r-ou"></textarea></label><label class="large">Ce qui est en cours<textarea id="r-ec"></textarea></label>
      <label class="large">Contacts utiles<input id="r-c"></label><label>Prochaine étape<input id="r-e"></label><label>Pour le<input type="date" id="r-ed"></label></div>
    <div class="pied"><span class="msg" id="r-msg"></span><button class="btn sec" data-fermer>Annuler</button><button class="btn" id="r-ok">Valider la passation</button></div>`);
  fond.querySelector("#r-ok").onclick = async () => { const g = id => fond.querySelector(id).value.trim(), msg = fond.querySelector("#r-msg"), d = versDate(g("#r-d")) || auj();
    if (!g("#r-a")) return msg.textContent = "Indiquez le nouveau référent.";
    if (g("#r-a") === act) return msg.textContent = "C'est déjà le référent.";
    if (du && d <= du) return msg.textContent = "La date doit suivre le début du référent actuel.";
    if (!g("#r-ou")) return msg.textContent = "Dites en une phrase où en est le jeune.";
    const a = [["AddRecord", "Referents", null, { Cle_jeune: j.cle, Fiche: j.der.id, Agent: g("#r-a"), Du: d }],
      ["AddRecord", "Passations", null, { Cle_jeune: j.cle, Fiche: j.der.id, Date: d, De: act || null, A: g("#r-a"), Ou: g("#r-ou"), En_cours: g("#r-ec") || null, Contacts: g("#r-c") || null }]];
    if (g("#r-e")) a.push(upsertSJ(j, { Etape: g("#r-e"), Etape_date: versDate(g("#r-ed")) || d }));
    if (await ecrire(a, "Passation enregistrée")) { fond.remove(); rendre(); } };
}
function ouvrirEtape() {
  const j = jeuneCourant(), s = sjDe(j) || {};
  const fond = modal(`<h3>Prochaine étape · ${esc(nomJeune(j.der))}</h3><div class="form"><label class="large">Quoi<input id="e-t" value="${esc(s.Etape || "")}"></label><label>Pour le<input type="date" id="e-d" value="${iso(s.Etape_date)}"></label></div>
    <div class="pied"><button class="btn sec" id="e-x">Effacer</button><button class="btn sec" data-fermer>Annuler</button><button class="btn" id="e-ok">Enregistrer</button></div>`);
  const ok = async rec => { if (await ecrire([upsertSJ(j, rec)], "Prochaine étape enregistrée")) { fond.remove(); rendre(); } };
  fond.querySelector("#e-x").onclick = () => ok({ Etape: null, Etape_date: null });
  fond.querySelector("#e-ok").onclick = () => { const t = fond.querySelector("#e-t").value.trim(); ok(t ? { Etape: t, Etape_date: versDate(fond.querySelector("#e-d").value) || auj() } : { Etape: null, Etape_date: null }); };
}
// un jeune sans fiche : identité, BEF et établissement suffisent pour commencer à pointer ; l'entretien viendra plus tard
function ouvrirLegere() {
  const etabs = [...IX.eple.values()].filter(e => !MOI.bef || e.BEF === MOI.bef).sort((a, b) => (a.Nom || "").localeCompare(b.Nom || ""));
  const fond = modal(`<h3>Jeune sans fiche : fiche légère</h3><p class="note" style="margin:-6px 0 12px">Identité, BEF et établissement suffisent pour commencer à pointer. L'entretien EDS/EDP pourra venir plus tard, sur la même fiche.</p>
    <div class="form"><label>Nom<input id="l-n"></label><label>Prénom<input id="l-p"></label><label>Date de naissance<input type="date" id="l-d"></label>
      <label class="large">Établissement<input id="l-e" list="l-etabs" placeholder="nom de l'établissement"><datalist id="l-etabs">${etabs.map(e => `<option value="${esc(libEtab(e))}">`).join("")}</datalist></label></div>
    <div id="l-info" style="margin-top:12px" hidden></div>
    <div class="pied"><span class="msg" id="l-msg"></span><button class="btn sec" data-fermer>Annuler</button><button class="btn" id="l-ok">Créer puis pointer</button></div>`);
  const g = id => fond.querySelector(id).value.trim();
  const existe = () => { const n = norm(g("#l-n")), p = norm(g("#l-p")); if (!n || !p) return null;
    return JEUNES.find(j => norm(j.der.Nom) === n && norm(j.der.Prenom) === p && (!g("#l-d") || iso(j.der.Date_naissance) === g("#l-d"))) || null; };
  fond.addEventListener("input", () => { const x = existe(), i = fond.querySelector("#l-info"); i.hidden = !fond.querySelector("#l-n").value.trim();
    i.className = x ? "avert" : "ok-flash";
    i.innerHTML = x ? `Ce jeune existe déjà (${esc(x.der.EPLE_Nom_Texte || "")}). <button class="lien" data-jeune="${esc(x.cle)}">Ouvrir sa fiche</button>` : "Aucun jeune trouvé avec ce nom : une fiche légère sera créée."; });
  fond.addEventListener("click", e => { if (e.target.closest("[data-jeune]")) fond.remove(); });
  fond.querySelector("#l-ok").onclick = async () => { const msg = fond.querySelector("#l-msg");
    if (!g("#l-n") || !g("#l-p")) return msg.textContent = "Nom et prénom sont nécessaires.";
    if (existe()) return msg.textContent = "Ce jeune existe déjà : ouvrez sa fiche.";
    const e = etabs.find(x => libEtab(x) === g("#l-e"));
    if (!e) return msg.textContent = "Choisissez l'établissement dans la liste.";
    const rec = { BEF: e.BEF, Nom: g("#l-n").toUpperCase(), Prenom: g("#l-p"), Date_naissance: versDate(g("#l-d")), EPLE: e.id, Annee_scolaire: anneeScolaire(auj()) };
    const r = await ecrire([["AddRecord", "Saisie", null, rec]]); if (!r) return;
    const id = r.retValues ? r.retValues[0] : r[0], f = IX.fiche.get(id), cle = f ? f.Cle_jeune || "f" + id : null;
    if (cle) await ecrire([["AddRecord", "Referents", null, { Cle_jeune: cle, Fiche: id, Agent: moiAgent(), Du: auj() }]], "Fiche légère créée");
    fond.remove(); aller("fiche", { CLE: cle, FICHE: id, ONGLET: "fil" }); ouvrirTrace(cle); };
}

function exporterSuivi() {
  const an = SC.annee || anneeScolaire(auj()), parCle = new Map(JEUNES.map(j => [j.cle, j]));
  exporterCSV("traces.csv", [["Date", "Jeune", "BEF", "Quoi", "Catégorie", "Avec qui", "Comment", "Agent"], ...(T.Journal || []).filter(e => anneeScolaire(e.Date) === an).map(e => { const j = parCle.get(e.Cle_jeune);
    if (SC.bef && (!j || String(j.der.BEF) !== SC.bef)) return null; return [fmt(e.Date), j ? nomJeune(j.der) : "", j ? j.der.BEF_Nom : "", e.Quoi, S_CATLIB[S_CAT[e.Quoi] || "trace"], ll(e.Qui).join(", "), e.Comment || "", agentC(e.Agent)]; }).filter(Boolean)]);
}

/* ====================================================================== formulaires de saisie, dispositifs hors établissement */
const S_DISPOS = [["Remédiation MLDS hors établissement", ["Pôle PAFI (hors établissement)", "Pôle de remobilisation", "Micro-lycée", "SAS de positionnement"]],
  ["Insertion et formation", ["École de la 2e chance (E2C)", "EPIDE", "Mission locale : Contrat d'engagement jeune", "Service civique", "Organisme de formation (région, AFPA…)", "Prépa apprentissage"]],
  ["Éducatif, social et soin", ["Dispositif relais (classe ou atelier)", "Accueil de jour ASE", "Accueil PJJ (UEAJ, STEMO)", "Structure de soin (CMP, CMPP, hôpital de jour)", "Établissement médico-social (IME, ITEP, SESSAD)"]],
  ["Autre", ["Autre dispositif"]]];
const S_RYTHMES = ["Temps plein", "Temps partagé avec l'établissement", "Quelques demi-journées", "Ponctuel"];
const S_STATUTS = ["Orienté, en attente", "En cours", "Terminé", "Abandon", "Refusé par la structure"];
const S_DEVENIRS = ["Retour en établissement", "Apprentissage", "Formation qualifiante", "Emploi", "Autre dispositif", "Sans solution", "Sans objet (en cours)"];
const S_ACT_AG = ["Information / sensibilisation", "Réunion partenariale", "GPDS, cellule de veille", "Montage d'action", "Formation dispensée", "Formation suivie", "Gestion administrative"];
const dispositifsDe = j => (T.Dispositifs_hors || []).filter(d => d.Cle_jeune === j.cle).sort((a, b) => b.Du - a.Du);
const transDe = j => (T.Transmissions || []).filter(m => m.Cle_jeune === j.cle);
const sAg = a => a ? `<button class="lien ag" data-s-agent="${esc(a)}">${esc(agentC(a))}</button>` : "";
const sNonLus = a => (T.Transmissions || []).filter(m => m.A === a && !m.Lu).length;
const tagStatutD = s => `<span class="tag ${s === "En cours" ? "t-hors" : s === "Abandon" || s === "Refusé par la structure" ? "t-retard" : "t-gris"}">${esc(s || "")}</span>`;
const lienJ = cle => { const j = JEUNES.find(x => x.cle === cle); return j ? `<button class="lien" data-jeune="${esc(cle)}">${esc(nomJeune(j.der))}</button>` : ""; };
const optS = (xs, v) => xs.map(x => `<option ${x === v ? "selected" : ""}>${esc(x)}</option>`).join("");
function dispoHTML(d) {
  return `<div class="ev dispo"><div class="h">${court(d.Du)} · ${sAg(d.Agent)}</div><b>🏢 ${esc(d.Dispositif)}</b> ${tagStatutD(d.Statut)}<span class="note">${d.Structure ? " · " + esc(d.Structure) : ""}${d.Commune ? ", " + esc(d.Commune) : ""}${d.Rythme ? " · " + esc(d.Rythme) : ""}${d.Au ? " · jusqu'au " + fmt(d.Au) : ""}${d.Devenir && d.Devenir !== "Sans objet (en cours)" ? " · devenir : " + esc(d.Devenir) : ""}</span>
    ${!masque() && (d.Objectif || d.Commentaire) ? `<div class="c">${esc([d.Objectif, d.Commentaire].filter(Boolean).join(" · "))}</div>` : ""}</div>`;
}
function vueSaisie() {
  const recents = (T.Dispositifs_hors || []).slice().sort((a, b) => b.Du - a.Du).slice(0, 10);
  const F = [[1, "Fiche de saisie élève", "Identification, entretien EDS/EDP, scolarité, analyse de la situation, accompagnement et sortie.", "data-nouvelle-fiche", "déjà dans le widget", "t-gris"],
    [2, "Dispositifs hors établissement", "Un jeune accueilli dans une structure extérieure : pôle, micro-lycée, E2C, EPIDE, mission locale, service civique, soin…", "data-s-dispo=\"\"", "nouveau", "t-hors"]];
  return `<div class="carte" style="border-left:4px solid var(--bleu)"><h3 style="margin:0 0 4px">Formulaires de saisie</h3><p class="note" style="margin:0">Choisissez le formulaire. Chaque saisie s'ajoute au fil du suivi du jeune.</p></div>
  <div class="cartes-form">${F.map(([n, t, d, a, e, c]) => `<button class="fcarte" ${MOI.lecture ? "disabled" : a}><span class="fn">${n}</span><b>${t}</b><span>${d}</span><em class="tag ${c}">${e}</em></button>`).join("")}</div>
  <div class="carte"><h3>Dernières saisies de dispositifs hors établissement</h3><div class="defile"><table class="t"><thead><tr><th>Jeune</th><th>Dispositif</th><th>Structure</th><th>Du</th><th>Statut</th><th>Saisi par</th></tr></thead><tbody>
  ${recents.map(d => { const j = JEUNES.find(x => x.cle === d.Cle_jeune); return `<tr class="clic" data-jeune="${esc(d.Cle_jeune)}"><td><b>${esc(j ? nomJeune(j.der) : "?")}</b></td><td>${esc(d.Dispositif)}</td><td>${esc(d.Structure || "")}</td><td>${fmt(d.Du)}</td><td>${tagStatutD(d.Statut)}</td><td>${esc(agentC(d.Agent))}</td></tr>`; }).join("") || '<tr><td colspan="6" class="vide">Aucune saisie.</td></tr>'}</tbody></table></div></div>`;
}
function ouvrirDispo(cle) {
  const moi = moiAgent(), mes = JEUNES.filter(j => actif(j) && referentDe(j) === moi).sort((a, b) => nomJeune(a.der).localeCompare(nomJeune(b.der)));
  const autres = JEUNES.filter(j => actif(j) && referentDe(j) !== moi).sort((a, b) => nomJeune(a.der).localeCompare(nomJeune(b.der))).slice(0, 400);
  const o = j => `<option value="${esc(j.cle)}" ${j.cle === cle ? "selected" : ""}>${esc(nomJeune(j.der))} · ${esc(j.der.EPLE_Nom_Texte || "")}</option>`;
  const fond = modal(`<h3>Dispositif hors établissement</h3><p class="note" style="margin:-6px 0 12px">Pour un jeune accueilli, même à temps partiel, dans une structure extérieure à son établissement.</p>
    <div class="form"><label class="large">Jeune<select id="d-j"><option value="">Choisir le jeune…</option><optgroup label="Mes jeunes">${mes.map(o).join("")}</optgroup><optgroup label="Autres jeunes en cours">${autres.map(o).join("")}</optgroup></select></label>
      <label class="large">Dispositif<select id="d-ty"><option></option>${S_DISPOS.map(([g, xs]) => `<optgroup label="${esc(g)}">${optS(xs)}</optgroup>`).join("")}</select></label>
      <label>Précision si « Autre »<input id="d-autre"></label><label>Structure d'accueil<input id="d-st"></label><label>Commune<input id="d-co"></label><label>Contact dans la structure<input id="d-ct" placeholder="nom, fonction"></label>
      <label>Orienté par<select id="d-par"><option></option>${optS(["Référent MLDS", "Établissement", "CIO", "Mission locale", "ASE", "PJJ", "Famille", "Autre"])}</select></label>
      <label>Date d'entrée<input type="date" id="d-du" value="${iso(auj())}"></label><label>Rythme<select id="d-ry">${optS(S_RYTHMES)}</select></label>
      <label>Toujours inscrit dans son établissement<select id="d-in">${optS(["Oui", "Non", "Ne sait pas"])}</select></label>
      <label class="large">Motif d'orientation<select id="d-mo"><option></option>${S_FAM.map(([g, , xs]) => `<optgroup label="${esc(g)}">${optS(xs)}</optgroup>`).join("")}</select></label>
      <label class="large">Objectif<textarea id="d-ob"></textarea></label>
      <label>Statut<select id="d-sta">${optS(S_STATUTS, "En cours")}</select></label><label>Date de sortie<input type="date" id="d-au"></label><label>Devenir à la sortie<select id="d-dev">${optS(S_DEVENIRS, "Sans objet (en cours)")}</select></label>
      <label class="large">Commentaire<textarea id="d-cm"></textarea></label></div>
    <div class="pied"><span class="msg" id="d-msg"></span><button class="btn sec" data-fermer>Annuler</button><button class="btn" id="d-ok">Enregistrer</button></div>`);
  fond.querySelector("#d-ok").onclick = async () => { const g = id => fond.querySelector(id).value.trim(), msg = fond.querySelector("#d-msg");
    if (!g("#d-j")) return msg.textContent = "Choisissez le jeune.";
    if (!g("#d-ty")) return msg.textContent = "Choisissez le dispositif.";
    if (g("#d-ty") === "Autre dispositif" && !g("#d-autre")) return msg.textContent = "Précisez le dispositif.";
    if (["Terminé", "Abandon"].includes(g("#d-sta")) && !g("#d-au")) return msg.textContent = "Indiquez la date de sortie.";
    const j = JEUNES.find(x => x.cle === g("#d-j"));
    if (await ecrire([["AddRecord", "Dispositifs_hors", null, { Cle_jeune: j.cle, Fiche: j.der.id, Dispositif: g("#d-ty") === "Autre dispositif" ? g("#d-autre") : g("#d-ty"), Structure: g("#d-st") || null, Commune: g("#d-co") || null,
      Contact: g("#d-ct") || null, Oriente_par: g("#d-par") || null, Du: versDate(g("#d-du")) || auj(), Rythme: g("#d-ry"), Inscrit: g("#d-in"), Motif: g("#d-mo") || null, Objectif: g("#d-ob") || null,
      Statut: g("#d-sta"), Au: versDate(g("#d-au")) || null, Devenir: g("#d-dev"), Commentaire: g("#d-cm") || null, Agent: moiAgent() }]], "Dispositif enregistré")) {
      fond.remove(); aller("fiche", { CLE: j.cle, FICHE: j.der.id, ONGLET: "fil" }); } };
}

/* ====================================================================== fiches agents, reliées aux fiches jeunes */
let S_AGENT = null, S_AFILTRE = "tout";
function vueAgents() {
  const ags = agentsConnus();
  const L = ags.map(a => { const js = JEUNES.filter(j => actif(j) && referentDe(j) === a), ev = (T.Journal || []).filter(e => e.Agent === a);
    return { a, js: js.length, sans: js.filter(j => { const d = sDerniere(j); return !d || sJours(d) > sSeuil(); }).length, t30: ev.filter(e => sJours(e.Date) <= 30).length,
      hors: (T.Activites_agent || []).filter(x => x.Agent === a && sJours(x.Date) <= 90).length, inter: new Set(ev.map(e => e.Cle_jeune)).size,
      bef: compterPar(js, j => j.der.BEF_Nom)[0]?.[0] || "—" }; }).filter(x => x.js || x.t30 || x.hors).sort((x, y) => (y.a === moiAgent()) - (x.a === moiAgent()) || y.js - x.js);
  return `<div class="carte"><h3>Agents <small>chaque trace saisie sur la fiche d'un jeune compte aussi dans l'activité de l'agent : rien à saisir deux fois</small></h3><div class="defile"><table class="t"><thead><tr><th>Agent</th><th>BEF</th><th class="n">Jeunes en référence</th><th class="n">Jeunes rencontrés</th><th class="n">Sans trace &gt; 4 sem.</th><th class="n">Traces 30 j</th><th class="n">Activité sans jeune (90 j)</th></tr></thead><tbody>
  ${L.map(x => `<tr class="clic" data-s-agent="${esc(x.a)}"><td><b>${esc(agentC(x.a))}</b>${x.a === moiAgent() ? ' <span class="tag t-gris">moi</span>' : ""}${x.a === moiAgent() && sNonLus(x.a) ? ` <span class="tag t-of">✉ ${sNonLus(x.a)}</span>` : ""}</td><td>${esc(x.bef)}</td><td class="n">${x.js}</td><td class="n">${x.inter}</td><td class="n">${x.sans ? `<span class="tag t-of">${x.sans}</span>` : 0}</td><td class="n">${x.t30}</td><td class="n">${x.hors}</td></tr>`).join("") || '<tr><td colspan="7" class="vide">Aucun agent.</td></tr>'}</tbody></table></div></div>`;
}
function vueAgent() {
  const a = S_AGENT, m = masque(), moi = a === moiAgent() && !MOI.lecture;
  if (!a) return '<p class="vide">Choisissez un agent. <button class="lien" data-nav="agents">Liste des agents</button></p>';
  const ev = (T.Journal || []).filter(e => e.Agent === a), act = (T.Activites_agent || []).filter(x => x.Agent === a);
  const js = JEUNES.filter(j => actif(j) && referentDe(j) === a).map(j => ({ j, d: sDerniere(j) })).sort((x, y) => x.d - y.d);
  const autres = [...new Set(ev.map(e => e.Cle_jeune))].map(c => JEUNES.find(j => j.cle === c)).filter(j => j && referentDe(j) !== a);
  const pass = (T.Passations || []).filter(p => p.De === a || p.A === a).sort((x, y) => y.Date - x.Date);
  const msgs = (T.Transmissions || []).filter(x => x.A === a || x.De === a).sort((x, y) => y.Date - x.Date);
  const items = [];
  if (S_AFILTRE !== "sans") ev.forEach(e => { const c = S_CAT[e.Quoi] || "trace"; items.push({ d: e.Date, h: `<div class="ev ${c === "of" ? "trace" : c}"><div class="h">${court(e.Date)}</div><b>${esc(e.Quoi)}</b><span class="note"> · ${lienJ(e.Cle_jeune)}${ll(e.Qui).length ? " · avec " + ll(e.Qui).map(esc).join(", ") : ""}</span></div>` }); });
  if (S_AFILTRE !== "jeunes") act.forEach(x => items.push({ d: x.Date, h: `<div class="ev hors"><div class="h">${court(x.Date)} · sans jeune nommé</div><b>📌 ${esc(x.Type)}</b><span class="note">${x.Duree ? " · " + esc(x.Duree) : ""}${ll(x.Jeunes).length ? " · concerne " + ll(x.Jeunes).map(lienJ).join(", ") : ""}</span>${x.Texte && !m ? `<div class="c">${esc(x.Texte)}</div>` : ""}</div>` }));
  items.sort((x, y) => y.d - x.d);
  const mois = {}; [...ev.map(e => [e.Date, S_CAT[e.Quoi] || "trace"]), ...act.map(x => [x.Date, "hors"])].forEach(([d, c]) => { const k = iso(d).slice(0, 7); mois[k] = mois[k] || {}; mois[k][c] = (mois[k][c] || 0) + 1; });
  const ms = Object.keys(mois).sort().slice(-4), mx = Math.max(1, ...ms.map(k => Object.values(mois[k]).reduce((s, n) => s + n, 0)));
  const COUL = { trace: "#8a9aa8", ent: "#1d7a46", act: "#2a78d6", of: "#b5650d", hors: "#6b46c1" };
  const nomMois = k => ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."][+k.slice(5) - 1];
  return `<div class="bar"><button class="btn sec petit" data-nav="agents">‹ Agents</button></div>
  <div class="tete"><div class="av" style="background:var(--bleu2)">${esc(agentC(a).slice(0, 2).toUpperCase())}</div><div><b>${esc(agentC(a))}</b><div class="meta">${esc(((T.Autorisations_BEF || []).find(x => x.Courriel === a) || {}).Role || "Agent")} · ${esc(compterPar(js.map(x => x.j), j => j.der.BEF_Nom)[0]?.[0] || "")}</div></div>
    ${moi ? '<div class="act"><button class="btn sec" data-s-hors>+ Activité sans jeune</button></div>' : ""}</div>
  <div class="tuiles"><div class="tuile"><b>${js.length}</b><span>jeunes en référence</span></div><div class="tuile"><b>${autres.length}</b><span>autres jeunes rencontrés (réunions, relais)</span></div>
    <div class="tuile"><b>${ev.filter(e => sJours(e.Date) <= 30).length}</b><span>traces sur 30 jours</span></div><div class="tuile"><b>${act.filter(x => sJours(x.Date) <= 90).length}</b><span>activités sans jeune sur 90 jours</span></div></div>
  <div class="grille"><div class="carte"><div class="bar">${[["tout", "Toute l'activité"], ["jeunes", "Avec des jeunes"], ["sans", "Sans jeune"]].map(([k, l]) => `<button class="pilule ${S_AFILTRE === k ? "on" : ""}" aria-pressed="${S_AFILTRE === k}" data-s-afiltre="${k}">${l}</button>`).join("")}<span class="note" style="margin-left:auto">${items.length} éléments · un clic sur un jeune ouvre sa fiche</span></div>
    <div class="fil">${items.slice(0, 80).map(x => x.h).join("") || '<p class="note">Rien.</p>'}</div>${items.length > 80 ? '<p class="note">80 plus récents affichés.</p>' : ""}</div>
  <div>${moi || (!m && msgs.length) ? `<div class="carte"><h3>✉ Transmissions ${sNonLus(a) ? `<span class="tag t-afaire">${sNonLus(a)} à lire</span>` : ""}</h3>${msgs.slice(0, 8).map(x => `<div class="msgag ${x.A === a && !x.Lu ? "nl" : ""}"><div class="note">${court(x.Date)} · ${x.De === a ? "à " + sAg(x.A) : "de " + sAg(x.De)} · ${lienJ(x.Cle_jeune)}</div>${m ? "" : esc(x.Texte || "")}${x.A === a && !x.Lu && moi ? ` <button class="lien" data-s-lu="${x.id}">marquer lu</button>` : ""}</div>`).join("") || '<span class="vide">Aucune</span>'}</div>` : ""}
    <div class="carte"><h3>Ses jeunes</h3>${js.map(({ j, d }) => { const n = d ? sJours(d) : null; return `<div class="ligj clic" data-jeune="${esc(j.cle)}"><span>${esc(nomJeune(j.der))}</span><span class="note">${esc(j.der.EPLE_Nom_Texte || "")}</span><span class="n">${n === null || n > sSeuil() ? `<span class="tag t-retard">${n === null ? "—" : n + " j"}</span>` : n + " j"}</span></div>`; }).join("") || '<span class="vide">Aucun</span>'}</div>
    <div class="carte"><h3>Activité par mois</h3>${ms.map(k => { const t = Object.values(mois[k]).reduce((s, n) => s + n, 0); return `<div class="moisag"><span>${nomMois(k)}</span><span class="pile">${Object.entries(mois[k]).map(([c, n]) => `<i style="width:${n / mx * 100}%;background:${COUL[c]}" title="${esc(c === "hors" ? "Sans jeune" : S_CATLIB[c])} : ${n}"></i>`).join("")}</span><span class="n">${t}</span></div>`; }).join("") || '<span class="vide">—</span>'}
      <p class="note" style="margin:8px 0 0">${Object.entries(COUL).map(([c, k]) => `<span style="display:inline-block;width:9px;height:9px;border-radius:2px;background:${k}"></span> ${c === "hors" ? "Sans jeune" : esc(S_CATLIB[c])}`).join(" &nbsp; ")}</p></div>
    ${pass.length ? `<div class="carte"><h3>Passations</h3>${pass.slice(0, 12).map(p => `<div class="ref"><b>${p.De === a ? "Donnée à " + sAg(p.A) : "Reçue de " + sAg(p.De)}</b><span>${court(p.Date)} · ${lienJ(p.Cle_jeune)}</span></div>`).join("")}</div>` : ""}
    ${autres.length ? `<div class="carte"><h3>Autres jeunes rencontrés</h3>${autres.slice(0, 12).map(j => `<div class="ref">${lienJ(j.cle)}<span>référent : ${sAg(referentDe(j)) || "—"}</span></div>`).join("")}</div>` : ""}</div></div>`;
}
function ouvrirHorsJeune() {
  const mes = JEUNES.filter(j => actif(j) && referentDe(j) === moiAgent());
  const fond = modal(`<h3>+ Activité sans jeune</h3><p class="note" style="margin:-6px 0 12px">Ce qui ne concerne pas un jeune en particulier : réunion, intervention en classe, formation… Des jeunes peuvent quand même y être rattachés : l'activité apparaît alors dans leur fil.</p>
    <div class="grp"><span>Quoi</span>${pills("type", S_ACT_AG, [], 0)}</div>
    <div class="form"><label>Date<input type="date" id="h-d" value="${iso(auj())}"></label><label>Durée<select id="h-du"><option></option>${optS(["Moins d'1 h", "1 à 2 h", "Demi-journée", "Journée"])}</select></label>
      <label class="large">Jeunes concernés (facultatif)<select id="h-j" multiple size="4">${mes.map(j => `<option value="${esc(j.cle)}">${esc(nomJeune(j.der))}</option>`).join("")}</select></label><label class="large">Note<textarea id="h-t"></textarea></label></div>
    <div class="pied"><span class="msg" id="h-msg"></span><button class="btn sec" data-fermer>Annuler</button><button class="btn" id="h-ok">Enregistrer</button></div>`);
  fond.querySelector("#h-ok").onclick = async () => { const ty = lirePills(fond, "type")[0];
    if (!ty) return fond.querySelector("#h-msg").textContent = "Choisissez quoi.";
    if (await ecrire([["AddRecord", "Activites_agent", null, { Agent: moiAgent(), Date: versDate(fond.querySelector("#h-d").value) || auj(), Type: ty, Duree: fond.querySelector("#h-du").value || null,
      Jeunes: enListe([...fond.querySelector("#h-j").selectedOptions].map(o => o.value)), Texte: fond.querySelector("#h-t").value.trim() || null }]], "Activité enregistrée")) { fond.remove(); rendre(); } };
}
function ouvrirTransmettre() {
  const j = jeuneCourant(), ref = referentDe(j);
  const fond = modal(`<h3>✉ Transmettre à un collègue · ${esc(nomJeune(j.der))}</h3><p class="note" style="margin:-6px 0 12px">Le message arrive sur la fiche de l'agent et reste dans le fil du jeune. Pas de courriel, pas de copie ailleurs. Factuel, sans donnée de santé.</p>
    <div class="form"><label class="large">À<input id="m-a" list="m-agents" value="${ref && ref !== moiAgent() ? esc(ref) : ""}" placeholder="adresse de l'agent"><datalist id="m-agents">${agentsConnus().filter(a => a !== moiAgent()).map(a => `<option value="${esc(a)}">`).join("")}</datalist></label>
      <label class="large">Message<textarea id="m-t" placeholder="ex. La famille a rappelé, rendez-vous fixé jeudi"></textarea></label></div>
    <div class="pied"><span class="msg" id="m-msg"></span><button class="btn sec" data-fermer>Annuler</button><button class="btn" id="m-ok">Transmettre</button></div>`);
  fond.querySelector("#m-ok").onclick = async () => { const a = fond.querySelector("#m-a").value.trim(), t = fond.querySelector("#m-t").value.trim(), msg = fond.querySelector("#m-msg");
    if (!a) return msg.textContent = "Indiquez le destinataire.";
    if (!t) return msg.textContent = "Écrivez le message.";
    if (await ecrire([["AddRecord", "Transmissions", null, { Cle_jeune: j.cle, Fiche: j.der.id, De: moiAgent(), A: a, Date: auj(), Texte: t, Lu: false }]], "Transmis à " + agentC(a))) { fond.remove(); rendre(); } };
}

/* ====================================================================== événements */
document.addEventListener("click", e => {
  const pil = e.target.closest(".modal [data-sgroup] .pilule");
  if (pil) { const g = pil.closest("[data-sgroup]"); if (g.dataset.multi !== "1") g.querySelectorAll(".pilule").forEach(b => { if (b !== pil) { b.classList.remove("on"); b.setAttribute("aria-pressed", "false"); } });
    pil.setAttribute("aria-pressed", String(pil.classList.toggle("on"))); return; }
  const plus = e.target.closest("[data-plus]");
  if (plus) { const z = plus.parentElement.querySelector(".plus-z"); z.hidden = !z.hidden; plus.setAttribute("aria-expanded", String(!z.hidden));
    plus.textContent = plus.textContent.replace(/[▾▴]$/, z.hidden ? "▾" : "▴"); return; }
  document.querySelectorAll("details.menu[open]").forEach(m => { if (!m.contains(e.target) || e.target.closest(".menu-l button")) m.open = false; });
  if (e.target.closest("[data-jeune]") && !e.target.closest("[data-s-trace]")) S_FILTRE = "tout";   // une autre fiche s'ouvre sur tout le fil
  const t = e.target.closest("[data-s-trace],[data-s-pafi],[data-s-motifs],[data-s-passation],[data-s-etape],[data-s-legere],[data-s-filtre],[data-s-perim],[data-s-export],[data-s-ouvrir-entretien],[data-s-agent],[data-s-dispo],[data-s-transmettre],[data-s-hors],[data-s-lu],[data-s-afiltre],#btn-trace");
  if (!t) return;
  const d = t.dataset;
  if (t.id === "btn-trace") return ouvrirTrace(VUE === "fiche" ? CLE : null);
  if (d.sTrace !== undefined) { e.stopPropagation(); return ouvrirTrace(d.sTrace || null); }
  if ("sPafi" in d) return ouvrirPafi();
  if ("sMotifs" in d) return ouvrirMotifs();
  if ("sPassation" in d) return ouvrirPassation();
  if ("sEtape" in d) return ouvrirEtape();
  if ("sLegere" in d) return ouvrirLegere();
  if (d.sAgent) { e.stopPropagation(); S_AGENT = d.sAgent; S_AFILTRE = "tout"; return aller("agent"); }
  if (d.sDispo !== undefined) { e.stopPropagation(); return ouvrirDispo(d.sDispo || null); }
  if ("sTransmettre" in d) return ouvrirTransmettre();
  if ("sHors" in d) return ouvrirHorsJeune();
  if (d.sLu) { const m = (T.Transmissions || []).find(x => x.id === Number(d.sLu)); if (m) ecrire([["UpdateRecord", "Transmissions", m.id, { Lu: true }]]).then(rendre); return; }
  if (d.sAfiltre) { S_AFILTRE = d.sAfiltre; return rendre(); }
  if (d.sFiltre) { S_FILTRE = d.sFiltre; return rendre(); }
  if (d.sPerim) { SF.perim = d.sPerim; return rendre(); }
  if ("sExport" in d) return exporterSuivi();
  if ("sOuvrirEntretien" in d) { ONGLET = "entretien"; return; }   // la fiche est choisie par data-choisir-fiche (app.js)
}, true);
document.addEventListener("change", e => {
  const t = e.target;
  if (t.id === "s-bef") { SF.bef = t.value; return rendre(); }
  if (t.id === "s-sortis") { SF.sortis = t.checked; return rendre(); }
  if (t.id === "sc-bef") { SC.bef = t.value; return rendre(); }
  if (t.id === "sc-annee") { SC.annee = t.value; return rendre(); }
});
let S_MIN = null;
document.addEventListener("input", e => {
  if (e.target.id !== "s-q") return; clearTimeout(S_MIN); const t = e.target;
  S_MIN = setTimeout(() => { SF.q = t.value; const pos = t.selectionStart; rendre(); const n = document.getElementById("s-q"); if (n) { n.focus(); n.setSelectionRange(pos, pos); } }, 250);
});

/* ====================================================================== démonstration : données fictives du suivi */
function semerSuivi(D) {
  let g = 11; const rnd = () => (g = g * 16807 % 2147483647) / 2147483647, pick = a => a[Math.floor(rnd() * a.length)];
  const L = t => lignes(D[t]), J0 = 86400, now = auj();
  const tables = { Journal: [], Referents: [], Passations: [], Motifs_jeune: [], Suivi_jeune: [], Dispositifs_hors: [], Activites_agent: [], Transmissions: [], Reglages: [] };
  const add = (t, r) => tables[t].push({ id: tables[t].length + 1, ...r });
  const cmlds = new Map(L("Autorisations_BEF").filter(a => a.Role === "CMLDS" && a.BEF).map(a => [a.BEF, a.Courriel]));
  const autres = [...new Set(cmlds.values())];
  const fiches = L("Saisie"), contacts = L("Suivi_contacts");
  const parCle = new Map(); fiches.forEach(f => { if (!parCle.has(f.Cle_jeune)) parCle.set(f.Cle_jeune, []); parCle.get(f.Cle_jeune).push(f); });
  // l'agent de démonstration : le CMLDS du BEF qui compte le plus de jeunes en cours
  const compte = {}; parCle.forEach(fs => { const d = fs.slice().sort((a, b) => (b.Date_entretien || 0) - (a.Date_entretien || 0))[0]; if (!d.Date_sortie_dispositif && d.Annee_scolaire === anneeScolaire(now)) compte[d.BEF] = (compte[d.BEF] || 0) + 1; });
  const befMax = Object.entries(compte).sort((a, b) => b[1] - a[1])[0];
  S_AGENT_DEMO = cmlds.get(Number(befMax ? befMax[0] : 1)) || autres[0] || "agent.demo@exemple.fr";
  const SIT = ["Absences perlées depuis la rentrée, surtout le lundi.", "Décrochage progressif sur les matières générales.", "Ne vient plus depuis trois semaines, joignable par téléphone.", "Présent mais passif en classe, dit ne plus voir l'intérêt.", "Conflits répétés avec un groupe d'élèves.", "Arrivé en cours d'année, difficultés avec le français écrit."];
  const PROJ = ["Intéressé par la mécanique automobile.", "Souhaite travailler avec les animaux.", "Attiré par la cuisine.", "Pas encore de projet, ouvert à la découverte.", "Veut entrer en apprentissage en électricité.", "Envisage un CAP petite enfance."];
  const TXT = { "Échange": { "Mère": ["Mère inquiète, d'accord pour un rendez-vous.", "Point avec la mère : situation stable à la maison.", "Mère rassurée par le stage."], "Père": ["Père joint en soirée, favorable à un aménagement."],
      "Établissement": ["Point avec le CPE sur l'assiduité.", "Le PP signale une amélioration.", "L'établissement signale de nouvelles absences."], "Psy-EN": ["Échange avec la Psy-EN sur les pistes d'orientation."],
      "Éducateur (ASE, PJJ, prévention)": ["Point avec l'éducatrice référente."], "Soin": [""], "Autre agent MLDS": ["Échange avec l'agent du BEF voisin."], "Mission locale": ["Contact avec la conseillère ML pour la suite."], "Jeune": ["Le jeune rappelle de lui-même."] },
    "Prise de rendez-vous": ["RDV fixé jeudi 17 h.", "RDV calé avec la famille au CIO.", ""], "Rendez-vous": ["Rendez-vous tenu, jeune présent.", "Jeune venu seul, échange constructif.", ""],
    "Démarche": ["Dossier d'inscription en CFA préparé.", "Demande de convention de stage envoyée.", "Candidature déposée."], "Relance": ["Relance sans réponse.", "Relance par SMS, réponse le lendemain.", ""],
    "Stage / immersion": ["2 jours en garage partenaire.", "Une semaine en boulangerie, bon retour du tuteur.", "Stage en jardinerie, jeune motivé."], "Mini-stage LP ou CFA": ["Mini-stage d'une journée au LP.", "Journée découverte au CFA du BTP."],
    "Tutorat": ["Point hebdomadaire avec le tuteur.", "Assiduité en hausse.", ""], "Remise à niveau": ["Séance de français.", "Séance de mathématiques, bonne implication."],
    "Aménagement d'emploi du temps": ["Allègement le mardi après-midi.", "Retour progressif : matinées seulement."], "Orientation vers un partenaire": ["Orienté vers la Mission locale.", "Orienté vers la Maison des adolescents."],
    "Bilan": ["Bilan intermédiaire : objectifs atteints en partie.", "Bilan positif, retour en classe envisagé."] };
  const QUIDE = { "Échange": ["Mère", "Mère", "Père", "Établissement", "Établissement", "Psy-EN", "Éducateur (ASE, PJJ, prévention)", "Soin", "Autre agent MLDS", "Mission locale", "Jeune"], "Prise de rendez-vous": ["Mère", "Père", "Jeune", "Psy-EN"],
    "Rendez-vous": ["Jeune", "Mère", "Psy-EN"], "Démarche": ["Entreprise", "Mission locale", "Établissement"], "Relance": ["Mère", "Jeune", "Père"], "Stage / immersion": ["Entreprise"], "Mini-stage LP ou CFA": ["Établissement"],
    "Tutorat": ["Établissement"], "Remise à niveau": ["Jeune"], "Aménagement d'emploi du temps": ["Établissement"], "Orientation vers un partenaire": ["Mission locale", "Éducateur (ASE, PJJ, prévention)"], "Bilan": ["Jeune", "Établissement"] };
  const comm = q => ({ "Prise de rendez-vous": pick(["Téléphone", "SMS"]), "Relance": pick(["SMS", "Courriel", "Téléphone"]), "Démarche": "Courriel" })[q] || (S_CAT[q] === "act" || q === "Rendez-vous" ? "Présentiel" : pick(["Téléphone", "Téléphone", "Courriel", "SMS"]));
  const POIDS = ["Absentéisme", "Absentéisme", "Absentéisme", "Démotivation, désintérêt", "Démotivation, désintérêt", "Difficultés scolaires", "Difficultés scolaires", "Difficultés familiales", "Difficultés familiales", "Orientation subie, projet à construire", "Orientation subie, projet à construire", "Estime de soi", "Comportement", "Harcèlement", "Allophone, maîtrise du français", "Rupture de contrat (CFA, apprentissage)"];
  const ETAPES = ["Point d'étape avec la famille", "Relancer la famille", "Visite de stage", "Commission de positionnement", "Rendez-vous Psy-EN"];
  const MAP_EV = { "Prise de contact": "Prise de contact OF", "Exemption OF (santé)": "Exemption OF" }, MAP_QUI = { "Établissement scolaire": "Établissement" };
  const parEtab = new Map();
  parCle.forEach((fs, cle) => {
    fs.sort((a, b) => (a.Date_entretien || 0) - (b.Date_entretien || 0));
    const der = fs[fs.length - 1], prem = fs[0].Date_entretien || now, ids = new Set(fs.map(f => f.id)), ancienne = der.Annee_scolaire !== anneeScolaire(now);
    const fin = der.Date_sortie_dispositif || (ancienne ? Date.UTC(Number(String(der.Annee_scolaire).slice(5, 9)), 5, 30) / 1000 : now);
    const sorti = !!der.Date_sortie_dispositif || ancienne, dormant = !sorti && rnd() < .12;
    const debut = prem - (7 + Math.floor(rnd() * 21)) * J0;
    const ag = cmlds.get(der.BEF) || pick(autres), change = !sorti && fin - debut > 60 * J0 && rnd() < .25;
    const ag0 = change ? pick(autres.filter(a => a !== ag)) || ag : ag, tChange = change ? Math.floor((debut + (fin - debut) * (.4 + rnd() * .3)) / J0) * J0 : null;
    const agentA = d => change && d < tChange ? ag0 : ag;
    add("Referents", { Cle_jeune: cle, Fiche: der.id, Agent: ag0, Du: debut });
    if (change) { add("Referents", { Cle_jeune: cle, Fiche: der.id, Agent: ag, Du: tChange });
      add("Passations", { Cle_jeune: cle, Fiche: der.id, Date: tChange, De: ag0, A: ag, Ou: pick(SIT), En_cours: pick(["Stage à finaliser.", "Rendez-vous Psy-EN à caler.", "Dossier CFA en attente de réponse.", "Relance de la famille à faire."]), Contacts: pick(["CPE du collège.", "PP et éducatrice ASE.", "Conseillère ML, tuteur de stage."]) }); }
    const ev = (d, quoi, extra = {}) => { const qui = extra.Qui || [pick(QUIDE[quoi] || ["Jeune"])], t = TXT[quoi];
      add("Journal", { Cle_jeune: cle, Fiche: der.id, Groupe: null, Date: d, Quoi: quoi, Qui: ["L", ...qui], Comment: extra.Comment || comm(quoi),
        Texte: extra.Texte ?? (!t ? null : Array.isArray(t) ? pick(t) || null : pick(t[qui[0]] || [""]) || null), Lieu: null, Presents: null, Situation: null, Projet: null, RGPD: null, Agent: agentA(d), Source: null, ...extra, Qui: ["L", ...qui] }); };
    // le suivi des contacts REMÉDIATION est repris dans le journal, champ par champ
    contacts.filter(c => ids.has(c.Fiche)).forEach(c => add("Journal", { Cle_jeune: cle, Fiche: c.Fiche, Groupe: null, Date: c.Date, Quoi: MAP_EV[c.Evenement] || c.Evenement,
      Qui: c.Personne_contactee ? ["L", MAP_QUI[c.Personne_contactee] || c.Personne_contactee] : null, Comment: c.Mode_obtention || null, Texte: c.Precision || null, Lieu: c.Lieu || null,
      Presents: c.Personnes_presentes || null, Situation: c.Situation_constatee || null, Projet: c.Projet_jeune || null, RGPD: c.Consentement_RGPD === true ? "Oui" : c.Consentement_RGPD === false ? "Non" : null, Agent: agentA(c.Date), Source: "Suivi_contacts" }));
    // traces fictives : signalement, prise de rendez-vous avant l'entretien, puis le suivi jusqu'à la sortie ou aujourd'hui
    ev(debut, "Échange", { Qui: ["Établissement"], Comment: "Téléphone", Texte: pick(["Signalement du professeur principal.", "Signalement du CPE après une série d'absences.", "Alerte du GPDS."]) });
    ev(Math.min(prem - J0, debut + (3 + Math.floor(rnd() * 4)) * J0), "Prise de rendez-vous");
    const arret = dormant ? now - (30 + Math.floor(rnd() * 30)) * J0 : Math.min(fin, now);
    let d = prem + (3 + Math.floor(rnd() * 6)) * J0, k = 0;
    while (d < arret && k < 14) { const r = rnd();
      const q = r < .52 ? pick(["Échange", "Échange", "Échange", "Prise de rendez-vous", "Rendez-vous", "Relance", "Démarche"]) : r < .85 ? pick(["Stage / immersion", "Tutorat", "Tutorat", "Remise à niveau", "Mini-stage LP ou CFA", "Aménagement d'emploi du temps", "Orientation vers un partenaire", "Bilan"]) : "Entretien de suivi";
      if (q === "Entretien de suivi") ev(d, q, { Qui: ["Jeune", pick(["Mère", "Établissement"])], Comment: "Présentiel", Texte: null, Lieu: "Établissement", Presents: ["L", "Élève lui-même", pick(["CPE", "Représentant légal"])],
        Situation: pick(["Assiduité en hausse.", "Toujours des absences le lundi.", "Plus motivé depuis le stage."]), Projet: pick(PROJ), RGPD: "Oui" });
      else ev(d, q);
      d += (4 + Math.floor(rnd() * 12)) * J0; k++; }
    // motifs : un principal, parfois un motif apparu en cours de suivi
    const nm = 1 + Math.floor(rnd() * 3.4), ms = [];
    while (ms.length < nm) { const m = rnd() < .8 ? pick(POIDS) : pick(S_MOTIFS); if (!ms.includes(m)) ms.push(m); }
    ms.forEach((m, i) => add("Motifs_jeune", { Cle_jeune: cle, Fiche: der.id, Motif: m, Date: i === 2 ? Math.min(now, prem + Math.floor((fin - prem) / 2 / J0) * J0) : prem, Agent: i === 2 ? agentA(prem + (fin - prem) / 2) : agentA(prem), Principal: i === 0 }));
    const pafi = fs.find(f => PAFI_VAL.includes(f.Accompagnement_Academique));
    const sj = {};
    if (pafi) Object.assign(sj, { Pafi_type: pick(["Pôle", "Pôle", "Coordination"]), Pafi_structure: "Pôle de " + (pafi.BEF_Nom || "") });
    const proch = contacts.filter(c => ids.has(c.Fiche) && c.Prochaine_date && c.Prochaine_date > now - 30 * J0).sort((a, b) => b.Prochaine_date - a.Prochaine_date)[0];
    if (!sorti && rnd() < .72) Object.assign(sj, proch ? { Etape: "Prochain contact (suivi des contacts)", Etape_date: proch.Prochaine_date } :
      { Etape: pafi && rnd() < .5 ? pick(["Bilan intermédiaire PAFI", "Bilan de fin de PAFI"]) : pick(ETAPES), Etape_date: now + (Math.floor(rnd() * 30) - (dormant ? 35 : 12)) * J0 });
    if (Object.keys(sj).length) add("Suivi_jeune", { Cle_jeune: cle, Fiche: der.id, Etape: null, Etape_date: null, Pafi_type: null, Pafi_structure: null, ...sj });
    if (!sorti && rnd() < .2) { const STRU = { "Pôle de remobilisation": "Pôle de remobilisation de ", "Micro-lycée": "Micro-lycée de ", "École de la 2e chance (E2C)": "E2C de ", "EPIDE": "Centre EPIDE de ",
        "Mission locale : Contrat d'engagement jeune": "Mission locale de ", "Service civique": "Association sportive de ", "Dispositif relais (classe ou atelier)": "Atelier relais de ", "Structure de soin (CMP, CMPP, hôpital de jour)": "CMP de ", "Accueil de jour ASE": "Accueil de jour de " };
      const ty = pick(Object.keys(STRU)), du = Math.min(now - 3 * J0, prem + Math.floor(rnd() * Math.max(1, (now - prem) / J0)) * J0), fini = rnd() < .25, st = fini ? pick(["Terminé", "Terminé", "Abandon"]) : pick(["En cours", "En cours", "Orienté, en attente"]);
      add("Dispositifs_hors", { Cle_jeune: cle, Fiche: der.id, Dispositif: ty, Structure: STRU[ty] + (der.BEF_Nom || ""), Commune: der.BEF_Nom || null, Contact: null, Oriente_par: "Référent MLDS", Du: du, Rythme: pick(S_RYTHMES), Inscrit: pick(["Oui", "Oui", "Non"]),
        Motif: ms[0], Objectif: null, Statut: st, Au: fini ? Math.min(now, du + (20 + Math.floor(rnd() * 40)) * J0) : null, Devenir: fini ? (st === "Abandon" ? "Sans solution" : pick(["Retour en établissement", "Apprentissage", "Formation qualifiante"])) : "Sans objet (en cours)", Commentaire: null, Agent: agentA(du) }); }
    if (!sorti && der.EPLE) { if (!parEtab.has(der.EPLE)) parEtab.set(der.EPLE, []); parEtab.get(der.EPLE).push({ cle, f: der, ag }); }
  });
  // réunions GPDS : plusieurs jeunes d'un même établissement, une ligne par jeune, reliées par un groupe
  let grp = 0;
  parEtab.forEach(l => { if (l.length < 2) return; for (let k = 0; k < 2; k++) { const sel = l.filter(() => rnd() < .5).slice(0, 5); if (sel.length < 2) continue;
    const d = now - (6 + k * 30 + Math.floor(rnd() * 12)) * J0, gid = "gpds" + (++grp);
    sel.forEach(x => add("Journal", { Cle_jeune: x.cle, Fiche: x.f.id, Groupe: gid, Date: d, Quoi: "Réunion", Qui: ["L", "Établissement", "Psy-EN"], Comment: "Présentiel",
      Texte: `GPDS de l'établissement : point sur ${sel.length} situations.`, Lieu: null, Presents: null, Situation: null, Projet: null, RGPD: null, Agent: x.ag, Source: null })); } });
  // activité des agents sans jeune nommé, et transmissions entre agents
  const TXT_AG = { "Information / sensibilisation": "Intervention en classe de 3e sur la persévérance scolaire", "Réunion partenariale": "Réunion avec la mission locale et le CIO", "GPDS, cellule de veille": "Cellule de veille de l'établissement",
    "Montage d'action": "Préparation d'un mini-stage collectif", "Formation dispensée": "Formation des référents décrochage", "Formation suivie": "Journée académique MLDS", "Gestion administrative": "Bilans et tableaux de bord" };
  const refAct = new Map(); tables.Referents.forEach(r => refAct.set(r.Cle_jeune, r.Agent));
  const deAg = a => [...refAct].filter(([, x]) => x === a).map(([c]) => c);
  [...new Set([S_AGENT_DEMO, ...autres])].forEach(a => { const mes = deAg(a); for (let k = 0; k < 9; k++) { const ty = pick(S_ACT_AG);
    add("Activites_agent", { Agent: a, Date: now - (2 + Math.floor(rnd() * 110)) * J0, Type: ty, Duree: pick(["1 à 2 h", "Demi-journée", "Moins d'1 h", "Journée"]), Jeunes: ty === "GPDS, cellule de veille" && mes.length ? ["L", pick(mes)] : null, Texte: TXT_AG[ty] }); } });
  const mesD = deAg(S_AGENT_DEMO), MSG = ["La mère m'a rappelé : elle préfère être contactée après 17 h.", "Le jeune s'est présenté à la mission locale ce matin.", "Vu en GPDS, le CPE souhaite un entretien rapide.", "Stage confirmé par l'entreprise pour lundi."];
  mesD.slice(0, 3).forEach((c, i) => add("Transmissions", { Cle_jeune: c, Fiche: (parCle.get(c) || [{}]).slice(-1)[0].id, De: pick(autres.filter(a => a !== S_AGENT_DEMO)) || "agent.demo@exemple.fr", A: S_AGENT_DEMO, Date: now - (1 + i * 3) * J0, Texte: MSG[i], Lu: false }));
  const autreJ = [...refAct].find(([, x]) => x !== S_AGENT_DEMO);
  if (autreJ) add("Transmissions", { Cle_jeune: autreJ[0], Fiche: (parCle.get(autreJ[0]) || [{}]).slice(-1)[0].id, De: S_AGENT_DEMO, A: autreJ[1], Date: now - 6 * J0, Texte: MSG[3], Lu: false });
  Object.entries(tables).forEach(([t, rows]) => { const cols = [...new Set(rows.flatMap(r => Object.keys(r)))];
    D[t] = Object.fromEntries(cols.map(c => [c, rows.map(r => r[c] ?? null)])); if (!D[t].id) D[t].id = []; });
}
