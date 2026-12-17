/* Module « Import CSV » : code du document Grist de référence (REPÈRES v2), repris tel quel.
   Il s'exécute dans son cadre : document = le cadre du module, grist = l'API du document. */
REPERES_MODULES["import"] = {
  titre: "Import CSV",
  css: ".mod-import{font-family:'Segoe UI',Arial,sans-serif;margin:0;padding:14px;color:#262633;background:#fff;font-size:13px}\n.mod-import p{margin:8px 0}\n.mod-import select,.mod-import input,.mod-import button{padding:4px 6px}\n.mod-import #rapport{border:1px solid #d6d6de;border-radius:6px;padding:10px;white-space:pre-wrap;min-height:80px}",
  html: "<h3>Importer d'anciennes fiches dans Saisie</h3>\n<p>1. BEF des fiches : <select id=\"bef\"></select></p>\n<p>2. Fichier CSV : <input type=\"file\" id=\"fichier\" accept=\".csv\"></p>\n<p>3. <button id=\"verifier\">Vérifier (ne modifie rien)</button> <button id=\"importer\" disabled>Importer</button></p>\n<div id=\"rapport\"></div>",
  run: function (document, grist) {
const COLONNES = [{"id": "Nom", "type": "Any", "label": "Nom"}, {"id": "Prenom", "type": "Any", "label": "Prenom"}, {"id": "Sexe", "type": "Choice", "label": "Sexe", "choix": ["FILLE", "GARCON"]}, {"id": "Date_naissance", "type": "Date", "label": "Date_naissance"}, {"id": "Type_etablissement", "type": "Choice", "label": "Type_etablissement", "choix": ["CLG", "EREA", "LP", "LPO", "LGT", "MFR", "Ecole de production", "Etablissement médico-social", "Non scolarisé", "Hors BEF", "MLDS", "CFA Apprentissage"]}, {"id": "EPLE", "type": "Ref", "label": "EPLE", "ref": "EPLE"}, {"id": "Niveau", "type": "Choice", "label": "Niveau", "choix": ["Sixième", "Cinquième", "Quatrième", "Troisième", "SEGPA (4ème/3ème)", "Troisième Prépa métiers", "2nde PRO", "1ère PRO", "Term PRO", "1CAP2", "2CAP2", "CAP 1 an", "Seconde GT", "Première générale", "Terminale générale", "Première technologique", "Terminale technologique", "Apprentissage niveau III (CAP)", "Apprentissage niveau IV (BAC)", "Non scolarisé"]}, {"id": "Filiere", "type": "Ref", "label": "Filiere", "ref": "Filieres"}, {"id": "Date_entretien", "type": "Date", "label": "Date_entretien"}, {"id": "INE", "type": "Text", "label": "INE"}, {"id": "Date_entree_dispositif", "type": "Date", "label": "Date_entrée_dispositif"}, {"id": "Date_sortie_dispositif", "type": "Date", "label": "Date_sortie_dispositif"}, {"id": "EPLE_sortie", "type": "Ref", "label": "EPLE_sortie", "ref": "EPLE"}, {"id": "Filiere_sortie", "type": "Ref", "label": "Filière_sortie", "ref": "Filieres"}, {"id": "Niveau_sortie", "type": "Ref", "label": "Niveau_sortie", "ref": "Niveau"}, {"id": "PAFI_TDO_Devenir", "type": "Choice", "label": "PAFI-TDO_Devenir", "choix": ["Reste dans sa filière d'origine", "Intègre une autre structure"]}, {"id": "PAFI_TDO_Structure", "type": "Choice", "label": "PAFI-TDO_Structure", "choix": ["Mission locale", "CFA", "MFR", "Autre"]}, {"id": "Analyse_du_CE_ou_de_son_representant", "type": "Text", "label": "Analyse du CE ou de son représentant"}, {"id": "Analyse_reflexive_eleve", "type": "Text", "label": "Analyse_reflexive_élève"}, {"id": "Synthese_besoin", "type": "Text", "label": "Synthèse_besoin"}, {"id": "Type_entretien", "type": "Choice", "label": "Type_entretien", "choix": ["Entretien de prévention", "Entretien de situation"]}, {"id": "Annee_scolaire", "type": "Choice", "label": "Année-scolaire", "choix": ["2025-2026", "2026-2027", "2027-2028", "2028-2029", "2029-2030", "2030-2031", "2031-2032", "2032-2033"]}, {"id": "Entretien_realise_par", "type": "Text", "label": "Entretien réalisé par"}, {"id": "Type_EPLE_n_1", "type": "Choice", "label": "Type_EPLE_n-1", "choix": ["CLG", "EREA", "LP", "LPO", "LGT", "MFR", "Ecole de production", "Etablissement médico-social", "Non scolarisé", "Hors BEF", "MLDS", "CFA Apprentissage"]}, {"id": "EPLE_n_1", "type": "Ref", "label": "EPLE_n-1", "ref": "EPLE"}, {"id": "Classe_n_1", "type": "Ref", "label": "Classe_n-1", "ref": "Niveau"}, {"id": "Filiere_n_1", "type": "Ref", "label": "Filière_n-1", "ref": "Filieres"}, {"id": "Diplome_Obtenu", "type": "Choice", "label": "Diplôme Obtenu", "choix": ["DNB", "DNB Pro", "CFG", "Néant", "CAP", "Bac pro", "Bac techno", "Bac G"]}, {"id": "Resultats_scolaires", "type": "Text", "label": "Résultats_scolaires"}, {"id": "Assiduite_absences_retard_", "type": "Text", "label": "Assiduité (absences/retard)"}, {"id": "Diversification_Parcours", "type": "Choice", "label": "Diversification_Parcours", "choix": ["Clauses sociales de formation", "Service civique combiné", "Passerelles vers l'apprentissage"]}, {"id": "Referent_identifie", "type": "Text", "label": "Référent identifié"}, {"id": "Traite_en", "type": "Choice", "label": "Traité en", "choix": ["Réseau FoQualE", "PSAD"]}, {"id": "Consentement", "type": "ChoiceList", "label": "Consentement", "choix": ["Élève", "Représentant légal 1", "Représentant légal 2", "Chef d'établissement"]}, {"id": "Elements_complementaires", "type": "Text", "label": "Eléments complémentaires"}, {"id": "Reussite_examen", "type": "Choice", "label": "Réussite_examen", "choix": ["Oui", "Non", "Sans objet"]}, {"id": "Solution_DGESCO_Autres_onglets", "type": "Choice", "label": "Solution_DGESCO_Autres onglets", "choix": ["Reprise de formation sous statut scolaire", "Reprise de formation sous statut d'apprenti", "Reprise de formation sous statut stagiaire de la formation professionnelle", "Reprise de formation dans une structure de retour à l'école", "Service civique à temps plein", "Emploi", "Pris en charge dans un dispositif hors EN (partenaire PSAD)", "Poursuite de parcours dans un dispositif MLDS (remobilisation, repréparation à l'examen)", "En recherche ou en attente de solution", "Abandon en cours d'action, injoignables"]}, {"id": "Accompagnement_Reprepa_Exam", "type": "Choice", "label": "Accompagnement_Reprépa_Exam", "choix": ["MOREA", "MOREX"]}, {"id": "Accompagnement_Academique", "type": "Choice", "label": "Accompagnement_Académique", "choix": ["PAFI", "PPRE", "Tutorat", "Clauses sociales de formation", "Action ponctuelle FoQualE (AAP)", "AvenirPro+", "PAFI-TDO", "DIL", "Élèves pris en charge dans les dispositifs relais", "Objectif réussite", "Pôle d'accueil et d'accompagnement", "MOREA", "MOREX", "Prévention-suivi individuel"]}, {"id": "Entretien_mene_par", "type": "ChoiceList", "label": "Entretien mené par", "choix": ["Chef d'établissement", "Chef d'établissement adjoint", "CPE", "RDS", "CMLDS", "Psy-EN", "Professeur principal", "Assistant social"]}, {"id": "Allophone", "type": "Choice", "label": "Allophone", "choix": ["OUI", "NON"]}, {"id": "Devenir_Reprep_Exam", "type": "Choice", "label": "Devenir_Reprepa_Exam", "choix": ["Reprise ou poursuite d'études sous statut scolaire", "Reprise ou poursuite d'études sous statut d'apprenti", "Reprise ou poursuite de parcours sous statut stagiaire de la formation professionnelle", "Service civique à temps plein", "Emploi", "Pris en charge dans un dispositif hors EN (partenaire PSAD)", "En recherche ou en attente de solution", "Abandon en cours d'action, injoignables"]}, {"id": "Type_EPLE_sortie", "type": "Choice", "label": "Type_EPLE_sortie", "choix": ["CLG", "EREA", "LP", "LPO", "LGT", "MFR", "Ecole de production", "Etablissement médico-social", "Non scolarisé", "Hors BEF", "MLDS", "CFA Apprentissage"]}];
const CALCULEES = ["Accepte_BEF2", "Age_entree_accompagnement", "Age_entrée_accompagnement", "Alerte BEF", "Alerte_BEF", "BEF_Nom", "Bucket_DGESCO", "Dept_Nom", "Duree_prise_en_charge", "Durée_prise_en_charge", "EPLE_Nom_Texte", "GPDS_structure", "Referent_decrochage", "Si_statut_Hors_Dispositif_accompagnement", "Sortie_Synthese", "Statut_DGESCO"];
const $ = (id) => document.getElementById(id);
const norm = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
const dire = (t) => { $('rapport').textContent = t; };
let aImporter = [];

function lireCSV(texte) {
  texte = texte.replace(/^﻿/, '');
  const entete = texte.split(/\r?\n/)[0];
  const sep = entete.split(';').length > entete.split(',').length ? ';' : ',';
  const lignes = [];
  let ligne = [], champ = '', guillemets = false;
  for (let i = 0; i < texte.length; i++) {
    const c = texte[i];
    if (guillemets) {
      if (c === '"' && texte[i + 1] === '"') { champ += '"'; i++; }
      else if (c === '"') guillemets = false;
      else champ += c;
    } else if (c === '"' && champ === '') guillemets = true;
    else if (c === sep) { ligne.push(champ); champ = ''; }
    else if (c === '\n') { ligne.push(champ); lignes.push(ligne); ligne = []; champ = ''; }
    else if (c !== '\r') champ += c;
  }
  if (champ !== '' || ligne.length) { ligne.push(champ); lignes.push(ligne); }
  return lignes;
}

function lireDate(s) {
  let m, a, mois, j;
  if ((m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/))) [, a, mois, j] = m;
  else if ((m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/))) [, j, mois, a] = m;
  else return null;
  const d = new Date(Date.UTC(+a, +mois - 1, +j));
  return d.getUTCDate() === +j && d.getUTCMonth() === +mois - 1 ? d.getTime() / 1000 : null;
}

