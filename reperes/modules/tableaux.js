/* Module « Tableaux de bord » : code du document Grist de référence (REPÈRES v2), repris tel quel.
   Il s'exécute dans son cadre : document = le cadre du module, grist = l'API du document. */
REPERES_MODULES["tableaux"] = {
  titre: "Tableaux de bord",
  css: ".mod-tableaux{font-family:system-ui,'Segoe UI',Arial,sans-serif;margin:0;padding:16px;color:#0b0b0b;background:#fcfcfb;font-size:13px}\n.mod-tableaux h2{margin:0 0 10px;font-size:18px}\n.mod-tableaux h3{margin:0 0 8px;font-size:14px;display:flex;justify-content:space-between;gap:8px}\n.mod-tableaux #filtres{display:flex;flex-wrap:wrap;gap:12px;align-items:center;margin-bottom:8px}\n.mod-tableaux select,.mod-tableaux input,.mod-tableaux button{font:inherit;padding:3px 6px;margin-left:4px}\n.mod-tableaux h3 button{font-weight:normal;font-size:12px}\n.mod-tableaux #info{color:#52514e;margin:6px 0 12px}\n.mod-tableaux section{border:1px solid #e1e0d9;border-radius:8px;padding:12px;margin-bottom:12px;background:#fff;min-width:0}\n.mod-tableaux .grille{display:grid;grid-template-columns:repeat(auto-fit,minmax(340px,1fr));gap:12px;margin-bottom:12px}\n.mod-tableaux .grille section{margin:0}\n.mod-tableaux .tuiles{display:flex;flex-wrap:wrap;gap:10px;margin-bottom:12px}\n.mod-tableaux .tuile{border:1px solid #e1e0d9;border-radius:8px;padding:10px 16px;background:#fff;min-width:110px}\n.mod-tableaux .tuile b{display:block;font-size:24px;font-weight:600}\n.mod-tableaux .tuile span{color:#52514e}\n.mod-tableaux .defile{overflow:auto;max-height:420px}\n.mod-tableaux table{border-collapse:collapse;font-variant-numeric:tabular-nums}\n.mod-tableaux th,.mod-tableaux td{border-bottom:1px solid #e1e0d9;padding:4px 8px;text-align:right}\n.mod-tableaux thead th{position:sticky;top:0;background:#fff;vertical-align:bottom;color:#52514e;font-weight:600}\n.mod-tableaux tbody th{text-align:left;font-weight:normal;white-space:nowrap}\n.mod-tableaux tr.fort th,.mod-tableaux tr.fort td{font-weight:700;background:#f3f2ee}\n.mod-tableaux tr.sous th{padding-left:20px;color:#52514e}\n.mod-tableaux .barre{display:grid;grid-template-columns:minmax(90px,38%) 1fr 36px;gap:8px;align-items:center;margin:2px 0}\n.mod-tableaux .barre i{display:block;height:12px;background:#2a78d6;border-radius:0 4px 4px 0}\n.mod-tableaux .barre span:first-child{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n.mod-tableaux .barre span:last-child{text-align:right}\n.mod-tableaux .colonnes{display:flex;align-items:flex-end;gap:2px;height:150px;overflow-x:auto;border-bottom:1px solid #c3c2b7;padding-top:16px}\n.mod-tableaux .colonne{flex:0 0 26px;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;height:100%;font-size:11px}\n.mod-tableaux .colonne i{width:18px;background:#2a78d6;border-radius:4px 4px 0 0}\n.mod-tableaux .vide{color:#898781}",
  html: "<h2>Tableau de bord consolidé</h2>\n<div id=\"filtres\">\n<label>Périmètre<select id=\"perimetre\"></select></label>\n<label>Année scolaire<select id=\"annee\"></select></label>\n<label>Entretiens du<input type=\"date\" id=\"du\"></label>\n<label>au<input type=\"date\" id=\"au\"></label>\n<button id=\"actualiser\">Actualiser</button>\n</div>\n<div id=\"info\"></div>\n<div id=\"contenu\"></div>",
  run: function (document, grist) {
const COLLEGE = ['Sixième', 'Cinquième', 'Quatrième', 'Troisième', 'Troisième Prépa métiers'];
const LP = ['Seconde PRO', '2nde PRO', '1ère PRO', 'Term PRO', '1CAP2', '2CAP2', 'CAP 1 an'];
const LGT = ['Seconde GT', 'Première générale', 'Terminale générale', 'Première technologique', 'Terminale technologique'];
const VIDE = 'Non renseigné';
const $ = (id) => document.getElementById(id);
let fiches = [], niveaux = [], befs = [];

const texte = (v) => (v === null || v === undefined || v === '') ? VIDE : String(v);
const memes = (liste, v) => liste.some((x) => x.toLowerCase() === String(v || '').toLowerCase());
const trier = (a, b) => (a === VIDE) - (b === VIDE) || String(a).localeCompare(String(b), 'fr', { numeric: true });
const jour = (s) => s ? new Date(s * 1000).toISOString().slice(0, 10) : '';
const jourFR = (j) => j ? j.split('-').reverse().join('/') : VIDE;
const distincts = (liste, f) => [...new Set(liste.map(f))];
const compter = (liste, f) => liste.reduce((m, x) => { const k = f(x); return m.set(k, (m.get(k) || 0) + 1); }, new Map());

function el(balise, contenu, classe) {
  const e = document.createElement(balise);
  if (contenu !== undefined && contenu !== null) e.textContent = contenu;
  if (classe) e.className = classe;
  return e;
}

function exporter(nom, lignes) {
  const csv = lignes.map((l) => l.map((v) => {
    let s = String(v);
    if (/^[=+\-@]/.test(s)) s = "'" + s;
    return '"' + s.replace(/"/g, '""') + '"';
  }).join(';')).join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([String.fromCharCode(65279) + csv], { type: 'text/csv;charset=utf-8' }));
  a.download = nom + '.csv';
  a.click();
}

function bloc(titre, corps, csv) {
  const s = el('section'), h = el('h3');
  h.appendChild(el('span', titre));
  if (csv) {
    const b = el('button', 'CSV');
    b.addEventListener('click', () => exporter(titre, csv));
    h.appendChild(b);
  }
  s.appendChild(h);
  s.appendChild(corps);
  return s;
}

// lignes : [valeurs, classe] ; intensite colore les cases (matrices)
function tableau(entete, lignes, intensite) {
  const zone = el('div', null, 'defile'), table = el('table');
  const tete = table.appendChild(el('thead')).appendChild(el('tr'));
  entete.forEach((v) => tete.appendChild(el('th', v)));
  const corps = table.appendChild(el('tbody'));
  const max = intensite ? Math.max(1, ...lignes.flatMap(([l]) => l.slice(1))) : 0;
  lignes.forEach(([valeurs, classe]) => {
    const tr = corps.appendChild(el('tr', null, classe));
    valeurs.forEach((v, i) => {
      const c = tr.appendChild(el(i ? 'td' : 'th', intensite && i && v === 0 ? '' : v));
      if (intensite && i && v) {
        const part = v / max;
        c.style.background = 'rgba(42,120,214,' + (0.12 + 0.88 * part).toFixed(2) + ')';
        if (part > 0.55) c.style.color = '#fff';
      }
    });
  });
  zone.appendChild(table);
  return zone;
}

function barres(titre, paires) {
  const corps = el('div'), max = Math.max(1, ...paires.map((p) => p[1]));
  if (!paires.length) corps.appendChild(el('p', 'Aucune donnée', 'vide'));
  paires.forEach(([nom, n]) => {
    const l = corps.appendChild(el('div', null, 'barre'));
    l.title = nom + ' : ' + n;
    l.appendChild(el('span', nom));
    const piste = l.appendChild(el('div')), trait = piste.appendChild(el('i'));
    trait.style.width = (100 * n / max) + '%';
    l.appendChild(el('span', n));
  });
  return bloc(titre, corps, [[titre, 'Effectif'], ...paires]);
}

const repartition = (liste, f, ordre) => {
  const m = compter(liste, f);
  const cles = [...m.keys()].sort(ordre || trier);
  return cles.map((k) => [k, m.get(k)]);
};
const dansOrdre = (ordre) => (a, b) => {
  const r = (x) => { const i = ordre.indexOf(x); return i < 0 ? ordre.length : i; };
  return r(a) - r(b) || trier(a, b);
};

const MESURES = [
  ['Effectif', () => true],
  ['Filles', (f) => f.Sexe === 'FILLE'],
  ['Garçons', (f) => f.Sexe === 'GARCON'],
  ['Collège', (f) => memes(COLLEGE, f.Niveau)],
  ['Lycée pro', (f) => memes(LP, f.Niveau)],
  ['Lycée GT', (f) => memes(LGT, f.Niveau)],
  ['Autres niveaux', (f) => !memes([...COLLEGE, ...LP, ...LGT], f.Niveau)],
  ['GPDS oui', (f) => f.GPDS_structure === 'OUI'],
  ['Réf. décrochage oui', (f) => f.Referent_decrochage === 'OUI']
];

function synthese(liste) {
  const mesurer = (l) => MESURES.map(([, test]) => l.filter(test).length);
  const lignes = [];
  distincts(liste, (f) => texte(f.Dept_Nom)).sort(trier).forEach((d) => {
    const dep = liste.filter((f) => texte(f.Dept_Nom) === d);
    lignes.push([[d, ...mesurer(dep)], 'fort']);
    distincts(dep, (f) => texte(f.BEF_Nom)).sort(trier).forEach((b) =>
      lignes.push([[b, ...mesurer(dep.filter((f) => texte(f.BEF_Nom) === b))], 'sous']));
  });
  lignes.push([['Total du périmètre', ...mesurer(liste)], 'fort']);
  const entete = ['Département / BEF', ...MESURES.map((m) => m[0])];
  return bloc('Synthèse par département et par BEF', tableau(entete, lignes), [entete, ...lignes.map((l) => l[0])]);
}

function entretiens(liste) {
  const du = $('du').value, au = $('au').value;
  const choisies = liste.filter((f) => {
    const j = jour(f.Date_entretien);
    return (!du && !au) || (j && (!du || j >= du) && (!au || j <= au));
  });
  const cols = distincts(choisies, (f) => texte(f.BEF_Nom)).sort(trier);
  const jours = distincts(choisies, (f) => jour(f.Date_entretien)).sort((a, b) => !a - !b || a.localeCompare(b));
  const croise = compter(choisies, (f) => jour(f.Date_entretien) + '|' + texte(f.BEF_Nom));
  const parJour = compter(choisies, (f) => jour(f.Date_entretien));
  const parBEF = compter(choisies, (f) => texte(f.BEF_Nom));
  const entete = ['Date', ...cols, 'Total'];
  const lignes = jours.map((j) => [[jourFR(j), ...cols.map((b) => croise.get(j + '|' + b) || 0), parJour.get(j)]]);
  lignes.push([['Total', ...cols.map((b) => parBEF.get(b)), choisies.length], 'fort']);

  const corps = el('div');
  const graphique = corps.appendChild(el('div', null, 'colonnes'));
  const max = Math.max(1, ...jours.filter(Boolean).map((j) => parJour.get(j)));
  jours.filter(Boolean).forEach((j) => {
    const c = graphique.appendChild(el('div', null, 'colonne'));
    c.title = jourFR(j) + ' : ' + parJour.get(j) + ' entretien(s)';
    c.appendChild(el('span', parJour.get(j)));
    c.appendChild(el('i')).style.height = (70 * parJour.get(j) / max) + '%';
    c.appendChild(el('span', jourFR(j).slice(0, 5)));
  });
  corps.appendChild(tableau(entete, lignes));
  return bloc('Entretiens par jour et par BEF', corps, [entete, ...lignes.map((l) => l[0])]);
}

// élève = mêmes nom, prénom et date de naissance (un élève reçu plusieurs fois compte une fois)
const eleve = (f) => f.Cle_jeune || [f.Nom, f.Prenom, f.Date_naissance].map((v) => String(v || '').trim().toLowerCase()).join('|');

function parEPLE(liste) {
  const groupes = new Map();
  liste.forEach((f) => {
    const k = texte(f.EPLE_Nom_Texte) + '|' + texte(f.BEF_Nom);
    if (!groupes.has(k)) groupes.set(k, []);
    groupes.get(k).push(f);
  });
  const lignes = [...groupes.values()]
    .map((g) => [[texte(g[0].EPLE_Nom_Texte), texte(g[0].BEF_Nom), new Set(g.map(eleve)).size, g.length]])
    .sort(([a], [b]) => b[2] - a[2] || trier(a[0], b[0]));
  lignes.push([['Total', '', lignes.reduce((n, [l]) => n + l[2], 0), liste.length], 'fort']);
  const entete = ['EPLE', 'BEF', 'Élèves', 'Fiches'];
  return bloc("Nombre d'élèves par EPLE", tableau(entete, lignes), [entete, ...lignes.map((l) => l[0])]);
}

function matrice(titre, liste, fLigne, fColonne, ordre) {
  const retenues = liste.filter((f) => fLigne(f) && fColonne(f));
  if (!retenues.length) return bloc(titre, el('p', 'Aucune donnée', 'vide'));
  const ls = distincts(retenues, fLigne).sort(ordre), cs = distincts(retenues, fColonne).sort(ordre);
  const m = compter(retenues, (f) => fLigne(f) + '|' + fColonne(f));
  const entete = ['', ...cs];
  const lignes = ls.map((l) => [[l, ...cs.map((c) => m.get(l + '|' + c) || 0)]]);
  return bloc(titre, tableau(entete, lignes, true), [entete, ...lignes.map((l) => l[0])]);
}

const DUREES = ['0 à 30 jours', '31 à 90 jours', '91 à 180 jours', '181 à 365 jours', 'Plus de 365 jours', VIDE];
const duree = (f) => {
  const d = f.Duree_prise_en_charge;
  if (typeof d !== 'number' || d < 0) return VIDE;
  return DUREES[d <= 30 ? 0 : d <= 90 ? 1 : d <= 180 ? 2 : d <= 365 ? 3 : 4];
};

function afficher() {
  const [type, valeur] = $('perimetre').value.split('|');
  const annee = $('annee').value;
  const selection = fiches.filter((f) =>
    (!type || texte(type === 'dep' ? f.Dept_Nom : f.BEF_Nom) === valeur) && (!annee || texte(f.Annee_scolaire) === annee));
  // Les fiches « Suivi MLDS : Non » (suivi OF seul) ne sont pas comptées ; une case vide est comptée
  const liste = selection.filter((f) => f.Suivi_MLDS !== 'Non');
  const ecartees = selection.length - liste.length;
  const nomNiveau = (id) => (niveaux.find((n) => n.id === id) || {}).Nom || '';
  const ordreNiveaux = niveaux.map((n) => n.Nom);
  const zone = $('contenu');
  zone.replaceChildren();

  const tuiles = zone.appendChild(el('div', null, 'tuiles'));
  [['Fiches', liste.length], ...MESURES.slice(1, 6).map(([n, t]) => [n, liste.filter(t).length])].forEach(([nom, n]) => {
    const t = tuiles.appendChild(el('div', null, 'tuile'));
    t.appendChild(el('b', n));
    t.appendChild(el('span', nom));
  });
  zone.appendChild(synthese(liste));

  const g = zone.appendChild(el('div', null, 'grille'));
  g.appendChild(barres('Effectif par niveau', repartition(liste, (f) => texte(f.Niveau), dansOrdre(ordreNiveaux))));
  g.appendChild(barres('Répartition par sexe', repartition(liste, (f) => texte(f.Sexe))));
  g.appendChild(barres("Âge à l'entrée dans le dispositif", repartition(liste, (f) => texte(f.Age_entree_accompagnement))));
  g.appendChild(barres('Durée de prise en charge', repartition(liste, duree, dansOrdre(DUREES))));
  g.appendChild(barres("Type d'entretien", repartition(liste, (f) => texte(f.Type_entretien))));
  g.appendChild(barres('Accompagnement', repartition(liste, (f) => texte(f.Accompagnement_Academique || f.Accompagnement_Reprepa_Exam))));

  zone.appendChild(matrice('Effectif par BEF (lignes) et par niveau (colonnes)', liste,
    (f) => texte(f.BEF_Nom), (f) => texte(f.Niveau), dansOrdre(ordreNiveaux)));
  zone.appendChild(parEPLE(liste));
  zone.appendChild(entretiens(liste));
  zone.appendChild(matrice("Niveau d'entrée (lignes) et de sortie (colonnes)", liste,
    (f) => f.Niveau || '', (f) => nomNiveau(f.Niveau_sortie), dansOrdre(ordreNiveaux)));
  zone.appendChild(matrice('Accompagnement (lignes) et sortie (colonnes)', liste,
    (f) => f.Accompagnement_Academique || f.Accompagnement_Reprepa_Exam || '', (f) => f.Sortie_Synthese || '', trier));

  const presents = new Set(fiches.map((f) => f.BEF_Nom));
  const sans = befs.filter((b) => !presents.has(b));
  $('info').textContent = liste.length + ' fiche(s), parmi celles que vous avez le droit de voir.' +
    (ecartees ? ' ' + ecartees + ' fiche(s) « Suivi MLDS : Non » non comptée(s).' : '') +
    (sans.length ? ' BEF sans fiche visible : ' + sans.join(', ') + '.' : '');
}

async function lignesDe(table) {
  const t = await grist.docApi.fetchTable(table);
  return t.id.map((_, i) => Object.fromEntries(Object.keys(t).map((c) => [c, t[c][i]])));
}

function remplir(select, options) {
  const avant = select.value;
  select.replaceChildren(...options.map(([v, l]) => new Option(l, v)));
  if (options.some(([v]) => v === avant)) select.value = avant;
}

async function charger() {
  try {
    fiches = (await lignesDe('Saisie')).filter((f) => f.Nom || f.Prenom || !('Nom' in f));
    niveaux = await lignesDe('Niveau').catch(() => []);
    befs = (await lignesDe('BEF').catch(() => [])).map((b) => b.Nom).filter(Boolean).sort(trier);
    // un seul BEF lisible (CMLDS, DCIO...) : on propose directement sa vue
    const seul = befs.length === 1 && fiches.every((f) => f.BEF_Nom === befs[0]);
    document.querySelector('h2').textContent = seul ? 'Tableau de bord du BEF ' + befs[0] : 'Tableau de bord consolidé';
    remplir($('perimetre'), seul ? [['bef|' + befs[0], 'BEF : ' + befs[0]]] : [['', 'Académie'],
      ...distincts(fiches, (f) => texte(f.Dept_Nom)).sort(trier).map((d) => ['dep|' + d, 'Département : ' + d]),
      ...distincts(fiches, (f) => texte(f.BEF_Nom)).sort(trier).map((b) => ['bef|' + b, 'BEF : ' + b])]);
    remplir($('annee'), [['', 'Toutes'], ...distincts(fiches, (f) => texte(f.Annee_scolaire)).sort(trier).map((a) => [a, a])]);
    afficher();
  } catch (e) {
    $('info').textContent = 'Lecture impossible : ' + e.message;
  }
}

['perimetre', 'annee', 'du', 'au'].forEach((id) => $(id).addEventListener('change', afficher));
$('actualiser').addEventListener('click', charger);
grist.ready({ requiredAccess: 'full' });
charger();

  }
};
