/* Module « Enquête OF » : code du document Grist de référence (REPÈRES v2), repris tel quel.
   Il s'exécute dans son cadre : document = le cadre du module, grist = l'API du document. */
REPERES_MODULES["of"] = {
  titre: "Enquête OF",
  css: ".mod-of{font-family:system-ui,'Segoe UI',Arial,sans-serif;margin:0;padding:16px;color:#0b0b0b;background:#fcfcfb;font-size:13px}\n.mod-of h2{margin:0 0 10px;font-size:18px}\n.mod-of h3{margin:18px 0 6px;font-size:14px}\n.mod-of label{margin-right:14px;display:inline-block;margin-bottom:8px}\n.mod-of select,.mod-of input,.mod-of button{font:inherit;padding:3px 6px;margin-left:4px;max-width:460px}\n.mod-of .cadre{border:1px solid #e1e0d9;border-radius:8px;padding:10px;background:#fff;white-space:pre-wrap;margin-bottom:10px}\n.mod-of .defile{overflow:auto;max-height:440px}\n.mod-of table{border-collapse:collapse;background:#fff;font-variant-numeric:tabular-nums}\n.mod-of th,.mod-of td{border:1px solid #e1e0d9;padding:3px 7px;text-align:center;white-space:nowrap}\n.mod-of thead th{position:sticky;top:0;background:#f3f2ee;font-weight:600}\n.mod-of tbody th{text-align:left;font-weight:normal;position:sticky;left:0;background:#fff}\n.mod-of tr.total th,.mod-of tr.total td{font-weight:700;background:#f3f2ee}",
  html: "<h2>Suivi des jeunes relevant de l'obligation de formation (16-18 ans)</h2>\n<div id=\"installation\" class=\"cadre\" hidden>Le suivi n'est pas encore installé. Réservé au propriétaire du document, à faire d'abord sur une copie.\n<button id=\"installer\">Installer</button></div>\n<div id=\"application\" hidden>\n<h3>Ajouter une entrée en dispositif ou en solution</h3>\n<div class=\"cadre\">\n<label>Jeune<select id=\"jeune\"></select></label>\n<label>Date d'entrée<input type=\"date\" id=\"date\"></label>\n<label>Dispositif ou solution<select id=\"rubrique\"></select></label>\n<label>Précision<input type=\"text\" id=\"precision\"></label>\n<button id=\"ajouter\">Ajouter</button> <span id=\"etat\"></span></div>\n<label>Année scolaire<select id=\"annee\"></select></label>\n<label>Période<select id=\"periode\"></select></label>\n<label>Du<input type=\"date\" id=\"du\"></label>\n<label>au<input type=\"date\" id=\"au\"></label>\n<label>BEF<select id=\"bef\"></select></label>\n<button id=\"actualiser\">Actualiser</button> <button id=\"exporter\">Exporter les tableaux en CSV</button>\n<div id=\"controle\" class=\"cadre\"></div>\n<div id=\"tableaux\"></div>\n</div>",
  run: function (document, grist) {
// ------------------------------------------------------------------ rubriques du fichier OF 2024-2025
const reprise = (titre, niveaux) => niveaux.map((n) => titre + ' : ' + n);
const NIVEAUX = ['CAP', 'Bac général', 'Bac techno', 'Bac pro', 'Mention complémentaire', 'FCIL', 'BTS'];
const GROUPES = [
  ['Accompagnement au titre de la MLDS', [
    'MLDS : remédiation SAS, remobilisation, remise à niveau',
    'MLDS : passerelle ou prépa apprentissage (statut scolaire)',
    'MLDS : clauses sociales de formation (statut scolaire)',
    'MLDS : dispositif Français langue seconde (FLS)',
    ...reprise("MLDS : repréparation à l'examen", ['CAP', 'Bac général', 'Bac techno', 'Bac pro']),
    'MLDS : dispositif innovant OF 16-18 ans (préciser)']],
  ['Autre accompagnement', [
    'Accompagnement au sein des établissements', 'Accompagnement par les réseaux FoQualE',
    'Accompagnement par le CASNAV', 'Parcours Ambition Emploi',
    'Autre partenaire du ministère (préciser)']],
  ['Reprise de formation en établissement', [
    ...reprise('Établissement, statut scolaire', ['Collège', ...NIVEAUX]),
    ...reprise('Établissement, apprenti', NIVEAUX),
    ...reprise('Établissement, stagiaire de la formation professionnelle', NIVEAUX)]],
  ['Reprise en structure de retour à l\'école', [
    ...reprise('Retour à l\'école, statut scolaire', ['Collège', 'Seconde (GT ou pro)', 'CAP', 'Bac général', 'Bac techno', 'Bac pro']),
    ...reprise('Retour à l\'école, apprenti', ['CAP', 'Bac pro'])]],
  ['Mission', [
    'Service civique à temps plein suivi par un référent EN', 'Service civique combiné ou alterné',
    'Service national universel (SNU)']],
  ['Préparation à l\'entrée dans le supérieur', [
    'Classe passerelle BTS', 'Autre dispositif du ministère vers le supérieur (préciser)']],
];
const RUBRIQUES = GROUPES.flatMap((g) => g[1]);
const MOIS = ['09', '10', '11', '12', '01', '02', '03', '04', '05', '06', '07-08'];

// ------------------------------------------------------------------ calculs
const norm = (v) => String(v || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
const jour = (s) => (typeof s === 'number' ? new Date(s * 1000) : null);
const texteDate = (d) => (d ? d.toLocaleDateString('fr-FR', { timeZone: 'UTC' }) : '');
function age(naissance, quand) {
  let a = quand.getUTCFullYear() - naissance.getUTCFullYear();
  const m = quand.getUTCMonth() - naissance.getUTCMonth();
  if (m < 0 || (m === 0 && quand.getUTCDate() < naissance.getUTCDate())) a--;
  return a;
}
const anneeDe = (d) => { const a = d.getUTCFullYear() - (d.getUTCMonth() < 8 ? 1 : 0); return a + '-' + (a + 1); };
const moisDe = (d) => { const m = d.getUTCMonth() + 1; return m === 7 || m === 8 ? '07-08' : String(m).padStart(2, '0'); };

// Une personne = Nom + Prénom + date de naissance, même si elle a plusieurs fiches
function regrouper(fiches) {
  const jeunes = new Map(), parFiche = new Map();
  fiches.forEach((f) => {
    if (!f.Nom && !f.Prenom && !f.Cle_jeune) return;
    const cle = f.Cle_jeune || [norm(f.Nom), norm(f.Prenom), f.Date_naissance || 'f' + f.id].join('|');
    if (!jeunes.has(cle)) jeunes.set(cle, { fiches: [], lignes: [] });
    jeunes.get(cle).fiches.push(f);
    parFiche.set(f.id, jeunes.get(cle));
  });
  jeunes.forEach((j) => {
    const of = j.fiches.filter((f) => f.Jeune_OF === 'Oui');
    j.of = of.length > 0;
    const base = of[0] || j.fiches[0];
    j.id = base.id; j.nom = base.Nom || ''; j.prenom = base.Prenom || ''; j.bef = base.BEF_Nom || '';
    const dates = of.map((f) => f.Date_reperage_OF).filter((d) => typeof d === 'number');
    j.reperage = dates.length ? jour(Math.min(...dates)) : null;
    const naissance = jour((j.fiches.find((f) => typeof f.Date_naissance === 'number') || {}).Date_naissance);
    j.naissance = naissance;
    j.age = naissance && j.reperage ? age(naissance, j.reperage) : null;
    const s = norm((j.fiches.find((f) => f.Sexe) || {}).Sexe);
    j.sexe = s.startsWith('f') ? 'F' : s.startsWith('g') ? 'G' : null;
    j.motif = !j.reperage ? 'date de repérage OF manquante' : !naissance ? 'date de naissance manquante'
      : !j.sexe ? 'sexe non renseigné' : j.age < 16 || j.age > 17 ? `âge au repérage : ${j.age} ans (16 ou 17 attendus)` : '';
  });
  return { jeunes: [...jeunes.values()], parFiche };
}

// Trimestres de l'année scolaire (dates modifiables ensuite à la main)
function periodes(annee) {
  const a = Number(annee.slice(0, 4)), b = a + 1;
  const finFevrier = new Date(Date.UTC(b, 2, 0)).toISOString().slice(0, 10);
  return [
    ['Année scolaire entière', `${a}-09-01`, `${b}-08-31`],
    ['Septembre à novembre', `${a}-09-01`, `${a}-11-30`],
    ['Décembre à février', `${a}-12-01`, finFevrier],
    ['Mars à mai', `${b}-03-01`, `${b}-05-31`],
    ['Juin à août', `${b}-06-01`, `${b}-08-31`],
  ];
}
// mois (colonnes) touchés par la période, dans l'année scolaire choisie
function moisAffiches(annee, du, au) {
  const a = Number(annee.slice(0, 4));
  const iso = (an, m, j) => new Date(Date.UTC(an, m - 1, j)).toISOString().slice(0, 10);
  return MOIS.filter((m) => {
    const an = m !== '07-08' && Number(m) >= 9 ? a : a + 1;
    const debut = iso(an, m === '07-08' ? 7 : Number(m), 1);
    const fin = iso(an, m === '07-08' ? 9 : Number(m) + 1, 0);
    return (!du || fin >= du) && (!au || debut <= au);
  });
}

function calculer(fiches, lignes, annee, bef, du, au) {
  const { jeunes, parFiche } = regrouper(fiches);
  lignes.forEach((l) => { const j = parFiche.get(l.Fiche); if (j) j.lignes.push(l); });
  const vide = () => Object.fromEntries(MOIS.map((m) => [m, { F: 0, G: 0 }]));
  const t1 = vide(), t2 = vide(), t3 = new Map(RUBRIQUES.map((r) => [r, vide()]));
  const problemes = [], suivi = [], attente = [];
  const compter = (t, d, sexe) => {
    const j = d.toISOString().slice(0, 10);
    if (anneeDe(d) === annee && (!du || j >= du) && (!au || j <= au)) t[moisDe(d)][sexe]++;
  };
  jeunes.filter((j) => !bef || j.bef === bef).forEach((j) => {
    const signaler = (motif) => problemes.push([j.bef, j.nom, j.prenom, motif]);
    if (!j.of) {
      if (j.lignes.length) signaler('entrées saisies mais la fiche n\'est pas marquée « Jeune OF : Oui »');
      return;
    }
    const triees = j.lignes.slice().sort((a, b) => (a.Date_entree || 0) - (b.Date_entree || 0));
    const derniere = triees[triees.length - 1];
    suivi.push([j.nom, j.prenom, j.bef, texteDate(j.reperage), j.age === null ? '' : j.age,
      derniere ? derniere.Rubrique : 'aucune entrée', derniere ? texteDate(jour(derniere.Date_entree)) : '']);
    if (j.motif) return signaler(j.motif);
    compter(t1, j.reperage, j.sexe);
    // repéré mais aucune entrée : attente, pas une erreur de saisie
    if (!j.lignes.length) attente.push([j.bef, j.nom, j.prenom, texteDate(j.reperage)]);
    const vues = new Set(), valides = [];
    triees.forEach((l) => {
      const d = jour(l.Date_entree);
      if (!d || !t3.has(l.Rubrique)) return signaler('une entrée sans date ou sans dispositif reconnu');
      if (d < j.reperage) return signaler(`entrée du ${texteDate(d)} antérieure au repérage : non comptée`);
      if (age(j.naissance, d) > 18) return signaler(`entrée du ${texteDate(d)} après 18 ans : non comptée`);
      const cle = l.Rubrique + '|' + l.Date_entree;
      if (vues.has(cle)) return signaler(`entrée du ${texteDate(d)} saisie deux fois : comptée une fois`);
      vues.add(cle); valides.push(d);
      compter(t3.get(l.Rubrique), d, j.sexe);
    });
    if (valides.length) compter(t2, valides[0], j.sexe);
  });
  suivi.sort((a, b) => (a[2] + a[0]).localeCompare(b[2] + b[0], 'fr'));
  attente.sort((a, b) => (a[0] + a[1]).localeCompare(b[0] + b[1], 'fr'));
  return { t1, t2, t3, problemes, suivi, attente };
}

// une ligne de tableau : F, G, T pour chaque mois puis pour l'année
function cases(t, mois) {
  const sorties = [], somme = { F: 0, G: 0 };
  mois.forEach((m) => { sorties.push(t[m].F, t[m].G, t[m].F + t[m].G); somme.F += t[m].F; somme.G += t[m].G; });
  return [...sorties, somme.F, somme.G, somme.F + somme.G];
}
function additionner(listes) {
  const s = Object.fromEntries(MOIS.map((m) => [m, { F: 0, G: 0 }]));
  listes.forEach((t) => MOIS.forEach((m) => { s[m].F += t[m].F; s[m].G += t[m].G; }));
  return s;
}
function matrices(r, annee, du, au) {
  const debut = Number(annee.slice(0, 4)), mois = moisAffiches(annee, du, au);
  const titres = mois.map((m) => m === '07-08' ? `07-08/${(debut + 1) % 100}` : `${m}/${(Number(m) >= 9 ? debut : debut + 1) % 100}`);
  const entete = ['Rubrique', ...titres.flatMap((t) => [t + ' F', 'G', 'T']), 'Total F', 'G', 'T'];
  return [
    ['Tableaux 1 et 2', entete, [
      ['Tableau 1 : nouveaux jeunes ne satisfaisant pas l\'OF', ...cases(r.t1, mois)],
      ['Tableau 2 : nouveaux jeunes pris en charge', ...cases(r.t2, mois)]]],
    ['Tableau 3 : nouvelles entrées en accompagnement et en solution', entete, [
      ...RUBRIQUES.map((n) => [n, ...cases(r.t3.get(n), mois)]),
      ['TOTAL', ...cases(additionner([...r.t3.values()]), mois)]]],
  ];
}

// ------------------------------------------------------------------ écran
const $ = (id) => document.getElementById(id);
let fiches = [], lignes = [], dernier = [];
const el = (nom, texte, classe) => { const e = document.createElement(nom); if (texte !== undefined) e.textContent = texte; if (classe) e.className = classe; return e; };
function table(entete, corps) {
  const zone = el('div', undefined, 'defile'), t = zone.appendChild(el('table'));
  const tete = t.appendChild(el('thead')).appendChild(el('tr'));
  entete.forEach((v) => tete.appendChild(el('th', v)));
  const tbody = t.appendChild(el('tbody'));
  corps.forEach((valeurs) => {
    const tr = tbody.appendChild(el('tr', undefined, valeurs[0] === 'TOTAL' ? 'total' : ''));
    valeurs.forEach((v, i) => tr.appendChild(el(i ? 'td' : 'th', v)));
  });
  return zone;
}
async function lignesDe(nom) {
  const t = await grist.docApi.fetchTable(nom);
  return t.id.map((_, i) => Object.fromEntries(Object.keys(t).map((c) => [c, t[c][i]])));
}
function choix(select, valeurs, avant) {
  select.replaceChildren(...valeurs.map(([v, t]) => new Option(t, v)));
  if (valeurs.some(([v]) => String(v) === avant)) select.value = avant;
}

function afficher() {
  const annee = $('annee').value, du = $('du').value, au = $('au').value;
  const r = calculer(fiches, lignes, annee, $('bef').value, du, au);
  const bilan = [`${r.suivi.length} jeune(s) marqué(s) « OF » parmi les fiches que vous avez le droit de voir.`,
    r.problemes.length ? `⚠ ${r.problemes.length} point(s) à compléter ou à vérifier (voir en bas).` : '✅ Aucune anomalie détectée.',
    ...(r.attente.length ? [`⏳ En attente : ${r.attente.length} jeune(s) sans aucun accompagnement enregistré (voir en bas).`] : []),
    `Tableaux : ${du ? 'du ' + du.split('-').reverse().join('/') : 'depuis le début'} ${au ? 'au ' + au.split('-').reverse().join('/') : ''} (année ${annee}).`,
    'Seuls les jeunes saisis dans cet outil sont comptés.'];
  if (du && au && du > au) bilan.unshift('⚠ La date de début est après la date de fin.');
  $('controle').textContent = bilan.join('\n');
  const zone = $('tableaux');
  zone.replaceChildren();
  dernier = matrices(r, annee, du, au);
  dernier.forEach(([titre, entete, corps]) => { zone.appendChild(el('h3', titre)); zone.appendChild(table(entete, corps)); });
  zone.appendChild(el('h3', 'Suivi des jeunes (état actuel, toutes années)'));
  zone.appendChild(table(['Nom', 'Prénom', 'BEF', 'Repéré le', 'Âge', 'Dernière entrée', 'Date'], r.suivi));
  if (r.attente.length) {
    const parBEF = new Map();
    r.attente.forEach(([b]) => parBEF.set(b, (parBEF.get(b) || 0) + 1));
    zone.appendChild(el('h3', 'En attente : aucun accompagnement enregistré'));
    zone.appendChild(table(['BEF', 'Jeunes en attente'], [...parBEF]));
    zone.appendChild(table(['BEF', 'Nom', 'Prénom', 'Repéré le'], r.attente));
  }
  if (r.problemes.length) {
    zone.appendChild(el('h3', 'À compléter ou vérifier'));
    zone.appendChild(table(['BEF', 'Nom', 'Prénom', 'Motif'], r.problemes));
  }
}

async function charger() {
  try {
    const tables = await grist.docApi.listTables();
    let pret = tables.includes('Parcours_OF');
    if (pret) {
      try { // visible du seul propriétaire : table créée mais règles absentes
        const res = await lignesDe('_grist_ACLResources');
        if (res.some((x) => x.tableId === 'Saisie') && !res.some((x) => x.tableId === 'Parcours_OF')) pret = false;
      } catch (e) { /* non propriétaire */ }
    }
    $('installation').hidden = pret;
    $('application').hidden = !pret;
    if (!pret) return;
    fiches = await lignesDe('Saisie');
    lignes = await lignesDe('Parcours_OF');
    const jeunes = regrouper(fiches).jeunes.filter((j) => j.of)
      .sort((a, b) => (a.nom + a.prenom).localeCompare(b.nom + b.prenom, 'fr'));
    choix($('jeune'), [['', 'Choisir…'], ...jeunes.map((j) => [j.id, `${j.nom} ${j.prenom} (${texteDate(j.naissance)}, ${j.bef})`])], $('jeune').value);
    const aujourdhui = new Date();
    const annees = new Set([anneeDe(aujourdhui)]);
    [...fiches.map((f) => f.Date_reperage_OF), ...lignes.map((l) => l.Date_entree)]
      .forEach((s) => { if (typeof s === 'number') annees.add(anneeDe(jour(s))); });
    choix($('annee'), [...annees].sort().reverse().map((a) => [a, a]), $('annee').value || anneeDe(aujourdhui));
    const befs = [...new Set(fiches.map((f) => f.BEF_Nom).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'fr'));
    choix($('bef'), [['', 'Tous'], ...befs.map((b) => [b, b])], $('bef').value);
    const avant = $('periode').value;
    choix($('periode'), [...periodes($('annee').value).map((p, i) => [String(i), p[0]]), ['libre', 'Dates libres']], avant);
    if (!$('du').value && !$('au').value) appliquerPeriode(); else afficher();
  } catch (e) {
    $('application').hidden = false;
    $('controle').textContent = 'Lecture impossible : ' + e.message;
  }
}

function appliquerPeriode() {
  const p = periodes($('annee').value)[Number($('periode').value || 0)];
  if (p) { $('du').value = p[1]; $('au').value = p[2]; }
  afficher();
}

async function ajouter() {
  const fiche = Number($('jeune').value), date = $('date').value, rubrique = $('rubrique').value;
  if (!fiche || !date || !rubrique) { $('etat').textContent = 'Choisissez le jeune, la date et le dispositif.'; return; }
  if (rubrique.includes('(préciser)') && !$('precision').value.trim()) { $('etat').textContent = 'Précisez le dispositif.'; return; }
  $('ajouter').disabled = true;
  try {
    await grist.docApi.applyUserActions([['AddRecord', 'Parcours_OF', null,
      { Fiche: fiche, Date_entree: Date.parse(date + 'T00:00:00Z') / 1000, Rubrique: rubrique, Precision: $('precision').value.trim() }]]);
    $('etat').textContent = '✅ Entrée ajoutée.';
    $('precision').value = ''; $('rubrique').value = ''; $('date').value = ''; $('jeune').value = '';
    await charger();
  } catch (e) { $('etat').textContent = 'Ajout refusé : ' + e.message; }
  $('ajouter').disabled = false;
}

// ------------------------------------------------------------------ installation (propriétaire)
async function installer() {
  $('installer').disabled = true;
  try {
    const tables = await grist.docApi.listTables();
    const saisie = await grist.docApi.fetchTable('Saisie');
    const actions = [];
    const colonne = (id, def) => { if (!(id in saisie)) actions.push(['AddColumn', 'Saisie', id, { isFormula: false, ...def }]); };
    const ouiNon = { type: 'Choice', widgetOptions: JSON.stringify({ choices: ['Oui', 'Non'] }) };
    colonne('Jeune_OF', { ...ouiNon, label: 'Jeune relevant de l\'OF' });
    colonne('Date_reperage_OF', { type: 'Date', label: 'Date de repérage OF', widgetOptions: JSON.stringify({ dateFormat: 'DD/MM/YYYY' }) });
    colonne('Suivi_MLDS', { ...ouiNon, label: 'Suivi MLDS' });
    if (!tables.includes('Parcours_OF')) {
      const donnee = (id, type, label) => ({ id, type, label, isFormula: false });
      const calcul = (id, label, formula) => ({ id, type: 'Text', label, isFormula: true, formula });
      actions.push(['AddTable', 'Parcours_OF', [
        donnee('Fiche', 'Ref:Saisie', 'Fiche'),
        calcul('Jeune', 'Jeune', "'%s %s' % ($Fiche.Nom, $Fiche.Prenom) if $Fiche else ''"),
        donnee('Date_entree', 'Date', 'Date d\'entrée'),
        donnee('Rubrique', 'Choice', 'Dispositif ou solution'),
        donnee('Precision', 'Text', 'Précision'),
        calcul('BEF_Nom', 'BEF', "$Fiche.BEF_Nom if $Fiche else ''"),
        calcul('Dept_Nom', 'Département', "$Fiche.Dept_Nom if $Fiche else ''"),
      ]]);
      actions.push(['ModifyColumn', 'Parcours_OF', 'Rubrique', { widgetOptions: JSON.stringify({ choices: RUBRIQUES }) }]);
    }
    if (actions.length) await grist.docApi.applyUserActions(actions);
    // règles d'accès en dernier (Grist recharge alors la page)
    const res = await lignesDe('_grist_ACLResources');
    if (!res.some((x) => x.tableId === 'Parcours_OF')) {
      const ressource = Math.max(0, ...res.map((x) => x.id)) + 1;
      const PAS = 'user.UserBEF.Role not in ["RDS", "Chef d\'établissement"]';
      const regles = [
        ['user.Access in [OWNER]', '+CRUD'],
        [`rec.BEF_Nom and rec.BEF_Nom == user.UserBEF.BEF_Texte and ${PAS}`, '+CRU-D'],
        [`rec.Dept_Nom and rec.Dept_Nom == user.UserBEF.Departement and ${PAS}`, '+R-CUD'],
        ['', '-CRUD'],
      ];
      await grist.docApi.applyUserActions([
        ['AddRecord', '_grist_ACLResources', ressource, { tableId: 'Parcours_OF', colIds: '*' }],
        ...regles.map(([aclFormula, permissionsText], i) => ['AddRecord', '_grist_ACLRules', null,
          { resource: ressource, aclFormula, permissionsText, rulePos: 5000 + i }]),
      ]);
    }
    await charger();
  } catch (e) {
    $('installation').appendChild(el('div', 'Installation interrompue : ' + e.message));
  }
  $('installer').disabled = false;
}

grist.ready({ requiredAccess: 'full' });
$('rubrique').replaceChildren(new Option('Choisir…', ''), ...GROUPES.map(([titre, liste]) => {
  const g = el('optgroup'); g.label = titre; liste.forEach((r) => g.appendChild(new Option(r, r))); return g;
}));
$('installer').addEventListener('click', installer);
$('ajouter').addEventListener('click', ajouter);
$('actualiser').addEventListener('click', charger);
$('annee').addEventListener('change', () => {
  // nouvelle année : on garde le même trimestre, sinon l'année entière
  const avant = $('periode').value === 'libre' ? '0' : $('periode').value;
  choix($('periode'), [...periodes($('annee').value).map((p, i) => [String(i), p[0]]), ['libre', 'Dates libres']], avant);
  appliquerPeriode();
});
$('periode').addEventListener('change', appliquerPeriode);
['du', 'au'].forEach((id) => $(id).addEventListener('change', () => { $('periode').value = 'libre'; afficher(); }));
$('bef').addEventListener('change', afficher);
$('exporter').addEventListener('click', () => {
  const csv = dernier.flatMap(([titre, entete, corps]) => [[titre], entete, ...corps, []])
    .map((l) => l.map((v) => '"' + String(v).replace(/"/g, '""') + '"').join(';')).join('\r\n');
  const lien = el('a');
  lien.href = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv' }));
  lien.download = `Suivi_OF_${$('du').value}_au_${$('au').value}.csv`;
  lien.click();
});
charger();

  }
};