async function lignesDe(table) {
  const t = await grist.docApi.fetchTable(table);
  return t.id.map((_, i) => Object.fromEntries(Object.keys(t).map((c) => [c, t[c][i]])));
}

const cle = (f) => JSON.stringify([f.BEF, norm(f.Nom), norm(f.Prenom), f.Date_naissance || null, f.Date_entretien || null]);

async function analyser(texte, bef, nomBEF) {
  const [entete, ...donnees] = lireCSV(texte);
  const position = {};
  const ignorees = [];
  entete.forEach((titre, i) => {
    const col = COLONNES.find((c) => norm(c.label) === norm(titre)) || COLONNES.find((c) => norm(c.id) === norm(titre));
    if (col && !(col.id in position)) position[col.id] = i;
    else if (!CALCULEES.some((x) => norm(x) === norm(titre))) ignorees.push(titre);
  });
  if (!('Nom' in position) || !('Prenom' in position)) throw new Error('colonnes Nom et Prenom introuvables dans ce fichier.');

  const refs = { EPLE: await lignesDe('EPLE'), Filieres: await lignesDe('Filieres'), Niveau: await lignesDe('Niveau') };
  const chercher = (table, valeur) => {
    const possibles = table === 'Niveau' ? refs.Niveau : refs[table].filter((r) => r.BEF === bef);
    return possibles.find((r) => norm(r.Nom) === norm(valeur) || norm(nomBEF + r.Nom) === norm(valeur));
  };
  const existantes = new Set((await lignesDe('Saisie')).map(cle));
  const fiches = [], anomalies = [];
  let vides = 0, doublons = 0;

  donnees.forEach((valeurs, n) => {
    const brut = (id) => (id in position ? (valeurs[position[id]] || '').trim() : '');
    if (!brut('Nom') && !brut('Prenom')) { vides++; return; }
    const fiche = { BEF: bef };
    const signaler = (col, v, suite) => anomalies.push(`Ligne ${n + 2}, ${col.label} : « ${v} » ${suite}`);
    for (const col of COLONNES) {
      const v = brut(col.id);
      if (!v) continue;
      if (col.type === 'Date') {
        const d = lireDate(v);
        if (d === null) signaler(col, v, '→ date illisible, laissée vide');
        else fiche[col.id] = d;
      } else if (col.type === 'Ref') {
        const trouve = chercher(col.ref, v);
        if (trouve) fiche[col.id] = trouve.id;
        else signaler(col, v, '→ introuvable pour ce BEF, laissé vide');
      } else if (col.type === 'ChoiceList') {
        let liste;
        try { liste = v.startsWith('[') ? JSON.parse(v) : v.split(','); } catch (e) { liste = v.split(','); }
        liste = liste.map((x) => String(x).trim()).filter(Boolean);
        liste.filter((x) => !col.choix.includes(x)).forEach((x) => signaler(col, x, '→ hors liste, conservé'));
        fiche[col.id] = ['L', ...liste];
      } else {
        if (col.type === 'Choice' && !col.choix.includes(v)) signaler(col, v, '→ hors liste, conservé');
        fiche[col.id] = v;
      }
    }
    if (existantes.has(cle(fiche))) doublons++;
    else fiches.push(fiche);
  });
  const absentes = COLONNES.filter((c) => !(c.id in position)).map((c) => c.label);
  return { fiches, anomalies, vides, doublons, ignorees, absentes };
}

