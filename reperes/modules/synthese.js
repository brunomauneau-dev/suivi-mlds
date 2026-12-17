/* Module « Synthèse des accompagnements » : code du document Grist de référence (REPÈRES v2), repris tel quel.
   Il s'exécute dans son cadre : document = le cadre du module, grist = l'API du document. */
REPERES_MODULES["synthese"] = {
  titre: "Synthèse des accompagnements",
  css: ".mod-synthese{font-family:'Segoe UI',Arial,sans-serif;margin:0;padding:14px;color:#262633;background:#fff;font-size:13px}\n.mod-synthese label{margin-right:14px;display:inline-block;margin-bottom:8px}\n.mod-synthese select,.mod-synthese button{padding:4px 6px;margin-left:4px}\n.mod-synthese #zone{overflow:auto;max-height:75vh}\n.mod-synthese table{border-collapse:collapse}\n.mod-synthese th,.mod-synthese td{border:1px solid #d6d6de;padding:4px 8px;text-align:center}\n.mod-synthese thead th{background:#eef0fa;position:sticky;top:0;vertical-align:bottom}\n.mod-synthese tbody th{text-align:left;font-weight:normal;white-space:nowrap}\n.mod-synthese .total{font-weight:bold;background:#f5f5f8}",
  html: "<h3>Accompagnement académique</h3>\n<div>\n<label>Lignes<select id=\"lignes\"></select></label>\n<label>BEF<select id=\"f_BEF_Nom\"></select></label>\n<label>Année scolaire<select id=\"f_Annee_scolaire\"></select></label>\n<button id=\"actualiser\">Actualiser</button>\n<button id=\"exporter\">Exporter en CSV</button>\n</div>\n<p id=\"info\"></p>\n<div id=\"zone\"></div>",
  run: function (document, grist) {
const DIMENSIONS = [
  ['BEF_Nom', 'BEF'], ['Niveau', 'Niveau'], ['EPLE_Nom_Texte', 'EPLE'], ['Dept_Nom', 'Département'],
  ['Type_etablissement', "Type d'établissement"], ['Sexe', 'Sexe'], ['Type_entretien', "Type d'entretien"]
];
const TYPES = ['PAFI', 'PPRE', 'Tutorat', 'Clauses sociales de formation', 'Action ponctuelle FoQualE (AAP)',
  'AvenirPro+', 'PAFI-TDO', 'DIL', 'Élèves pris en charge dans les dispositifs relais', 'Objectif réussite',
  "Pôle d'accueil et d'accompagnement", 'MOREA', 'MOREX', 'Prévention-suivi individuel'];
const VIDE = 'Non renseigné';
const $ = (id) => document.getElementById(id);
let fiches = [];
let tableau = [];

const texte = (v) => (v === null || v === undefined || v === '') ? VIDE : String(v);
const trier = (a, b) => a.localeCompare(b, 'fr', { numeric: true });

function remplir(select, options) {
  const avant = select.value;
  select.replaceChildren(...options.map(([valeur, libelle]) => new Option(libelle, valeur)));
  if (options.some(([valeur]) => valeur === avant)) select.value = avant;
}

function cellule(balise, contenu, classe) {
  const e = document.createElement(balise);
  e.textContent = contenu;
  if (classe) e.className = classe;
  return e;
}

function afficher() {
  const dim = $('lignes').value;
  const selection = fiches.filter((f) => ['BEF_Nom', 'Annee_scolaire'].every((c) => {
    const voulu = $('f_' + c).value;
    return !voulu || texte(f[c]) === voulu;
  }));
  // Les fiches « Suivi MLDS : Non » (suivi OF seul) ne sont pas comptées ; une case vide est comptée
  const choisies = selection.filter((f) => f.Suivi_MLDS !== 'Non');
  const ecartees = selection.length - choisies.length;
  const autres = [...new Set(choisies.map((f) => texte(f.Accompagnement_Academique)))]
    .filter((t) => t !== VIDE && !TYPES.includes(t));
  const colonnes = [...TYPES, ...autres, VIDE];
  const lignes = [...new Set(choisies.map((f) => texte(f[dim])))].sort(trier);
  const compter = (l, c) => choisies.filter((f) =>
    (l === null || texte(f[dim]) === l) && (c === null || texte(f.Accompagnement_Academique) === c)).length;

  const titre = DIMENSIONS.find(([c]) => c === dim)[1];
  tableau = [[titre, ...colonnes, 'Total'],
    ...lignes.map((l) => [l, ...colonnes.map((c) => compter(l, c)), compter(l, null)]),
    ['Total', ...colonnes.map((c) => compter(null, c)), compter(null, null)]];

  const table = document.createElement('table');
  const tete = table.createTHead().insertRow();
  tableau[0].forEach((v) => tete.appendChild(cellule('th', v)));
  const corps = table.createTBody();
  tableau.slice(1).forEach((ligne, i) => {
    const tr = corps.insertRow();
    const derniere = i === tableau.length - 2;
    ligne.forEach((v, j) => tr.appendChild(cellule(j === 0 ? 'th' : 'td', j > 0 && v === 0 ? '' : v,
      derniere || j === ligne.length - 1 ? 'total' : '')));
  });
  $('zone').replaceChildren(table);
  $('info').textContent = choisies.length + ' fiche(s) comptée(s), parmi celles que vous avez le droit de voir.' +
    (ecartees ? ' ' + ecartees + ' fiche(s) « Suivi MLDS : Non » non comptée(s).' : '');
}

async function charger() {
  try {
    const t = await grist.docApi.fetchTable('Saisie');
    fiches = t.id.map((_, i) => Object.fromEntries(Object.keys(t).map((c) => [c, t[c][i]])))
      .filter((f) => f.Nom || f.Prenom || !('Nom' in f)); // ignore les lignes vides (identité masquée : on garde)
    for (const [c, tous] of [['BEF_Nom', 'Tous'], ['Annee_scolaire', 'Toutes']]) {
      const valeurs = [...new Set(fiches.map((f) => texte(f[c])))].sort(trier);
      remplir($('f_' + c), [['', tous], ...valeurs.map((v) => [v, v])]);
    }
    const presentes = DIMENSIONS.filter(([c]) => c in t);
    remplir($('lignes'), presentes);
    afficher();
  } catch (e) {
    $('info').textContent = 'Lecture impossible : ' + e.message;
  }
}

function exporter() {
  const csv = tableau.map((l) => l.map((v) => {
    let s = String(v);
    if (/^[=+\-@]/.test(s)) s = "'" + s; // évite l'interprétation comme formule
    return '"' + s.replace(/"/g, '""') + '"';
  }).join(';')).join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }));
  a.download = 'accompagnement_academique.csv';
  a.click();
}

['lignes', 'f_BEF_Nom', 'f_Annee_scolaire'].forEach((id) => $(id).addEventListener('change', afficher));
$('actualiser').addEventListener('click', charger);
$('exporter').addEventListener('click', exporter);
grist.ready({ requiredAccess: 'full' });
charger();

  }
};
