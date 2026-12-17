/* Module « Enquête DGESCO » : code du document Grist de référence (REPÈRES v2), repris tel quel.
   Il s'exécute dans son cadre : document = le cadre du module, grist = l'API du document. */
REPERES_MODULES["dgesco"] = {
  titre: "Enquête DGESCO",
  css: ".mod-dgesco{font-family:system-ui,'Segoe UI',Arial,sans-serif;margin:0;padding:16px;color:#0b0b0b;background:#fcfcfb;font-size:13px}\n.mod-dgesco h2{margin:0 0 10px;font-size:18px}\n.mod-dgesco h3{margin:16px 0 6px;font-size:14px}\n.mod-dgesco label{margin-right:14px;display:inline-block;margin-bottom:8px}\n.mod-dgesco select,.mod-dgesco input,.mod-dgesco button{font:inherit;padding:3px 6px;margin-left:4px}\n.mod-dgesco #controle{border:1px solid #e1e0d9;border-radius:8px;padding:10px;background:#fff;white-space:pre-wrap}\n.mod-dgesco .defile{overflow:auto;max-height:380px}\n.mod-dgesco table{border-collapse:collapse;background:#fff;font-variant-numeric:tabular-nums}\n.mod-dgesco th,.mod-dgesco td{border:1px solid #e1e0d9;padding:3px 7px;text-align:center}\n.mod-dgesco thead th{position:sticky;top:0;background:#f3f2ee;vertical-align:bottom;font-weight:600}\n.mod-dgesco tbody th{text-align:left;font-weight:normal;white-space:nowrap}\n.mod-dgesco tr.total th,.mod-dgesco tr.total td{font-weight:700;background:#f3f2ee}",
  html: "<h2>Enquête DGESCO (MLDS)</h2>\n<div>\n<label>Année scolaire<select id=\"annee\"></select></label>\n<label><input type=\"checkbox\" id=\"prive\" checked> Compter les élèves du privé sous contrat sur la ligne « Enseignement privé »</label>\n<button id=\"actualiser\">Actualiser</button>\n</div>\n<div id=\"controle\"></div>\n<p><label>Fichier officiel vierge (.xlsx)<input type=\"file\" id=\"modele\" accept=\".xlsx\"></label>\n<button id=\"remplir\">Remplir et télécharger</button> <span id=\"etat\"></span></p>\n<div id=\"tableaux\"></div>",
  run: function (document, grist) {
const $ = (id) => document.getElementById(id);
const norm = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();

// ------------------------------------------------------------- règles (à modifier ici)
const PARCOURS = ['PAFI', 'PPRE', 'Tutorat', 'Clauses sociales de formation', 'Action ponctuelle FoQualE (AAP)', 'AvenirPro+', 'PAFI-TDO', 'DIL'].map(norm);
const RELAIS = norm('Élèves pris en charge dans les dispositifs relais');

function dispositif(f) {
  const acc = norm(f.Accompagnement_Academique), rep = norm(f.Accompagnement_Reprepa_Exam);
  if (['morea', 'morex'].includes(rep) || ['morea', 'morex'].includes(acc)) return 'reprepa';
  if (acc === norm('Objectif réussite') || (acc === 'dil' && norm(f.Niveau) === norm('Non scolarisé'))) return 'sas';
  if (acc === norm("Pôle d'accueil et d'accompagnement")) return 'remob';
  return 'hors';
}

// rapproche les différents libellés d'une même solution
function solution(v) {
  const s = norm(v);
  if (!s) return '';
  if (s.includes('dispositif mlds')) return 'poursuite';
  if (s.includes('hors en')) return 'horsEN';
  if (s.includes('retour a l')) return 'retour';
  if (s.includes('apprenti')) return 'apprenti';
  if (s.includes('stagiaire')) return 'stagiaire';
  if (s.includes('statut scolaire')) return 'scolaire';
  if (s.includes('service civique')) return 'civique';
  if (s === 'emploi') return 'emploi';
  if (s.includes('recherche')) return 'recherche';
  if (s.includes('abandon')) return 'abandon';
  return '?';
}

function suivant(v) {
  const s = norm(v);
  return s.includes('remobilisation') ? 'remob' : s.includes('repreparation') ? 'reprepa' : '';
}

function devenir(f, d) {
  if (d === 'hors' && PARCOURS.includes(norm(f.Accompagnement_Academique))) return 'parcours';
  if (d === 'hors' && norm(f.Accompagnement_Academique) === RELAIS) return 'relais';
  if (d === 'reprepa') return solution(f.Devenir_Reprep_Exam) || solution(f.Solution_DGESCO_Autres_onglets);
  return solution(f.Solution_DGESCO_Autres_onglets);
}

const ATTENTE_ACCOMPAGNEMENT = 'En attente : accompagnement à statuer';
const ATTENTE_DEVENIR = 'En attente : devenir ou solution';
const typeMotif = (m) => (m === ATTENTE_ACCOMPAGNEMENT ? 0 : m.startsWith(ATTENTE_DEVENIR) ? 1 : 2);

// ------------------------------------------------------------- structure du fichier officiel
const S = { scolaire: 'Reprise scolaire', apprenti: 'Apprenti', stagiaire: 'Stagiaire formation pro', retour: "Retour à l'école",
  civique: 'Service civique', emploi: 'Emploi', horsEN: 'Hors EN (PSAD)', poursuite: 'Poursuite MLDS', recherche: 'En recherche', abandon: 'Abandon' };
const col = (cle, lettre, titre) => ({ cle, lettre, titre: titre || S[cle] });
const ONGLETS = [
  { id: 'hors', feuille: 'Hors dispositifs MLDS', debut: 11, colonnes: [col('parcours', 'F', 'Parcours personnalisés'), col('relais', 'I', 'Dispositifs relais'),
    col('scolaire', 'L'), col('apprenti', 'O'), col('stagiaire', 'R'), col('retour', 'U'), col('civique', 'X'), col('emploi', 'AA'), col('horsEN', 'AD'), col('recherche', 'AG')] },
  { id: 'sas', feuille: 'MLDS SAS positionnement', debut: 10, colonnes: ['scolaire', 'apprenti', 'stagiaire', 'retour', 'civique', 'emploi', 'horsEN', 'poursuite', 'recherche', 'abandon']
    .map((c, i) => col(c, ['F', 'I', 'L', 'O', 'R', 'U', 'X', 'AA', 'AD', 'AG'][i])) },
  { id: 'remob', feuille: 'MLDS remob & remise', debut: 10, colonnes: ['scolaire', 'apprenti', 'stagiaire', 'retour', 'civique', 'emploi', 'horsEN', 'recherche', 'abandon']
    .map((c, i) => col(c, ['F', 'I', 'L', 'O', 'R', 'U', 'X', 'AA', 'AD'][i])) },
  { id: 'reprepa', feuille: 'MLDS repréparation exam', colonnes: [col('reussite', 'F', "Réussite à l'examen"),
    ...['scolaire', 'apprenti', 'stagiaire', 'civique', 'emploi', 'horsEN', 'recherche', 'abandon'].map((c, i) => col(c, ['I', 'L', 'O', 'R', 'U', 'X', 'AA', 'AD'][i]))] },
  { id: 'diversification', feuille: 'MLDS Diversification parcours', debut: 10, colonnes: [col('clauses', 'F', 'Clauses sociales'),
    col('combine', 'I', 'Service civique combiné'), col('passerelle', 'L', 'Passerelles apprentissage')] }
];
const TITRES = { hors: 'Hors dispositifs MLDS', sas: 'SAS de positionnement', remob: 'Remobilisation et remise à niveau',
  reprepa: "Repréparation à l'examen", diversification: 'Diversification des parcours' };

const SECTIONS = {
  college: ['6e-5e', '4ème Générale', '3ème Générale', '4ème et 3ème SEGPA', '3ème Prépa métiers', 'EREA', 'Allophones', 'Autres'],
  pro: ['1ère année CAP', 'Terminale CAP', '2nde pro', '1ère pro', 'Terminale pro', 'Apprentissage III', 'Apprentissage IV', 'EREA', 'Allophones', 'Autres'],
  gt: ['2nde GT', '1ère GT', 'Terminale GT', 'EREA', 'Allophones', 'Autres']
};
const NOMS_SECTIONS = { college: 'Collège', pro: 'Lycée pro', gt: 'Lycée GT' };
const NIVEAUX = {
  'Sixième': ['college', 0], 'Cinquième': ['college', 0], 'Quatrième': ['college', 1], 'Troisième': ['college', 2], 'SEGPA (4ème/3ème)': ['college', 3], 'Troisième Prépa métiers': ['college', 4],
  '1CAP2': ['pro', 0], '2CAP2': ['pro', 1], 'CAP 1 an': ['pro', 1], '2nde PRO': ['pro', 2], '1ère PRO': ['pro', 3], 'Term PRO': ['pro', 4],
  'Apprentissage niveau III (CAP)': ['pro', 5], 'Apprentissage niveau IV (BAC)': ['pro', 6],
  'Seconde GT': ['gt', 0], 'Première générale': ['gt', 1], 'Première technologique': ['gt', 1], 'Terminale générale': ['gt', 2], 'Terminale technologique': ['gt', 2]
};
const NIVEAU = new Map(Object.entries(NIVEAUX).map(([k, v]) => [norm(k), v]));

// liste des lignes d'un onglet, avec leur numéro dans le fichier Excel
function lignes(o) {
  if (o.id === 'reprepa') return [{ cle: 'pro1', nom: 'Terminale CAP', n: 10 }, { cle: 'pro4', nom: 'Terminale professionnelle', n: 11 },
    { total: ['pro1', 'pro4'], nom: 'Total lycée professionnel' }, { cle: 'gt2', nom: 'Terminale GT', n: 13 }, { total: ['gt2'], nom: 'Total lycée GT' },
    { total: ['pro1', 'pro4', 'gt2'], nom: 'TOTAL' }];
  const res = [];
  let n = o.debut;
  const toutes = [];
  for (const [s, noms] of Object.entries(SECTIONS)) {
    noms.forEach((nom, i) => { res.push({ cle: s + i, nom, n: n++ }); toutes.push(s + i); });
    res.push({ total: noms.map((_, i) => s + i), nom: 'Total ' + NOMS_SECTIONS[s] });
    n++;
  }
  if (o.id !== 'diversification') {
    res.push({ cle: 'prive', nom: 'Enseignement privé sous contrat', n: n++ }, { cle: 'autres', nom: 'Autres', n: n++ });
    toutes.push('prive', 'autres');
  }
  res.push({ total: toutes, nom: 'TOTAL' });
  return res;
}

function ligneDe(f, onglet, priveALaPart) {
  const niveau = NIVEAU.get(norm(f.Niveau));
  if (onglet === 'reprepa') {
    const cle = niveau && niveau[0] + niveau[1];
    return ['pro1', 'pro4', 'gt2'].includes(cle) ? cle : null;
  }
  const avecPrive = onglet !== 'diversification';
  if (avecPrive && priveALaPart && f.prive) return 'prive';
  const section = niveau ? niveau[0] : null;
  const special = norm(f.Type_etablissement) === 'erea' ? 'EREA' : f.Allophone === 'OUI' ? 'Allophones' : '';
  if (section) return section + (special ? SECTIONS[section].indexOf(special) : niveau[1]);
  return avecPrive ? 'autres' : null;
}

// ------------------------------------------------------------- calcul
const eleve = (f) => [f.Nom, f.Prenom, f.Date_naissance].map(norm).join('|');
const recente = (a, b) => (a.Date_entretien || 0) - (b.Date_entretien || 0) || a.id - b.id;

function calculer(fiches, priveALaPart) {
  const comptes = Object.fromEntries(ONGLETS.map((o) => [o.id, {}]));
  const problemes = [];
  const ajouter = (onglet, ligne, cle, sexe) => {
    const l = comptes[onglet][ligne] || (comptes[onglet][ligne] = {});
    const c = l[cle] || (l[cle] = [0, 0]);
    c[sexe]++;
  };
  const sexeDe = (f) => (f.Sexe === 'FILLE' ? 0 : f.Sexe === 'GARCON' ? 1 : null);
  const signaler = (f, motif) => problemes.push([f.BEF_Nom || '', f.Nom || '', f.Prenom || '', motif]);

  // onglets 2 à 5 : un seul entretien de situation par jeune (le plus récent)
  const situations = new Map();
  let prevention = 0, multiples = 0;
  fiches.forEach((f) => {
    if (f.Type_entretien !== 'Entretien de situation') { if (f.Type_entretien) prevention++; else signaler(f, "type d'entretien non renseigné"); return; }
    const k = eleve(f);
    if (!situations.has(k)) situations.set(k, []);
    situations.get(k).push(f);
  });
  situations.forEach((liste) => {
    liste.sort(recente);
    const f = liste[liste.length - 1];
    if (liste.length > 1) multiples++;
    const sexe = sexeDe(f), d = dispositif(f);
    if (sexe === null) return signaler(f, 'sexe non renseigné');
    // étape 2 du formulaire pas encore faite : attente normale, pas une erreur de saisie
    if (!norm(f.Accompagnement_Academique) && !norm(f.Accompagnement_Reprepa_Exam) && !norm(f.Solution_DGESCO_Autres_onglets)) {
      return signaler(f, ATTENTE_ACCOMPAGNEMENT);
    }
    // un passage = un onglet dans lequel le jeune doit figurer
    const suite = suivant(f.Dispositif_suivant_le_SAS);
    if (d !== 'sas' && suite) return signaler(f, "« Dispositif suivant le SAS » rempli alors que l'accompagnement n'est pas un SAS");
    const passages = [{ d, cle: devenir(f, d) }];
    if (d === 'sas' && suite) {
      passages[0].cle = 'poursuite';
      passages.push({ d: suite, cle: devenir(f, suite) });
    } else if (d === 'sas' && passages[0].cle === 'poursuite') {
      return signaler(f, 'poursuite en dispositif MLDS : remplir « Dispositif suivant le SAS »');
    }
    // le jeune n'est compté que si tous ses passages peuvent l'être, pour garder des totaux cohérents
    for (const x of passages) {
      x.ligne = ligneDe(f, x.d, priveALaPart);
      if (!x.ligne) return signaler(f, "repréparation à l'examen hors classe de Terminale");
      if (!x.cle) return signaler(f, ATTENTE_DEVENIR + ' (' + TITRES[x.d] + ')');
      if (!ONGLETS.find((o) => o.id === x.d).colonnes.some((c) => c.cle === x.cle)) {
        return signaler(f, TITRES[x.d] + " : cette solution n'a pas de colonne dans cet onglet");
      }
    }
    passages.forEach((x) => {
      ajouter(x.d, x.ligne, 'nombre', sexe);
      ajouter(x.d, x.ligne, x.cle, sexe);
      if (x.d === 'reprepa' && f.Reussite_examen === 'Oui') ajouter(x.d, x.ligne, 'reussite', sexe);
    });
  });

  // diversification : tout élève accompagné, une fois par type de parcours
  const vus = new Set();
  fiches.forEach((f) => {
    const v = norm(f.Diversification_Parcours);
    if (!v) return;
    const cle = v.includes('clauses') ? 'clauses' : v.includes('civique') ? 'combine' : 'passerelle';
    const sexe = sexeDe(f), ligne = ligneDe(f, 'diversification', priveALaPart), k = eleve(f);
    if (sexe === null || !ligne) return signaler(f, 'diversification : sexe ou niveau impossible à classer');
    if (!vus.has(k)) { vus.add(k); ajouter('diversification', ligne, 'nombre', sexe); }
    if (!vus.has(k + cle)) { vus.add(k + cle); ajouter('diversification', ligne, cle, sexe); }
  });
  return { comptes, problemes, prevention, multiples, jeunes: situations.size };
}

const valeur = (comptes, onglet, ligne, cle) => (comptes[onglet][ligne] || {})[cle] || [0, 0];

// ------------------------------------------------------------- affichage
let fiches = [], resultat = null;

function el(balise, contenu, classe) {
  const e = document.createElement(balise);
  if (contenu !== undefined) e.textContent = contenu;
  if (classe) e.className = classe;
  return e;
}

function table(entete, corps) {
  const zone = el('div', undefined, 'defile'), t = zone.appendChild(el('table'));
  const tete = t.appendChild(el('thead')).appendChild(el('tr'));
  entete.forEach((v) => tete.appendChild(el('th', v)));
  const tbody = t.appendChild(el('tbody'));
  corps.forEach(([valeurs, classe]) => {
    const tr = tbody.appendChild(el('tr', undefined, classe));
    valeurs.forEach((v, i) => tr.appendChild(el(i ? 'td' : 'th', v)));
  });
  return zone;
}

function afficher() {
  const annee = $('annee').value;
  const choisies = fiches.filter((f) => f.Annee_scolaire === annee);
  resultat = calculer(choisies, $('prive').checked);
  const sansAnnee = fiches.filter((f) => !f.Annee_scolaire).length;
  const zone = $('tableaux');
  zone.replaceChildren();
  const bilan = [`${choisies.length} fiche(s) en ${annee || '?'}, parmi celles que vous avez le droit de voir.`,
    `Jeunes ayant un entretien de situation : ${resultat.jeunes}. Fiches de prévention non comptées (hors diversification) : ${resultat.prevention}.`];
  if (sansAnnee) bilan.push(`⚠ ${sansAnnee} fiche(s) sans année scolaire, non comptées.`);
  if (horsMLDS) bilan.push(`${horsMLDS} fiche(s) « Suivi MLDS : Non » écartée(s) de cette enquête (toutes années).`);
  if (resultat.multiples) bilan.push(`⚠ ${resultat.multiples} jeune(s) avec plusieurs entretiens de situation : seul le plus récent est compté.`);
  const nombres = [0, 1, 2].map((t) => resultat.problemes.filter((p) => typeMotif(p[3]) === t).length);
  bilan.push(resultat.problemes.length ? `⚠ Enquête incomplète (détail en bas). En attente d'un accompagnement : ${nombres[0]} ; en attente d'un devenir : ${nombres[1]} ; saisies à vérifier : ${nombres[2]}.` : '✅ Toutes les fiches sont classées.');
  if (fiches.length && !('Dispositif_suivant_le_SAS' in fiches[0])) bilan.unshift('⚠ La colonne « Dispositif suivant le SAS » (identifiant Dispositif_suivant_le_SAS) est introuvable dans Saisie.');
  $('controle').textContent = bilan.join('\n');

  ONGLETS.forEach((o) => {
    zone.appendChild(el('h3', TITRES[o.id]));
    const entete = ['Niveau', 'Jeunes F', 'Jeunes G', ...o.colonnes.flatMap((c) => [c.titre + ' F', 'G'])];
    const corps = lignes(o).map((l) => {
      const cles = l.total || [l.cle];
      const v = ['nombre', ...o.colonnes.map((c) => c.cle)].flatMap((c) =>
        cles.reduce((s, k) => { const x = valeur(resultat.comptes, o.id, k, c); return [s[0] + x[0], s[1] + x[1]]; }, [0, 0]));
      return [[l.nom, ...v], l.total ? 'total' : ''];
    });
    zone.appendChild(table(entete, corps));
  });
  if (resultat.problemes.length) {
    zone.appendChild(el('h3', 'Suivi par BEF des fiches non classées'));
    const befs = [...new Set(resultat.problemes.map((p) => p[0]))].sort((a, b) => a.localeCompare(b, 'fr'));
    zone.appendChild(table(['BEF', 'Accompagnement à statuer', 'Devenir attendu', 'Saisie à vérifier'], befs.map((b) =>
      [[b || 'Non renseigné', ...[0, 1, 2].map((t) => resultat.problemes.filter((p) => p[0] === b && typeMotif(p[3]) === t).length)]])));
    zone.appendChild(el('h3', 'Fiches à compléter'));
    zone.appendChild(table(['BEF', 'Nom', 'Prénom', 'Motif'], resultat.problemes.map((p) => [p])));
  }
}

// ------------------------------------------------------------- écriture dans le fichier officiel
const XML = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const numero = (lettres) => [...lettres].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0);
const lettres = (n) => (n > 26 ? lettres(Math.floor((n - 1) / 26)) : '') + String.fromCharCode(65 + (n - 1) % 26);

function poser(doc, ref, nombre) {
  const [, c, n] = ref.match(/^([A-Z]+)(\d+)$/);
  const donnees = doc.getElementsByTagNameNS(XML, 'sheetData')[0];
  const rangs = [...donnees.getElementsByTagNameNS(XML, 'row')];
  let rang = rangs.find((r) => r.getAttribute('r') === n);
  if (!rang) {
    rang = doc.createElementNS(XML, 'row');
    rang.setAttribute('r', n);
    donnees.insertBefore(rang, rangs.find((r) => +r.getAttribute('r') > +n) || null);
  }
  const cases = [...rang.getElementsByTagNameNS(XML, 'c')];
  let cellule = cases.find((x) => x.getAttribute('r') === ref);
  if (!cellule) {
    cellule = doc.createElementNS(XML, 'c');
    cellule.setAttribute('r', ref);
    rang.insertBefore(cellule, cases.find((x) => numero(x.getAttribute('r').replace(/\d/g, '')) > numero(c)) || null);
  }
  if (cellule.getElementsByTagNameNS(XML, 'f').length) throw new Error('la case ' + ref + ' contient une formule : ce fichier ne correspond pas au modèle attendu.');
  while (cellule.firstChild) cellule.removeChild(cellule.firstChild);
  cellule.removeAttribute('t');
  if (nombre) {
    const v = cellule.appendChild(doc.createElementNS(XML, 'v'));
    v.textContent = nombre;
  }
}

async function remplirModele(contenu, comptes) {
  const zip = await JSZip.loadAsync(contenu);
  const lire = async (chemin) => new DOMParser().parseFromString(await zip.file(chemin).async('string'), 'application/xml');
  const ecrire = (chemin, doc) => zip.file(chemin, new XMLSerializer().serializeToString(doc));
  const classeur = await lire('xl/workbook.xml');
  const liens = await lire('xl/_rels/workbook.xml.rels');
  const cibles = new Map([...liens.getElementsByTagName('Relationship')].map((r) => [r.getAttribute('Id'), r.getAttribute('Target')]));
  const feuilles = new Map([...classeur.getElementsByTagNameNS(XML, 'sheet')].map((s) =>
    [norm(s.getAttribute('name')), 'xl/' + cibles.get(s.getAttribute('r:id')).replace(/^\/?(xl\/)?/, '')]));
  for (const o of ONGLETS) {
    const chemin = feuilles.get(norm(o.feuille));
    if (!chemin) throw new Error('onglet « ' + o.feuille + ' » introuvable dans le fichier.');
    const doc = await lire(chemin);
    for (const l of lignes(o).filter((x) => x.n)) {
      for (const c of [{ cle: 'nombre', lettre: 'C' }, ...o.colonnes]) {
        const [f, g] = valeur(comptes, o.id, l.cle, c.cle);
        poser(doc, c.lettre + l.n, f);
        poser(doc, lettres(numero(c.lettre) + 1) + l.n, g);
      }
    }
    ecrire(chemin, doc);
  }
  // on efface les anciens résultats mémorisés des formules, pour forcer leur recalcul
  for (const chemin of feuilles.values()) {
    const doc = await lire(chemin);
    for (const c of doc.getElementsByTagNameNS(XML, 'c')) {
      if (!c.getElementsByTagNameNS(XML, 'f').length) continue;
      for (const v of [...c.getElementsByTagNameNS(XML, 'v')]) c.removeChild(v);
      c.removeAttribute('t');
    }
    ecrire(chemin, doc);
  }
  // Excel recalcule les totaux à l'ouverture
  let calcul = classeur.getElementsByTagNameNS(XML, 'calcPr')[0];
  if (calcul) { calcul.setAttribute('fullCalcOnLoad', '1'); ecrire('xl/workbook.xml', classeur); }
  return zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
}

async function remplir() {
  $('etat').textContent = '';
  try {
    const fichier = $('modele').files[0];
    if (!fichier) throw new Error('choisissez le fichier officiel vierge.');
    const blob = await remplirModele(await fichier.arrayBuffer(), resultat.comptes);
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'ACADEMIE_MLDS.xlsx';
    a.click();
    $('etat').textContent = 'Fichier téléchargé.' + (resultat.problemes.length ? ' Attention : des fiches ne sont pas classées.' : '');
  } catch (e) { $('etat').textContent = 'Erreur : ' + e.message; }
}

// ------------------------------------------------------------- chargement
async function lignesDe(nom) {
  const t = await grist.docApi.fetchTable(nom);
  return t.id.map((_, i) => Object.fromEntries(Object.keys(t).map((c) => [c, t[c][i]])));
}

let horsMLDS = 0;
async function charger() {
  try {
    const eple = new Map((await lignesDe('EPLE')).map((e) => [e.id, norm(e.SECTEUR)]));
    const toutes = (await lignesDe('Saisie')).filter((f) => f.Nom || f.Prenom || !('Nom' in f));
    horsMLDS = toutes.filter((f) => f.Suivi_MLDS === 'Non').length;
    fiches = toutes.filter((f) => f.Suivi_MLDS !== 'Non')
      .map((f) => ({ ...f, prive: eple.get(f.EPLE) === 'prive sous contrat' }));
    const avant = $('annee').value;
    const annees = [...new Set(fiches.map((f) => f.Annee_scolaire).filter(Boolean))].sort().reverse();
    $('annee').replaceChildren(...annees.map((a) => new Option(a, a)));
    if (annees.includes(avant)) $('annee').value = avant;
    afficher();
  } catch (e) { $('controle').textContent = 'Lecture impossible : ' + e.message; }
}

$('annee').addEventListener('change', afficher);
$('prive').addEventListener('change', afficher);
$('actualiser').addEventListener('click', charger);
$('remplir').addEventListener('click', remplir);
grist.ready({ requiredAccess: 'full' });
charger();

  }
};