function oublier() { aImporter = []; $('importer').disabled = true; dire(''); }

async function verifier() {
  oublier();
  try {
    const fichier = $('fichier').files[0];
    const bef = Number($('bef').value);
    if (!bef || !fichier) { dire('Choisissez le BEF et le fichier.'); return; }
    const nomBEF = $('bef').selectedOptions[0].textContent;
    const r = await analyser(await fichier.text(), bef, nomBEF);
    aImporter = r.fiches;
    $('importer').disabled = !r.fiches.length;
    dire([
      `BEF : ${nomBEF}`,
      `Fiches à importer : ${r.fiches.length}`,
      `Lignes vides ignorées : ${r.vides} ; fiches déjà présentes ignorées : ${r.doublons}`,
      `Colonnes du fichier non reprises : ${r.ignorees.join(', ') || 'aucune'}`,
      `Colonnes de Saisie absentes du fichier : ${r.absentes.join(', ') || 'aucune'}`,
      `Anomalies : ${r.anomalies.length || 'aucune'}`,
      ...r.anomalies
    ].join('\n'));
  } catch (e) { dire('Erreur : ' + e.message); }
}

async function importer() {
  if (!aImporter.length) return;
  $('importer').disabled = true;
  try {
    const colonnes = [...new Set(aImporter.flatMap(Object.keys))];
    const vide = (id) => {
      const type = (COLONNES.find((c) => c.id === id) || {}).type;
      return type === 'Ref' ? 0 : (type === 'Date' || type === 'ChoiceList') ? null : '';
    };
    const valeurs = Object.fromEntries(colonnes.map((c) => [c, aImporter.map((f) => (c in f ? f[c] : vide(c)))]));
    await grist.docApi.applyUserActions([['BulkAddRecord', 'Saisie', aImporter.map(() => null), valeurs]]);
    dire(`✅ ${aImporter.length} fiche(s) ajoutée(s) dans Saisie.`);
    aImporter = [];
  } catch (e) { dire('Erreur, rien n\'a été importé : ' + e.message); }
}

async function demarrer() {
  try {
    const befs = (await lignesDe('BEF')).filter((b) => b.Nom).sort((a, b) => a.Nom.localeCompare(b.Nom, 'fr'));
    $('bef').replaceChildren(new Option('— choisir —', ''), ...befs.map((b) => new Option(b.Nom, b.id)));
  } catch (e) { dire('Lecture impossible : ' + e.message); }
}

$('bef').addEventListener('change', oublier);
$('fichier').addEventListener('change', oublier);
$('verifier').addEventListener('click', verifier);
$('importer').addEventListener('click', importer);
grist.ready({ requiredAccess: 'full' });
demarrer();

  }
};
